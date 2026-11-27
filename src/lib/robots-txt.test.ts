import { describe, it, expect } from "vitest";
import fs from "node:fs";
import path from "node:path";

/**
 * A crawler obeys only the most specific robots.txt group that names it, so every
 * group (including the named AI crawlers) must carry the private-path Disallows.
 */
describe("public/robots.txt", () => {
  const txt = fs.readFileSync(path.resolve(__dirname, "../../public/robots.txt"), "utf8");
  const groups = txt.split(/\n\s*\n/).map((g) => g.split("\n").map((l) => l.trim()).filter((l) => l && !l.startsWith("#")));
  const ruleGroups = groups.filter((g) => g.some((l) => /^user-agent:/i.test(l)));

  it("has at least the * group and the AI crawler group", () => {
    expect(ruleGroups.length).toBeGreaterThanOrEqual(2);
  });
  it("every user-agent group disallows api, admin and reset-password", () => {
    for (const g of ruleGroups) {
      const dis = g.filter((l) => /^disallow:/i.test(l)).map((l) => l.split(":")[1].trim());
      expect(dis).toEqual(expect.arrayContaining(["/api/", "/muse/admin", "/muse/reset-password"]));
    }
  });
  it("declares the canonical sitemap", () => {
    expect(txt).toContain("Sitemap: https://muse.wyzdesign.com/sitemap.xml");
  });
});
