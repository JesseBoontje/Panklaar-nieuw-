// Timers in de app (B3a). Ze staan op dit apparaat (localStorage), zodat ze een herstart van de app overleven.
// Timers die afgaan terwijl de telefoon op slot is, komen in B3b (via de server).

export interface Timer {
  id: string;
  label: string;
  /** Tijdstip (ms) waarop de timer afgaat. */
  eind: number;
  minuten: number;
  recept: string;
  /** Afgegaan en nog niet weggetikt. */
  afgegaan?: boolean;
}

const SLEUTEL = "panklaar:timers";
type Luisteraar = (t: Timer[]) => void;
const luisteraars = new Set<Luisteraar>();

function lees(): Timer[] {
  try {
    const v: unknown = JSON.parse(localStorage.getItem(SLEUTEL) ?? "[]");
    return Array.isArray(v) ? (v as Timer[]).filter((t) => typeof t?.eind === "number" && typeof t?.label === "string") : [];
  } catch {
    return [];
  }
}

function schrijf(lijst: Timer[]): void {
  try {
    localStorage.setItem(SLEUTEL, JSON.stringify(lijst));
  } catch {
    // Opslag vol of uit: de timer loopt dan alleen zolang de app open is.
  }
  for (const l of luisteraars) l(lijst);
}

export function timers(): Timer[] {
  return lees();
}

export function luister(l: Luisteraar): () => void {
  luisteraars.add(l);
  return () => luisteraars.delete(l);
}

/** Ook naar de server, zodat er een melding komt als de telefoon op slot is. Zonder bereik: alleen in de app. */
function naarServer(pad: string, init: RequestInit): void {
  void fetch(pad, { credentials: "same-origin", ...init }).catch(() => undefined);
}

export function zetTimer(label: string, minuten: number, recept: string, nu = Date.now()): Timer {
  const t: Timer = { id: `t_${nu}_${Math.random().toString(36).slice(2, 7)}`, label: label.trim().slice(0, 40) || "timer", eind: nu + minuten * 60_000, minuten, recept };
  schrijf([...lees(), t]);
  naarServer("/api/timers", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ id: t.id, label: t.label, minuten }),
  });
  return t;
}

export function stopTimer(id: string): void {
  const t = lees().find((x) => x.id === id);
  schrijf(lees().filter((x) => x.id !== id));
  if (t && !t.afgegaan) naarServer(`/api/timers/${encodeURIComponent(id)}`, { method: "DELETE" });
}

/** Markeert verlopen timers als afgegaan. Geeft de timers terug die nú afgaan (voor het geluid). */
export function controleer(nu = Date.now()): Timer[] {
  const lijst = lees();
  const nieuw = lijst.filter((t) => !t.afgegaan && t.eind <= nu);
  if (nieuw.length) schrijf(lijst.map((t) => (nieuw.includes(t) ? { ...t, afgegaan: true } : t)));
  return nieuw;
}

/** "4:05" of "1:02:00". */
export function resterend(t: Timer, nu = Date.now()): string {
  const s = Math.max(0, Math.ceil((t.eind - nu) / 1000));
  const u = Math.floor(s / 3600);
  const m = Math.floor((s % 3600) / 60);
  const sec = String(s % 60).padStart(2, "0");
  return u ? `${u}:${String(m).padStart(2, "0")}:${sec}` : `${m}:${sec}`;
}

/** Een kort signaal (drie piepjes) en trillen waar dat kan. */
export function signaal(): void {
  try {
    navigator.vibrate?.([300, 150, 300, 150, 300]);
  } catch {
    // trillen kan niet
  }
  try {
    const Ctx = window.AudioContext ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!Ctx) return;
    const ctx = new Ctx();
    [0, 0.45, 0.9].forEach((start) => {
      const o = ctx.createOscillator();
      const g = ctx.createGain();
      o.frequency.value = 880;
      g.gain.setValueAtTime(0.0001, ctx.currentTime + start);
      g.gain.exponentialRampToValueAtTime(0.4, ctx.currentTime + start + 0.02);
      g.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + start + 0.35);
      o.connect(g).connect(ctx.destination);
      o.start(ctx.currentTime + start);
      o.stop(ctx.currentTime + start + 0.4);
    });
    setTimeout(() => void ctx.close(), 2000);
  } catch {
    // geen geluid mogelijk
  }
}
