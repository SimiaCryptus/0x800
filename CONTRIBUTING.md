# Contributing to 0x800

Thank you for your interest in contributing! Whether you are fixing a bug, tweaking game balance, adding a color theme, or just sharing an idea in an issue, you are welcome here.

> **Not a coder?** Opening a GitHub Issue with gameplay feedback, bug reports, or new feature ideas is just as valuable as a code pull request!

## Getting Started

1. **Fork** this repository on GitHub and clone your fork:
   ```bash
   git clone https://github.com/<your-username>/0x800.git
   cd 0x800
   ```
2. **Run first-time setup:**
   ```bash
   ./setup
   ```
   _(On Windows PowerShell/CMD: `npm run setup`)_
3. **Create a branch** for your change:
   ```bash
   git checkout -b my-tweak
   ```
4. **Play and test locally:**
   ```bash
   ./serve
   ```
   Open `http://localhost:8080` in your browser and refresh as you edit files.

## Before Opening a Pull Request

Run the full quality gate — this is the exact same check that GitHub Actions runs on PRs:

```bash
./check
```

If formatting or lint warnings appear, you can auto-fix most of them with:

```bash
npm run format
npm run lint:fix
```

### Updating Player-Facing Docs (`COGNOTIK.md`)

- `README.md` is for developers and forkers.
- `COGNOTIK.md` is shown to everyday players in the Cognotik Games arcade. If you add a player-facing feature, update `COGNOTIK.md` using warm, plain-spoken language with zero technical jargon.

## Submitting Your PR

1. Commit your changes with a clear message (`git commit -m "Describe your change"`).
2. Push your branch (`git push origin my-tweak`).
3. Open a Pull Request on GitHub describing what you changed and why.
