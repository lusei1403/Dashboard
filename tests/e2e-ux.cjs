// Browser-Tests für die neuen Funktionen (Navigation, Heute, Wischen, Wiederholung, Fokus, Rückblick, Suche).
// Ausführen wie tests/e2e.cjs. Nur einzelne Abschnitte: ONLY=nav,heute node tests/e2e-ux.cjs
const { chromium, devices } = require('playwright');
const BASE = 'http://localhost:3100';
let failed = 0;
const ok = (cond, msg) => { console.log((cond ? '  ✓ ' : '  ✗ ') + msg); if (!cond) failed++; };
const only = (process.env.ONLY || '').split(',').filter(Boolean);
const run = (name) => !only.length || only.includes(name);
const visible = (loc, ms = 5000) => loc.waitFor({ state: 'visible', timeout: ms }).then(() => true, () => false);

async function swipe(page, el, dx, dy = 0) {
  const cdp = await page.context().newCDPSession(page);
  const b = await el.boundingBox();
  const sx = b.x + b.width / 2, sy = b.y + Math.min(b.height / 2, 24);
  const t = (type, x, y) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: type === 'touchEnd' ? [] : [{ x, y, id: 1 }] });
  await t('touchStart', sx, sy);
  for (let i = 1; i <= 8; i++) { await t('touchMove', sx + (dx * i) / 8, sy + (dy * i) / 8); await page.waitForTimeout(12); }
  await t('touchEnd');
  await page.waitForTimeout(500);
}

(async () => {
  const browser = await chromium.launch();
  const errors = [];
  const watch = (p) => { p.on('pageerror', (e) => errors.push(e.message)); p.on('console', (m) => m.type() === 'error' && errors.push(m.text())); };
  const phoneCtx = () => browser.newContext({ ...devices['iPhone 14'], timezoneId: 'Europe/Vienna', locale: 'de-AT' });
  const deskCtx = () => browser.newContext({ viewport: { width: 1440, height: 900 }, timezoneId: 'Europe/Vienna', locale: 'de-AT' });

  if (run('nav')) {
    console.log('Navigation');
    const c = await phoneCtx(); const m = await c.newPage(); watch(m);
    await m.goto(BASE + '/');
    const nav = m.getByRole('navigation', { name: 'Hauptnavigation' });
    await nav.waitFor();
    const labels = (await nav.getByRole('link').allInnerTexts()).map((s) => s.trim());
    ok(JSON.stringify(labels) === JSON.stringify(['Heute', 'To-dos', 'Planen', 'Gesundheit']), 'Handy: 4 Reiter ' + labels.join(' · '));
    await nav.getByRole('link', { name: 'Planen' }).click();
    await m.waitForURL('**/woche');
    const tabs = m.getByRole('navigation', { name: 'Planen' });
    ok(await visible(tabs), 'Umschalter Woche · Morgen · Rückblick');
    await tabs.getByRole('link', { name: 'Morgen' }).click();
    await m.waitForURL('**/morgen');
    ok((await nav.getByRole('link', { name: 'Planen' }).getAttribute('aria-current')) === 'page', 'Planen bleibt auf /morgen markiert');
    await tabs.getByRole('link', { name: 'Rückblick' }).click();
    await m.waitForURL('**/rueckblick');
    ok(true, 'Rückblick erreichbar');
    await m.getByRole('button', { name: 'Profil-Menü' }).click();
    ok(await visible(m.getByRole('menuitem', { name: 'Einstellungen' })), 'Profil-Menü: Einstellungen');
    ok(await visible(m.getByRole('menuitem', { name: /Dunkel|Hell/ }).first()), 'Profil-Menü: Hell/Dunkel');
    await m.getByRole('menuitem', { name: 'Einstellungen' }).click();
    await m.waitForURL('**/einstellungen');
    ok(true, 'Einstellungen geöffnet');
    await c.close();
    const d = await deskCtx(); const p = await d.newPage(); watch(p);
    await p.goto(BASE + '/');
    const side = p.getByRole('navigation', { name: 'Seitennavigation' });
    await side.waitFor();
    const sl = (await side.getByRole('link').allInnerTexts()).map((s) => s.trim());
    ok(sl.slice(0, 4).join('|') === 'Heute|To-dos|Planen|Gesundheit', 'PC-Seitenleiste: ' + sl.join(' · '));
    await d.close();
  }

  console.log(errors.length ? 'Konsolenfehler:\n' + errors.join('\n') : 'Keine Konsolenfehler');
  if (errors.length) failed++;
  console.log(failed ? `\n${failed} TEST(S) FEHLGESCHLAGEN` : '\nALLE TESTS BESTANDEN');
  await browser.close();
  process.exit(failed ? 1 : 0);
})();
