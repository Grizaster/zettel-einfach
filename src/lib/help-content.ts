export type HelpLink = { label: string; href: string };

export type HelpQuestion = {
  id: string;
  question: string;
  answer: string;
  links?: readonly HelpLink[];
};

/**
 * The eight everyday questions of the simple mode. Answers are deliberately neutral (no "du"/"Sie")
 * so they fit beside the existing app language and stay short enough to scan.
 */
export const HELP_QUESTIONS: readonly HelpQuestion[] = [
  {
    id: "invoice-write",
    question: "Wie schreibe ich eine Rechnung?",
    answer:
      "„Neue Rechnung“ öffnet das Formular. Kunde auswählen oder neu anlegen, Positionen mit Menge und Preis eintragen und als Entwurf speichern. Danach in der Rechnung prüfen, ausstellen und als PDF speichern oder per E-Mail versenden. Im Preis-Feld einfach tippen; Tab springt zur nächsten Zelle. Alt+↑/↓ verschiebt eine Position, Alt+Entf entfernt sie.",
    links: [{ label: "Neue Rechnung öffnen", href: "/invoices/new" }],
  },
  {
    id: "invoices-open",
    question: "Wo sehe ich, welche Rechnungen noch offen sind?",
    answer:
      "„Rechnungen ansehen“ zeigt alle Rechnungen mit Status und Zahlungsstand. Die Karte „Offene Forderungen“ auf der Übersicht fasst die offenen Beträge und überfälligen Rechnungen zusammen.",
    links: [{ label: "Rechnungen öffnen", href: "/invoices" }],
  },
  {
    id: "customer-new",
    question: "Wie lege ich einen neuen Kunden an?",
    answer:
      "Über „Neuer Kunde“ Name, Anschrift und falls vorhanden E-Mail und Zahlungsdaten eintragen. Ein Kunde lässt sich auch direkt beim Schreiben einer Rechnung neu anlegen: Dort genügen Name und Anschrift, der Rest kann später ergänzt werden. Zettel zeigt dabei bestehende Kunden mit ähnlichem Namen oder gleicher Anschrift an, damit keine Doppelung entsteht.",
    links: [{ label: "Neuen Kunden anlegen", href: "/customers/new" }],
  },
  {
    id: "todos",
    question: "Was bedeutet „Zu erledigen“?",
    answer:
      "Die Liste zeigt, was als Nächstes ansteht: überfällige Rechnungen, wiederkehrende Rechnungen, Entwürfe oder fehlende Belege. Der Punkt am linken Rand markiert die Dringlichkeit; die Schaltfläche rechts erledigt oder öffnet den passenden Schritt.",
  },
  {
    id: "overdue",
    question: "Was ist bei überfälligen Rechnungen zu tun?",
    answer:
      "Überfällige Rechnungen erscheinen rot und stehen oben in „Zu erledigen“. Rechnung öffnen, Zahlung prüfen und gegebenenfalls eine Mahnung schreiben. Im Profi-Modus gibt es dafür den Bereich „Mahnungen“.",
    links: [{ label: "Offene Rechnungen ansehen", href: "/invoices" }],
  },
  {
    id: "more-areas",
    question: "Wo finde ich die anderen Bereiche?",
    answer:
      "Der Einfach-Modus zeigt nur die wichtigsten fünf Bereiche. Über „Profi-Modus“ oder das Suchfeld oben links (Strg K) sind alle Funktionen erreichbar, zum Beispiel Angebote, Zeiten und Auswertungen.",
  },
  {
    id: "appearance",
    question: "Wie ändere ich Schriftgröße, Farben oder Favoriten?",
    answer:
      "Unter „Einstellungen“ → „Darstellung“ lassen sich Bedienung (Einfach/Profi), Oberflächengröße und Akzentfarbe umstellen. Dort lassen sich auch bis zu sechs Favoriten für die Seitenleiste anheften.",
    links: [{ label: "Darstellung öffnen", href: "/settings/appearance" }],
  },
  {
    id: "data-backup",
    question: "Wo sind meine Daten und wie sichere ich sie?",
    answer:
      "Die Daten liegen lokal auf diesem Rechner; im verbundenen Betrieb auf dem Zettel Server. Unter „Einstellungen“ → „Daten und Backup“ gibt es Sicherung, Wiederherstellung und den Export für die Steuerberatung.",
    links: [{ label: "Daten und Backup öffnen", href: "/settings/data" }],
  },
];
