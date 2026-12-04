/** Een herkenbare naam voor het apparaat waarop iemand Face ID instelt, op basis van de browser. */
export function apparaatNaam(userAgent: string | null): string {
  const ua = userAgent ?? "";
  if (/iPhone/.test(ua)) return "iPhone";
  if (/iPad/.test(ua)) return "iPad";
  // Safari op een iPad doet zich standaard voor als Mac.
  if (/Macintosh/.test(ua)) return "Mac of iPad";
  if (/Android/.test(ua)) return "Android";
  if (/Windows/.test(ua)) return "Windows-pc";
  if (/CrOS/.test(ua)) return "Chromebook";
  if (/Linux/.test(ua)) return "Linux-pc";
  return "Apparaat";
}
