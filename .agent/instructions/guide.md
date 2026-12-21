---
description: Route Computer MCP website changes to their product, design and catalog owners, and keep pages bilingual and generated data generated.
---
# computer-mcp.github.io Agent Guide

## Task Route

- For local development, release metadata and the organization catalog, read `README.md`.
  `CONTRIBUTING.md` owns the contribution gate.
- For visual work, read the organization
  [DESIGN.md](https://github.com/computer-mcp/.github/blob/master/DESIGN.md).
- For positioning and the tagline, read the main repository's
  [ProductIdentity](https://github.com/computer-mcp/computer-mcp/blob/master/Documentation/Architecture/ProductIdentity.md).
- For capability, permission and connection facts, read the main repository's `Documentation/`
  before changing page copy.

## Repository Guardrails

- `src/styles.css` implements the organization DESIGN.md tokens. Change a color, typeface, radius or
  plane rule in DESIGN.md first.
- `public/brand/` and `.github/brand/brand.lock.json` are organization imports; change them only
  through a delivery from the organization repository, never by hand. The lock also requires the tagline in both
  languages, the social image and the favicon in `index.html`.
- Text uses the system font stacks; do not bundle web fonts.
- Chinese is the default page text. Every visible string, link target and metadata value that
  differs by language carries its English counterpart in `data-en`, `data-en-href` or
  `data-en-content`.
- Generate `public/release.json` with `scripts/release.mjs` using the commands in `README.md`. The
  organization profile owns the repository catalog rendered at build time.
- Comparison claims about other products carry a verification date and sources; update them
  together.
- Before handoff run `npm run test:install` and `npm run check`, and review the pages in a browser
  at desktop and mobile widths in both color schemes.
