# Development

## Prerequisites

| Tool                                             | Why                                                                                                     |
| ------------------------------------------------ | ------------------------------------------------------------------------------------------------------- |
| Node 26 and [Vite+](https://viteplus.dev) (`vp`) | Runtime and toolchain; provisions Node and pnpm                                                         |
| [uv](https://docs.astral.sh/uv/)                 | Python data pipeline and its tools (Ruff, ty, pyrefly, pytest)                                          |
| [prek](https://github.com/j178/prek)             | Git hooks (run through `uv tool run`)                                                                   |
| typos, lychee, gitleaks                          | Spelling, links and secret scanning                                                                     |
| Docker                                           | Pinned actionlint, gitleaks and Playwright images                                                       |

Run `make install` once, then `make hooks-install`.

## Make targets

Run `make` for the full list with descriptions.

| Group       | Targets                                                                                                                                                                                                                |
| ----------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| App         | `start`, `serve`, `open`, `dev`, `build`, `build-pages`, `social-card`                                                                                                                                                 |
| Quality     | `qa`, `qa-js`, `qa-python`, `lint`, `lint-python`, `typecheck`, `typecheck-python`, `typecoverage-python`, `fallow`, `css-quality`, `file-naming`, `lint-markdown`, `lint-toml`, `lint-yaml`, `spell-check`, `link-check`, `format`, `fix`, `ci` |
| Tests       | `test`, `test-unit`, `test-watch`, `test-scripts`, `test-e2e`, `lighthouse`                                                                                                                                            |
| Security    | `security`, `secret-scan`, `secret-scan-ci`, `workflow-lint`, `workflow-audit`, `audit-js`, `audit-python`                                                                                                             |
| Hooks       | `hooks-install`, `hooks`, `hooks-push`, `hooks-update`                                                                                                                                                                 |
| Data        | `data`, `data-refresh`                                                                                                                                                                                                 |
| Maintenance | `install`, `outdated`, `update`, `doctor`, `clean`, `distclean`                                                                                                                                                        |

| Port | Server                                                            |
| ---- | ----------------------------------------------------------------- |
| 5178 | `make dev` (hot reload)                                           |
| 5179 | `make start` / `make serve` (production build)                    |
| 5189 | Lighthouse CI (`make lighthouse`, Pages build)                    |
| 5199 | End-to-end tests and screenshots (fresh browser storage per test) |

## Quality gates

The bar matches the [indrapatil.com](https://www.indrapatil.com/) website's: every rule on,
with narrow exceptions explained next to their configuration.

| Gate                 | Tool and policy                                                                                        | Make target                               |
| -------------------- | ------------------------------------------------------------------------------------------------------ | ----------------------------------------- |
| File naming          | ls-lint: kebab-case, PascalCase components, camelCase modules, snake_case Python                       | `file-naming`                             |
| Formatting           | Oxfmt (80 columns, sorted imports); Ruff format; Tombi (TOML)                                          | `lint`, `lint-python`, `lint-toml`        |
| TypeScript lint      | Oxlint, type-aware, **every category as errors**, 12 plugins, complexity ≤ 5, warnings fail            | `lint`                                    |
| Types                | TypeScript 7 with the strictest options (`exactOptionalPropertyTypes`, `noUncheckedIndexedAccess`, …)  | `typecheck`                               |
| Boundaries           | Zod schemas validate the catalogue, store inputs, IndexedDB documents, backup files and `localStorage` | —                                         |
| Unit tests           | Vitest, shuffled order, coverage floors that only rise                                                 | `test-unit`                               |
| Dead code and health | fallow: unused files, exports, props, and dependencies, duplication, security, cyclomatic and cognitive ≤ 5, CRAP ≤ 21, unit ≤ 60 lines, file ≤ 500 lines, health score ≥ 90 | `fallow`                                  |
| CSS                  | Stylelint with every [Project Wallace](https://github.com/projectwallace/stylelint-plugin) rule; see [CSS limits](#css-limits) | `css-quality`                             |
| Python lint          | Ruff `ALL` with preview, mccabe ≤ 5, lazy absolute imports required, no magic values of any type, Pylint size limits at the measured maxima | `lint-python`                             |
| Python types         | ty with every rule; pyrefly 100% type coverage; `uv check --script` for `hextools/sticker.py`          | `typecheck-python`, `typecoverage-python` |
| Python tests         | pytest strict mode, warnings as errors                                                                 | `test-scripts`                            |
| End to end           | Playwright on desktop and mobile, axe WCAG 2.2 AA audit of every screen                                | `test-e2e`                                |
| Lighthouse           | See [Lighthouse](#lighthouse): five mobile runs, median ≥ 90 performance, 100 in every other category  | `lighthouse`                              |
| Markdown             | rumdl                                                                                                  | `lint-markdown`                           |
| TOML                 | Tombi format and lint, warnings fail                                                                   | `lint-toml`                               |
| YAML                 | ryl, including Markdown front matter; flow sequences and mappings such as `[main]` are forbidden       | `lint-yaml`                               |
| Spelling             | typos, British English                                                                                 | `spell-check`                             |
| Links                | lychee                                                                                                 | `link-check`                              |
| Secrets              | gitleaks over the whole history                                                                        | `secret-scan`                             |
| Workflows            | actionlint (syntax and shell), zizmor (security)                                                       | `workflow-lint`, `workflow-audit`         |
| Dependencies         | pnpm audit, uv audit                                                                                   | `audit-js`, `audit-python`                |

`make ci` runs everything the pull-request workflows run except end-to-end
tests, Lighthouse, and security, which have their own targets.

### CSS limits

`make css-quality` lints `src/**/*.css` with Stylelint and
[`stylelint.config.mjs`](../stylelint.config.mjs), which turns on every rule of
the Project Wallace plugin and fails on warnings. It lints the source
stylesheet rather than the built bundle because `make qa` runs before the
build, and the source has no hashed file names or generated utilities, so the
limits are deterministic. The `css-quality` task name is the one the shared
Frontend QA workflow calls.

Each limit is the value the stylesheet has today, so any growth fails. Lower a
limit when the CSS shrinks; raise one only with a reason. A few rules are
different:

| Rule                                                             | Setting                                                                                              |
| ---------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------- |
| Kinds the stylesheet does not use (gradient count, z-index, ...) | 1, the smallest value the plugin accepts                                                             |
| `max-average-*` rules                                            | Rounded up to a whole number, the only values the plugin accepts                                     |
| Ratios and average specificity                                   | Rounded to four decimal places, in the direction that still passes                                   |
| `no-unused-custom-properties`                                    | Off: `@theme` tokens are used by Tailwind utilities in the TSX files, which the stylesheet cannot see |
| `no-duplicate-custom-properties`                                 | Off: the `.dark` block redeclares every colour token on purpose                                      |

### Lighthouse

`make lighthouse` builds the app for the GitHub Pages base path
(`/fuehrerscheintest/`), serves that build with `vp preview` on port 5189, and
runs [Lighthouse CI](https://github.com/GoogleChrome/lighthouse-ci)
(`@lhci/cli` 0.18.0) against the app five times
with Lighthouse's default mobile throttling. The `lighthouse`
workflow runs on every pull request and manual dispatch via the reusable
`lighthouse.yaml` workflow, auditing only the
main app page. Its build uses `vp build --logLevel warn` to retain warnings
and errors while keeping routine build output out of the audit log. Assertions in `.lighthouserc.json` apply to each metric's
median, and each one fails the build:

| Assertion                                                   | Threshold |
| ----------------------------------------------------------- | --------- |
| Performance                                                 | ≥ 90      |
| Accessibility, best practices, SEO, and agentic browsing    | 100       |
| Largest Contentful Paint                                    | ≤ 4 s     |
| Cumulative Layout Shift                                     | ≤ 0.1     |
| Total Blocking Time                                         | ≤ 200 ms  |

If a score drops, fix the page rather than the threshold. Native assertion
logs show actual values, limits, and samples in colour. HTML and JSON reports
are retained as `lighthouse-reports` artefacts for 14 days, including after
failures. Dependencies and the exact Node/Vite+ toolchain are cached;
measurements always run afresh. No status token or public report storage is
needed.

## Git workflow

![A feature branch passes prek hooks, a pull request, and hosted checks before squash merging into main and deploying to Pages.](images/git-workflow.webp)

| Hook stage | Runs                                                      |
| ---------- | --------------------------------------------------------- |
| pre-commit | Ruff, rumdl, Tombi, ryl, typos, ls-lint, Oxfmt + Oxlint, file hygiene |
| pre-push   | TypeScript types; Ruff, ty and pyrefly; unit tests        |
| commit-msg | Conventional Commits (strict)                             |

| Rule                          | Detail                                                                                                                                                                         |
| ----------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| Commit messages and PR titles | Conventional Commits (`feat`, `fix`, `docs`, `refactor`, `test`, `build`, `ci`, `chore`, …)                                                                                    |
| `main`                        | `Protect main` ruleset: pull requests, squash merges only, review threads resolved, every pull-request check required (no up-to-date branch needed), no deletion or force-push |
| Workflows                     | Pull requests, with manual dispatch for `lighthouse`; `Pages` deploys `main` to GitHub Pages; actions pinned to full commit SHAs; least-privilege tokens; no persisted credentials |
| Merge settings                | Squash only, auto-merge allowed, branches deleted after merge; pull requests from collaborators only                                                                           |

## Versions

Each version has one source of truth.

| Tool                                | Declared in                                                                                                                 |
| ----------------------------------- | --------------------------------------------------------------------------------------------------------------------------- |
| Node                                | `.node-version` (and a compatible `engines` in `package.json`)                                                              |
| pnpm                                | `devEngines.packageManager` in `package.json`                                                                               |
| Vite+                               | `catalog` in `pnpm-workspace.yaml`                                                                                          |
| Python and its tools                | `scripts/pyproject.toml`, locked in `scripts/uv.lock`                                                                       |
| prek                                | `PREK_VERSION` in `makefiles/hooks.mk`, `minimum_prek_version` in `prek.toml`, `prek-action`'s `latest-known` version in CI |
| rumdl, Tombi, ryl, zizmor, actionlint, gitleaks | `makefiles/quality.mk`, `makefiles/security.mk`; Tombi and ryl also in `prek.toml`                                          |
| Lighthouse CI (`@lhci/cli`)         | `lighthouse` task in `vite.config.ts`                                                                                       |
| GitHub Actions                      | Commit SHA plus `# vX.Y.Z` comment in each workflow                                                                         |

The [`update-deps` prompt](../.github/prompts/update-deps.md) walks through
upgrading all of them.

## Agent tooling

| Kind        | Files                                                                                                                                                                                                                                  |
| ----------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Conventions | [AGENTS.md](../AGENTS.md)                                                                                                                                                                                                              |
| Skills      | [`agent-browser`](../.agents/skills/agent-browser/SKILL.md), [`frontend-pr-screenshot`](../.agents/skills/frontend-pr-screenshot/SKILL.md)                                                                                             |
| Prompts     | [`address-issues`](../.github/prompts/address-issues.md), [`address-review`](../.github/prompts/address-review.md), [`update-deps`](../.github/prompts/update-deps.md), [`simplify-codebase`](../.github/prompts/simplify-codebase.md) |

## Design

The interface follows [DESIGN.md](../DESIGN.md), which extends the
design of [indrapatil.com](https://www.indrapatil.com/):
warm paper background, Fraunces headings, Hanken Grotesk text, one teal accent
for interaction, flat surfaces without shadows, in light and dark modes.

## Publishing

`.github/workflows/pages.yml` deploys every push to `main` (or a manual run) to
GitHub Pages: it builds with `make build-pages`, which sets `PAGES_BASE` to
`/<repository>/`, and deploys `dist/` with the official Pages actions. The
account's custom domain serves it at
<https://www.indrapatil.com/fuehrerscheintest/>. `index.html` loads the same
Google Analytics tag as the rest of that site, except on `localhost` and
`127.0.0.1`, so local runs and tests send nothing. Pages uses
**Source: GitHub Actions** with **Enforce HTTPS** on.

To check a Pages build locally:

```sh
make build-pages
PAGES_BASE=/fuehrerscheintest/ vp preview   # http://localhost:5179/fuehrerscheintest/
```

## Search, AI and social sharing

The app renders in the browser, so everything crawlers, AI assistants and
social networks read is static and lives in `index.html` and `public/`.
`tests/e2e/seo.spec.ts` checks it.

| What                                                                          | Where                                                                                                  |
| ----------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------ |
| Title, description, canonical URL, `robots`, `format-detection`               | `index.html` head                                                                                      |
| Open Graph and Twitter card (`summary_large_image`)                           | `index.html` head, image `public/social-card.png` (1200 × 630)                                         |
| `WebApplication` and `BreadcrumbList` structured data (JSON-LD)               | `index.html` head                                                                                      |
| Summary for readers and crawlers without JavaScript                           | `<noscript>` in `index.html`                                                                           |
| [llms.txt](https://llmstxt.org/) for AI assistants                            | `public/llms.txt`, linked with `rel="describedby"`                                                     |
| Sitemap                                                                       | `public/sitemap.xml`, one URL: views are hash routes                                                   |
| Web app manifest and icons                                                    | `public/site.webmanifest`, `public/icon-*.png`, `public/apple-touch-icon.png`                          |
| Not-found page (`noindex`, links back to the app, `llms.txt` and the sitemap) | `404.html`, a second Vite entry with the app's stylesheet, which GitHub Pages serves with a 404 status |

`make social-card` renders the card and the icons from
`scripts/social-card.mjs` with Playwright's Chromium; rerun it and commit the
images after changing their copy, the favicon, the hex sticker or the design
tokens. Keep the head, the `<noscript>` summary and `llms.txt` in step with
the README's feature list.
Absolute URLs in the head point at <https://www.indrapatil.com/fuehrerscheintest/>;
Vite prefixes root-relative links with the base path. `public/` is copied
verbatim, so the manifest uses relative URLs; `404.html` links to the app by
its absolute URL, since it answers for any path. The
structured data follows indrapatil.com's: the author is its `#person` node and
the page has no `dateModified`.

Crawlers read `robots.txt` only at the domain root, which
[indrapatil.com](https://www.indrapatil.com/)
publishes, so this app ships none.
