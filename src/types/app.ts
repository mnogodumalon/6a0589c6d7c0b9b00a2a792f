// AUTOMATICALLY GENERATED TYPES - DO NOT EDIT

export type LookupValue = { key: string; label: string };
export type GeoLocation = { lat: number; long: number; info?: string };

export interface Zimmerverwaltung {
  record_id: string;
  createdat: string;
  updatedat: string | null;
  fields: {
    zimmernummer?: string;
    zimmertyp?: LookupValue;
    preis_pro_nacht?: number;
    kapazitaet?: number;
    ausstattung?: LookupValue[];
    etage?: number;
    verfuegbarkeit?: LookupValue;
    bemerkungen_zimmer?: string;
  };
}

export interface Gaesteverwaltung {
  record_id: string;
  createdat: string;
  updatedat: string | null;
  fields: {
    vorname?: string;
    nachname?: string;
    geburtsdatum?: string; // Format: YYYY-MM-DD oder ISO String
    nationalitaet?: string;
    email?: string;
    telefon?: string;
    strasse?: string;
    hausnummer?: string;
    postleitzahl?: string;
    stadt?: string;
    land?: string;
    ausweisart?: LookupValue;
    ausweisnummer?: string;
    bemerkungen_gast?: string;
  };
}

export interface Buchungsverwaltung {
  record_id: string;
  createdat: string;
  updatedat: string | null;
  fields: {
    buchungsnummer?: string;
    gast?: string; // applookup -> URL zu 'Gaesteverwaltung' Record
    zimmer?: string; // applookup -> URL zu 'Zimmerverwaltung' Record
    anzahl_personen?: number;
    checkin_datum?: string; // Format: YYYY-MM-DD oder ISO String
    checkout_datum?: string; // Format: YYYY-MM-DD oder ISO String
    anzahl_naechte?: number;
    buchungsstatus?: LookupValue;
    zahlungsstatus?: LookupValue;
    zahlungsart?: LookupValue;
    gesamtpreis?: number;
    sonderwuensche?: string;
    fruehstueck?: boolean;
    transfer?: boolean;
  };
}

export const APP_IDS = {
  ZIMMERVERWALTUNG: '6a0589a63ba1841b73bde1a3',
  GAESTEVERWALTUNG: '6a0589ac200a86b83a78a86a',
  BUCHUNGSVERWALTUNG: '6a0589ad434ecc59cda539ab',
} as const;


export const LOOKUP_OPTIONS: Record<string, Record<string, {key: string, label: string}[]>> = {
  'zimmerverwaltung': {
    zimmertyp: [{ key: "einzelzimmer", label: "Einzelzimmer" }, { key: "doppelzimmer", label: "Doppelzimmer" }, { key: "suite", label: "Suite" }, { key: "familienzimmer", label: "Familienzimmer" }, { key: "deluxe_zimmer", label: "Deluxe-Zimmer" }, { key: "penthouse", label: "Penthouse" }],
    ausstattung: [{ key: "wlan", label: "WLAN" }, { key: "klimaanlage", label: "Klimaanlage" }, { key: "balkon", label: "Balkon" }, { key: "meerblick", label: "Meerblick" }, { key: "badewanne", label: "Badewanne" }, { key: "dusche", label: "Dusche" }, { key: "minibar", label: "Minibar" }, { key: "safe", label: "Safe" }, { key: "fernseher", label: "Fernseher" }, { key: "kaffeemaschine", label: "Kaffeemaschine" }],
    verfuegbarkeit: [{ key: "verfuegbar", label: "Verfügbar" }, { key: "belegt", label: "Belegt" }, { key: "reinigung", label: "In Reinigung" }, { key: "ausser_betrieb", label: "Außer Betrieb" }],
  },
  'gaesteverwaltung': {
    ausweisart: [{ key: "personalausweis", label: "Personalausweis" }, { key: "reisepass", label: "Reisepass" }, { key: "fuehrerschein", label: "Führerschein" }, { key: "sonstiges", label: "Sonstiges" }],
  },
  'buchungsverwaltung': {
    buchungsstatus: [{ key: "ausstehend", label: "Ausstehend" }, { key: "bestaetigt", label: "Bestätigt" }, { key: "eingecheckt", label: "Eingecheckt" }, { key: "ausgecheckt", label: "Ausgecheckt" }, { key: "storniert", label: "Storniert" }, { key: "no_show", label: "No-Show" }],
    zahlungsstatus: [{ key: "zahlung_ausstehend", label: "Ausstehend" }, { key: "teilweise_bezahlt", label: "Teilweise bezahlt" }, { key: "vollstaendig_bezahlt", label: "Vollständig bezahlt" }, { key: "rueckerstattung", label: "Rückerstattung" }],
    zahlungsart: [{ key: "kreditkarte", label: "Kreditkarte" }, { key: "barzahlung", label: "Barzahlung" }, { key: "ueberweisung", label: "Überweisung" }, { key: "paypal", label: "PayPal" }, { key: "sonstiges_zahlung", label: "Sonstiges" }],
  },
};

export const FIELD_TYPES: Record<string, Record<string, string>> = {
  'zimmerverwaltung': {
    'zimmernummer': 'string/text',
    'zimmertyp': 'lookup/select',
    'preis_pro_nacht': 'number',
    'kapazitaet': 'number',
    'ausstattung': 'multiplelookup/checkbox',
    'etage': 'number',
    'verfuegbarkeit': 'lookup/radio',
    'bemerkungen_zimmer': 'string/textarea',
  },
  'gaesteverwaltung': {
    'vorname': 'string/text',
    'nachname': 'string/text',
    'geburtsdatum': 'date/date',
    'nationalitaet': 'string/text',
    'email': 'string/email',
    'telefon': 'string/tel',
    'strasse': 'string/text',
    'hausnummer': 'string/text',
    'postleitzahl': 'string/text',
    'stadt': 'string/text',
    'land': 'string/text',
    'ausweisart': 'lookup/select',
    'ausweisnummer': 'string/text',
    'bemerkungen_gast': 'string/textarea',
  },
  'buchungsverwaltung': {
    'buchungsnummer': 'string/text',
    'gast': 'applookup/select',
    'zimmer': 'applookup/select',
    'anzahl_personen': 'number',
    'checkin_datum': 'date/datetimeminute',
    'checkout_datum': 'date/datetimeminute',
    'anzahl_naechte': 'number',
    'buchungsstatus': 'lookup/select',
    'zahlungsstatus': 'lookup/select',
    'zahlungsart': 'lookup/select',
    'gesamtpreis': 'number',
    'sonderwuensche': 'string/textarea',
    'fruehstueck': 'bool',
    'transfer': 'bool',
  },
};

type StripLookup<T> = {
  [K in keyof T]: T[K] extends LookupValue | undefined ? string | LookupValue | undefined
    : T[K] extends LookupValue[] | undefined ? string[] | LookupValue[] | undefined
    : T[K];
};

// Helper Types for creating new records (lookup fields as plain strings for API)
export type CreateZimmerverwaltung = StripLookup<Zimmerverwaltung['fields']>;
export type CreateGaesteverwaltung = StripLookup<Gaesteverwaltung['fields']>;
export type CreateBuchungsverwaltung = StripLookup<Buchungsverwaltung['fields']>;