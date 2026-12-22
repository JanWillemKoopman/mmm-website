# Website Intelligence

Volgt automatisch de websites van Beter Bed, Auping en Swiss Sense en laat zien welke campagnes, kortingen, boodschappen en pagina's veranderen. Bedoeld voor het marketingteam van Swiss Sense.

```
Website → GitHub Actions → extractie en wijzigingsdetectie → Supabase → Claude Code-analyse → dashboard
```

- De metingen draaien twee keer per dag in GitHub Actions en slaan alles rechtstreeks op in Supabase.
- Het dashboard is een Next.js-applicatie op Vercel, achter een login.
- Analyses maakt Claude Code met de skills in `.claude/skills`. Er is geen betaalde AI-koppeling nodig.
- Valt een onderdeel uit, dan werken de andere door.

## Snel starten

```bash
npm ci
cp .env.example .env.local   # vul de waarden in
npm run dev                  # dashboard op http://localhost:3000
npm run collect -- --type=homepage_only --competitor=beter-bed --dry-run=true
```

| Opdracht | Wat het doet |
|---|---|
| `npm run typecheck`, `npm run lint`, `npm run build` | Statische controles en productiebuild |
| `npm test` | Unittests en controles op de migraties |
| `npm run test:integration` | Volledige keten op een lokale teststapel |
| `npm run test:e2e` | Schermtests op dezelfde teststapel |
| `npm run collect -- --type=...` | Een meting uitvoeren |
| `npm run intelligence:status` | Stand van metingen, wachtrij en analyses |

## Verder lezen

[CLAUDE.md](CLAUDE.md) is het startpunt voor een nieuwe sessie. De rest staat in `docs/`.

| Document | Onderwerp |
|---|---|
| [architecture](docs/architecture.md) | Lagen en dataflow |
| [database](docs/database.md), [data-dictionary](docs/data-dictionary.md), [kpi-definitions](docs/kpi-definitions.md) | Tabellen, velden en cijfers |
| [crawl-strategy](docs/crawl-strategy.md), [change-detection](docs/change-detection.md), [campaign-detection](docs/campaign-detection.md) | Hoe er gemeten wordt |
| [github-actions](docs/github-actions.md), [claude-skills](docs/claude-skills.md), [scheduled-prompts](docs/scheduled-prompts.md) | Automatisering |
| [deployment](docs/deployment.md), [security](docs/security.md), [troubleshooting](docs/troubleshooting.md), [costs](docs/costs.md) | Beheer |
| [decisions](docs/decisions.md), [roadmap](docs/roadmap.md), [progress](docs/progress.md) | Keuzes en stand |
