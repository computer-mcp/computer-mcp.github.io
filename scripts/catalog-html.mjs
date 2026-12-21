import { execFileSync } from "node:child_process";

const organization = "computer-mcp";

function api(...args) {
  return JSON.parse(execFileSync("gh", ["api", ...args], { encoding: "utf8", timeout: 30_000 }));
}

export function loadRepositoryLinks(request = api) {
  const catalog = request(
    `repos/${organization}/.github/contents/profile/catalog.json?ref=master`,
    "--header",
    "Accept: application/vnd.github.raw+json",
  );
  const pages = request(
    `orgs/${organization}/repos?type=public&per_page=100`,
    "--paginate",
    "--slurp",
  );
  if (
    catalog?.organization?.login !== organization ||
    !Array.isArray(catalog.groups) ||
    catalog.groups.some((group) => !Array.isArray(group?.repositories)) ||
    !Array.isArray(pages) ||
    pages.length === 0 ||
    pages.some((page) => !Array.isArray(page))
  ) {
    throw new Error("Invalid organization catalog or public repository listing");
  }

  const publicNames = new Set(
    pages
      .flat()
      .filter((repository) => repository.private === false)
      .map((repository) => repository.name),
  );
  const names = catalog.groups.flatMap((group) =>
    group.repositories.map((repository) => repository?.name),
  );
  if (
    names.some(
      (name) => typeof name !== "string" || !/^[\w.-]+$/.test(name) || /^\.{1,2}$/.test(name),
    )
  ) {
    throw new Error("Invalid repository name in the organization catalog");
  }
  return [...new Set(names)]
    .filter((name) => name !== ".github" && publicNames.has(name))
    .map((name) => `<li><a href="https://github.com/${organization}/${name}">${name}</a></li>`)
    .join("\n");
}
