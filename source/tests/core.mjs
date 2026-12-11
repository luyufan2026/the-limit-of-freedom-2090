import assert from 'node:assert/strict';
import { chromium } from '@playwright/test';

const url = process.env.DEMO_URL || 'http://127.0.0.1:5174/';
const browser = await chromium.launch({ channel: process.env.BROWSER_CHANNEL || 'chrome', headless: true });

try {
  const page = await browser.newPage({ viewport: { width: 1040, height: 660 }, deviceScaleFactor: .8 });
  page.setDefaultTimeout(90000);
  const errors = [];
  page.on('pageerror', error => errors.push(error.message));
  await page.addInitScript(() => {
    const clock = performance.now.bind(performance);
    const requestFrame = requestAnimationFrame.bind(window);
    let realStart = clock(), storyStart = realStart, speed = 6;

    // Shorten long visual holds in this test. Use normal speed during scheduled dialogue.
    performance.now = () => storyStart + (clock() - realStart) * speed;
    window.requestAnimationFrame = callback => requestFrame(() => callback(performance.now()));
    window.setTestSpeed = value => {
      storyStart = performance.now();
      realStart = clock();
      speed = value;
    };
  });

  const at = (condition, value) => page.waitForFunction(condition, value, { timeout: 120000 });
  const state = () => page.evaluate(() => window.__experience.snapshot());
  const audio = () => page.evaluate(() => window.__experience.audio());

  await page.goto(url, { waitUntil: 'domcontentloaded' });
  await page.getByRole('button', { name: 'English', exact: true }).click();
  await at(() => window.__experience.snapshot().chapter === 'news');
  await page.locator('.news-caption').waitFor();
  await at(() => window.__experience.snapshot().chapter === 'explore');
  console.log('Passed the opening and news transition.');
  const overview = await state();
  await at(before => window.__experience.snapshot().vehicles.some((position, index) =>
    Math.hypot(position[0] - before[index][0], position[2] - before[index][2]) > .4), overview.vehicles);

  const modes = ['rainforest', 'cyberpunk', 'french'];
  const blend = page.getByRole('slider', { name: 'Perception Blend' });
  for (const [index, mode] of modes.entries()) {
    await page.locator('.perception-option').nth(index).click();
    await at(expected => {
      const view = window.__experience.snapshot();
      return view.mode === expected && !view.transitioning && view.visited.includes(expected);
    }, mode);
    for (const value of [0, 50, 100]) {
      if (value === 50) {
        for (let step = 0; step < 5; step++) await blend.press('PageUp');
      } else {
        await blend.press(value === 0 ? 'Home' : 'End');
      }
      assert.equal(Number(await blend.inputValue()), value, `Expected ${mode} at ${value}%`);
      await at(({ mode, value }) => {
        const view = window.__experience.snapshot();
        return view.blend === value / 100 && Math.abs(view.weights[mode] - value / 100) < .01 &&
          Math.abs(view.weights.physical - (1 - value / 100)) < .01;
      }, { mode, value });
    }
    assert.equal((await state()).cityUUID, overview.cityUUID);
    console.log(`Passed ${mode} at 0%, 50%, and 100% blend.`);
  }

  await page.getByRole('button', { name: 'Open Perception Network', exact: true }).click();
  await at(() => {
    const view = window.__experience.snapshot();
    const { score } = window.__experience.audio();
    return view.countdown === 30 && score.cue === 'countdown' && score.playing;
  });
  await at(() => window.__experience.snapshot().split === 'faces');
  await page.evaluate(() => window.setTestSpeed(1));
  const rows = page.locator('[data-composition=faces] .split-panel');
  await rows.nth(2).waitFor();
  assert.deepEqual(await rows.evaluateAll(panels => panels.map(row => row.dataset.perspective)), ['rainforest', 'french', 'cyberpunk']);
  await at(() => window.__experience.snapshot().split === 'harbor');
  await page.locator('[data-composition=harbor] .split-panel').nth(2).waitFor();
  await at(() => window.__experience.snapshot().harborFireworkActive);
  await at(() => window.__experience.audio().reflectionCues === 4);
  assert.equal((await audio()).score.cue, 'finale');
  await page.evaluate(() => window.setTestSpeed(6));

  await at(() => window.__experience.snapshot().chapter === 'ascent');
  await at(() => window.__experience.snapshot().chapter === 'harbor');
  await page.locator('.ending h1').waitFor();
  assert.equal((await state()).chapter, 'finale');
  assert((await audio()).score.playing, 'The final score should still be playing at the title');
  const sound = page.getByRole('button', { name: 'Sound', exact: true });
  await sound.click();
  await at(() => window.__experience.audio().master < .002);
  await sound.click();
  await at(() => window.__experience.audio().master > .4);
  await page.getByRole('button', { name: 'Replay', exact: true }).click();
  await page.getByRole('button', { name: 'English', exact: true }).waitFor();
  assert.equal((await audio()).score.playing, false);
  assert.deepEqual((await state()).visited, []);
  assert.deepEqual(errors, []);
  console.log('Passed the countdown, both split views, four reflections, tower and harbor shots, title music, mute, and Replay.');
} finally {
  await browser.close();
}
