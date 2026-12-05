import { ApiFout, haal, stuur } from "./api.ts";

export type MeldingStand = "kan-niet" | "beginscherm" | "uit" | "aan" | "geweigerd";

function alsApp(): boolean {
  return window.matchMedia?.("(display-mode: standalone)").matches || (navigator as Navigator & { standalone?: boolean }).standalone === true;
}

export async function meldingStand(): Promise<MeldingStand> {
  const ios = /iPhone|iPad/.test(navigator.userAgent);
  if (ios && !alsApp()) return "beginscherm"; // op de iPhone kan het alleen als app op het beginscherm
  if (!("serviceWorker" in navigator) || !("PushManager" in window) || !("Notification" in window)) return "kan-niet";
  if (Notification.permission === "denied") return "geweigerd";
  const reg = await navigator.serviceWorker.getRegistration();
  const ab = await reg?.pushManager.getSubscription();
  return ab && Notification.permission === "granted" ? "aan" : "uit";
}

function sleutelBytes(s: string): Uint8Array<ArrayBuffer> {
  const t = s.replace(/-/g, "+").replace(/_/g, "/");
  return Uint8Array.from(atob(t + "=".repeat((4 - (t.length % 4)) % 4)), (c) => c.charCodeAt(0));
}

/** Vraagt toestemming en meldt dit apparaat aan bij de server. */
export async function meldingenAan(): Promise<void> {
  const toestemming = await Notification.requestPermission();
  if (toestemming !== "granted") throw new ApiFout(0, "Je gaf geen toestemming voor meldingen. Dat kan alsnog in Instellingen › Panklaar.");
  const reg = await navigator.serviceWorker.ready;
  const { sleutel } = await haal<{ sleutel: string }>("/api/push/sleutel");
  const ab =
    (await reg.pushManager.getSubscription()) ??
    (await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: sleutelBytes(sleutel) as Uint8Array<ArrayBuffer> }));
  await stuur("/api/push/abonnement", ab.toJSON());
}
