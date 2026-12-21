import AxeBuilder from "@axe-core/playwright";
import { expect, test } from "@playwright/test";
import { existsSync, readFileSync } from "node:fs";
import { validateRecord } from "../scripts/release.mjs";

const release = validateRecord(JSON.parse(readFileSync("public/release.json")));
const releasesPage = `${release.main_repository}/releases`;

test("presents the product and its primary actions in both languages", async ({ page }) => {
  await page.goto("/");
  await expect(page).toHaveTitle(/Computer MCP/);
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("聊天在哪，你的电脑就在哪。");
  if (release.version === null) {
    await expect(page.locator(".hero").getByRole("link", { name: "即将发布" })).toHaveAttribute(
      "href",
      releasesPage,
    );
    await expect(page.locator(".hero").getByRole("link", { name: "下载 Mac 版" })).toHaveCount(0);
  } else {
    await expect(page.locator(".hero").getByRole("link", { name: "下载 Mac 版" })).toHaveAttribute(
      "href",
      release.release_url,
    );
  }
  await page.getByRole("button", { name: "Switch to English" }).click();
  await expect(page.locator("html")).toHaveAttribute("lang", "en");
  await expect(page.getByRole("heading", { level: 1 })).toHaveText(
    "Wherever you chat, your computer is there.",
  );
  await expect(page).toHaveTitle("Computer MCP — Wherever you chat, your computer is there.");
  const hero = page.locator(".hero");
  if (release.version === null) {
    await expect(hero.getByRole("link", { name: "Release coming soon" })).toHaveAttribute(
      "href",
      releasesPage,
    );
    await expect(hero.getByRole("link", { name: "Download for Mac" })).toHaveCount(0);
  } else {
    await expect(hero.getByRole("link", { name: "Download for Mac" })).toHaveAttribute(
      "href",
      release.release_url,
    );
  }
  await expect(hero.getByRole("link", { name: "Setup guide" })).toHaveAttribute("href", "/guide/");
});

test.describe("organization repository links", () => {
  test.use({ javaScriptEnabled: false });
  test("renders the catalog in HTML", async ({ page }) => {
    await page.goto("/");
    const links = await page
      .locator("#repositories li a")
      .evaluateAll((anchors) =>
        anchors.map((anchor) => ({ name: anchor.textContent, href: anchor.getAttribute("href") })),
      );
    expect(links.length).toBeGreaterThan(0);
    expect(new Set(links.map(({ name }) => name)).size).toBe(links.length);
    for (const { name, href } of links) {
      expect(href).toBe(`https://github.com/computer-mcp/${name}`);
    }
  });
});

test("keeps the chosen language across pages", async ({ page }) => {
  await page.goto("/");
  await page.getByRole("button", { name: "Switch to English" }).click();
  await page.goto("/guide/");
  await expect(page.locator("html")).toHaveAttribute("lang", "en");
  await expect(page.getByRole("heading", { level: 1 })).toHaveText(
    "From install to your first tool call.",
  );
  await expect(page.getByRole("link", { name: "Full ChatGPT steps" })).toHaveAttribute(
    "href",
    /ChatGPTWebRunbook\.md$/,
  );
  await page.getByRole("button", { name: "切换为中文" }).click();
  await expect(page.locator("html")).toHaveAttribute("lang", "zh-CN");
  await expect(page.getByRole("link", { name: "ChatGPT 完整步骤" })).toHaveAttribute(
    "href",
    /zh-CN\/ChatGPT\.md$/,
  );
  await page.goto("/?lang=en");
  await expect(page.getByRole("heading", { level: 1 })).toHaveText(
    "Wherever you chat, your computer is there.",
  );
  await page.locator(".hero").getByRole("link", { name: "Setup guide" }).click();
  await expect(page.locator("html")).toHaveAttribute("lang", "en");
});

test("ships complete metadata and the GitHub Pages root contract", async ({ page, request }) => {
  await page.goto("/");

  await expect(page.locator('meta[name="description"]')).toHaveAttribute("content", /worktree/);
  await expect(page.locator('link[rel="canonical"]')).toHaveAttribute(
    "href",
    "https://computer-mcp.github.io/",
  );
  await expect(page.locator('meta[property="og:image"]')).toHaveAttribute(
    "content",
    "https://computer-mcp.github.io/brand/social-en.png",
  );
  for (const path of [
    "/brand/social-en.png",
    "/brand/icon.svg",
    "/brand/favicon.svg",
    "/brand/favicon-32.png",
    "/brand/apple-touch-icon.png",
    "/site.webmanifest",
    "/guide/",
  ]) {
    expect((await request.get(path)).status(), path).toBe(200);
  }
  const releaseResponse = await request.get("/release.json");
  expect(releaseResponse.status()).toBe(200);
  const record = validateRecord(await releaseResponse.json());
  expect(record).toEqual(JSON.parse(readFileSync("public/release.json")));
  expect(existsSync("public/CNAME"), "A custom-domain CNAME must not be present.").toBe(false);
});

test("explains permissions, the execution mode and their boundaries", async ({ page }) => {
  await page.goto("/");
  const permissions = page.locator("#permissions");
  const sandbox = page.locator("#sandbox");
  await expect(permissions).toContainText("仅这一次");
  await expect(permissions).toContainText("Host 会按新设置检查后续工具调用");
  await expect(sandbox.locator(".boundary")).toContainText("读不到");
  await expect(sandbox.getByRole("heading", { name: "完全访问", exact: true })).toBeVisible();
  await expect(sandbox).toContainText("不包括完全磁盘访问");
  await page.getByRole("button", { name: "Switch to English" }).click();
  await expect(permissions).toContainText("Only This Time");
  await expect(permissions).toContainText("checks new tool calls against the updated permissions");
  await expect(permissions).toContainText(
    "Full access programs can read files your macOS account can read",
  );
  await expect(sandbox.getByRole("heading", { name: "Full access", exact: true })).toBeVisible();
  await expect(sandbox).toContainText("it does not include Full Disk Access");
  await expect(sandbox).toContainText("the host's egress proxy");
  for (const level of ["None", "Trusted", "Full", "Custom"]) {
    await expect(sandbox.locator(".segmented li", { hasText: level })).toHaveCount(1);
  }
  await page.getByText("What does the sandbox confine?", { exact: true }).click();
  await expect(page.getByText(/outside any sandbox/)).toBeVisible();
  await page.getByText("Does it change my Codex settings?", { exact: true }).click();
  const codex = page.locator(".codex-contract");
  await expect(codex).toContainText("The plugin runs Codex through swift-codex");
  await expect(codex).toContainText(
    "Codex keeps its own configuration, provider, MCP, Skills, hooks, authentication and approvals",
  );
  await expect(codex).toContainText("run in their own worktrees within the plugin's permissions");
});

test("dates and sources the product comparison", async ({ page }) => {
  await page.goto("/");
  const comparison = page.locator("#comparison");
  await expect(comparison.locator("tbody tr")).toHaveCount(6);
  await expect(comparison.locator('time[datetime="2026-10-01"]')).toBeVisible();
  for (const href of [
    "https://learn.chatgpt.com/docs/dots/computers-and-apps",
    "https://openai.com/index/introducing-dots/",
    "https://learn.chatgpt.com/docs/remote",
    "https://learn.chatgpt.com/docs/remote-connections",
  ]) {
    await expect(comparison.locator(`a[href="${href}"]`)).toHaveCount(1);
  }
  await expect(comparison).toContainText("不代表免费或不限量");
});

for (const path of ["/", "/guide/"]) {
  test.describe(`release availability on ${path}`, () => {
    test.use({ javaScriptEnabled: false });
    test("renders without JavaScript", async ({ page }) => {
      await page.goto(path);
      if (release.version === null) {
        const install = page
          .locator(path === "/" ? "#get-started .steps > li" : "#install")
          .filter({ hasText: "正在进行发布前开发" });
        await expect(install.getByRole("link", { name: "即将发布" })).toHaveAttribute(
          "href",
          releasesPage,
        );
        await expect(page.getByText(/SHA256SUMS|brew install --cask/)).toHaveCount(0);
        await expect(
          page.locator(
            'a[href*="/releases/latest"], a[href*="/releases/tag/"], a[href*="/releases/download/"]',
          ),
        ).toHaveCount(0);
      } else {
        const releaseLink = page.locator(path === "/" ? ".hero" : "#install").getByRole("link", {
          name: path === "/" ? "下载 Mac 版" : "最新版本",
        });
        await expect(releaseLink).toBeVisible();
        await expect(releaseLink).toHaveAttribute("href", release.release_url);
      }
    });
  });

  test(`keeps every local navigation target on ${path} resolvable`, async ({ page }) => {
    await page.goto(path);
    const anchors = await page
      .locator('a[href^="#"]')
      .evaluateAll((links) => links.map((link) => link.getAttribute("href")));
    for (const href of anchors) {
      expect(await page.locator(href).count(), `Missing anchor target ${href}`).toBe(1);
    }
    for (const href of await page
      .locator('a[href^="/"]')
      .evaluateAll((links) => links.map((link) => link.getAttribute("href")))) {
      const [target, anchor] = href.split("#");
      const response = await page.request.get(target);
      expect(response.status(), href).toBe(200);
      if (anchor) expect(await response.text(), href).toContain(`id="${anchor}"`);
    }
  });

  for (const colorScheme of ["light", "dark"]) {
    test(`has no automated accessibility violations on ${path} in ${colorScheme} mode`, async ({
      page,
    }) => {
      await page.emulateMedia({ colorScheme, reducedMotion: "reduce" });
      await page.goto(path);
      const results = await new AxeBuilder({ page }).analyze();
      const violations = results.violations.flatMap((violation) =>
        violation.nodes.map(
          (node) =>
            `${violation.id}: ${node.target.join(" ")} — ${node.failureSummary?.replaceAll("\n", " ")}`,
        ),
      );
      expect(violations).toEqual([]);
    });
  }
}

test("supports keyboard navigation and command copy", async ({ context, page, browserName }) => {
  test.skip(browserName !== "chromium", "Clipboard behavior is validated in Chromium.");
  await context.grantPermissions(["clipboard-read", "clipboard-write"], {
    origin: "http://127.0.0.1:4173",
  });
  await page.goto("/");
  await page.keyboard.press("Tab");
  await expect(page.getByRole("link", { name: "跳到正文" })).toBeFocused();
  await page.getByRole("button", { name: "Switch to English" }).click();

  const copy = page.getByRole("button", { name: /project.list/ });
  await copy.scrollIntoViewIfNeeded();
  await copy.click();
  await expect(copy).toHaveText("Copied");
  await expect(page.getByRole("status")).toHaveText("Copied");
  expect(await page.evaluate(() => navigator.clipboard.readText())).toBe("project.list");
});

test("selects the command when clipboard access is unavailable", async ({ page }) => {
  await page.addInitScript(() => {
    Object.defineProperty(navigator, "clipboard", {
      configurable: true,
      value: {
        writeText: async () => {
          throw new DOMException("Clipboard access denied", "NotAllowedError");
        },
      },
    });
  });
  await page.goto("/");

  const copy = page.getByRole("button", { name: /project.list/ });
  await copy.click();

  await expect(copy).toHaveText("已选中文本");
  await expect(page.getByRole("status")).toHaveText("剪贴板不可用，已选中命令。");
  await expect(copy).toBeFocused();
  await expect
    .poll(() => page.evaluate(() => window.getSelection()?.toString()))
    .toBe("project.list");
});

test("mobile menu opens, closes with Escape, and does not overflow", async ({ page }, testInfo) => {
  test.skip(
    !testInfo.project.name.startsWith("mobile"),
    "Mobile behavior uses the mobile project.",
  );
  for (const path of ["/", "/guide/"]) {
    await page.goto(path);
    const menuButton = page.getByRole("button", { name: "菜单" });
    await expect(menuButton).toHaveAttribute("aria-expanded", "false");
    await menuButton.click();
    await expect(menuButton).toHaveAttribute("aria-expanded", "true");
    await expect(page.getByRole("navigation", { name: "Primary navigation" })).toBeVisible();
    await page.keyboard.press("Escape");
    await expect(menuButton).toHaveAttribute("aria-expanded", "false");
    await expect(menuButton).toBeFocused();

    const widths = await page.evaluate(() => ({
      document: document.documentElement.scrollWidth,
      viewport: document.documentElement.clientWidth,
    }));
    expect(widths.document, path).toBeLessThanOrEqual(widths.viewport);
  }
});
