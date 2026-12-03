import en from './en.json';
import kn from './kn.json';

export type Locale = 'en' | 'kn';
export type Dictionary = typeof en;

export const DICTIONARIES: Record<Locale, Dictionary> = {
  en,
  kn: kn as unknown as Dictionary,
};

export const LOCALES: { key: Locale; label: string }[] = [
  { key: 'en', label: 'English' },
  { key: 'kn', label: 'ಕನ್ನಡ' },
];

export function getDictionary(locale: string | undefined | null): Dictionary {
  return locale === 'kn' ? DICTIONARIES.kn : DICTIONARIES.en;
}

export function normaliseLocale(locale: string | undefined | null): Locale {
  return locale === 'kn' ? 'kn' : 'en';
}

/** Dot-path lookup for strings/arrays inside a dictionary. */
export function translate(dict: Dictionary, path: string): string {
  const value = path.split('.').reduce<unknown>((acc, key) => {
    if (acc && typeof acc === 'object') return (acc as Record<string, unknown>)[key];
    return undefined;
  }, dict);
  return typeof value === 'string' ? value : path;
}

export function translateList(dict: Dictionary, path: string): string[] {
  const value = path.split('.').reduce<unknown>((acc, key) => {
    if (acc && typeof acc === 'object') return (acc as Record<string, unknown>)[key];
    return undefined;
  }, dict);
  return Array.isArray(value) ? value.filter((item): item is string => typeof item === 'string') : [];
}

export function optionLabel(
  dict: Dictionary,
  scale: string,
  code: string,
): string {
  const options = dict.survey.options as unknown as Record<string, Record<string, string>>;
  return options[scale]?.[code] ?? code;
}
