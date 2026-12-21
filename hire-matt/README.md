# Hire Matt

Run the following commands from `hire-matt/` with Node 26.15.1 and npm 12.2.3.

```sh
npm ci
npm start
```

The development site runs at <http://localhost:4200/>. For the complete GitHub Pages build, including the redirect, Markdown, metadata and crawler files, run these commands.

```sh
npm run build
npm run preview
```

Open <http://127.0.0.1:4173/resume/>. The publish directory is `dist/hire-matt/browser/`.

## Refresh my résumé

The checked-in snapshot is enough to build the site. To refresh it, check out `matthewdeanmartin` beside this repository and use Python 3.11 or later.

```sh
npm run sync
```

Alternatively, run `python scripts/sync.py /path/to/matthewdeanmartin`. Review the resulting diff in `src/data/resume.json` and the downloads in `public/` together.

The Generic Techie Word document supplies the dates, job titles, bullets, education and projects. The script copies the matching PDF and Word documents. It imports only selected profiles and technology names from the TOML files. The first commits on the three linked branches supply the project years recorded in the script.

The time machine uses whole years. If two jobs overlap in a year, the last job that started is active. Technologies are associated with jobs. The ATS view uses a local keyword list. Its black bars are a visual effect and the underlying text is still available.

## Site data

- Résumé versions and Atom feed — [CHANGELOG.md](../CHANGELOG.md)
- AI credits and humans.txt — [data/credits.toml](../data/credits.toml)
- Colophon, static pages and feed generation — [scripts/publication.mjs](scripts/publication.mjs)
- Local checks from the repository root — `make check`
- Changelog and credit conventions — [CONTRIBUTING.md](../CONTRIBUTING.md)

## Check a change

```sh
npm exec -- playwright install chromium --only-shell
npm audit --audit-level=high
npm run quality
```

The quality checks run formatting, linting, type checking, Vitest, a production build, Playwright, axe and Lighthouse. Run `npm run format` to apply formatting.

The Pages workflow deploys successful builds of `main`. The sitemap lists the canonical résumé. GitHub Pages serves this project under a subpath. Crawlers that require a host-level robots.txt or llms.txt need a link from the site at the domain root.

After changing action versions, regenerate and verify the lockfile from the repository root with the GitHub CLI.

```sh
gh extension install github/gh-actions-lock --pin v0.4.1
gh actions-lock
gh actions-lock --verify
uvx zizmor==1.33.1 --offline .github/workflows
```
