# Uitrol

**Stand:** zie [progress](progress.md) voor wat al is uitgevoerd.

## 1. Database
Voer de migraties uit in volgorde van bestandsnaam. Op een gedeeld project met een eigen migratiegeschiedenis: voer de losse bestanden uit en gebruik geen `supabase db push`, omdat die geschiedenis afwijkt.

Geef daarna de eerste beheerder toegang. Het account moet al bestaan in Supabase Auth.
```sql
insert into public.wi_profiles (user_id, full_name, role)
select id, 'Beheerder', 'admin' from auth.users where email = '<adres>';
```
Volgende gebruikers voeg je toe bij Instellingen, Toegang.

## 2. Vercel
| Instelling | Waarde |
|---|---|
| Framework | Next.js |
| Node | 22 |
| Productiebranch | `Concurrenten` |
| Variabelen | `SUPABASE_URL`, `SUPABASE_PUBLISHABLE_KEY` |
| Optioneel | `GITHUB_DISPATCH_TOKEN`, `GITHUB_REPOSITORY`, `GITHUB_REF_NAME` |

Zet geen collector- of analistsleutel in Vercel. Het dashboard heeft ze niet nodig.

## 3. GitHub
Maak `Concurrenten` de standaardbranch en voeg de drie secrets toe. Zie [github-actions](github-actions.md).

## 4. Eerste meting
Start Websitemeting met `run_type` `full` en `competitor_id` `beter-bed`. Controleer op Datakwaliteit of de baseline klaar is en bekijk bij Websites het beeld. Doe daarna hetzelfde voor de andere websites.

## 5. Analyse
Volg [scheduled-prompts](scheduled-prompts.md).

## Terugdraaien
Zet in Vercel een eerdere uitrol terug. De database kent geen automatische terugweg. Maak een nieuwe migratie als iets hersteld moet worden.
