# Djembe Rhythm Builder

A web app for composing djembe rhythms on an iPad. It works offline, and rhythms are stored
only on the device.

**Open it:** https://verlyn-texas.github.io/djembe-rhythm-builder/

## Install on an iPad

1. Open the link above in Safari.
2. Tap Share, then Add to Home Screen.
3. Always open it from the Home Screen. Safari, Chrome and the Home Screen app each keep
   their own separate rhythms.

Deleting the app deletes its rhythms, so use **Export all** now and then to keep a backup.

## Development

```bash
npm install
npm run dev
npm test
npx playwright install webkit chromium   # once
npm run test:e2e
```

Pushing to `main` runs the tests and publishes the app.

## Project docs

- Requirements: [`agent_instructions/requirements/main_requirements.md`](agent_instructions/requirements/main_requirements.md)
- Decisions: [`agent_instructions/decisions.md`](agent_instructions/decisions.md)
- Agent context: [`CLAUDE.md`](CLAUDE.md)
