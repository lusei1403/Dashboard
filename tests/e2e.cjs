// Browser-Tests der wichtigsten Abläufe (inkl. Drag & Drop mit Maus und Touch).
// Ausführen: App mit "npm run build && PORT=3100 npm start" starten, dann "node tests/e2e.cjs".
// Benötigt Playwright mit Chromium (nicht Teil der App-Abhängigkeiten).
const { chromium, devices } = require('playwright');
const BASE = 'http://localhost:3100';
let failed = 0;
const ok = (cond, msg) => { console.log((cond ? '  ✓ ' : '  ✗ ') + msg); if (!cond) failed++; };

async function mouseDrag(page, from, to, opts = {}) {
  const a = await from.boundingBox(); const b = await to.boundingBox();
  const sx = a.x + a.width / 2, sy = a.y + Math.min(a.height / 2, 20);
  const vh = page.viewportSize().height;
  const tx = b.x + b.width / 2 + (opts.dx || 0), ty = Math.min(vh - 10, Math.max(10, b.y + (opts.ty != null ? opts.ty : b.height / 2)));
  await page.mouse.move(sx, sy); await page.mouse.down();
  await page.mouse.move(sx + 10, sy + 10, { steps: 3 });
  await page.mouse.move(tx, ty, { steps: 15 });
  await page.waitForTimeout(150);
  await page.mouse.move(tx, ty + 1, { steps: 2 });
  await page.mouse.up();
  await page.waitForTimeout(300);
}

async function touchDrag(page, from, to, opts = {}) {
  const cdp = await page.context().newCDPSession(page);
  const a = await from.boundingBox(); const b = await to.boundingBox();
  const sx = a.x + a.width / 2, sy = a.y + Math.min(a.height / 2, 20);
  const tx = b.x + b.width / 2, ty = b.y + b.height / 2;
  const t = (type, x, y) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: type === 'touchEnd' ? [] : [{ x, y, id: 1 }] });
  await t('touchStart', sx, sy);
  await page.waitForTimeout(300); // gedrückt halten
  const steps = 15;
  for (let i = 1; i <= steps; i++) { await t('touchMove', sx + (tx - sx) * i / steps, sy + (ty - sy) * i / steps); await page.waitForTimeout(16); }
  await page.waitForTimeout(150);
  await t('touchMove', tx, ty + 1);
  await t('touchEnd');
  await page.waitForTimeout(400);
}

(async () => {
  const browser = await chromium.launch();
  const errors = [];
  const watch = (p) => { p.on('pageerror', (e) => errors.push(e.message)); p.on('console', (m) => m.type() === 'error' && errors.push(m.text())); };

  // ---------- PC ----------
  const desk = await browser.newContext({ viewport: { width: 1440, height: 900 }, timezoneId: 'Europe/Vienna', locale: 'de-AT' });
  const p = await desk.newPage(); watch(p);

  console.log('Kanban (Maus)');
  await p.goto(BASE + '/todos'); await p.waitForSelector('[data-testid=todo-card]');
  const backlogCard = p.locator('[data-testid=column-backlog] [data-testid=todo-card]').first();
  const title = (await backlogCard.innerText()).split('\n')[0];
  await mouseDrag(p, backlogCard, p.locator('[data-testid=column-today]'), { ty: 60 });
  ok(await p.locator('[data-testid=column-today]').getByText(title).count() === 1, `„${title}“ nach Heute gezogen`);
  ok(await p.locator('[data-testid=column-backlog]').getByText(title).count() === 0, 'nicht mehr im Backlog');
  await p.reload(); await p.waitForSelector('[data-testid=todo-card]');
  ok(await p.locator('[data-testid=column-today]').getByText(title).count() === 1, 'bleibt nach Neuladen gespeichert');
  // Reihenfolge innerhalb der Spalte
  const todayCards = p.locator('[data-testid=column-today] [data-testid=todo-card]');
  const firstT = (await todayCards.nth(0).innerText()).split('\n')[0];
  await mouseDrag(p, todayCards.nth(0), todayCards.nth(2), { ty: 40 });
  const newOrder = await todayCards.evaluateAll((els) => els.map((e) => e.innerText.split('\n')[0]));
  ok(newOrder.indexOf(firstT) > 0, `Reihenfolge geändert (${firstT} jetzt an Position ${newOrder.indexOf(firstT) + 1})`);
  // Abhaken
  await p.locator('[data-testid=column-today] [data-testid=todo-card]').first().locator('button[role=checkbox]').click();
  await p.waitForTimeout(300);
  ok(await p.locator('[data-testid=column-done] [data-testid=todo-card]').count() === 3, 'Abhaken verschiebt nach Erledigt');

  console.log('Schnell hinzufügen');
  const qa = p.getByLabel('Neues To-do').first();
  await qa.fill('Testaufgabe Quick #arbeit !1 45m @morgen');
  await qa.press('Enter'); await p.waitForTimeout(300);
  const card = p.locator('[data-testid=todo-card]', { hasText: 'Testaufgabe Quick' });
  ok(await card.count() === 1, 'To-do angelegt');
  const cardText = await card.innerText();
  ok(/Hoch/.test(cardText) && /45 min/.test(cardText) && /Morgen/.test(cardText), 'Priorität, Dauer und Tag erkannt: ' + cardText.replace(/\n/g, ' | '));

  console.log('Bearbeiten-Dialog');
  await card.getByText('Testaufgabe Quick').click();
  await p.locator('#todo-title').fill('Testaufgabe bearbeitet');
  await p.locator('#todo-note').fill('Eine Notiz');
  await p.getByRole('button', { name: 'Speichern' }).click(); await p.waitForTimeout(300);
  ok(await p.getByText('Testaufgabe bearbeitet').count() === 1, 'Titel geändert');

  console.log('Wochenansicht (Maus)');
  await p.goto(BASE + '/woche'); await p.waitForSelector('[data-testid=tray]');
  const trayItem = p.locator('[data-testid=tray] [data-testid=week-todo]').first();
  await trayItem.scrollIntoViewIfNeeded();
  const trayTitle = (await trayItem.innerText()).split('\n')[0];
  const days = await p.locator('[data-testid^=day-]').evaluateAll((els) => els.map((e) => e.dataset.day));
  const targetDay = days[6];
  await mouseDrag(p, trayItem, p.locator(`[data-testid=day-${targetDay}]`));
  ok(await p.locator(`[data-testid=day-${targetDay}]`).getByText(trayTitle).count() === 1, `„${trayTitle}“ auf Sonntag gezogen`);
  // zurück in die Ablage
  await mouseDrag(p, p.locator(`[data-testid=day-${targetDay}] [data-testid=week-todo]`).first(), p.locator('[data-testid=tray]'));
  ok(await p.locator('[data-testid=tray]').getByText(trayTitle).count() === 1, 'zurück in „Noch ohne Tag“');
  // Termin anlegen
  await p.getByRole('button', { name: 'Termin', exact: true }).click();
  await p.locator('#ev-title').fill('Testtermin Friseur');
  await p.locator('#ev-start').fill('15:00');
  await p.getByRole('button', { name: 'Anlegen' }).click(); await p.waitForTimeout(300);
  ok(await p.getByText('Testtermin Friseur').count() === 1, 'Termin angelegt');

  console.log('Tagesplan morgen');
  await p.goto(BASE + '/morgen'); await p.waitForSelector('[data-testid=timeline]');
  const trayTodo = p.locator('[data-testid=plan-tray] [data-testid=tray-todo]', { hasText: 'Laufrunde' });
  await trayTodo.scrollIntoViewIfNeeded();
  await p.locator('[data-testid="slot-12:00"]').evaluate((e) => e.scrollIntoView({ block: 'center' }));
  await p.evaluate(() => { window.__log = []; addEventListener('scroll', () => window.__log.push(Math.round(scrollY) + '@' + Math.round(performance.now()) + (document.querySelector('[data-testid=drop-preview]') ? 'P' : '')), true); window.__t0 = performance.now(); });
  await mouseDrag(p, trayTodo, p.locator('[data-testid="slot-12:00"]'));
  const block = p.locator('[data-testid=plan-todo]', { hasText: 'Laufrunde' });
  ok(await block.count() === 1 && /12:00–12:45/.test(await block.innerText()), 'Laufrunde in 12:00 eingeplant (45 min)');
  ok(await p.locator('[data-testid=conflict-banner]').count() === 0, 'keine Überschneidung');
  // Block auf 10:30 verschieben -> Überschneidung mit Workshop
  const bb = await block.boundingBox();
  await p.mouse.move(bb.x + 20, bb.y + 8); await p.mouse.down();
  await p.mouse.move(bb.x + 25, bb.y + 15, { steps: 3 });
  await p.mouse.move(bb.x + 25, bb.y + 8 - 3 * 44, { steps: 15 }); await p.waitForTimeout(100);
  ok(await p.locator('[data-testid=drop-preview]').count() === 1, 'Vorschau beim Ziehen sichtbar');
  await p.mouse.up(); await p.waitForTimeout(300);
  ok(/10:30–11:15/.test(await block.innerText()), 'Block auf 10:30 verschoben: ' + (await block.innerText()).replace(/\n/g, ' '));
  ok(await p.locator('[data-testid=conflict-banner]').count() === 1, 'Überschneidung wird gemeldet');
  ok(await block.getAttribute('data-overlap') === 'true', 'Block rot markiert');
  // Länge ändern
  const handle = block.locator('[data-testid=resize-handle]');
  const hb = await handle.boundingBox();
  await p.mouse.move(hb.x + hb.width / 2, hb.y + hb.height / 2); await p.mouse.down();
  await p.mouse.move(hb.x + hb.width / 2, hb.y + hb.height / 2 + 44, { steps: 8 });
  await p.mouse.up(); await p.waitForTimeout(300);
  ok(/10:30–11:45/.test(await block.innerText()), 'Länge per Ziehen auf 75 min geändert: ' + (await block.innerText()).replace(/\n/g, ' '));
  // zurück in die Ablage
  await mouseDrag(p, block, p.locator('[data-testid=plan-tray]'));
  ok(await p.locator('[data-testid=plan-todo]', { hasText: 'Laufrunde' }).count() === 0, 'zurück in „Noch ohne Uhrzeit“');

  console.log('Gesundheit');
  await p.goto(BASE + '/gesundheit'); await p.waitForSelector('[data-testid=health-form]');
  const t0 = Date.now();
  await p.getByLabel('Schlaf Stunden').fill('7'); await p.getByLabel('Schlaf Minuten').fill('45');
  await p.getByLabel('Schritte', { exact: true }).fill('9876');
  await p.getByLabel('Ruhepuls', { exact: true }).fill('56');
  await p.getByLabel('Gewicht', { exact: true }).fill('74,2');
  await p.getByRole('button', { name: 'Laufen' }).click();
  await p.getByTestId('health-form').getByRole('button', { name: '30 min' }).click();
  await p.getByRole('radio', { name: /^4/ }).click();
  await p.getByRole('button', { name: 'Speichern' }).click(); await p.waitForTimeout(300);
  ok(await p.getByText('Gespeichert für Heute').count() >= 1, `Tageswerte gespeichert`);
  const firstRow = await p.locator('ul.divide-y li').first().innerText();
  ok(/Heute/.test(firstRow) && /9.?876 Schritte/.test(firstRow) && /Laufen 30 min/.test(firstRow), 'Eintrag in Liste: ' + firstRow.replace(/\n/g, ' '));
  await p.getByRole('radio', { name: '90 Tage' }).click(); await p.waitForTimeout(200);
  ok(await p.locator('[data-testid=chart-weightKg] .recharts-line-curve').count() === 1, 'Diagramm 90 Tage');

  console.log('Start');
  await p.goto(BASE + '/'); await p.waitForSelector('[data-testid=top-todos]');
  ok(await p.locator('[data-testid=top-todos] button[role=checkbox]').count() === 3, 'Top 3 To-dos');
  const strip = await p.getByTestId('health-strip').innerText();
  ok(strip.includes('Verlauf') && strip.includes('7:45 h'), 'Gesundheitszeile zeigt heutigen Eintrag (Schlaf 7:45 h)');

  console.log('Abend-Review');
  await p.goto(BASE + '/review'); await p.waitForSelector('[data-testid=review-item]');
  const n = await p.locator('[data-testid=review-item]').count();
  await p.getByTestId('move-all').click(); await p.waitForTimeout(300);
  ok(await p.locator('[data-testid=review-item]').count() === 0, `${n} offene To-dos mit einem Klick auf morgen verschoben`);
  await p.getByRole('button', { name: 'Rückgängig' }).click(); await p.waitForTimeout(300);
  ok(await p.locator('[data-testid=review-item]').count() === n, 'Rückgängig funktioniert');
  await p.locator('[data-testid=review-item]').first().getByRole('button', { name: /auf morgen verschieben/ }).click(); await p.waitForTimeout(300);
  ok(await p.locator('[data-testid=review-item]').count() === n - 1, 'einzelnes To-do auf morgen');
  await p.goto(BASE + '/morgen'); await p.waitForSelector('[data-testid=plan-tray]');
  ok(await p.locator('[data-testid=plan-tray] [data-testid=tray-todo]').count() >= 4, 'erscheint im Tagesplan morgen');
  await desk.close();

  // ---------- iPhone (Touch) ----------
  console.log('iPhone: Kanban per Touch');
  const phone = await browser.newContext({ ...devices['iPhone 14'], timezoneId: 'Europe/Vienna', locale: 'de-AT' });
  const m = await phone.newPage(); watch(m);
  await m.goto(BASE + '/todos'); await m.waitForSelector('[data-testid=todo-card]');
  const mc = m.locator('[data-testid=column-week] [data-testid=todo-card]').first();
  const mt = (await mc.innerText()).split('\n')[0];
  await mc.evaluate((e) => e.scrollIntoView({ block: 'center' })); await m.waitForTimeout(200);
  await touchDrag(m, mc, m.locator('[data-testid=column-today] [data-testid=todo-card]').last());
  ok(await m.locator('[data-testid=column-today]').getByText(mt).count() === 1, `„${mt}“ per Touch auf „Heute“ gezogen`);
  // normales Wischen scrollt (kein Drag)
  const before = await m.locator('[data-testid=column-backlog] [data-testid=todo-card]').count();
  const done = m.locator('[data-testid=column-done] [data-testid=todo-card]').first();
  ok(!(await done.isVisible()), 'Erledigt zugeklappt');
  await m.getByRole('button', { name: /^Erledigt/ }).click(); await m.waitForTimeout(300);
  ok(await done.isVisible(), 'Antippen klappt „Erledigt“ auf');
  ok(before === await m.locator('[data-testid=column-backlog] [data-testid=todo-card]').count(), 'nichts versehentlich verschoben');

  console.log('iPhone: Woche per Touch');
  await m.goto(BASE + '/woche'); await m.waitForSelector('[data-testid=tray]');
  const wDays = await m.locator('[data-testid^=day-]').evaluateAll((els) => els.map((e) => e.dataset.day));
  const todayISO = await m.evaluate(() => new Intl.DateTimeFormat('en-CA', { timeZone: 'Europe/Vienna' }).format(new Date()));
  // Samstag muss in der Zukunft liegen (sonst wandert das To-do zurück auf heute) → ggf. nächste Woche
  let sat = wDays[5];
  let dayItem = m.locator(`[data-testid=day-${todayISO}] [data-testid=week-todo]`).first();
  if (sat <= todayISO) {
    await m.getByRole('button', { name: 'Nächste Woche' }).click(); await m.waitForTimeout(300);
    const next = await m.locator('[data-testid^=day-]').evaluateAll((els) => els.map((e) => e.dataset.day));
    sat = next[5];
    dayItem = m.locator(`[data-testid=day-${next[0]}] [data-testid=week-todo]`).first();
  }
  await dayItem.evaluate((e) => e.scrollIntoView({ block: 'center' })); await m.waitForTimeout(300);
  const dt = (await dayItem.innerText()).split('\n')[0];
  await touchDrag(m, dayItem, m.getByTestId(`chip-${sat}`));
  ok(await m.locator(`[data-testid=day-${sat}]`).getByText(dt).count() === 1, `„${dt}“ per Touch auf Samstag gezogen`);

  console.log('iPhone: Tagesplan per Touch');
  await m.goto(BASE + '/morgen'); await m.waitForSelector('[data-testid=plan-tray]');
  const ti = m.locator('[data-testid=plan-tray] [data-testid=tray-todo]').first();
  const tt = (await ti.innerText()).split('\n')[0];
  await touchDrag(m, ti, m.locator('[data-testid="slot-08:30"]'));
  const mb = m.locator('[data-testid=plan-todo]', { hasText: tt });
  ok(await mb.count() === 1 && /08:30–/.test(await mb.innerText()), `„${tt}“ per Touch auf 08:30 gelegt`);

  console.log('PWA');
  const man = await (await m.request.get(BASE + '/manifest.webmanifest')).json();
  ok(man.display === 'standalone' && man.icons.length === 3, 'Manifest ok');
  const swReady = await m.evaluate(async () => { const r = await navigator.serviceWorker.ready; return !!r.active; });
  ok(swReady, 'Service Worker aktiv');
  await phone.close();

  console.log(errors.length ? 'Konsolenfehler:\n' + errors.join('\n') : 'Keine Konsolenfehler');
  console.log(failed ? `\n${failed} TEST(S) FEHLGESCHLAGEN` : '\nALLE TESTS BESTANDEN');
  await browser.close();
  process.exit(failed ? 1 : 0);
})();
