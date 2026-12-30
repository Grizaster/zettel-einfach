import { describe, expect, it } from "vitest";
import {
  NAV_GROUPS,
  HELP_NAV_ITEM,
  SETTINGS_NAV_ITEM,
  SETTINGS_PAGES,
  isNavItemActive,
  navGroupsForMode,
  type NavItem,
} from "./navigation";

const items = NAV_GROUPS.flatMap((group) => group.items);
const item = (href: string): NavItem => {
  const found = items.find((candidate) => candidate.href === href);
  if (!found) throw new Error(`no navigation entry for ${href}`);
  return found;
};

describe("navGroupsForMode", () => {
  it("keeps Easy to the five main entries in one flat group", () => {
    const groups = navGroupsForMode("easy");

    expect(groups).toHaveLength(1);
    expect(groups[0].label).toBeNull();
    expect(groups[0].items.map((entry) => entry.href)).toEqual([
      "/",
      "/invoices",
      "/customers",
      "/catalog",
      "/expenses",
    ]);
    expect(groups[0].items.map((entry) => entry.label)).toEqual([
      "Übersicht",
      "Rechnungen",
      "Kunden",
      "Katalog",
      "Ausgaben",
    ]);
  });

  it("returns the full navigation for Pro", () => {
    expect(navGroupsForMode("pro")).toEqual(NAV_GROUPS);
  });

  it("lists no href twice in either mode", () => {
    for (const mode of ["easy", "pro"] as const) {
      const hrefs = navGroupsForMode(mode).flatMap((group) => group.items.map((entry) => entry.href));
      expect(new Set(hrefs).size).toBe(hrefs.length);
    }
  });

  it("leaves settings in the footer of both modes", () => {
    for (const mode of ["easy", "pro"] as const) {
      const hrefs = navGroupsForMode(mode).flatMap((group) => group.items.map((entry) => entry.href));
      expect(hrefs).not.toContain(SETTINGS_NAV_ITEM.href);
    }
  });

  it("keeps the plain Easy navigation when called with an empty favorites list", () => {
    expect(navGroupsForMode("easy", [])).toEqual(navGroupsForMode("easy"));
    expect(navGroupsForMode("easy", []).flatMap((group) => group.items.map((entry) => entry.href))).toEqual([
      "/",
      "/invoices",
      "/customers",
      "/catalog",
      "/expenses",
    ]);
  });

  it("puts Easy favorites first and removes them from the flat group", () => {
    const groups = navGroupsForMode("easy", ["/customers", "/invoices"]);

    expect(groups[0].label).toBe("Favoriten");
    expect(groups[0].items.map((entry) => entry.href)).toEqual(["/customers", "/invoices"]);
    expect(groups[1].label).toBeNull();
    expect(groups[1].items.map((entry) => entry.href)).toEqual(["/", "/catalog", "/expenses"]);
    const hrefs = groups.flatMap((group) => group.items.map((entry) => entry.href));
    expect(new Set(hrefs).size).toBe(hrefs.length);
  });

  it("puts Pro favorites first and removes them from their original groups", () => {
    const groups = navGroupsForMode("pro", ["/invoices", "/customers"]);

    expect(groups[0].label).toBe("Favoriten");
    expect(groups[0].items.map((entry) => entry.href)).toEqual(["/invoices", "/customers"]);
    const rest = groups.slice(1).flatMap((group) => group.items.map((entry) => entry.href));
    expect(rest).not.toContain("/invoices");
    expect(rest).not.toContain("/customers");
    const hrefs = groups.flatMap((group) => group.items.map((entry) => entry.href));
    expect(new Set(hrefs).size).toBe(hrefs.length);
    expect(hrefs).toEqual(expect.arrayContaining(NAV_GROUPS.flatMap((group) => group.items.map((entry) => entry.href))));
  });

  it("ignores unknown or stale favorite hrefs", () => {
    const groups = navGroupsForMode("pro", ["/gone", "/invoices", "/gone"]);

    expect(groups[0].label).toBe("Favoriten");
    expect(groups[0].items.map((entry) => entry.href)).toEqual(["/invoices"]);
    expect(navGroupsForMode("easy", ["/gone"])).toEqual(navGroupsForMode("easy"));
  });

  it("never shows Pro-only favorites in Easy", () => {
    const groups = navGroupsForMode("easy", ["/offers", "/invoices"]);

    expect(groups[0].label).toBe("Favoriten");
    expect(groups[0].items.map((entry) => entry.href)).toEqual(["/invoices"]);
    expect(groups.flatMap((group) => group.items.map((entry) => entry.href))).not.toContain("/offers");
  });

  it("describes every navigation entry so it can explain itself", () => {
    for (const entry of [...items, SETTINGS_NAV_ITEM, HELP_NAV_ITEM]) {
      expect(entry.description?.trim(), entry.href).toBeTruthy();
    }
  });
});

describe("isNavItemActive", () => {
  it("keeps the overview active on the root only", () => {
    expect(isNavItemActive(item("/"), "/")).toBe(true);
    expect(isNavItemActive(item("/"), "/invoices")).toBe(false);
  });

  it("matches an entry's own path and its sub-pages, not look-alike prefixes", () => {
    expect(isNavItemActive(item("/invoices"), "/invoices/42/edit")).toBe(true);
    expect(isNavItemActive(item("/invoices"), "/invoices-archive")).toBe(false);
  });

  it("shows the invoice tabs under Rechnungen", () => {
    expect(isNavItemActive(item("/invoices"), "/reminders")).toBe(true);
    expect(isNavItemActive(item("/invoices"), "/reminders/new/7")).toBe(true);
    expect(isNavItemActive(item("/invoices"), "/recurring/3")).toBe(true);
  });

  it("shows the report pages under Auswertungen", () => {
    for (const location of ["/reports", "/reports/ustva", "/export", "/validate"]) {
      expect(isNavItemActive(item("/reports"), location)).toBe(true);
    }
  });

  it("activates exactly one main entry per page", () => {
    for (const location of ["/reminders", "/export", "/time/projects", "/customers/new"]) {
      expect(items.filter((candidate) => isNavItemActive(candidate, location))).toHaveLength(1);
    }
  });

  it("activates settings for every settings page", () => {
    expect(isNavItemActive(SETTINGS_NAV_ITEM, "/settings/data")).toBe(true);
    expect(isNavItemActive(SETTINGS_NAV_ITEM, "/reports")).toBe(false);
    for (const page of SETTINGS_PAGES) {
      expect(isNavItemActive(SETTINGS_NAV_ITEM, page.href)).toBe(true);
    }
  });
});

describe("SETTINGS_PAGES", () => {
  it("lists each page once, below the settings entry", () => {
    const hrefs = SETTINGS_PAGES.map((page) => page.href);
    expect(new Set(hrefs).size).toBe(hrefs.length);
    for (const href of hrefs) expect(href.startsWith(SETTINGS_NAV_ITEM.href + "/")).toBe(true);
  });

  it("starts with the company page, which `/settings` shows", () => {
    expect(SETTINGS_PAGES[0].href).toBe("/settings/company");
  });

  it("keeps the pages that other screens link to", () => {
    const hrefs: string[] = SETTINGS_PAGES.map((page) => page.href);
    expect(hrefs).toEqual(
      expect.arrayContaining([
        "/settings/company",
        "/settings/documents",
        "/settings/appearance",
        "/settings/data",
        "/settings/server",
        "/settings/advanced",
      ]),
    );
  });

  it("keeps the dangerous actions last, after the Zettel Server page", () => {
    const hrefs = SETTINGS_PAGES.map((page) => page.href);
    expect(hrefs.indexOf("/settings/server")).toBeGreaterThan(hrefs.indexOf("/settings/data"));
    expect(hrefs.at(-1)).toBe("/settings/advanced");
  });

  it("puts every business page before the app pages", () => {
    const groups = SETTINGS_PAGES.map((page) => page.group);
    expect(groups).toEqual([...groups].sort((a, b) => (a === b ? 0 : a === "business" ? -1 : 1)));
    expect(groups).toContain("business");
    expect(groups).toContain("app");
  });
});
