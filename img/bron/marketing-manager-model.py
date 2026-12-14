"""Fictieve woonwinkel: één samenhangend rekenmodel voor alle figuren op
doelgroep/marketing-manager.html. Bedragen in duizenden euro's.

Alles is verzonnen. Het script vervangt geen echt Media Mix Model: het
maakt een geloofwaardig voorbeeld waarin de cijfers op de pagina met
elkaar kloppen. Gebruik: python3 marketing-manager-model.py
Schrijft marketing-manager-weekcijfers.csv naast dit script en toont
de kerngetallen die in de tekst staan.

Vaste punten uit de brief: basis 3.960, prijsacties 500, media 3.540,
Google 400 -> 1.600, social 250 -> 950, online video 150 -> 450,
radio 200 -> 540. Bij het huidige budget levert 5 extra op Google ~4 op,
op social ~17. Break-even bij 40% marge is 2,50 omzet per euro.
"""
import csv, json, math, os
import numpy as np

HIER = os.path.dirname(os.path.abspath(__file__))

rng = np.random.default_rng(20251)
N = 4000
MARGE = 0.40
BREAK_EVEN = 1 / MARGE

KAN = ["google", "social", "video", "radio"]
NAAM = {"google": "Google Ads", "social": "Social advertising", "video": "Online video", "radio": "Radio"}
S0 = {"google": 400.0, "social": 250.0, "video": 150.0, "radio": 200.0}
C0 = {"google": 1600.0, "social": 950.0, "video": 450.0, "radio": 540.0}
M0 = {"google": 0.8, "social": 3.4, "video": 2.2, "radio": 1.5}   # meeropbrengst per extra euro
SIG_C = {"google": 0.09, "social": 0.14, "video": 0.24, "radio": 0.26}
SIG_E = {"google": 0.35, "social": 0.9, "video": 0.7, "radio": 0.6}
BASIS, ACTIES, OMZET = 3960.0, 500.0, 8000.0


def mm_params(C, e, S):
    K = e * S / (1 - e)
    A = C * (S + K) / S
    return A, K


def f(A, K, x):
    return A * x / (x + K)


def logit(p): return math.log(p / (1 - p))
def expit(z): return 1 / (1 + np.exp(-z))


# Puntcurven
P = {}
for k in KAN:
    e = M0[k] * S0[k] / C0[k]
    P[k] = mm_params(C0[k], e, S0[k])

# Trekkingen (PyMC-variant): onzekerheid in bijdrage en in de kromming
D = {}
for k in KAN:
    C = C0[k] * np.exp(rng.normal(0, SIG_C[k], N))
    e0 = M0[k] * S0[k] / C0[k]
    e = expit(logit(e0) + rng.normal(0, SIG_E[k], N))
    A, K = mm_params(C, e, S0[k])
    D[k] = (A, K, C)


def q(a, lo=5, hi=95):
    return float(np.percentile(a, lo)), float(np.percentile(a, hi))


uit = {"kanalen": {}}
for k in KAN:
    A, K, C = D[k]
    roas = C / S0[k]
    aandeel = C / OMZET * 100
    uit["kanalen"][k] = {
        "naam": NAAM[k], "budget": S0[k], "bijdrage": C0[k],
        "roas": C0[k] / S0[k], "roas_iv": q(roas),
        "aandeel": C0[k] / OMZET * 100, "aandeel_iv": q(aandeel),
        "plus5": f(*P[k], S0[k] + 5) - C0[k],
        "A": P[k][0], "K": P[k][1],
    }

# Responscurves: punt en 90%-band tot 1,5 x huidig budget
uit["curves"] = {}
for k in KAN:
    A, K, C = D[k]
    xs = np.linspace(0, 1.5 * S0[k], 61)
    mid, lo, hi = [], [], []
    for x in xs:
        v = A * x / (x + K)
        mid.append(float(f(*P[k], x)))
        l, h = q(v)
        lo.append(l); hi.append(h)
    uit["curves"][k] = {"x": xs.tolist(), "mid": mid, "lo": lo, "hi": hi}


# Verdeling bij een gegeven totaal, binnen grenzen per kanaal (Lagrange)
def verdeel(T, b, params=P):
    lo = {k: S0[k] * (1 - b) for k in KAN}
    hi = {k: S0[k] * (1 + b) for k in KAN}

    def x_at(lam):
        out = {}
        for k in KAN:
            A, K = params[k]
            x = math.sqrt(A * K / lam) - K
            out[k] = min(hi[k], max(lo[k], x))
        return out
    a, z = 1e-4, 1e3
    for _ in range(200):
        m = math.sqrt(a * z)
        if sum(x_at(m).values()) > T:
            a = m
        else:
            z = m
    x = x_at(math.sqrt(a * z))
    lam = math.sqrt(a * z)
    return x, lam


def omzet_draws(x):
    return sum(D[k][0] * x[k] / (x[k] + D[k][1]) for k in KAN)


basis_draws = omzet_draws(S0)
NIVEAUS = [("klein", 0.10), ("middel", 0.25), ("groot", 0.50)]
uit["niveaus"] = {}
for naam, b in NIVEAUS:
    x, lam = verdeel(1000.0, b)
    d_omzet = omzet_draws(x) - basis_draws
    winst = MARGE * d_omzet
    uit["niveaus"][naam] = {
        "grens": b, "verdeling": x,
        "verschuiving": {k: x[k] - S0[k] for k in KAN},
        "omzet": float(sum(f(*P[k], x[k]) for k in KAN) - sum(C0.values())),
        "winst": float(MARGE * (sum(f(*P[k], x[k]) for k in KAN) - sum(C0.values()))),
        "winst_iv": q(winst),
        "kans_positief": float((winst > 0).mean()),
    }

# Efficiëntiecurve: beste uitkomst per totaalbudget (grenzen 50-150%)
front = []
for T in np.arange(600, 1401, 20):
    x, lam = verdeel(float(T), 0.5)
    tot = omzet_draws(x) - basis_draws + OMZET
    mid = sum(f(*P[k], x[k]) for k in KAN) + BASIS + ACTIES
    # huidige verdeling naar rato
    r = T / 1000.0
    prop = sum(f(*P[k], S0[k] * r) for k in KAN) + BASIS + ACTIES
    lo, hi = q(tot)
    front.append({"T": float(T), "mid": float(mid), "lo": lo, "hi": hi,
                  "prop": float(prop), "lam": lam, "x": x})
uit["frontier"] = front
# Totaal waarbij de laatste euro nog precies 2,50 oplevert
a, z = 600.0, 1400.0
for _ in range(80):
    m = (a + z) / 2
    if verdeel(m, 0.5)[1] > BREAK_EVEN:
        a = m
    else:
        z = m
Tbe = (a + z) / 2
xbe, _ = verdeel(Tbe, 0.5)
uit["break_even"] = {"T": Tbe, "omzet": sum(f(*P[k], xbe[k]) for k in KAN) + BASIS + ACTIES, "x": xbe}


# ---------------- Weekcijfers (52 weken) ----------------
W = 52
t = np.arange(1, W + 1)
wr = np.random.default_rng(7)


def schema(weken, hoogte=1.0, n=W):
    a = np.zeros(n)
    for w in weken:
        a[w - 1] = hoogte
    return a


# Uitgaven per week (relatief), daarna geschaald naar het jaarbudget
sp = {
    "google": 1 + 0.35 * np.cos(2 * np.pi * (t - 3) / 52) + wr.normal(0, 0.06, W),
    "social": 0.45 + schema(range(6, 13), 1.0) + schema(range(35, 49), 0.9) + wr.normal(0, 0.05, W),
    "video": schema(range(9, 14)) + schema(range(38, 43)) + schema(range(46, 51), 0.8),
    "radio": schema(range(3, 7)) + schema(range(15, 19)) + schema(range(40, 44)),
}
LAM = {"google": 0.2, "social": 0.4, "video": 0.55, "radio": 0.67}
week = {}
for k in KAN:
    s = np.clip(sp[k], 0, None)
    s = s / s.sum() * S0[k]
    ad = np.zeros(W)
    carry = 0.0
    for i in range(W):
        carry = s[i] + LAM[k] * carry
        ad[i] = carry
    e = M0[k] * S0[k] / C0[k]
    r = ad ** e
    week[k] = r / r.sum() * C0[k]
    week["uit_" + k] = s
# Prijsacties: wintersale, voorjaar, zomersale, Black Friday
act = schema([1, 2], 1.0) + schema([16, 17], 0.6) + schema([27, 28], 0.8) + schema([47, 48], 1.3)
week["acties"] = act / act.sum() * ACTIES
# Basis: winter en najaar hoger, zomer lager, lichte groei
bas = 1 + 0.22 * np.cos(2 * np.pi * (t - 4) / 52) + 0.08 * (t / 52) + wr.normal(0, 0.015, W)
week["basis"] = bas / bas.sum() * BASIS
model_tot = week["basis"] + week["acties"] + sum(week[k] for k in KAN)
eps = wr.normal(0, 0.045, W)
eps -= eps.mean()
obs = model_tot * (1 + eps)
obs = obs / obs.sum() * OMZET
week["model"] = model_tot
week["omzet"] = obs

# Voorspelling zonder de laatste dertien weken (week 40 t/m 52)
TEST = list(range(39, 52))
def voorspel(bias, sd, seed):
    g = np.random.default_rng(seed)
    p = model_tot * (1 + bias + g.normal(0, sd, W))
    return p
pred_pymc = voorspel(-0.008, 0.02, 11)
pred_mer = voorspel(0.012, 0.025, 12)
BAND = 1.645 * 0.06
def score(p):
    o = obs[TEST]; pp = p[TEST]
    mape = float(np.mean(np.abs(o - pp) / o) * 100)
    binnen = int(np.sum((o >= pp * (1 - BAND)) & (o <= pp * (1 + BAND))))
    return mape, binnen
uit["week"] = {k: (v.tolist() if hasattr(v, "tolist") else v) for k, v in week.items()}
uit["test"] = {"weken": [i + 1 for i in TEST], "pymc": pred_pymc.tolist(), "meridian": pred_mer.tolist(),
               "band": BAND, "pymc_score": score(pred_pymc), "meridian_score": score(pred_mer)}

# Tweede model (Meridian-variant): zelfde orde, radio duidelijk lager
MER = {"google": (3.85, 0.10), "social": (4.05, 0.16), "video": (2.75, 0.27), "radio": (1.95, 0.30)}
mer = {}
for k in KAN:
    r = MER[k][0] * np.exp(np.random.default_rng(30 + KAN.index(k)).normal(0, MER[k][1], N))
    mer[k] = {"roas": MER[k][0], "roas_iv": q(r), "aandeel": MER[k][0] * S0[k] / OMZET * 100,
              "aandeel_iv": q(r * S0[k] / OMZET * 100)}
uit["meridian"] = mer

# Kerngetallen voor de tekst op de pagina
print(json.dumps({"niveaus": {n: {"winst": round(v["winst"]), "marge": [round(x) for x in v["winst_iv"]]} for n, v in uit["niveaus"].items()},
                  "testweken": {"pymc": uit["test"]["pymc_score"], "meridian": uit["test"]["meridian_score"]},
                  "budget_bij_2_50": round(uit["break_even"]["T"])}, indent=1, default=float))
with open(os.path.join(HIER, "marketing-manager-weekcijfers.csv"), "w", newline="") as f:
    w = csv.writer(f, delimiter=";")
    w.writerow(["Week", "Basisomzet", "Google Ads", "Social advertising", "Online video", "Radio",
                "Prijsacties", "Modeltotaal", "Werkelijke omzet", "Voorspelling zonder week 40-52"])
    for i in range(W):
        w.writerow([i + 1] + [round(week[k][i] * 1000) for k in ("basis", "google", "social", "video", "radio", "acties", "model", "omzet")]
                   + [round(pred_pymc[i] * 1000) if i in TEST else ""])
