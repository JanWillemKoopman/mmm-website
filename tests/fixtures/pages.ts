/** Fictieve pagina's. Alleen voor tests. */
export const home = (o: { hero?: string; sub?: string; heroImg?: string; extra?: string; cookie?: boolean; timer?: string; nav?: string[]; advicePos?: "top" | "bottom"; promo?: boolean; bar?: string } = {}) => {
  const advice = `<section class="advice"><h2>Persoonlijk slaapadvies</h2><p>Onze slaapexperts helpen je graag in de winkel bij jou in de buurt met een passend advies.</p><a class="btn" href="/advies">Lees meer</a></section>`;
  return `<!doctype html><html lang="nl"><head><title>Testbed | Slaapwinkel</title><meta name="description" content="Testwinkel"><link rel="canonical" href="https://www.testbed.nl/"></head><body>
  ${o.cookie ? `<div id="cookie-popup"><h2>Cookies</h2><p>Wij gebruiken cookies met 40% korting op privacy</p><button>Accepteer</button></div>` : ""}
  <header><nav>${(o.nav ?? ["Boxsprings", "Matrassen", "Bedden", "Winkels"]).map((n) => `<li><a href="/${n.toLowerCase()}">${n}</a></li>`).join("")}</nav>${o.bar ? `<div class="announcement"><a href="/acties">${o.bar}</a></div>` : ""}</header>
  <main>${o.promo === false ? "" : `<section class="hero-block"><h1>${o.hero ?? "Wintersale: tot 30% korting op boxsprings"}</h1><p>${o.sub ?? "Alleen deze maand in onze winkels"}</p>${o.timer ? `<div>${o.timer}</div>` : ""}<img src="${o.heroImg ?? "/img/a.jpg"}" alt="Slaapkamer"><a class="btn" href="/acties/wintersale">Bekijk de actie</a></section>`}
  ${o.advicePos === "top" ? advice : ""}
  <section class="tiles"><h2>Ons assortiment</h2><p>Alles voor een goede nachtrust onder een dak, van matras tot boxspring.</p><a href="/boxsprings"><img src="/img/b.jpg">Boxsprings</a><a href="/matrassen"><img src="/img/m.jpg">Matrassen</a></section>
  <section class="usp-block"><h2>Waarom Testbed</h2><p>Levering aan huis</p><p>Honderd nachten proefslapen</p><p>Tien jaar garantie</p></section>
  <section class="inspiratie"><h2>Inspiratie voor je slaapkamer</h2><p>Bekijk de mooiste kamers van onze klanten en laat je inspireren.</p><a class="btn" href="/inspiratie">Bekijk</a></section>
  ${o.extra ?? ""}${o.advicePos !== "top" ? advice : ""}
  <section><h2>Reviews</h2><p class="review">Klanten geven ons een 4,5/5 uit 2.341 beoordelingen</p></section></main>
  <footer><a href="/contact">Contact</a><p>© 2026 Testbed</p></footer></body></html>`;
};
export const page = (o: { title?: string; h1?: string; body?: string; img?: string } = {}) => `<html><head><title>${o.title ?? "Wintersale | Testbed"}</title></head><body><header><a href="/">Home</a></header><main><h1>${o.h1 ?? "Wintersale"}</h1><img src="${o.img ?? "/a.jpg"}">${o.body ?? "<p>Tot 30% korting op geselecteerde boxsprings. Deze actie is geldig van 1 t/m 24 december 2026.</p><p>Niet in combinatie met andere acties en alleen op nieuwe orders in onze winkels.</p><p>Vraag naar de voorwaarden bij een van onze medewerkers.</p>"}</main></body></html>`;
