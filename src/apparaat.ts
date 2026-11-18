// Wat voor apparaat is dit? Alleen voor de juiste woorden en tips, nooit voor beveiliging.

/** Hoe de telefoon het inloggen noemt: Face ID op iPhone en iPad, Touch ID op een Mac. */
export function sleutelWoord(ua: string = navigator.userAgent): string {
  if (/iPhone|iPad/.test(ua)) return "Face ID";
  if (/Macintosh/.test(ua)) return "Touch ID";
  return "je toegangssleutel";
}

/** Hetzelfde woord, maar als begin van een knop: "Face ID", "Touch ID" of "Toegangssleutel". */
export function sleutelKnop(ua: string = navigator.userAgent): string {
  const woord = sleutelWoord(ua);
  return woord === "je toegangssleutel" ? "Toegangssleutel" : woord;
}

/** iPhone of iPad in Safari, nog niet als app op het beginscherm. */
export function moetNaarBeginscherm(): boolean {
  const ios = /iPhone|iPad/.test(navigator.userAgent);
  const losseApp =
    (navigator as Navigator & { standalone?: boolean }).standalone === true ||
    window.matchMedia?.("(display-mode: standalone)").matches === true;
  return ios && !losseApp;
}

/** Kleine voorkeuren (zoals een weggeklikte tip). Werkt ook als opslag geblokkeerd is. */
export function onthoud(sleutel: string, waarde: string): void {
  try {
    localStorage.setItem(`panklaar:${sleutel}`, waarde);
  } catch {
    // privévenster of geblokkeerde opslag: dan onthouden we het niet
  }
}

export function herinner(sleutel: string): string | null {
  try {
    return localStorage.getItem(`panklaar:${sleutel}`);
  } catch {
    return null;
  }
}
