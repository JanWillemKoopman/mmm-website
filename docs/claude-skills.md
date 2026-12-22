# Claude Code Skills

| Skill | Wanneer | Resultaat |
|---|---|---|
| `classify-pages` | Dagelijks | Type, onderwerpen en boodschap van onzekere pagina's |
| `detect-campaigns` | Dagelijks | Beoordeelde campagnes en wijzigingen, kortingen uit beelden |
| `daily-intelligence` | Dagelijks | Dagelijkse update |
| `weekly-intelligence` | Maandag | Weekrapportage |
| `strategic-analysis` | Eerste van de maand | Strategische analyse |

Iedere skill staat in `.claude/skills/<naam>/SKILL.md`.

## Werkwijze
```
queue of context  →  Claude Code beoordeelt  →  validate  →  save
```
`queue` reserveert items, zodat twee sessies niet hetzelfde doen. `validate` controleert de vorm en weigert uitspraken die een openbare website niet kan onderbouwen. `save` schrijft via vaste databasefuncties. De analist kan geen metingen, instellingen of gebruikers wijzigen.

## Lokaal uitvoeren
```bash
export SUPABASE_URL=... SUPABASE_PUBLISHABLE_KEY=... WI_ANALYST_TOKEN=...
npm run intelligence:status
```
Open daarna Claude Code in de repository en vraag bijvoorbeeld om de dagelijkse update.

## Opnieuw analyseren
Dezelfde inhoud komt maar een keer in de wachtrij. Verhoog `version` onder Analyse bij Instellingen om inhoud opnieuw te laten beoordelen zodra die weer wordt gemeten.
