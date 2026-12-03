export const emails = {
  moderation: "Moderationsentscheidung",
  moderationSummary:
    "Ergebnis {outcome}. Regelcode {reason}. {automated, select, yes {Automatische Entscheidung.} other {Von der Moderation geprüft.}}",
  moderationAppeal:
    "Sie können innerhalb von sechs Monaten über das Moderationspostfach Ihres Kontos Einspruch einlegen. Falls Sie sich nicht anmelden können, kontaktieren Sie den Betreiber und nennen Sie die Entscheidungsnummer {id}.",
} as const;
