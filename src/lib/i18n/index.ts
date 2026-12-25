import { en } from "./en";
import { id, type Dict } from "./id";

export type { Dict };
export type Locale = "id" | "en";

export const LOCALES: readonly Locale[] = ["id", "en"];
export const LANG_KEY = "albatab:lang";
export const THEME_KEY = "albatab:theme";

export const getDict = (locale: Locale): Dict => (locale === "en" ? en : id);

/** Indonesian lives at the root, English under /en. */
export const localePath = (locale: Locale, path: string) =>
  locale === "id" ? path : `/en${path === "/" ? "" : path}`;
