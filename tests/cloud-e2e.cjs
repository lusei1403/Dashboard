// Test für Login + Synchronisierung gegen einen nachgebauten Supabase-Server.
// Ausführen:
//   node tests/mock-supabase.cjs &
//   NEXT_PUBLIC_SUPABASE_URL=http://localhost:54321 NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY=test npm run build
//   PORT=3100 npm start &   dann: node tests/cloud-e2e.cjs
const { chromium } = require('playwright');
const BASE = 'http://localhost:3100';
const MOCK = 'http://localhost:54321';
let failed = 0;
const ok = (cond, msg) => { console.log((cond ? '  ✓ ' : '  ✗ ') + msg); if (!cond) failed++; };
const state = async () => (await fetch(MOCK + '/__state')).json();
const visible = (loc, ms = 8000) => loc.waitFor({ state: 'visible', timeout: ms }).then(() => true, () => false);
const until = async (fn, ms = 8000) => { const t = Date.now(); while (Date.now() - t < ms) { if (await fn()) return true; await new Promise((r) => setTimeout(r, 200)); } return false; };

async function login(page, pw = 'geheim123') {
  await page.goto(BASE + '/todos');
  await page.getByLabel('E-Mail').fill('ich@example.com');
  await page.getByLabel('Passwort').fill(pw);
  await page.getByRole('button', { name: 'Anmelden' }).click();
}

(async () => {
  await fetch(MOCK + '/__reset');
  const browser = await chromium.launch();
  const errors = [];
  const pc = await browser.newContext({ viewport: { width: 1280, height: 850 } });
  const phone = await browser.newContext({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true });
  const p1 = await pc.newPage(); const p2 = await phone.newPage();
  for (const [n, p] of [['pc', p1], ['phone', p2]]) { p.on('pageerror', (e) => errors.push(e.message)); p.on('console', (m) => /Content.Security.Policy|Refused to/i.test(m.text()) && errors.push('CSP: ' + m.text())); if (process.env.DEBUG) p.on('console', (m) => console.log('    [' + n + '] ' + m.text())); p.on('requestfailed', (r) => process.env.DEBUG && console.log('    [' + n + '] FAIL ' + r.method() + ' ' + r.url().slice(0, 90))); p.on('dialog', (d) => { console.log('    [' + n + '] dialog: ' + d.message()); d.accept(); }); }

  console.log('Login');
  await login(p1, 'falsch');
  ok(await visible(p1.getByRole('alert').filter({ hasText: 'E-Mail oder Passwort ist falsch.' }), 5000), 'falsches Passwort → „E-Mail oder Passwort ist falsch.“');
  await p1.getByLabel('Passwort').fill('geheim123');
  await p1.getByRole('button', { name: 'Anmelden' }).click();
  ok(await visible(p1.getByText('Mit Beispieldaten starten'), 8000), 'Einrichtung wird angezeigt (Cloud leer)');
  await p1.getByText('Mit Beispieldaten starten').click();
  ok(await visible(p1.getByRole('heading', { name: /To-dos/ }).first(), 8000), 'App erscheint nach Einrichtung');
  ok(await until(async () => (await state()).db.todos.length > 5), 'Beispieldaten in der Cloud: ' + (await state()).db.todos.length + ' To-dos, ' + (await state()).db.categories.length + ' Kategorien');

  console.log('Zweites Gerät');
  await login(p2);
  await until(async () => (await p2.locator('[data-testid=todo-card]').count()) > 0);
  ok((await p2.getByText('Mit Beispieldaten starten').count()) === 0, 'keine Einrichtung auf zweitem Gerät');
  const n = (await state()).db.todos.filter((t) => t.status !== 'done').length;
  ok(await until(async () => (await p2.locator('[data-testid=todo-card]').count()) > 0), 'To-dos auf dem Handy sichtbar: ' + (await p2.locator('[data-testid=todo-card]').count()));

  console.log('Sync PC → Handy');
  const input = p1.getByPlaceholder(/Neues To-do/).first();
  await input.fill('Cloud-Testaufgabe'); await input.press('Enter');
  ok(await until(async () => (await state()).db.todos.some((t) => t.title === 'Cloud-Testaufgabe')), 'neues To-do in der Cloud');
  await p2.evaluate(() => document.dispatchEvent(new Event('visibilitychange')));
  ok(await until(async () => (await p2.getByText('Cloud-Testaufgabe').count()) > 0), 'erscheint auf dem Handy nach Sync');

  console.log('Offline');
  await phone.setOffline(true);
  await p2.evaluate(() => window.dispatchEvent(new Event('offline')));
  const before = (await state()).db.todos.length;
  const i2 = p2.getByPlaceholder(/Neues To-do/).first();
  await i2.fill('Offline erstellt'); await i2.press('Enter');
  ok(await visible(p2.locator('[data-testid=sync-indicator][title="Offline – 1 Änderung warten"]').first(), 4000), 'Hinweis „Offline – 1 Änderung warten“');
  await p2.reload().catch(() => {});
  await p2.waitForTimeout(1500);
  ok((await p2.getByText('Offline erstellt').count()) > 0, 'nach Neuladen (offline) noch da');
  ok((await state()).db.todos.length === before, 'noch nicht in der Cloud');
  if (process.env.DEBUG) console.log('    outbox nach reload:', await p2.evaluate(() => Object.entries(localStorage).filter(([k]) => k.includes('outbox')).map(([k, v]) => k + '=' + v.slice(0, 120))));
  await phone.setOffline(false);
  await p2.evaluate(() => window.dispatchEvent(new Event('online')));
  ok(await until(async () => (await state()).db.todos.some((t) => t.title === 'Offline erstellt')), 'nach „online“ hochgeladen');
  if (process.env.DEBUG) console.log('    outbox nach online:', await p2.evaluate(() => Object.entries(localStorage).filter(([k]) => k.includes('outbox')).map(([k, v]) => k + '=' + v.slice(0, 120))));
  ok(await until(async () => (await p2.locator('[data-testid=sync-indicator]').count()) === 0), 'Hinweis verschwindet');

  console.log('Löschen + Abmelden');
  await p1.goto(BASE + '/einstellungen');
  ok(await visible(p1.getByText('ich@example.com').first(), 5000), 'Konto in Einstellungen');
  await p1.getByRole('button', { name: 'Abmelden' }).click();
  ok(await visible(p1.getByLabel('E-Mail'), 5000), 'nach Abmelden Login-Seite');
  const leftovers = await p1.evaluate(() => Object.keys(localStorage).filter((k) => k.startsWith('dashboard.cloud') || k.startsWith('dashboard.outbox')));
  ok(leftovers.length === 0, 'lokale Cloud-Kopie entfernt');
  await login(p1);
  ok(await until(async () => (await p1.getByText('Offline erstellt').count()) > 0), 'nach erneutem Login: Daten vom Handy da');

  console.log('Ersteinrichtung mit Daten vom Gerät');
  const deviceDb = await p1.evaluate(() => {
    const k = Object.keys(localStorage).find((x) => x.startsWith('dashboard.cloud.v1.'));
    const db = JSON.parse(localStorage.getItem(k));
    db.todos = db.todos.slice(0, 3).map((t, i) => ({ ...t, title: 'Geräte-Aufgabe ' + (i + 1) }));
    return db;
  });
  await fetch(MOCK + '/__reset');
  const fresh = await browser.newContext({ viewport: { width: 1280, height: 850 } });
  await fresh.addInitScript((db) => { if (!localStorage.getItem('dashboard.db.v1')) localStorage.setItem('dashboard.db.v1', JSON.stringify(db)); }, deviceDb);
  const p3 = await fresh.newPage(); p3.on('pageerror', (e) => errors.push(e.message));
  await login(p3);
  ok(await visible(p3.getByText('Daten von diesem Gerät übernehmen'), 8000), 'Option „Daten von diesem Gerät übernehmen“ sichtbar');
  await p3.getByText('Daten von diesem Gerät übernehmen').click();
  ok(await until(async () => (await state()).db.todos.length === 3 && (await state()).db.todos.every((t) => t.title.startsWith('Geräte-Aufgabe'))), 'genau die 3 Geräte-To-dos in der Cloud');
  ok(await until(async () => (await state()).db.health_entries.length === deviceDb.health.length && (await state()).db.events.length === deviceDb.events.length), `Gesundheit (${deviceDb.health.length}) und Termine (${deviceDb.events.length}) übernommen`);
  ok(await visible(p3.getByText('Geräte-Aufgabe 1').first(), 5000), 'in der App sichtbar');
  ok(await p3.evaluate(() => localStorage.getItem('dashboard.db.v1') === null), 'alte lokale Kopie vom Gerät entfernt');

  console.log('Kalender-Abo (Konto)');
  await p1.goto(BASE + '/einstellungen');
  const card = p1.getByTestId('calendar-card');
  await card.getByLabel('Kalender-Link').fill('webcal://p52-caldav.icloud.com/published/2/TESTabcd');
  await card.getByRole('button', { name: 'Hinzufügen' }).click();
  ok(await until(async () => ((await state()).meta['11111111-1111-1111-1111-111111111111'] || {}).calendar_urls?.length === 1), 'Link im Konto gespeichert (nicht in der Datenbank-Tabelle)');
  ok(await visible(card.getByText(/Kalender nicht erreichbar|Termine?$/).first(), 15000), 'Server hat die Anmeldung akzeptiert und den Kalender versucht');
  ok((await card.getByText('Bitte neu anmelden').count()) === 0, 'kein Anmeldefehler');
  const anon = await p1.request.post(BASE + '/api/kalender', { data: { urls: [] } });
  ok(anon.status() === 401, 'ohne Anmeldung → 401');
  const fake = await p1.request.post(BASE + '/api/kalender', { data: { urls: [] }, headers: { authorization: 'Bearer tok-gibtsnicht' } });
  ok(fake.status() === 401, 'mit falschem Schlüssel → 401');
  await p2.goto(BASE + '/einstellungen');
  ok(await visible(p2.getByTestId('calendar-card').getByText('Kalender 1'), 8000), 'zweites Gerät sieht den Kalender-Link');

  const rls = (await state()).db.todos.every((t) => t.user_id === '11111111-1111-1111-1111-111111111111');
  ok(rls, 'alle Zeilen gehören dem Nutzer');
  ok(errors.length === 0, 'keine Seitenfehler ' + errors.join(' | '));
  await browser.close();
  console.log(failed ? `\n${failed} FEHLGESCHLAGEN` : '\nALLE CLOUD-TESTS BESTANDEN');
  process.exit(failed ? 1 : 0);
})();
