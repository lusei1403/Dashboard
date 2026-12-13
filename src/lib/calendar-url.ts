/** Prüfung eingefügter Kalender-Links (ohne Abhängigkeiten, auch im Browser nutzbar). */

const ALLOWED_HOSTS = [/^p\d{1,3}-caldav\.icloud\.com$/, /^calendar\.google\.com$/, /^outlook\.office365\.com$/, /^outlook\.live\.com$/];

/** Prüft einen eingefügten Kalender-Link. webcal:// wird zu https://. Alles andere als bekannte Kalender-Server → null. */
export function normalizeCalendarUrl(raw: string): URL | null {
  const s = raw.trim().replace(/^webcal:\/\//i, "https://");
  let u: URL;
  try {
    u = new URL(s);
  } catch {
    return null;
  }
  if (u.protocol !== "https:" || u.username || u.password || u.port) return null;
  if (!ALLOWED_HOSTS.some((re) => re.test(u.hostname))) return null;
  u.hash = "";
  return u;
}

/** Kurzform für die Anzeige, ohne den geheimen Teil. */
export function maskCalendarUrl(raw: string): string {
  const u = normalizeCalendarUrl(raw);
  if (!u) return "ungültiger Link";
  return `${u.hostname} · …${u.pathname.slice(-4)}`;
}
