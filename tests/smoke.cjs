const assert = require('node:assert/strict');
const path = require('node:path');
const { pathToFileURL } = require('node:url');
const { chromium } = require('playwright-core');

const PAGE_URL = pathToFileURL(path.resolve(__dirname, '..', 'index.html')).href;

async function launch() {
  const attempts = [];
  if (process.env.CHROME_PATH) attempts.push({ executablePath: process.env.CHROME_PATH });
  if (process.env.BROWSER_CHANNEL) attempts.push({ channel: process.env.BROWSER_CHANNEL });
  attempts.push({ channel: 'chrome' }, { channel: 'msedge' }, {});
  let lastError;
  for (const options of attempts) {
    try { return await chromium.launch(options); }
    catch (error) { lastError = error; }
  }
  throw lastError;
}

async function openPage(browser, options = {}) {
  const context = await browser.newContext({
    viewport: options.viewport || { width: 1280, height: 800 },
    reducedMotion: options.reducedMotion || 'no-preference',
    hasTouch: !!options.hasTouch
  });
  if (options.date) {
    await context.addInitScript(parts => {
      const RealDate = Date;
      const hour = parts.length > 3 ? parts[3] : 12;
      const minute = parts.length > 4 ? parts[4] : 0;
      const fixed = new RealDate(parts[0], parts[1], parts[2], hour, minute, 0).getTime();
      function MockDate(...args) {
        return args.length ? new RealDate(...args) : new RealDate(fixed);
      }
      MockDate.prototype = RealDate.prototype;
      MockDate.now = () => fixed;
      MockDate.parse = RealDate.parse;
      MockDate.UTC = RealDate.UTC;
      window.Date = MockDate;
    }, options.date);
  }
  const page = await context.newPage();
  const errors = [];
  page.on('pageerror', error => errors.push('ERR ' + error.message));
  page.on('console', message => { if (message.type() === 'error') errors.push('CON ' + message.text()); });
  page.on('requestfailed', request => {
    const failure = request.failure();
    if (failure && failure.errorText === 'net::ERR_ABORTED') return;
    errors.push('REQ ' + request.url());
  });
  await page.goto(PAGE_URL);
  await page.waitForFunction(() => !document.body.classList.contains('is-loading'));
  return { context, page, errors };
}

async function waitScene(page, n) {
  await page.waitForFunction(id => {
    if (document.body.dataset.scene !== String(id)) return false;
    const active = document.querySelector('.scene.active');
    if (!active) return false;
    return !active.getAnimations().some(animation => {
      const timing = animation.effect && animation.effect.getTiming && animation.effect.getTiming();
      return timing && timing.iterations !== Infinity;
    });
  }, n);
  await page.waitForTimeout(80);
}

async function jump(page, n) {
  const open = await page.locator('#sceneIndex').evaluate(el => el.open);
  if (!open) await page.locator('#sceneIndex summary').click();
  await page.locator(`[data-go="${n}"]`).click();
  await waitScene(page, n);
}

async function enterRoom(page) {
  await page.locator('#heroEnter').click();
  await waitScene(page, 15);
}

async function chooseScene(page, value) {
  await page.locator('#roomSceneTrigger').click();
  await page.locator(`.scene-option[data-value="${value}"]`).click();
}

async function testStageScaling(browser) {
  const viewports = [
    { width: 540, height: 630 },
    { width: 1280, height: 800 },
    { width: 360, height: 640 },
    { width: 844, height: 390 }
  ];
  let baseline = null;
  for (const viewport of viewports) {
    const { context, page, errors } = await openPage(browser, { viewport });
    try {
      const measured = await page.evaluate(() => {
        const stage = document.querySelector('#experience').getBoundingClientRect();
        const hero = document.querySelector('#heroEnter').getBoundingClientRect();
        return {
          stage: { left: stage.left, top: stage.top, width: stage.width, height: stage.height },
          hero: {
            x: (hero.left - stage.left) / stage.width,
            y: (hero.top - stage.top) / stage.height,
            w: hero.width / stage.width,
            h: hero.height / stage.height
          },
          vw: window.innerWidth,
          vh: window.innerHeight
        };
      });
      const expected = Math.min(viewport.width / 540, viewport.height / 630);
      assert(Math.abs(measured.stage.width / 540 - expected) < 0.002, 'stage width scale');
      assert(Math.abs(measured.stage.height / 630 - expected) < 0.002, 'stage height scale');
      assert(Math.abs(measured.stage.width / measured.stage.height - 540 / 630) < 0.002, 'stage ratio');
      assert(measured.stage.left >= -1 && measured.stage.top >= -1, 'stage inside viewport start');
      assert(measured.stage.left + measured.stage.width <= measured.vw + 1, 'stage inside viewport right');
      assert(measured.stage.top + measured.stage.height <= measured.vh + 1, 'stage inside viewport bottom');
      if (!baseline) baseline = measured.hero;
      for (const key of ['x', 'y', 'w', 'h']) {
        assert(Math.abs(measured.hero[key] - baseline[key]) < 0.003, 'hero layout matches baseline: ' + key);
      }
      await enterRoom(page);
      const room = await page.evaluate(() => {
        const stage = document.querySelector('#experience').getBoundingClientRect();
        const map = document.querySelector('#roomMap').getBoundingClientRect();
        return {
          x: (map.left - stage.left) / stage.width,
          y: (map.top - stage.top) / stage.height,
          w: map.width / stage.width,
          h: map.height / stage.height
        };
      });
      if (!baseline.room) baseline.room = room;
      for (const key of ['x', 'y', 'w', 'h']) {
        assert(Math.abs(room[key] - baseline.room[key]) < 0.003, 'room layout matches baseline: ' + key);
      }
      assert.deepEqual(errors, []);
    } finally {
      await context.close();
    }
  }
  console.log('✓ fixed 540×630 stage across viewports');
}

async function testJourney(browser) {
  const { context, page, errors } = await openPage(browser);
  try {
    const map = page.locator('#roomMap');
    const back = async () => { await page.locator('#roomReturn').click(); await waitScene(page, 15); };
    const scale = await page.evaluate(() => document.querySelector('#experience').getBoundingClientRect().width / 540);
    assert.equal((await page.locator('#heroEnter').innerText()).trim(), '进入梦境 ✦');
    await enterRoom(page);

    await map.getByRole('button', { name: '窗户', exact: true }).click();
    await waitScene(page, 1);
    const star = await page.locator('#s1Star').boundingBox();
    const scene = await page.locator('.scene[data-scene="1"]').boundingBox();
    await page.mouse.move(star.x + star.width / 2, star.y + star.height / 2);
    await page.mouse.down();
    await page.mouse.move(scene.x + scene.width * 0.5, scene.y + scene.height * 0.8, { steps: 12 });
    await page.mouse.up();
    await page.waitForFunction(() => document.querySelector('#arrowNext').getAttribute('aria-disabled') === 'false');
    await page.locator('#arrowNext').click();
    await waitScene(page, 2);
    await page.locator('[data-art="waiting"]').click();
    await page.locator('[data-art="leaving"]').click();
    await back();

    await map.getByRole('button', { name: '蝴蝶标本', exact: true }).click();
    await waitScene(page, 3);
    await page.evaluate(() => { const moth = document.querySelector('#s2Moth'); for (let i = 0; i < 5; i++) moth.click(); });
    await back();

    await map.getByRole('button', { name: '旧电视', exact: true }).click();
    await waitScene(page, 11);
    await page.locator('.city-exposure-trigger').click();
    await page.waitForFunction(() => document.querySelector('#arrowNext').getAttribute('aria-disabled') === 'false');
    await page.locator('#arrowNext').click();
    await waitScene(page, 4);
    await page.locator('[data-art="signal"]').click();
    await back();

    await map.getByRole('button', { name: '功能机', exact: true }).click();
    await waitScene(page, 14);
    for (const key of ['4', '5', '9', 'ok']) await page.locator(`[data-phone-key="${key}"]`).click();
    await back();

    await map.getByRole('button', { name: '塔罗桌', exact: true }).click();
    await waitScene(page, 5);
    const deck = await page.locator('#deckWrap').boundingBox();
    await page.mouse.move(deck.x + deck.width * 0.7, deck.y + deck.height * 0.5);
    await page.mouse.down();
    await page.mouse.move(deck.x + deck.width * 0.7 - 120 * scale, deck.y + deck.height * 0.5, { steps: 8 });
    await page.mouse.up();
    await page.locator('#btnDraw').click();
    await page.locator('.card.active').click();
    assert.equal(await page.locator('.card.active').evaluate(el => el.classList.contains('flipped')), true);
    assert.equal(await page.locator('#arrowNext').isDisabled(), true);
    await back();
    assert.match(await page.locator('#roomProgress').innerText(), /5 \/ 9/);

    const note = page.locator('#roomFoldedNote');
    await page.waitForFunction(() => {
      const el = document.querySelector('#roomFoldedNote');
      return !el.hidden && el.classList.contains('present');
    });
    assert.match(await note.evaluate(el => getComputedStyle(el).animationName), /room-note-glow/);
    await note.click();
    await waitScene(page, 6);
    await page.locator('.tri').first().click();
    await back();
    await page.waitForTimeout(120);
    assert.equal(await note.isVisible(), true);
    assert.equal(await note.evaluate(el => el.classList.contains('seen')), true);
    assert.equal(await note.evaluate(el => getComputedStyle(el).animationName), 'none');
    await note.click();
    await waitScene(page, 6);
    await back();

    await map.getByRole('button', { name: '床', exact: true }).click();
    await page.waitForFunction(() => !document.querySelector('#roomBedSleep').hidden);
    await page.waitForTimeout(1800);
    assert.equal(await page.locator('.room-screen').evaluate(el => el.classList.contains('sleeping')), true);
    assert.equal(await page.locator('.room-sleep-shade').evaluate(el => parseFloat(getComputedStyle(el).opacity) > 0.9), true);
    assert.equal(await page.locator('#roomSleepZzz').evaluate(el => getComputedStyle(el).visibility), 'visible');
    const mapBox = await map.boundingBox();
    await page.mouse.click(mapBox.x + mapBox.width * 0.5, mapBox.y + mapBox.height * 0.8);
    await page.waitForFunction(() => document.querySelector('#roomBedSleep').hidden);

    await jump(page, 9);
    await page.locator('#s5Cat').click();
    const finalStar = await page.locator('#s5Star').boundingBox();
    const slot = await page.locator('#s5Slot').boundingBox();
    await page.mouse.move(finalStar.x + finalStar.width / 2, finalStar.y + finalStar.height / 2);
    await page.mouse.down();
    await page.mouse.move(slot.x + slot.width / 2, slot.y + slot.height / 2, { steps: 12 });
    await page.mouse.up();
    await page.waitForFunction(() => document.querySelector('.scene[data-scene="9"]').classList.contains('ended'));

    assert.deepEqual(errors, []);
  } finally {
    await context.close();
  }
  console.log('✓ full journey, note, sleep and ending');
}

async function testPersistence(browser) {
  const { context, page, errors } = await openPage(browser);
  try {
    const map = page.locator('#roomMap');
    const back = async () => { await page.locator('#roomReturn').click(); await waitScene(page, 15); };
    await enterRoom(page);

    await jump(page, 14);
    for (const key of ['4', '5', '9', 'ok']) await page.locator(`[data-phone-key="${key}"]`).click();
    await back();
    assert.match(await page.locator('#roomProgress').innerText(), /1 \/ 9/);
    await page.locator('.utility-menu summary').click();
    await page.locator('#btnCrt').click();
    await page.locator('.utility-menu summary').click();

    await jump(page, 5);
    await page.locator('.card.active').click();
    await back();

    await page.reload();
    await page.waitForFunction(() => !document.body.classList.contains('is-loading'));
    assert.equal((await page.locator('#heroEnter').innerText()).trim(), '继续旅程 ✦');
    assert.equal(await page.locator('#heroRestart').isVisible(), true);
    assert.equal(await page.evaluate(() => document.body.classList.contains('crt')), true);
    await enterRoom(page);
    assert.match(await page.locator('#roomProgress').innerText(), /2 \/ 9/);
    await jump(page, 5);
    assert.equal(await page.locator('.card.active').evaluate(el => el.classList.contains('flipped')), true);
    const saved = await page.evaluate(() => JSON.parse(localStorage.getItem('lethe.save.v1')));
    assert.equal(saved.crt, true);
    assert(saved.clearedGates.includes(14));
    assert(saved.visited.includes(5));

    await jump(page, 0);
    assert.equal((await page.locator('#heroEnter').innerText()).trim(), '继续旅程 ✦');
    await page.locator('#heroRestart').click();
    assert.equal(await page.locator('#heroRestart').innerText(), '再点一次确认重新开始');
    await Promise.all([page.waitForNavigation(), page.locator('#heroRestart').click()]);
    await page.waitForFunction(() => !document.body.classList.contains('is-loading'));
    assert.equal((await page.locator('#heroEnter').innerText()).trim(), '进入梦境 ✦');
    assert.equal(await page.locator('#heroRestart').isHidden(), true);
    assert.equal(await page.evaluate(() => document.body.classList.contains('crt')), true);
    const cleared = await page.evaluate(() => JSON.parse(localStorage.getItem('lethe.save.v1')));
    assert.deepEqual(cleared.visited || [], []);

    assert.deepEqual(errors, []);
  } finally {
    await context.close();
  }
  console.log('✓ progress persistence, continue and restart');
}

async function testAccessibility(browser) {
  const { context, page, errors } = await openPage(browser, { viewport: { width: 540, height: 630 } });
  try {
    const sizes = await page.evaluate(() => {
      const box = selector => document.querySelector(selector).getBoundingClientRect();
      return {
        enter: box('#heroEnter').height,
        tool: box('.utility-menu summary').height,
        arrow: box('#arrowNext').height
      };
    });
    assert(sizes.enter >= 44 && sizes.tool >= 44 && sizes.arrow >= 44, 'primary controls are at least 44px');
    await enterRoom(page);

    await page.locator('.utility-menu summary').click();
    assert.equal(await page.locator('.utility-menu').evaluate(el => el.open), true);
    await page.keyboard.press('Escape');
    assert.equal(await page.locator('.utility-menu').evaluate(el => el.open), false);
    assert.equal(await page.evaluate(() => document.activeElement === document.querySelector('.utility-menu summary')), true);

    await page.locator('.utility-menu summary').click();
    await page.locator('#roomSceneTrigger').click();
    assert.equal(await page.locator('#roomSceneMenu').isVisible(), true);
    assert.equal(await page.locator('#roomSceneTrigger').getAttribute('aria-expanded'), 'true');
    assert.equal(await page.evaluate(() => document.activeElement && document.activeElement.dataset.value), 'auto');
    await page.keyboard.press('ArrowDown');
    assert.equal(await page.evaluate(() => document.activeElement && document.activeElement.dataset.value), 'normal');
    await page.keyboard.press('Enter');
    await page.waitForFunction(() => document.querySelector('#roomSceneSelect').dataset.value === 'normal');
    assert.equal(await page.locator('#roomSceneMenu').isHidden(), true);
    assert.equal(await page.evaluate(() => document.activeElement === document.querySelector('#roomSceneTrigger')), true);
    assert.equal(await page.locator('.utility-menu').evaluate(el => el.open), true);

    await page.locator('#roomSceneTrigger').click();
    await page.keyboard.press('Escape');
    assert.equal(await page.locator('#roomSceneMenu').isHidden(), true);
    assert.equal(await page.locator('.utility-menu').evaluate(el => el.open), true);
    assert.equal(await page.evaluate(() => document.activeElement === document.querySelector('#roomSceneTrigger')), true);
    await page.keyboard.press('Escape');
    assert.equal(await page.locator('.utility-menu').evaluate(el => el.open), false);

    await page.locator('#sceneIndex summary').click();
    assert.equal(await page.locator('#sceneIndex').evaluate(el => el.open), true);
    await page.waitForTimeout(350);
    const itemHeight = await page.locator('.scene-index .pager button').first().evaluate(el => el.getBoundingClientRect().height);
    assert(itemHeight >= 44, 'chapter menu rows are at least 44px');
    await page.locator('.utility-menu summary').click();
    await page.waitForTimeout(50);
    assert.equal(await page.locator('#sceneIndex').evaluate(el => el.open), false);
    assert.equal(await page.locator('.utility-menu').evaluate(el => el.open), true);
    await page.locator('#roomMap').click({ position: { x: 20, y: 20 } });
    await page.waitForTimeout(50);
    assert.equal(await page.locator('.utility-menu').evaluate(el => el.open), false);

    await jump(page, 1);
    await page.locator('#s1Star').focus();
    await page.keyboard.press('Enter');
    await page.waitForFunction(() => document.querySelector('#arrowNext').getAttribute('aria-disabled') === 'false');

    await jump(page, 9);
    await page.locator('#s5Cat').click();
    await page.locator('#s5Star').focus();
    await page.keyboard.press('Space');
    await page.waitForFunction(() => document.querySelector('.scene[data-scene="9"]').classList.contains('ended'));

    assert.deepEqual(errors, []);
  } finally {
    await context.close();
  }

  const reduced = await openPage(browser, { viewport: { width: 1280, height: 800 }, reducedMotion: 'reduce' });
  try {
    await enterRoom(reduced.page);
    await reduced.page.locator('#roomMap').getByRole('button', { name: '窗户', exact: true }).click();
    await waitScene(reduced.page, 1);
    assert.equal(await reduced.page.evaluate(() => document.body.dataset.scene), '1');
    assert.deepEqual(reduced.errors, []);
  } finally {
    await reduced.context.close();
  }
  console.log('✓ keyboard controls, menu focus, touch sizes and reduced motion');
}

async function testRoomScenes(browser) {
  const cases = [
    { date: [2025, 11, 24, 12, 0], expected: 'assets/christmas_room.webp' },
    { date: [2026, 11, 25, 23, 59], expected: 'assets/christmas_room.webp' },
    { date: [2027, 0, 1, 0, 0], expected: 'assets/new_year_eve_room.webp' },
    { date: [2026, 11, 23, 23, 59], expected: 'assets/room_blue.webp' },
    { date: [2026, 11, 26, 0, 0], expected: 'assets/room_blue.webp' },
    { date: [2028, 0, 2, 0, 0], expected: 'assets/room_blue.webp' },
    { date: [2025, 10, 1, 23, 59], expected: 'assets/room_blue.webp' },
    { date: [2025, 10, 2, 20, 59], expected: 'assets/room_blue.webp' },
    { date: [2026, 10, 2, 21, 0], expected: 'assets/birthday_room.webp' },
    { date: [2027, 10, 3, 0, 0], expected: 'assets/birthday_room.webp' },
    { date: [2027, 10, 3, 23, 59], expected: 'assets/birthday_room.webp' },
    { date: [2028, 10, 4, 8, 59], expected: 'assets/birthday_room.webp' },
    { date: [2029, 10, 4, 9, 0], expected: 'assets/room_blue.webp' },
    { date: [2026, 10, 5, 0, 0], expected: 'assets/room_blue.webp' }
  ];
  for (const item of cases) {
    const { context, page, errors } = await openPage(browser, { date: item.date });
    try {
      const art = await page.locator('.room-art').evaluate(el => ({
        src: el.getAttribute('src'),
        loaded: el.complete && el.naturalWidth === 1536
      }));
      assert.equal(art.src, item.expected);
      assert.equal(art.loaded, true);
      assert.equal(await page.locator('#roomSceneSelect').getAttribute('data-value'), 'auto');
      assert.deepEqual(errors, []);
    } finally {
      await context.close();
    }
  }
  console.log('✓ Christmas and birthday room scenes switch by date and time');
}

async function testHolidaySchedule(browser) {
  const cases = [
    { date: [2026, 9, 30, 23, 59], expected: 'assets/room_blue.webp' },
    { date: [2026, 9, 31, 0, 0], expected: 'assets/halloween_room.webp' },
    { date: [2026, 10, 1, 0, 0], expected: 'assets/room_blue.webp' },
    { date: [2027, 1, 13, 23, 59], expected: 'assets/lunar_new_year_room.webp' },
    { date: [2027, 1, 14, 12, 0], expected: 'assets/valentines_room.webp' },
    { date: [2027, 1, 15, 0, 0], expected: 'assets/room_blue.webp' },
    { date: [2026, 11, 30, 23, 59], expected: 'assets/room_blue.webp' },
    { date: [2026, 11, 31, 12, 0], expected: 'assets/new_year_eve_room.webp' },
    { date: [2027, 0, 1, 0, 0], expected: 'assets/new_year_eve_room.webp' },
    { date: [2027, 0, 1, 23, 59], expected: 'assets/new_year_eve_room.webp' },
    { date: [2027, 0, 2, 0, 0], expected: 'assets/room_blue.webp' },
    { date: [2026, 11, 16, 23, 59], expected: 'assets/room_blue.webp' },
    { date: [2026, 11, 17, 0, 0], expected: 'assets/anniversary_room.webp' },
    { date: [2026, 11, 18, 0, 0], expected: 'assets/room_blue.webp' },
    { date: [2026, 3, 4, 23, 59], expected: 'assets/room_blue.webp' },
    { date: [2026, 3, 5, 12, 0], expected: 'assets/easter_room.webp' },
    { date: [2027, 2, 28, 0, 0], expected: 'assets/easter_room.webp' },
    { date: [2028, 3, 16, 23, 59], expected: 'assets/easter_room.webp' },
    { date: [2028, 3, 17, 0, 0], expected: 'assets/room_blue.webp' },
    { date: [2026, 1, 15, 23, 59], expected: 'assets/room_blue.webp' },
    { date: [2026, 1, 16, 0, 0], expected: 'assets/lunar_new_year_room.webp' },
    { date: [2026, 1, 24, 23, 59], expected: 'assets/lunar_new_year_room.webp' },
    { date: [2026, 1, 25, 0, 0], expected: 'assets/room_blue.webp' },
    { date: [2027, 1, 4, 23, 59], expected: 'assets/room_blue.webp' },
    { date: [2027, 1, 5, 0, 0], expected: 'assets/lunar_new_year_room.webp' },
    { date: [2027, 1, 13, 23, 59], expected: 'assets/lunar_new_year_room.webp' },
    { date: [2027, 1, 14, 0, 0], expected: 'assets/valentines_room.webp' },
    { date: [2030, 1, 1, 23, 59], expected: 'assets/room_blue.webp' },
    { date: [2030, 1, 2, 0, 0], expected: 'assets/lunar_new_year_room.webp' },
    { date: [2030, 1, 10, 23, 59], expected: 'assets/lunar_new_year_room.webp' },
    { date: [2030, 1, 11, 0, 0], expected: 'assets/room_blue.webp' },
    { date: [2010, 1, 14, 12, 0], expected: 'assets/lunar_new_year_room.webp' },
    { date: [2026, 8, 24, 23, 59], expected: 'assets/room_blue.webp' },
    { date: [2026, 8, 25, 0, 0], expected: 'assets/mid_autumn_room.webp' },
    { date: [2025, 9, 6, 12, 0], expected: 'assets/mid_autumn_room.webp' },
    { date: [2026, 7, 18, 23, 59], expected: 'assets/room_blue.webp' },
    { date: [2026, 7, 19, 0, 0], expected: 'assets/qixi_room.webp' },
    { date: [2025, 7, 29, 23, 59], expected: 'assets/qixi_room.webp' },
    { date: [2025, 6, 25, 12, 0], expected: 'assets/room_blue.webp' },
    { date: [2026, 11, 19, 12, 0], expected: 'assets/room_blue.webp' }
  ];
  for (const item of cases) {
    const { context, page, errors } = await openPage(browser, { date: item.date });
    try {
      const art = await page.locator('.room-art').evaluate(el => ({
        src: el.getAttribute('src'),
        loaded: el.complete && el.naturalWidth === 1536
      }));
      assert.equal(art.src, item.expected, 'holiday scene for ' + item.date.join('-'));
      assert.equal(art.loaded, true);
      assert.equal(await page.locator('#roomSceneSelect').getAttribute('data-value'), 'auto');
      assert.deepEqual(errors, []);
    } finally {
      await context.close();
    }
  }
  console.log('✓ all holiday auto schedules, lunar dates, Easter and priorities');
}

async function testRoomSceneSelect(browser) {
  const cases = [
    {
      date: [2025, 11, 25], choice: 'normal',
      expected: 'assets/room_blue.webp', autoAfterReload: 'assets/christmas_room.webp'
    },
    {
      date: [2028, 6, 10], choice: 'birthday',
      expected: 'assets/birthday_room.webp', autoAfterReload: 'assets/room_blue.webp'
    },
    {
      date: [2026, 10, 3], choice: 'auto',
      expected: 'assets/birthday_room.webp', autoAfterReload: 'assets/birthday_room.webp'
    },
    {
      date: [2026, 6, 10], choice: 'auto',
      expected: 'assets/room_blue.webp', autoAfterReload: 'assets/room_blue.webp'
    }
  ];
  for (const item of cases) {
    const { context, page, errors } = await openPage(browser, { date: item.date });
    try {
      if (item === cases[0]) {
        await page.waitForFunction(() => document.documentElement.dataset.backgroundPreload === 'done', null, { timeout: 15000 });
      }
      await page.locator('.utility-menu summary').click();
      await chooseScene(page, item.choice);
      await page.waitForFunction(expected => {
        const el = document.querySelector('.room-art');
        return el.getAttribute('src') === expected && el.complete && el.naturalWidth === 1536;
      }, item.expected);
      assert.equal(await page.locator('#roomSceneSelect').getAttribute('data-value'), item.choice);
      assert.equal(await page.locator(`.scene-option[data-value="${item.choice}"]`).getAttribute('aria-selected'), 'true');
      assert.equal(await page.locator('#roomSceneMenu').isHidden(), true);
      assert.equal(await page.locator('#roomSceneTrigger').getAttribute('aria-expanded'), 'false');
      const stored = await page.evaluate(() => {
        const raw = localStorage.getItem('lethe.save.v1');
        return raw ? JSON.parse(raw).roomScene : null;
      });
      assert.equal(stored, null);

      await page.reload();
      await page.waitForFunction(() => !document.body.classList.contains('is-loading'));
      const reset = await page.locator('.room-art').evaluate(el => ({
        src: el.getAttribute('src'),
        loaded: el.complete && el.naturalWidth === 1536
      }));
      assert.equal(reset.src, item.autoAfterReload);
      assert.equal(reset.loaded, true);
      assert.equal(await page.locator('#roomSceneSelect').getAttribute('data-value'), 'auto');
      assert.equal(await page.locator('#roomSceneValue').textContent(), '自动（按日期）');
      assert.deepEqual(errors, []);
    } finally {
      await context.close();
    }
  }
  console.log('✓ room scene selector works without caching selection');
}

async function testAllHolidayScenes(browser) {
  const scenes = [
    ['normal', 'assets/room_blue.webp'],
    ['christmas', 'assets/christmas_room.webp'],
    ['birthday', 'assets/birthday_room.webp'],
    ['halloween', 'assets/halloween_room.webp'],
    ['lunar_new_year', 'assets/lunar_new_year_room.webp'],
    ['mid_autumn', 'assets/mid_autumn_room.webp'],
    ['valentines', 'assets/valentines_room.webp'],
    ['new_year_eve', 'assets/new_year_eve_room.webp'],
    ['easter', 'assets/easter_room.webp'],
    ['qixi', 'assets/qixi_room.webp'],
    ['anniversary', 'assets/anniversary_room.webp']
  ];
  const { context, page, errors } = await openPage(browser, { date: [2026, 6, 10] });
  try {
    const options = await page.locator('#roomSceneMenu .scene-option').evaluateAll(list => list.map(item => item.dataset.value));
    assert.deepEqual(options, ['auto'].concat(scenes.map(scene => scene[0])));
    await page.locator('.utility-menu summary').click();
    for (const [value, expected] of scenes) {
      await chooseScene(page, value);
      await page.waitForFunction(src => {
        const el = document.querySelector('.room-art');
        return el.getAttribute('src') === src && el.complete && el.naturalWidth === 1536;
      }, expected);
      assert.equal(await page.locator('#roomSceneSelect').getAttribute('data-value'), value);
      const stored = await page.evaluate(() => {
        const raw = localStorage.getItem('lethe.save.v1');
        return raw ? JSON.parse(raw).roomScene : null;
      });
      assert.equal(stored, null);
    }
    await page.reload();
    await page.waitForFunction(() => !document.body.classList.contains('is-loading'));
    assert.equal(await page.locator('.room-art').getAttribute('src'), 'assets/room_blue.webp');
    assert.equal(await page.locator('#roomSceneSelect').getAttribute('data-value'), 'auto');
    assert.deepEqual(errors, []);
  } finally {
    await context.close();
  }
  console.log('✓ all holiday room scenes load without caching selection');
}

async function testYukiFriend(browser) {
  const { context, page, errors } = await openPage(browser);
  try {
    await enterRoom(page);
    const toggle = page.locator('#roomFriendToggle');
    const toggleBox = await toggle.boundingBox();
    assert(toggleBox.width >= 44 && toggleBox.height >= 44, 'friend toggle is at least 44px');
    assert.equal(await toggle.getAttribute('aria-pressed'), 'false');
    assert.equal(await page.locator('#roomYuki').isHidden(), true);
    assert.equal(await page.locator('#roomYukiBedSleep').isHidden(), true);

    await page.evaluate(() => { Math.random = () => 0.45; });
    await toggle.click();
    assert.equal(await toggle.getAttribute('aria-pressed'), 'true');
    assert.equal(await page.locator('#roomYuki').isVisible(), true);
    assert.equal(await page.evaluate(() => {
      const img = document.querySelector('#roomYukiSprite');
      return img.complete && img.naturalWidth === 48;
    }), true);
    await page.waitForFunction(() => {
      const bubble = document.querySelector('#roomYukiBubble');
      const text = document.querySelector('#roomYukiText').textContent;
      return bubble.classList.contains('show') && text.includes('言酱超可爱');
    }, null, { timeout: 8000 });
    const depth = await page.evaluate(() => {
      const map = document.querySelector('#roomMap');
      const yOf = id => new DOMMatrix(getComputedStyle(document.querySelector(id)).transform).m42 / map.clientHeight;
      return {
        yanY: yOf('#roomCharacter'),
        yukiY: yOf('#roomYuki'),
        yanZ: Number(getComputedStyle(document.querySelector('#roomCharacter')).zIndex),
        yukiZ: Number(getComputedStyle(document.querySelector('#roomYuki')).zIndex)
      };
    });
    assert(depth.yukiY > depth.yanY, 'Yuki stands lower than Yan');
    assert(depth.yukiZ > depth.yanZ, 'lower character draws in front');

    await page.waitForFunction(() => document.querySelector('#roomYukiText').textContent.includes('摸摸头'), null, { timeout: 22000 });

    await page.reload();
    await page.waitForFunction(() => !document.body.classList.contains('is-loading'));
    assert.equal(await page.locator('#roomFriendToggle').getAttribute('aria-pressed'), 'false');
    await enterRoom(page);
    assert.equal(await page.locator('#roomYuki').isHidden(), true);
    assert.equal(await page.locator('#roomYukiBedSleep').isHidden(), true);
    assert.deepEqual(errors, []);
  } finally {
    await context.close();
  }
  console.log('✓ Yuki friend toggle, affection lines, depth order and no persistence');

  const bed = await openPage(browser);
  try {
    await enterRoom(bed.page);
    await bed.page.evaluate(() => { Math.random = () => 0.99; });
    await bed.page.locator('#roomFriendToggle').click();
    await bed.page.waitForFunction(() => !document.querySelector('#roomYukiBedSleep').hidden, null, { timeout: 8000 });
    assert.equal(await bed.page.locator('#roomYuki').isHidden(), true);
    assert.equal(await bed.page.locator('.room-screen').evaluate(el => el.classList.contains('sleeping')), true);
    assert.equal(await bed.page.evaluate(() => {
      const img = document.querySelector('#roomYukiBedSleep');
      return img.complete && img.naturalWidth === 1024;
    }), true);
    const bedRatio = await bed.page.evaluate(() => {
      const map = document.querySelector('#roomMap').getBoundingClientRect();
      const sprite = document.querySelector('#roomYukiBedSleep').getBoundingClientRect();
      return sprite.width / map.width;
    });
    assert(bedRatio < 0.34, 'Yuki bed is scaled to match the room');
    await bed.page.locator('#roomMap').getByRole('button', { name: '床', exact: true }).click();
    await bed.page.waitForFunction(() => document.querySelector('#roomThought').textContent.includes('Yuki'), null, { timeout: 6000 });
    assert.equal(await bed.page.locator('#roomBedSleep').isHidden(), true);
    assert.equal(await bed.page.locator('.room-screen').evaluate(el => el.classList.contains('sleeping')), true);
    assert.equal(await bed.page.locator('#roomYukiBedSleep').isVisible(), true);

    await bed.page.reload();
    await bed.page.waitForFunction(() => !document.body.classList.contains('is-loading'));
    await enterRoom(bed.page);
    await bed.page.locator('#roomMap').getByRole('button', { name: '床', exact: true }).click();
    await bed.page.waitForFunction(() => !document.querySelector('#roomBedSleep').hidden);
    await bed.page.evaluate(() => { Math.random = () => 0.99; });
    await bed.page.locator('#roomFriendToggle').click();
    await bed.page.waitForTimeout(3200);
    assert.equal(await bed.page.locator('#roomYukiBedSleep').isHidden(), true);
    assert.equal(await bed.page.locator('.room-screen').evaluate(el => el.classList.contains('sleeping')), true);
    assert.deepEqual(bed.errors, []);
  } finally {
    await bed.context.close();
  }
  console.log('✓ Yuki can sleep in bed and blocks Yan from using the bed');
}

(async () => {
  const browser = await launch();
  try {
    await testStageScaling(browser);
    await testJourney(browser);
    await testPersistence(browser);
    await testAccessibility(browser);
    await testRoomScenes(browser);
    await testHolidaySchedule(browser);
    await testRoomSceneSelect(browser);
    await testAllHolidayScenes(browser);
    await testYukiFriend(browser);
    console.log('All Lethe smoke tests passed.');
  } finally {
    await browser.close();
  }
})().catch(error => {
  console.error(error);
  process.exitCode = 1;
});
