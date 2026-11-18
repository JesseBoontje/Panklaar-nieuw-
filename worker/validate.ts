/** Onzichtbare stuurtekens en richtingstekens horen niet in een naam. */
function isStuurteken(code: number): boolean {
  return (
    code <= 0x1f ||
    (code >= 0x7f && code <= 0x9f) ||
    (code >= 0x200b && code <= 0x200f) ||
    (code >= 0x2028 && code <= 0x202e) ||
    (code >= 0x2066 && code <= 0x2069) ||
    code === 0xfeff
  );
}

/** Maakt een naam netjes (spaties, Unicode) en keurt hem af als hij leeg, te lang of vreemd is. */
export function cleanName(value: unknown, max: number): string | null {
  if (typeof value !== "string") return null;
  const name = value.normalize("NFC").replace(/\s+/g, " ").trim();
  if (name.length < 1 || name.length > max) return null;
  for (let i = 0; i < name.length; i++) {
    if (isStuurteken(name.charCodeAt(i))) return null;
  }
  return name;
}

/** Een korte tekst uit een verzoek, of null als hij ontbreekt of te lang is. */
export function shortText(value: unknown, max: number): string | null {
  if (typeof value !== "string" || value.length < 1 || value.length > max) return null;
  return value;
}

export function isObject(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}
