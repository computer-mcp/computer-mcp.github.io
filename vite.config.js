import { defineConfig } from "vite";
import { readFileSync } from "node:fs";
import { loadRepositoryLinks } from "./scripts/catalog-html.mjs";
import { renderReleaseLinks } from "./scripts/release-html.mjs";

let repositoryLinks;

export default defineConfig({
  base: "/",
  plugins: [
    {
      name: "site-metadata",
      transformIndexHtml: {
        order: "pre",
        handler(html) {
          const record = JSON.parse(
            readFileSync(new URL("./public/release.json", import.meta.url)),
          );
          if (html.includes("<!-- organization repositories -->")) {
            repositoryLinks ??= loadRepositoryLinks();
            html = html.replace("<!-- organization repositories -->", repositoryLinks);
          }
          return renderReleaseLinks(html, record);
        },
      },
    },
  ],
  build: {
    outDir: "dist",
    emptyOutDir: true,
    sourcemap: true,
    rollupOptions: {
      input: {
        main: "index.html",
        guide: "guide/index.html",
      },
    },
  },
});
