import { createClient } from "@supabase/supabase-js";
import { loadCalendars, MAX_CALENDARS } from "@/lib/calendar-server";
import { todayStr } from "@/lib/date";

const json = (body: unknown, status = 200) =>
  Response.json(body, { status, headers: { "cache-control": "no-store", "x-robots-tag": "noindex" } });

/**
 * Holt die abonnierten Kalender (privater Link aus dem iPhone-Kalender) und liefert die Termine.
 * Nur von der eigenen Seite; mit Supabase nur für angemeldete Nutzer.
 */
export async function POST(req: Request) {
  const origin = req.headers.get("origin");
  if (origin && origin !== new URL(req.url).origin) return json({ error: "Nicht erlaubt" }, 403);

  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;
  if (url && key) {
    const token = req.headers.get("authorization")?.match(/^Bearer ([\w.-]+)$/)?.[1];
    if (!token) return json({ error: "Nicht angemeldet" }, 401);
    const sb = createClient(url, key, { auth: { persistSession: false, autoRefreshToken: false } });
    const { data, error } = await sb.auth.getUser(token);
    if (error || !data.user) return json({ error: "Nicht angemeldet" }, 401);
  }

  let urls: unknown;
  try {
    urls = ((await req.json()) as { urls?: unknown }).urls;
  } catch {
    return json({ error: "Ungültige Anfrage" }, 400);
  }
  if (!Array.isArray(urls) || urls.length > MAX_CALENDARS || urls.some((u) => typeof u !== "string" || u.length > 2000)) {
    return json({ error: "Ungültige Anfrage" }, 400);
  }
  return json(await loadCalendars(urls, fetch, todayStr()));
}
