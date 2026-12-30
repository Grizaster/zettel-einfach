import {
  Archive,
  ArrowUpDown,
  BarChart3,
  Building2,
  Clock,
  Download,
  FileInput,
  FileQuestion,
  FileSpreadsheet,
  FileSignature,
  FileText,
  FileUp,
  FileWarning,
  Landmark,
  LayoutDashboard,
  Package,
  Repeat,
  Settings as SettingsIcon,
  ShieldCheck,
  Truck,
  Users,
  Wallet,
} from "$lib/brand-icons";
import type { UiMode } from "$lib/ui-preferences.svelte";

export type NavItem = {
  href: string;
  label: string;
  icon: typeof LayoutDashboard;
  /** Further path prefixes that mark this entry active, e.g. the sub-pages shown as its tabs. */
  match?: string[];
  /** Extra palette search terms, e.g. the entry's former names. */
  keywords?: string;
  /** One plain sentence shown as a tooltip and used by the help text, so every entry explains itself. */
  description?: string;
  /** Shows the number of overdue invoices next to the label in the sidebar. */
  showsOverdueCount?: boolean;
};
export type NavGroup = { label: string | null; items: NavItem[] };

/** The sidebar's main navigation. */
export const NAV_GROUPS: NavGroup[] = [
  {
    label: null,
    items: [
      {
        href: "/",
        label: "Übersicht",
        icon: LayoutDashboard,
        keywords: "dashboard start",
        description: "Startseite mit offenen Forderungen und den nächsten Aufgaben.",
      },
    ],
  },
  {
    label: "Verkauf",
    items: [
      {
        href: "/offers",
        label: "Angebote",
        icon: FileSignature,
        description: "Angebote schreiben, versenden und ihren Status verfolgen.",
      },
      {
        href: "/invoices",
        label: "Rechnungen",
        icon: FileText,
        match: ["/reminders", "/recurring"],
        showsOverdueCount: true,
        description: "Rechnungen schreiben, prüfen, bezahlt markieren und Mahnungen verwalten.",
      },
      {
        href: "/time",
        label: "Zeiten",
        icon: Clock,
        keywords: "zeiterfassung stunden",
        description: "Arbeitszeiten erfassen und später auf Rechnungen abrechnen.",
      },
      {
        href: "/catalog",
        label: "Katalog",
        icon: Package,
        description: "Wiederkehrende Leistungen und Artikel für Rechnungen anlegen.",
      },
    ],
  },
  {
    label: "Einkauf",
    items: [
      {
        href: "/expenses",
        label: "Ausgaben",
        icon: FileInput,
        match: ["/recurring-expenses"],
        keywords: "eingangsrechnungen belege",
        description: "Belege und Betriebsausgaben erfassen und ihrer Kategorie zuordnen.",
      },
    ],
  },
  {
    label: "Kontakte",
    items: [
      {
        href: "/customers",
        label: "Kunden",
        icon: Users,
        description: "Kunden mit Anschrift, Kontakt und Zahlungsdaten verwalten.",
      },
      {
        href: "/vendors",
        label: "Lieferanten",
        icon: Truck,
        description: "Lieferanten und deren Anschrift für Ausgaben verwalten.",
      },
    ],
  },
  {
    label: "Finanzen",
    items: [
      {
        href: "/reports",
        label: "Auswertungen",
        icon: BarChart3,
        match: ["/export", "/validate"],
        description: "Steuerberichte, EÜR und exportierte Daten für die Steuerberatung vorbereiten.",
      },
      {
        href: "/transactions",
        label: "Vorgänge",
        icon: ArrowUpDown,
        match: ["/flat-rates"],
        keywords:
          "sonstige einnahmen ausgaben ohne rechnung privatentnahme privateinlage steuerzahlung vorauszahlung erstattung finanzamt bar kasse",
        description: "Sonstige Einnahmen und Ausgaben ohne Rechnung erfassen.",
      },
      {
        href: "/assets",
        label: "Anlagen",
        icon: Building2,
        keywords: "anlagevermögen anlageverzeichnis afa abschreibung aveür gwg sammelposten firmenwagen",
        description: "Anlagevermögen, Abschreibungen und Anschaffungskosten verwalten.",
      },
      {
        href: "/bank-import",
        label: "Bank-Abgleich",
        icon: Landmark,
        keywords: "bank-import kontoauszug",
        description: "Kontoauszüge importieren und Zahlungen den Rechnungen zuordnen.",
      },
    ],
  },
];

const NAV_ITEMS_BY_HREF = new Map(
  NAV_GROUPS.flatMap((group) => group.items).map((item) => [item.href, item] as const),
);

/** Every sidebar entry that can be pinned as a favorite, in their normal navigation order. */
export const FAVORITE_NAV_ITEMS: readonly NavItem[] = NAV_GROUPS.flatMap((group) => group.items);

/** The deliberately small, flat sidebar of the simple mode; its entries keep the labels and icons of the pro navigation. */
const EASY_HREFS = ["/", "/invoices", "/customers", "/catalog", "/expenses"] as const;

function easyNavGroups(): NavGroup[] {
  return [
    {
      label: null,
      items: EASY_HREFS.map((href) => {
        const item = NAV_ITEMS_BY_HREF.get(href);
        if (!item) throw new Error(`Easy mode navigation entry ${href} is missing from NAV_GROUPS`);
        return item;
      }),
    },
  ];
}

const EASY_NAV_GROUPS = easyNavGroups();

function withFavorites(groups: NavGroup[], favoriteHrefs: readonly string[]): NavGroup[] {
  const allowedHrefs = new Set(groups.flatMap((group) => group.items.map((entry) => entry.href)));
  const favoriteItems: NavItem[] = [];
  const pinned = new Set<string>();
  for (const href of favoriteHrefs) {
    if (pinned.has(href) || !allowedHrefs.has(href)) continue;
    const item = NAV_ITEMS_BY_HREF.get(href);
    if (!item) continue;
    pinned.add(href);
    favoriteItems.push(item);
  }
  if (favoriteItems.length === 0) return groups;

  const remainingGroups = groups
    .map((group) => ({ label: group.label, items: group.items.filter((item) => !pinned.has(item.href)) }))
    .filter((group) => group.items.length > 0);

  return [{ label: "Favoriten", items: favoriteItems }, ...remainingGroups];
}

/** The sidebar for the chosen UI mode: Easy stays small and flat, Pro shows every area. Favorites move to a group on top. */
export function navGroupsForMode(mode: UiMode, favoriteHrefs: readonly string[] = []): NavGroup[] {
  const groups = mode === "pro" ? NAV_GROUPS : EASY_NAV_GROUPS;
  return favoriteHrefs.length === 0 ? groups : withFavorites(groups, favoriteHrefs);
}

/** Settings sit in the sidebar footer, outside the groups. */
export const SETTINGS_NAV_ITEM: NavItem = {
  href: "/settings",
  label: "Einstellungen",
  icon: SettingsIcon,
  description: "Firmendaten, Darstellung, Export, Backup und Zettel Server einstellen.",
};

/** The local help page; also reachable with F1. */
export const HELP_NAV_ITEM: NavItem = {
  href: "/hilfe",
  label: "Hilfe",
  icon: FileQuestion,
  description: "Kurze Antworten zu Rechnungen, Kunden, Aufgaben und Einstellungen (F1).",
};

export type ReportPage = { href: string; label: string; description: string; icon: NavItem["icon"]; keywords?: string };

/** The pages behind "Auswertungen": listed on the reports hub and reachable from the palette. */
export const REPORT_PAGES: ReportPage[] = [
  {
    href: "/reports/ustva",
    label: "UStVA",
    description: "Umsatzsteuer-Voranmeldung für einen Zeitraum vorbereiten.",
    icon: BarChart3,
  },
  {
    href: "/reports/euer",
    label: "Anlage EÜR",
    description: "Einnahmen und Ausgaben des Jahres für die Einnahmenüberschussrechnung.",
    icon: FileSpreadsheet,
  },
  {
    href: "/reports/vat-return",
    label: "Umsatzsteuererklärung",
    description: "Umsatzsteuer des Jahres in der Ordnung des Vordrucks, mit Abschlusszahlung.",
    icon: FileSignature,
    keywords: "ust jahreserklärung umsatzsteuer jahr ust 2 a",
  },
  {
    href: "/reports/zm",
    label: "Zusammenfassende Meldung",
    description: "Innergemeinschaftliche Lieferungen und Leistungen je USt-IdNr. für das BZSt.",
    icon: FileUp,
    keywords: "zm bzst eu reverse charge ust-idnr innergemeinschaftlich",
  },
  {
    href: "/reports/year-end",
    label: "Jahresabschluss",
    description: "Prüfliste vor der Anlage EÜR, Ergebnis des Jahres und Jahresarchiv mit Prüfsummen.",
    icon: Archive,
    keywords: "jahr abschließen jahresarchiv archiv prüfsummen gobd",
  },
  {
    href: "/reports/taxes",
    label: "Steuer-Rücklage",
    description: "Wie viel du für Steuern zurücklegen solltest.",
    icon: Wallet,
  },
  {
    href: "/export",
    label: "DATEV-Export",
    description: "Buchungen als DATEV-Datei für deine Steuerberatung exportieren.",
    icon: Download,
  },
  {
    href: "/validate",
    label: "E-Rechnung prüfen",
    description: "XRechnung oder ZUGFeRD-Datei gegen den KoSIT-Validator prüfen.",
    icon: ShieldCheck,
    keywords: "validieren validator kosit",
  },
];

/** Pages that are tabs under "Rechnungen" and no longer have a sidebar entry of their own. */
const INVOICE_SUBPAGES: NavItem[] = [
  { href: "/reminders", label: "Mahnungen", icon: FileWarning },
  { href: "/recurring", label: "Wiederkehrende Rechnungen", icon: Repeat, keywords: "serien abo" },
];

/** The tab next to "Ausgaben". */
const EXPENSE_SUBPAGES: NavItem[] = [
  {
    href: "/recurring-expenses",
    label: "Wiederkehrende Ausgaben",
    icon: Repeat,
    keywords: "miete abo abonnement serien vorlagen dauerrechnung",
  },
];

/** The tab next to "Vorgänge". */
const TRANSACTION_SUBPAGES: NavItem[] = [
  {
    href: "/flat-rates",
    label: "Pauschalen",
    icon: ArrowUpDown,
    keywords:
      "homeoffice tagespauschale arbeitszimmer verpflegungsmehraufwand kilometer fahrtkosten entfernungspauschale pendlerpauschale firmenwagen dienstwagen 1-%-regel",
  },
];

/** Every page the command palette's "Gehe zu" reaches: the sidebar plus the pages behind its entries. */
export const PALETTE_DESTINATIONS: NavItem[] = [
  ...NAV_GROUPS.flatMap((group) => group.items),
  ...INVOICE_SUBPAGES,
  ...EXPENSE_SUBPAGES,
  ...TRANSACTION_SUBPAGES,
  ...REPORT_PAGES,
  SETTINGS_NAV_ITEM,
  HELP_NAV_ITEM,
];

function startsWithPath(location: string, prefix: string): boolean {
  return location === prefix || location.startsWith(prefix + "/");
}

export function isNavItemActive(item: NavItem, location: string): boolean {
  if (item.href === "/") return location === "/";
  return [item.href, ...(item.match ?? [])].some((prefix) => startsWithPath(location, prefix));
}

export type SettingsPage = {
  href: string;
  label: string;
  /** Business pages come first in the settings sub-navigation, app pages after a divider. */
  group: "business" | "app";
  /** Extra palette search terms: the settings found on the page and the page's former names. */
  keywords: string;
};

/** The pages of the settings area, in the order of its sub-navigation. */
export const SETTINGS_PAGES = [
  {
    href: "/settings/company",
    label: "Unternehmen",
    group: "business",
    keywords: "firma firmendaten adresse anschrift bank iban bic logo handelsregister briefkopf stammdaten",
  },
  {
    href: "/settings/tax",
    label: "Steuern",
    group: "business",
    keywords:
      "steuernummer ust-idnr umsatzsteuer kleinunternehmer kleinunternehmerregelung versteuerung rücklage kirchensteuer",
  },
  {
    href: "/settings/categories",
    label: "Ausgabenkategorien",
    group: "business",
    keywords: "kategorien ausgaben anlage eür zeile kennzahl datev konto skr03 skr04 archivieren",
  },
  {
    href: "/settings/documents",
    label: "Belege und Nummern",
    group: "business",
    keywords: "dokumente nummernkreis nummernkreise nummernformat zähler zahlungsfrist skonto gültigkeit angebote",
  },
  {
    href: "/settings/einvoice",
    label: "E-Rechnung und PDF",
    group: "business",
    keywords: "zugferd xrechnung factur-x pdf design engine typst weasyprint sprache dokumente",
  },
  {
    href: "/settings/mail",
    label: "E-Mail-Vorlagen",
    group: "business",
    keywords: "mail betreff text vorlage platzhalter",
  },
  { href: "/settings/appearance", label: "Darstellung", group: "app", keywords: "theme hell dunkel design" },
  {
    href: "/settings/data",
    label: "Daten und Backup",
    group: "app",
    keywords:
      "backup sicherung wiederherstellung restore auto-backup integrität gobd sandbox testmodus kommandozeile cli daten",
  },
  {
    href: "/settings/server",
    label: "Zettel Server",
    group: "app",
    keywords: "server koppeln kopplung verbunden lokal betriebsart geräte handy desktop pair",
  },
  { href: "/settings/updates", label: "Updates", group: "app", keywords: "version aktualisierung beta vorabversion" },
  {
    href: "/settings/advanced",
    label: "Gefahrenbereich",
    group: "app",
    keywords: "erweitert löschen daten zurücksetzen zähler tabellen leeren",
  },
] as const satisfies readonly SettingsPage[];

export type SettingsPageHref = (typeof SETTINGS_PAGES)[number]["href"];

export const CREATE_ACTIONS = [
  { href: "/invoices/new", label: "Neue Rechnung", keywords: "rechnung erstellen anlegen" },
  { href: "/offers/new", label: "Neues Angebot", keywords: "angebot erstellen anlegen" },
  { href: "/time?new=1", label: "Zeit erfassen", keywords: "zeiterfassung stunden zeit buchen projekt" },
  { href: "/customers/new", label: "Neuer Kunde", keywords: "kunde anlegen erstellen" },
  { href: "/expenses/new", label: "Neue Ausgabe", keywords: "eingangsrechnung beleg ausgabe erfassen" },
  { href: "/vendors/new", label: "Neuer Lieferant", keywords: "lieferant anlegen erstellen" },
  {
    href: "/transactions/new",
    label: "Neuer Vorgang",
    keywords: "vorgang erfassen privatentnahme einlage steuerzahlung bar einnahme ohne rechnung",
  },
  {
    href: "/assets/new",
    label: "Neues Anlagegut",
    keywords: "anlagegut erfassen anlagevermögen afa abschreibung gwg sammelposten",
  },
  {
    href: "/flat-rates/new",
    label: "Neue Pauschale",
    keywords: "pauschale erfassen homeoffice verpflegung kilometer fahrten entfernungspauschale firmenwagen",
  },
] as const;
