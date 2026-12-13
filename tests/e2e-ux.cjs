// Browser-Tests für die neuen Funktionen (Navigation, Heute, Wischen, Wiederholung, Fokus, Rückblick, Suche).
// Ausführen wie tests/e2e.cjs. Nur einzelne Abschnitte: ONLY=nav,heute node tests/e2e-ux.cjs
const { chromium, devices } = require('playwright');
const BASE = 'http://localhost:3100';
let failed = 0;
const ok = (cond, msg) => { console.log((cond ? '  ✓ ' : '  ✗ ') + msg); if (!cond) failed++; };
const only = (process.env.ONLY || '').split(',').filter(Boolean);
const run = (name) => !only.length || only.includes(name);
const hidden = (loc, ms = 3000) => loc.waitFor({ state: 'hidden', timeout: ms }).then(() => true, () => false);
const visible = (loc, ms = 5000) => loc.waitFor({ state: 'visible', timeout: ms }).then(() => true, () => false);

async function swipe(page, el, dx, dy = 0, { hold = 0, steps = 8, stepMs = 12 } = {}) {
  const cdp = await page.context().newCDPSession(page);
  const b = await el.boundingBox();
  const sx = b.x + b.width / 2, sy = b.y + Math.min(b.height / 2, 24);
  const t = (type, x, y) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: type === 'touchEnd' ? [] : [{ x, y, id: 1 }] });
  await t('touchStart', sx, sy);
  if (hold) { await t('touchMove', sx + 2, sy + 1); await page.waitForTimeout(hold); }
  for (let i = 1; i <= steps; i++) { await t('touchMove', sx + (dx * i) / steps, sy + (dy * i) / steps); await page.waitForTimeout(stepMs); }
  await t('touchEnd');
  await page.waitForTimeout(500);
}

(async () => {
  const browser = await chromium.launch();
  const errors = [];
  const watch = (p) => { p.on('pageerror', (e) => errors.push(e.message)); p.on('console', (m) => m.type() === 'error' && errors.push(m.text())); };
  const withTimeout = async (c) => { c.setDefaultTimeout(8000); return c; };
  const phoneCtx = () => browser.newContext({ ...devices['iPhone 14'], timezoneId: 'Europe/Vienna', locale: 'de-AT' }).then(withTimeout);
  const deskCtx = () => browser.newContext({ viewport: { width: 1440, height: 900 }, timezoneId: 'Europe/Vienna', locale: 'de-AT' }).then(withTimeout);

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

  if (run('heute')) {
    console.log('Heute');
    const day = new Intl.DateTimeFormat('en-CA', { timeZone: 'Europe/Vienna' }).format(new Date());
    const at = (hm) => new Date(`${day}T${hm}:00+01:00`);
    const c = await phoneCtx(); await c.clock.setFixedTime(at('08:30'));
    const m = await c.newPage(); watch(m);
    await m.goto(BASE + '/');
    ok(await visible(m.getByRole('heading', { name: 'Guten Morgen' })), 'Gruß „Guten Morgen“ um 8:30');
    const ring = m.getByTestId('progress-ring');
    ok(/\d+ von \d+/.test(await ring.innerText().catch(() => '')), 'Fortschrittsring: ' + (await ring.innerText().catch(() => '–')).replace(/\n/g, ' '));
    const ne = m.getByTestId('next-event');
    const neText = await ne.innerText().catch(() => '');
    ok(neText.includes('Team-Daily') && neText.includes('in 30 min'), 'Nächster Termin mit Countdown: ' + neText.replace(/\n/g, ' '));
    ok(await visible(m.getByTestId('top-todos')), 'Top 3 sichtbar');
    const strip = m.getByTestId('health-strip');
    ok(await visible(strip) && (await strip.getByTestId('health-metric').count()) === 4, 'Gesundheit als eine Zeile mit 4 Werten');
    ok((await m.getByTestId('health-cards').count()) === 0, 'keine 6 großen Gesundheitskacheln mehr');
    ok((await m.getByTestId('evening-card').count()) === 0, 'morgens keine Abendkarte');
    await c.close();
    const c2 = await phoneCtx(); await c2.clock.setFixedTime(at('18:15'));
    const m2 = await c2.newPage(); watch(m2);
    await m2.goto(BASE + '/');
    ok(await visible(m2.getByRole('heading', { name: 'Guten Abend' })), 'Gruß „Guten Abend“ um 18:15');
    const ec = m2.getByTestId('evening-card');
    ok(await visible(ec), 'Abendkarte „Tag abschließen“ ab 17 Uhr');
    ok(await ec.click().then(() => m2.waitForURL('**/review')).then(() => true, () => false), 'Abendkarte führt zum Abend-Review');
    await c2.close();
  }

  if (run('todos')) {
    console.log('To-dos: Suche, Filter, Wischen');
    const c = await phoneCtx(); const m = await c.newPage(); watch(m);
    await m.goto(BASE + '/todos'); await m.waitForSelector('[data-testid=todo-card]');
    ok((await m.getByRole('button', { name: 'Neues To-do' }).count()) === 0, 'kein zweiter Plus-Knopf mehr');
    ok((await m.getByText('Später').count()) > 0 && (await m.getByText('Backlog').count()) === 0, '„Später“ statt „Backlog“');
    const all = await m.getByTestId('todo-card').count();
    await m.getByRole('button', { name: 'Suchen und filtern' }).click();
    await m.getByPlaceholder('Suchen …').fill('keller');
    await m.waitForTimeout(200);
    ok((await m.getByTestId('todo-card').count()) === 1, 'Suche „keller“ → 1 Treffer (Groß/klein egal)');
    await m.getByPlaceholder('Suchen …').fill('');
    await m.getByRole('button', { name: 'Arbeit', exact: true }).click();
    await m.waitForTimeout(200);
    const work = await m.getByTestId('todo-card').count();
    ok(work > 0 && work < all, `Filter „Arbeit“: ${work} von ${all}`);
    await m.getByRole('button', { name: 'Arbeit', exact: true }).click();
    await m.waitForTimeout(200);
    ok((await m.getByTestId('todo-card').count()) === all, 'Filter wieder aus → alle');
    await m.getByRole('button', { name: /^Später/ }).click();

    const col = (s) => m.locator(`[data-testid=column-${s}] [data-testid=todo-card]`);
    const doneBefore = await col('done').count();
    const first = col('backlog').first();
    const title1 = (await first.innerText()).split('\n')[0];
    await swipe(m, first, 160);
    ok(await visible(m.locator('[data-testid=confetti]'), 1500), 'Konfetti beim Erledigen');
    ok((await col('done').count()) === doneBefore + 1 && (await m.locator('[data-testid=column-done]').getByText(title1).count()) === 1, `nach rechts gewischt → „${title1}“ erledigt`);
    await m.getByRole('button', { name: 'Rückgängig' }).click();
    await m.waitForTimeout(400);
    ok((await m.locator('[data-testid=column-backlog]').getByText(title1).count()) === 1, 'Rückgängig → wieder offen');

    const second = col('backlog').nth(1);
    const title2 = (await second.innerText()).split('\n')[0];
    await swipe(m, second, -160);
    const tomorrow = await m.evaluate(() => { const d = new Date(Date.now() + 864e5); return new Intl.DateTimeFormat('en-CA', { timeZone: 'Europe/Vienna' }).format(d); });
    const planned = await m.evaluate((t) => JSON.parse(localStorage.getItem('dashboard.db.v1')).todos.find((x) => x.title === t).plannedDate, title2);
    ok(planned === tomorrow, `nach links gewischt → „${title2}“ auf morgen (${planned})`);
    ok(await visible(m.getByText(/auf morgen/i).first(), 2000), 'Hinweis „auf morgen“');

    const snap = await m.evaluate(() => JSON.parse(localStorage.getItem('dashboard.db.v1')).todos.map((t) => t.status + t.plannedDate).join());
    await swipe(m, col('backlog').first(), 6, -220);
    await m.waitForTimeout(300);
    const snap2 = await m.evaluate(() => JSON.parse(localStorage.getItem('dashboard.db.v1')).todos.map((t) => t.status + t.plannedDate).join());
    ok(snap === snap2, 'senkrecht scrollen über Karten verändert nichts');
    await c.close();
  }

  if (run('dialog')) {
    console.log('Dialog: Wiederholung + Unteraufgaben');
    const d = await deskCtx(); const p = await d.newPage(); watch(p);
    await p.goto(BASE + '/todos'); await p.waitForSelector('[data-testid=todo-card]');
    const db = () => p.evaluate(() => JSON.parse(localStorage.getItem('dashboard.db.v1')).todos);
    const today = await p.evaluate(() => new Intl.DateTimeFormat('en-CA', { timeZone: 'Europe/Vienna' }).format(new Date()));
    const plus7 = await p.evaluate(() => new Intl.DateTimeFormat('en-CA', { timeZone: 'Europe/Vienna' }).format(new Date(Date.now() + 7 * 864e5)));
    await p.getByRole('button', { name: 'Neues To-do' }).click();
    const dlg = p.getByRole('dialog');
    await dlg.getByLabel('Titel').fill('Müll rausbringen');
    await dlg.getByLabel('Geplant für').fill(today);
    await dlg.getByLabel('Wiederholen').selectOption('weekly');
    const sub = dlg.getByPlaceholder('Unteraufgabe hinzufügen …');
    await sub.fill('Sack zubinden'); await sub.press('Enter');
    await sub.fill('Tonne rausstellen'); await sub.press('Enter');
    ok((await dlg.getByRole('checkbox', { name: /Sack zubinden|Tonne rausstellen/ }).count()) === 2, 'zwei Unteraufgaben im Dialog');
    await dlg.getByRole('button', { name: 'Löschen: Tonne rausstellen' }).click();
    ok((await dlg.getByRole('checkbox').count()) === 1, 'Unteraufgabe löschen');
    await sub.fill('Tonne rausstellen'); await sub.press('Enter');
    ok(await visible(dlg), 'Enter in der Checkliste schließt den Dialog nicht');
    await dlg.getByRole('button', { name: 'Anlegen' }).click();
    await dlg.waitFor({ state: 'hidden' });
    const card = p.getByTestId('todo-card').filter({ hasText: 'Müll rausbringen' });
    ok(await visible(card.getByLabel('Wiederholt sich')), 'Karte: Wiederholungs-Symbol');
    ok(await visible(card.getByText('0/2')), 'Karte: 0/2 Unteraufgaben');
    const t = (await db()).find((x) => x.title === 'Müll rausbringen');
    ok(t.recurrence === 'weekly' && t.subtasks.map((s) => s.title).join('|') === 'Sack zubinden|Tonne rausstellen', 'gespeichert: wöchentlich + Reihenfolge');

    await card.getByRole('button').filter({ hasText: 'Müll rausbringen' }).click();
    await dlg.getByRole('checkbox', { name: 'Sack zubinden' }).click();
    await p.waitForTimeout(300);
    await dlg.getByRole('button', { name: 'Abbrechen' }).click();
    ok(await visible(card.getByText('1/2')), 'abhaken → Karte zeigt 1/2 (sofort gespeichert)');

    await card.getByRole('checkbox', { name: 'Als erledigt markieren' }).click();
    await p.waitForTimeout(600);
    const all = (await db()).filter((x) => x.title === 'Müll rausbringen');
    const next = all.find((x) => x.status !== 'done');
    ok(all.length === 2 && next && next.plannedDate === plus7, `erledigt → neues To-do am ${next && next.plannedDate} (erwartet ${plus7})`);
    ok(next && next.subtasks.every((s) => !s.done), 'Unteraufgaben beim nächsten Mal wieder offen');
    await d.close();

    const c = await phoneCtx(); const m = await c.newPage(); watch(m);
    await m.goto(BASE + '/todos'); await m.waitForSelector('[data-testid=todo-card]');
    await m.getByPlaceholder(/Neues To-do/).fill('Blumen gießen *werktags');
    await m.getByPlaceholder(/Neues To-do/).press('Enter');
    await m.waitForTimeout(400);
    const q = await m.evaluate(() => JSON.parse(localStorage.getItem('dashboard.db.v1')).todos.find((x) => x.title === 'Blumen gießen'));
    ok(q && q.recurrence === 'weekdays', 'Schnelleingabe „*werktags“ → werktags');
    await c.close();
  }

  if (run('focus')) {
    console.log('Fokus-Timer');
    const c = await phoneCtx(); const m = await c.newPage(); watch(m);
    await m.goto(BASE + '/');
    const card = m.getByTestId('top-todos').locator('div.group').first();
    await card.waitFor();
    const title = (await card.innerText()).split('\n')[0];
    await card.getByRole('button', { name: 'Fokus starten' }).click();
    const pill = m.getByTestId('focus-pill');
    ok(await visible(pill), 'Fokus-Leiste erscheint');
    ok((await pill.innerText()).includes(title), `zeigt „${title}“`);
    ok(/2[45]:\d\d/.test(await pill.innerText()), 'zählt von 25:00 herunter: ' + (await pill.innerText()).replace(/\n/g, ' '));
    const navBox = await m.getByRole('navigation', { name: 'Hauptnavigation' }).boundingBox();
    const pillBox = await pill.boundingBox();
    ok(pillBox.y + pillBox.height <= navBox.y + 1, 'liegt über der unteren Leiste');
    await m.reload();
    ok(await visible(pill), 'nach Neuladen noch da');
    await m.getByRole('link', { name: 'To-dos' }).click(); await m.waitForURL('**/todos');
    ok(await visible(pill), 'bleibt beim Seitenwechsel');
    await pill.getByRole('button', { name: 'Pause' }).click();
    const t1 = await pill.innerText(); await m.waitForTimeout(1500);
    ok((await pill.innerText()) === t1 && (await pill.getByRole('button', { name: 'Weiter' }).count()) === 1, 'Pause hält die Zeit an');
    await pill.getByRole('button', { name: 'Weiter' }).click();
    // 40 s vorspulen, damit 1 Minute gebucht wird
    await m.evaluate(() => { const k = 'dashboard.focus.v1'; const s = JSON.parse(localStorage.getItem(k)); s.startedAt -= 40000; localStorage.setItem(k, JSON.stringify(s)); });
    await pill.getByRole('button', { name: 'Fokus beenden' }).click();
    ok(await pill.waitFor({ state: 'hidden', timeout: 3000 }).then(() => true, () => false), 'Stopp → Leiste weg');
    await m.waitForTimeout(400);
    const fm = await m.evaluate((t) => JSON.parse(localStorage.getItem('dashboard.db.v1')).todos.find((x) => x.title === t).focusMin, title);
    ok(fm >= 1, `Fokuszeit gebucht (${fm} min)`);
    await c.close();
  }

  if (run('rueckblick')) {
    console.log('Wochenrückblick');
    const c = await phoneCtx(); const m = await c.newPage(); watch(m);
    await m.goto(BASE + '/rueckblick');
    const done = m.getByTestId('week-done');
    await done.waitFor();
    const expected = await m.evaluate(() => {
      const f = (d) => new Intl.DateTimeFormat('en-CA', { timeZone: 'Europe/Vienna' }).format(d);
      const today = f(new Date());
      const dow = (new Date(today + 'T12:00:00Z').getUTCDay() + 6) % 7;
      const start = f(new Date(Date.parse(today + 'T12:00:00Z') - dow * 864e5));
      const end = f(new Date(Date.parse(start + 'T12:00:00Z') + 6 * 864e5));
      return JSON.parse(localStorage.getItem('dashboard.db.v1')).todos
        .filter((t) => t.status === 'done' && t.completedAt && f(new Date(t.completedAt)) >= start && f(new Date(t.completedAt)) <= end).length;
    });
    const shown = Number((await done.innerText()).match(/\d+/)[0]);
    ok(shown === expected && expected > 0, `Erledigt diese Woche: ${shown} (erwartet ${expected})`);
    for (const id of ['week-focus', 'week-sleep', 'week-steps']) ok(await visible(m.getByTestId(id)), id + ' sichtbar');
    ok(await visible(m.getByTestId('week-chart').locator('.recharts-bar-rectangle').first()), 'Balken pro Tag');
    await m.getByRole('button', { name: 'Vorherige Woche' }).click();
    ok(await visible(m.getByRole('button', { name: 'Diese Woche' })), 'Vorwoche wählbar, „Diese Woche“ führt zurück');
    await c.close();
  }

  if (run('suche')) {
    console.log('Schnellsuche');
    const d = await deskCtx(); const p = await d.newPage(); watch(p);
    await p.goto(BASE + '/'); await p.getByTestId('top-todos').waitFor();
    await p.keyboard.press('Control+k');
    const box = p.getByRole('combobox', { name: 'Suchen' });
    ok(await visible(box), 'Strg+K öffnet die Suche');
    await box.fill('steuer');
    const opt = p.getByRole('option', { name: /Steuerunterlagen sortieren/ });
    ok(await visible(opt), 'Treffer „Steuerunterlagen sortieren“');
    ok((await p.getByRole('option').first().getAttribute('aria-selected')) === 'true', 'erster Treffer vorausgewählt');
    await box.press('Enter');
    ok(await visible(p.getByRole('dialog', { name: 'To-do bearbeiten' })), 'Enter öffnet den To-do-Dialog');
    ok((await p.getByRole('dialog').getByLabel('Titel').inputValue()) === 'Steuerunterlagen sortieren', 'richtiges To-do');
    await p.keyboard.press('Escape');
    await p.getByRole('dialog').waitFor({ state: 'hidden' });

    await p.keyboard.press('Control+k');
    await box.fill('woche');
    ok(await visible(p.getByRole('option', { name: /Seite: Woche/ })), 'Seiten werden gefunden');
    await box.press('ArrowDown'); await box.press('ArrowUp');
    await box.fill('Test X');
    ok(await visible(p.getByRole('option', { name: 'Neues To-do: Test X' })), 'Aktion „Neues To-do: Test X“');
    await box.press('Enter');
    await p.waitForTimeout(400);
    const t = await p.evaluate(() => JSON.parse(localStorage.getItem('dashboard.db.v1')).todos.find((x) => x.title === 'Test X'));
    ok(t && t.status === 'today', 'Enter legt „Test X“ für heute an');
    ok(await hidden(box), 'Suche danach geschlossen');

    await p.keyboard.press('Control+k');
    await box.fill('workshop');
    await p.getByRole('option', { name: /Workshop Produktplanung/ }).click();
    await p.waitForURL('**/woche?tag=*');
    const tag = new URL(p.url()).searchParams.get('tag');
    ok(await visible(p.getByText('Workshop Produktplanung').first()), `Termin-Treffer springt zur Woche (${tag})`);

    await p.keyboard.press('Meta+k');
    ok(await visible(box), '⌘K öffnet ebenfalls');
    await p.keyboard.press('Escape');
    ok(await hidden(box), 'Esc schließt');
    await d.close();

    const c = await phoneCtx(); const m = await c.newPage(); watch(m);
    await m.goto(BASE + '/todos');
    await m.getByRole('button', { name: 'Suchen', exact: true }).click();
    const mbox = m.getByRole('combobox', { name: 'Suchen' });
    ok(await visible(mbox), 'Handy: Lupe öffnet die Suche');
    await c.close();
  }

  if (run('wischen')) {
    console.log('Wischen: auch langsam und schräg');
    const c = await phoneCtx(); const m = await c.newPage(); watch(m);
    const db = () => m.evaluate(() => JSON.parse(localStorage.getItem('dashboard.db.v1')).todos);
    await m.goto(BASE + '/');
    const top = () => m.getByTestId('top-todos').locator('div.group').first();
    await top().waitFor();
    let title = (await top().innerText()).split('\n')[0];
    await swipe(m, top(), 170, 0, { hold: 250, steps: 20, stepMs: 25 });
    ok((await db()).find((x) => x.title === title).status === 'done', `Heute: Finger kurz ruhen, dann wischen → „${title}“ erledigt`);
    await m.getByRole('button', { name: 'Rückgängig' }).click(); await m.waitForTimeout(400);
    title = (await top().innerText()).split('\n')[0];
    await swipe(m, top(), 150, 110, { steps: 12, stepMs: 16 });
    ok((await db()).find((x) => x.title === title).status === 'done', 'Heute: schräger Daumen-Wisch erledigt');

    await m.goto(BASE + '/todos'); await m.waitForSelector('[data-testid=todo-card]');
    await m.getByRole('button', { name: /^Später/ }).click();
    const col = (s) => m.locator(`[data-testid=column-backlog] [data-testid=todo-card]`);
    const card = col().first();
    const t2 = (await card.innerText()).split('\n')[0];
    await swipe(m, card, 150, 100, { steps: 12, stepMs: 16 });
    ok((await db()).find((x) => x.title === t2).status === 'done', `Tafel: schräger Wisch → „${t2}“ erledigt`);
    const t3 = (await col().first().innerText()).split('\n')[0];
    await swipe(m, col().first(), 60, 0, { steps: 6, stepMs: 16 });
    await m.waitForTimeout(300);
    ok((await db()).find((x) => x.title === t3).status !== 'done', 'kurzer Wisch (zu wenig) ändert nichts');
    const t4 = (await col().first().innerText()).split('\n')[0];
    await swipe(m, col().first(), -75, 0, { steps: 3, stepMs: 10 });
    const tomorrow = await m.evaluate(() => new Intl.DateTimeFormat('en-CA', { timeZone: 'Europe/Vienna' }).format(new Date(Date.now() + 864e5)));
    ok((await db()).find((x) => x.title === t4).plannedDate === tomorrow, 'schneller kurzer Schwung nach links → morgen');
    await c.close();
  }

  if (run('agenda')) {
    console.log('Woche als Agenda (Handy)');
    const c = await phoneCtx(); const m = await c.newPage(); watch(m);
    await m.goto(BASE + '/woche'); await m.waitForSelector('[data-testid=tray]');
    const today = await m.evaluate(() => new Intl.DateTimeFormat('en-CA', { timeZone: 'Europe/Vienna' }).format(new Date()));
    const boxes = await m.locator('[data-testid^=day-]').evaluateAll((els) => els.map((e) => { const r = e.getBoundingClientRect(); return { x: Math.round(r.left), y: r.top, day: e.dataset.day }; }));
    ok(boxes.length === 7 && boxes.every((b, i) => b.x === boxes[0].x && (i === 0 || b.y > boxes[i - 1].y)), 'alle 7 Tage untereinander');
    ok(await m.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth + 1), 'kein seitliches Scrollen');
    ok(await visible(m.getByTestId('week-legend')), 'Legende Termin · iPhone-Kalender · To-do');
    if (boxes.some((b) => b.day === today)) {
      ok((await m.getByTestId(`chip-${today}`).getByTestId('load-bar').count()) > 0, 'Tageskästchen zeigt Auslastungs-Balken');
      const row = m.getByTestId(`day-${today}`).getByTestId('event-chip').filter({ hasText: 'Team-Daily' });
      const rt = await row.innerText().catch(() => '');
      ok(/^09:00\s*\n/.test(rt.trim()), 'Termin-Zeile beginnt mit der Uhrzeit: ' + rt.replace(/\n/g, ' '));
      ok(await visible(m.getByTestId(`day-${today}`).getByText('To-dos', { exact: true })), 'Trenner „To-dos“ im Tag');
    }
    const empty = m.locator('[data-testid^=day-][data-empty]');
    if (await empty.count()) ok(/frei/.test(await empty.first().innerText()), 'leerer Tag: „frei“');
    const last = boxes[6].day;
    await m.getByTestId(`chip-${last}`).click(); await m.waitForTimeout(700);
    const top = await m.getByTestId(`day-${last}`).evaluate((e) => e.getBoundingClientRect().top);
    ok(top >= 0 && top < 400, `Tippen auf Sonntag springt zum Tag (top ${Math.round(top)})`);
    await c.close();
  }

  if (run('liste')) {
    console.log('To-dos als Liste (Handy)');
    const c = await phoneCtx(); const m = await c.newPage(); watch(m);
    await m.goto(BASE + '/todos'); await m.waitForSelector('[data-testid=todo-card]');
    const pos = async (s) => m.getByTestId(`column-${s}`).evaluate((e) => { const r = e.getBoundingClientRect(); return { x: Math.round(r.left), y: r.top + window.scrollY }; });
    const [pt, pw, pb, pd] = [await pos('today'), await pos('week'), await pos('backlog'), await pos('done')];
    ok(pt.y < pw.y && pw.y < pb.y && pb.y < pd.y && [pw, pb, pd].every((p) => p.x === pt.x), 'Heute · Diese Woche · Später · Erledigt untereinander');
    ok(await m.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth + 1), 'kein seitliches Scrollen');
    const cards = (s) => m.locator(`[data-testid=column-${s}] [data-testid=todo-card]`);
    ok(await visible(cards('today').first()) && await visible(cards('week').first()), 'Heute und Diese Woche offen');
    ok(!(await cards('backlog').first().isVisible()) && !(await cards('done').first().isVisible().catch(() => false)), 'Später und Erledigt zugeklappt');
    await m.getByRole('button', { name: /^Später/ }).click();
    ok(await visible(cards('backlog').first()), 'Später aufklappbar');
    ok(!(await m.getByPlaceholder('Suchen …').isVisible()), 'Suchfeld versteckt bis zum Antippen');
    await m.getByRole('button', { name: 'Suchen und filtern' }).click();
    ok(await visible(m.getByPlaceholder('Suchen …')), 'Suchen-Knopf zeigt Suche und Filter');
    const chips = await cards('today').filter({ hasText: 'Quartalsbericht' }).getByTestId('meta-chip').allInnerTexts();
    ok(chips.some((t) => /Hoch/.test(t)) && chips.some((t) => /fällig/.test(t)), 'Kärtchen zeigen Chips: ' + chips.join(' | '));
    await c.close();
  }

  if (run('kalender')) {
    console.log('Kalender-Abo');
    const d = await deskCtx(); const p = await d.newPage(); watch(p);
    const today = await p.evaluate(() => new Intl.DateTimeFormat('en-CA', { timeZone: 'Europe/Vienna' }).format(new Date())).catch(() => null)
      || new Intl.DateTimeFormat('en-CA', { timeZone: 'Europe/Vienna' }).format(new Date());
    const calls = [];
    await p.route('**/api/kalender', async (route) => {
      calls.push(route.request().postDataJSON());
      const urls = route.request().postDataJSON().urls;
      await route.fulfill({ json: {
        results: urls.map(() => ({ ok: true, count: 2 })),
        events: urls.length ? [
          { id: 'ical0:a', title: 'Arzt (iPhone)', date: today, start: '07:00', end: '07:30', location: 'Ordination', external: true },
          { id: 'ical0:b', title: 'Geburtstag Oma', date: today, start: '00:00', end: '23:59', allDay: true, external: true },
        ] : [],
      } });
    });
    await p.goto(BASE + '/einstellungen');
    const card = p.getByTestId('calendar-card');
    ok(await visible(card), 'Karte „Kalender“ in den Einstellungen');
    ok((await card.innerText()).includes('Öffentlicher Kalender'), 'Anleitung fürs iPhone sichtbar');
    const input = card.getByLabel('Kalender-Link');
    await input.fill('https://evil.com/kalender.ics');
    await card.getByRole('button', { name: 'Hinzufügen' }).click();
    ok(await visible(card.getByText(/kein iCloud-Kalender-Link/)), 'falscher Link wird abgelehnt');
    const before = calls.length;
    await input.fill('webcal://p52-caldav.icloud.com/published/2/GEHEIMabcd');
    await card.getByRole('button', { name: 'Hinzufügen' }).click();
    ok(await visible(card.getByText(/p52-caldav\.icloud\.com · …abcd/)), 'Link wird gekürzt angezeigt (Geheimteil versteckt)');
    ok(await visible(card.getByText('2 Termine')), 'Stand: 2 Termine');
    ok(calls.length > before && calls.at(-1).urls[0].includes('GEHEIMabcd'), 'Termine über /api/kalender geholt');

    await p.goto(BASE + '/woche');
    const chip = p.getByTestId('event-chip').filter({ hasText: 'Arzt (iPhone)' }).first();
    ok(await visible(chip), 'Kalender-Termin in der Woche');
    ok(await visible(p.getByTestId('event-chip').filter({ hasText: 'Geburtstag Oma' }).first().getByText('ganztägig')), 'ganztägig angezeigt');
    await chip.click();
    const dlg = p.getByRole('dialog');
    ok(await visible(dlg.getByText(/nur zum Ansehen/)), 'Dialog: nur zum Ansehen');
    ok((await dlg.getByRole('button', { name: /Löschen|Speichern/ }).count()) === 0, 'kein Löschen/Speichern');
    await dlg.getByRole('button', { name: 'Schließen' }).first().click();

    await p.unroute('**/api/kalender');
    await p.route('**/api/kalender', (r) => r.abort());
    await p.reload();
    ok(await visible(p.getByTestId('event-chip').filter({ hasText: 'Arzt (iPhone)' }).first()), 'nach Neuladen ohne Netz noch da (Zwischenspeicher)');

    await p.goto(BASE + '/');
    await p.keyboard.press('Control+k');
    await p.getByRole('combobox', { name: 'Suchen' }).fill('arzt (iphone)');
    ok(await visible(p.getByRole('option', { name: /Arzt \(iPhone\)/ })), 'Suche findet Kalender-Termin');
    await p.keyboard.press('Escape');

    await p.unroute('**/api/kalender');
    await p.route('**/api/kalender', (r) => r.fulfill({ json: { results: [], events: [] } }));
    await p.goto(BASE + '/einstellungen');
    await p.getByRole('button', { name: 'Kalender 1 entfernen' }).click();
    await p.waitForTimeout(500);
    await p.goto(BASE + '/woche');
    await p.getByTestId('event-chip').first().waitFor();
    ok((await p.getByText('Arzt (iPhone)').count()) === 0, 'Link entfernt → Termine weg');

    const bad = await p.request.post(BASE + '/api/kalender', { data: { urls: 'x' } });
    ok(bad.status() === 400, 'Server: ungültige Anfrage → 400');
    const foreign = await p.request.post(BASE + '/api/kalender', { data: { urls: [] }, headers: { origin: 'https://evil.example' } });
    ok(foreign.status() === 403, 'Server: fremde Seite → 403');
    const real = await (await p.request.post(BASE + '/api/kalender', { data: { urls: ['https://evil.com/a.ics'] } })).json();
    ok(real.results[0].error === 'Link ungültig', 'Server: fremder Host wird nicht abgerufen');
    await d.close();
  }

  console.log(errors.length ? 'Konsolenfehler:\n' + errors.join('\n') : 'Keine Konsolenfehler');
  if (errors.length) failed++;
  console.log(failed ? `\n${failed} TEST(S) FEHLGESCHLAGEN` : '\nALLE TESTS BESTANDEN');
  await browser.close();
  process.exit(failed ? 1 : 0);
})();
