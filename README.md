<picture>
  <source media="(prefers-color-scheme: dark)" srcset=".github/assets/logo/logo-dark.png">
  <img src=".github/assets/logo/logo-light.png" width="128" height="128" alt="Computer MCP">
</picture>

# Computer MCP product website

This repository owns the static product website published at
[computer-mcp.github.io](https://computer-mcp.github.io/): the homepage and the
[setup guide](https://computer-mcp.github.io/guide/). Product code, architecture, operator
documentation, issues, and releases live in the
[main Computer MCP repository](https://github.com/computer-mcp/computer-mcp).

The site is intentionally independent from the Swift repository. It has its own static build,
accessibility checks, browser-behavior tests, link validation, and GitHub Pages deployment. It does
not use a custom domain.

## Local development

Use Node.js 22 or newer, Python 3.11 or newer, and an authenticated GitHub CLI. Set `GH_TOKEN` or
run `gh auth login` before starting the development server or building the site.

```sh
npm ci
npm run dev
```

Run every repository gate:

```sh
npm run test:install
npm run check
```

`npm run check` validates the release record, checks formatting and HTML, builds the site, validates
links and runs the Python, Node.js and browser tests.

The production build is written to `dist/`. GitHub Pages deploys only that artifact from the
official repository's `master` branch after release reconciliation and validation.

Link validation retries transient HTTP errors with bounded concurrency. When an official GitHub
repository, file, directory, release or security-policy link returns a server error, it verifies the
corresponding public target through the GitHub API. Client errors, missing targets and API failures
still fail validation. `GH_TOKEN` or `GITHUB_TOKEN` can provide API authentication; the token is
sent only to the GitHub API. Workflows use their repository token for read-only API requests.
Content verification covers `main`, `master` and full commit hashes; other content refs retain HTTP
validation.

`public/release.json` binds the deployed site to the product's delivered commit and release tag.
When no stable release has been published, its `version`, `source_commit`, `release_tag` and
`release_url` are all `null`. The build renders bilingual pre-release messaging and links to the
product’s GitHub Releases page, including when JavaScript is disabled. A delivered record links to
its exact release. The private website package version describes this build project, not the product
version. Pages reconciles the latest public stable product release hourly, on master pushes and on
manual dispatch. The importer verifies the official repository, public release, tag commit and
GitHub asset digest; it refuses version regressions and changed identities for an existing version.
The Computer MCP Updater App creates a signed proposal when the record changes. Required CI
authorizes its automatic merge, and Pages deploys current canonical master. Import, merge or
deployment failure preserves the published site.

Manual import is available through `npm run release:update -- latest` or an explicit `vX.Y.Z` tag.
`npm run release:check` checks the local record without changing it.
`npm run release:verify-public -- latest` compares it with the official public asset. Historical
releases without a delivery-record asset retain their existing record until the next product
delivery. A successful complete release listing establishes the unpublished state; API failures do
not. A delivered record cannot revert to unpublished through synchronization. Tests read the record
rather than maintain another product-version constant.

The build reads the
[organization profile catalog](https://github.com/computer-mcp/.github/blob/master/profile/catalog.json)
and renders repository links in catalog order. It includes listed repositories that GitHub currently
reports as public, excluding the organization profile repository. CI and Pages read the same source
with their read-only job tokens. A failed catalog request fails the build so Pages preserves the
previous deployment.

## Content boundaries

- Keep claims aligned with behavior demonstrated in the main repository.
- Label advanced Codex orchestration as experimental.
- Present official Codex Remote as the preferred first-party choice for ordinary remote Codex
  control.
- Do not add testimonials, customer logos, usage statistics, or compatibility claims without
  verifiable evidence.
- Keep the security model explicit: gateway policy decides whether a capability is available;
  consent decides whether an allowed higher-risk action may proceed now.

See [CONTRIBUTING.md](CONTRIBUTING.md) before opening a change.

## Brand and copy

The organization [DESIGN.md](https://github.com/computer-mcp/.github/blob/master/DESIGN.md) owns
tokens, typography, the mark and the plane compositions; `src/styles.css` implements them for the
web.
[Product Identity](https://github.com/computer-mcp/computer-mcp/blob/master/Documentation/Architecture/ProductIdentity.md)
owns positioning and the tagline “Wherever you chat, your computer is there.”
(「聊天在哪，你的电脑就在哪。」). Main-repository documentation owns capability, permission and
connection facts; website copy follows it. The comparison section carries the date its external
facts were verified and their sources.

Pages are written in Chinese. English text lives in `data-en`, `data-en-href` and `data-en-content`
attributes; the language toggle remembers the choice, and `?lang=en` or `?lang=zh-CN` selects one
directly.

`public/brand/` and `.github/brand/brand.lock.json` are imports from the organization repository.
Update them from an organization checkout with `python3 Brand/brand.py sync <website-checkout>` and
commit the result. CI verifies the lock with the organization's shared brand check.

Text uses the visitor's system fonts: SF Pro, SF Mono and PingFang SC on Apple devices. The site
bundles no font files.

## License

Computer MCP-owned website code and content use the
[Functional Source License 1.1, Apache 2.0 Future License](LICENSE) (FSL-1.1-ALv2).
