import assert from "node:assert/strict";
import test from "node:test";
import { loadRepositoryLinks } from "./catalog-html.mjs";

test("renders catalog order across public repository pages", () => {
  const catalog = {
    organization: { login: "computer-mcp" },
    groups: [
      {
        repositories: [".github", "second", "retired", "private", "first", "second"].map(
          (name) => ({ name }),
        ),
      },
    ],
  };
  const pages = [
    ["first", "uncataloged"].map((name) => ({ name, private: false })),
    [
      { name: ".github", private: false },
      { name: "second", private: false },
      { name: "private", private: true },
    ],
  ];
  assert.equal(
    loadRepositoryLinks((path) =>
      path.includes("/contents/profile/catalog.json") ? catalog : pages,
    ),
    '<li><a href="https://github.com/computer-mcp/second">second</a></li>\n' +
      '<li><a href="https://github.com/computer-mcp/first">first</a></li>',
  );
});

test("fails the build on a malformed catalog or incomplete listing", () => {
  const catalog = {
    organization: { login: "computer-mcp" },
    groups: [{ repositories: [{ name: '"><script>' }] }],
  };
  assert.throws(() => loadRepositoryLinks(() => catalog), /Invalid organization catalog/);
  assert.throws(
    () => loadRepositoryLinks((path) => (path.includes("/contents/") ? catalog : [[]])),
    /Invalid repository name/,
  );
});
