import { chromium } from '@playwright/test';
import assert from 'node:assert/strict';
import { mkdir } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';

const base = process.env.DEMO_URL || 'http://127.0.0.1:5174/';
const browser = await chromium.launch({ channel: process.env.BROWSER_CHANNEL || 'chrome', headless: true });
const errors = [];
const out = fileURLToPath(new URL('../artifacts/', import.meta.url));
await mkdir(out, { recursive: true });
try {
  // Use a desktop view that also fits a headless graphics budget.
  const desktop = { width: 1100, height: 720 };
  const page = await browser.newPage({ viewport: desktop, deviceScaleFactor: .8 });
  page.setDefaultTimeout(60000);
  const movePointer = (x, y, options) => page.mouse.move(x * desktop.width, y * desktop.height, options);
  page.on('pageerror', e => errors.push(e.message));
  page.on('console', m => { if (m.type() === 'error' && !m.text().includes('Failed to load resource')) errors.push(m.text()); });
  await page.goto(base);
  await page.waitForFunction(() => window.__experience?.snapshot());
  const snapshot = () => page.evaluate(() => window.__experience.snapshot());
  const assertStackedPanels = async composition => {
    const panels = page.locator(`[data-composition=${composition}] .split-panel`);
    await panels.nth(2).waitFor();
    const bounds = await panels.evaluateAll(rows => rows.map(row => {
      const {x, y, width, height} = row.getBoundingClientRect();
      return {perspective: row.dataset.perspective, x, y, width, height};
    }));
    assert.deepEqual(bounds.map(row => row.perspective), ['rainforest', 'french', 'cyberpunk']);
    assert(bounds.every((row, index) => row.x === bounds[0].x && row.width === bounds[0].width &&
      Math.abs(row.height - bounds[0].height) < 1 &&
      (!index || Math.abs(row.y - bounds[index - 1].y - bounds[index - 1].height) < 1)));
  };
  const settle = () => page.waitForFunction(() => window.__experience && !window.__experience.snapshot().transitioning);
  const settleBlend = (expected, amount) => page.waitForFunction(({ expected, amount }) => {
    const state = window.__experience.snapshot();
    return state.blend === amount && Math.abs(state.weights[expected] - amount) < .002 &&
      Math.abs(state.weights.physical - (1 - amount)) < .002;
  }, { expected, amount });
  await page.evaluate(() => new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve))));
  const entry = await snapshot();
  assert.equal(entry.chapter, 'intro');
  assert.equal(entry.pedestrianOverlaps, 0, 'Street and district pedestrians should start with separate footprints');
  assert.equal(entry.obstacleOverlaps,0,'Nobody should spawn inside a building or tree');
  assert.deepEqual(entry.leadModels, [], 'The city entry should defer the detailed character downloads');
  assert.equal(await page.title(), 'Linger in the Most Beautiful Night');
  assert.equal((await page.evaluate(() => window.__experience.audio())).state, undefined);
  await page.getByRole('button', { name: 'English' }).click();
  await page.waitForFunction(() => window.__experience.snapshot().chapter === 'opening');
  await page.getByRole('region', { name: 'Coastal News', exact: true }).waitFor({ timeout: 35000 });
  assert.equal(await page.locator('.news-closeup canvas').count(), 0);
  await page.locator('.news-caption').waitFor();
  assert.equal((await snapshot()).orbitRing,true);
  await page.waitForFunction(() => window.__experience.snapshot().residentModels.templates === 3);
  await page.screenshot({ path: `${out}night-broadcast.png` });
  await page.getByText("I hope you'll linger in the most beautiful night.",{exact:true}).waitFor();
  await page.waitForFunction(() => {
    const state = window.__experience.snapshot();
    return state.chapter === 'returning' && state.phaseTime > 2.5;
  });
  const arrival = await snapshot();
  assert(Math.abs(arrival.camera[0]) < 1 && arrival.camera[1] < 4 && arrival.direction[2] < -.9,
    'The post-broadcast dolly should finish facing down the central avenue');
  for (let index=0; index<3; index++) {
    await page.waitForFunction(i=>{const s=window.__experience.snapshot();return s.chapter==='introductions' && s.introIndex===i},index);
    const { camera, people } = await snapshot();
    const [x, height] = camera;
    assert(Math.abs(x) < 4.5 && height > 1.9 && height < 2.3, 'Each portrait camera stays at street level within the avenue');
    assert(Math.abs(people[index].screen[0] - desktop.width / 2) < 65 && people[index].visible, 'The portrait should frame its lead');
  }
  await page.waitForFunction(() => window.__experience.snapshot().chapter === 'explore', null, { timeout: 42000 });
  assert.deepEqual((await snapshot()).leadModels.sort(), ['cyberpunk', 'french', 'rainforest']);
  await page.getByText('Explore three perspectives', { exact: true }).waitFor();
  const initial = await snapshot();
  assert.equal(initial.mode, 'physical');
  assert.equal(initial.people.length, 3);
  assert(initial.walkers.length === 24, 'The shared street should have more ordinary pedestrians');
  assert.equal(await page.getByRole('slider').count(), 0);
  assert(initial.plan.lots > 1000, 'The plan should build full districts');
  assert.equal(initial.plan.spokes, 12);
  assert.equal(initial.aircraft.length, 3);
  assert.equal(initial.boats.length, 6);
  assert(initial.vehicles.length >= 50, 'The distributed avenues should add traffic beyond the core');
  assert(initial.districtPedestrians.length >= 90, 'The radial districts should have their own pedestrians');
  assert(initial.districtsDecorated >= 11, 'Festive lighting should span nearly all radial sectors');
  assert(initial.snowfall >= 4000 && initial.snowmen >= 10);
  assert(Object.values(initial.overlays).every(layer => layer.meshes === 0), 'Overview should open without building the three perception layers');
  assert(initial.drawCalls < 340, `Unexpected draw calls: ${initial.drawCalls}`);
  await page.screenshot({ path: `${out}physical.png` });
  // Check that all three kinds of street actors move before testing real geometry picking.
  await page.waitForFunction(start => {
    const state = window.__experience.snapshot();
    return Math.hypot(state.people[0].position[0]-start.people[0].position[0],state.people[0].position[2]-start.people[0].position[2]) > .25 &&
      Math.abs(state.walkers[0][0] - start.walkers[0][0]) > .25 &&
      Math.abs(state.vehicles[0][0] - start.vehicles[0][0]) > .5 &&
      state.vehicles.slice(24).some(([x, , z], i) => Math.hypot(x - start.vehicles[i+24][0], z - start.vehicles[i+24][2]) > .5) &&
      state.districtPedestrians.some(([x, , z], i) => Math.hypot(x - start.districtPedestrians[i][0], z - start.districtPedestrians[i][2]) > .25) &&
      Math.abs(state.aircraft[0][0] - start.aircraft[0][0]) > .5 &&
      Math.abs(state.boats[0][0] - start.boats[0][0]) > .5;
  }, initial);
  const [x, y] = (await snapshot()).people[0].screen;
  await page.mouse.click(x, y);
  await settle();
  assert.equal((await snapshot()).mode, 'rainforest', 'The moving 3D person must be clickable');
  const walking = await snapshot();
  await page.waitForFunction(z=>window.__experience.snapshot().people[0].position[2] > z+.4,walking.people[0].position[2]);
  assert.equal(await page.getByRole('slider',{name:'Walking pace'}).count(),0);
  await page.getByRole('button',{name:'Pause walk'}).click();
  const stopped = await snapshot();
  await page.waitForFunction(x => Math.abs(window.__experience.snapshot().vehicles[0][0] - x) > .5, stopped.vehicles[0][0]);
  const afterStop = await snapshot();
  assert.equal(afterStop.pedestrianOverlaps, 0, 'Walking pedestrians should give way around a paused lead');
  assert.deepEqual(afterStop.people[0].position, stopped.people[0].position, 'A paused walk must stay stopped');
  assert.notDeepEqual(afterStop.walkers[0], stopped.walkers[0], 'Other pedestrians must still walk');
  assert(Math.hypot(stopped.camera[0] - stopped.people[0].position[0], stopped.camera[2] - stopped.people[0].position[2]) < .35,
    'The first-person camera must arrive at the selected walker, even after they moved');
  for (const mode of ['rainforest', 'cyberpunk', 'french']) {
    await page.locator('.perception-option').nth(['rainforest', 'cyberpunk', 'french'].indexOf(mode)).click();
    await settle();
    if ((await snapshot()).walk === 'walking') await page.getByRole('button',{name:'Pause walk'}).click();
    const state = await snapshot();
    assert.equal(state.mode, mode);
    await page.waitForFunction(expected => {
      const audio = window.__experience.audio();
      return audio.state === 'running' && audio.mode === expected && audio.beds.includes(expected);
    }, mode);
    assert.equal(state.cityUUID, initial.cityUUID, 'The city must never be reloaded');
    assert.equal(state.skylineUUID, initial.skylineUUID, 'All modes must share the same 3D towers');
    assert.deepEqual(state.cityStructure, initial.cityStructure, 'Physical geometry must remain fixed');
    const identity = ({ id, visible, colors }) => ({ id, visible, colors });
    assert.deepEqual(state.people.map(identity), initial.people.map(identity), 'Perception must preserve people and their material colours');
    assert(Math.abs(state.camera[1] - 1.88) < .01, 'Camera must arrive at eye height over the sidewalk');
    assert.deepEqual(state.pedestrianIdentities, initial.pedestrianIdentities);
    const slider = page.getByRole('slider', { name: 'Perception Blend' });
    assert.equal(await slider.inputValue(), '100');
    await settleBlend(mode, 1);
    const styled = await snapshot();
    assert(styled.overlays[mode].meshes > 0);
    assert(styled.wardrobe.some(outfits => outfits.some(Boolean)), 'The mode must change other pedestrians’ clothes');
    await page.waitForFunction(() => window.__experience.snapshot().fireworkActive, null, { timeout: 24000 });
    const event = await snapshot();
    assert(event.festivalTime > initial.festivalTime && event.climaxAt === null);
    await page.screenshot({ path: `${out}${mode}.png` });

    // The native slider blends both live materials and ambience without moving the camera.
    await slider.click();
    await settleBlend(mode, .5);
    const halfway = await snapshot();
    assert.equal(await slider.getAttribute('aria-valuetext'), '50% Personal Perception');
    assert.equal(halfway.overlays[mode].visible, true);
    assert.deepEqual(halfway.camera, state.camera);
    assert.deepEqual(halfway.cityStructure, initial.cityStructure);
    assert.deepEqual(halfway.pedestrianIdentities, initial.pedestrianIdentities);
    await page.waitForFunction(mode => {
      const gains = window.__experience.audio().gains;
      const expected = { rainforest: 2930, cyberpunk: 5095, french: 3595 };
      const filter = window.__experience.audio().fireworkCutoff;
      return Math.abs(gains[mode] - .5) < .035 && Math.abs(gains.physical - .5) < .035 &&
        Math.abs(filter - expected[mode]) < 24;
    }, mode);
    await page.screenshot({ path: `${out}${mode}-half.png` });

    await slider.press('Home');
    await settleBlend(mode, 0);
    await page.waitForFunction(() => {
      const snapshot = window.__experience.snapshot();
      return snapshot.weights.physical === 1 && Object.values(snapshot.overlays).every(layer => !layer.visible);
    });
    const eyeHeightReality = await snapshot();
    assert.deepEqual(eyeHeightReality.camera, state.camera);
    assert.deepEqual(eyeHeightReality.cityStructure, initial.cityStructure);
    assert.deepEqual(eyeHeightReality.pedestrianIdentities, initial.pedestrianIdentities);
    assert(eyeHeightReality.wardrobe.every(outfits => outfits.every(visible => !visible)));
    await slider.press('End');
    await settleBlend(mode, 1);
    if ((await snapshot()).walk === 'paused') await page.getByRole('button',{name:'Continue walk'}).click();
    await page.getByRole('button', { name: 'Back to City' }).click();
    await settle();
    const restored = await snapshot();
    assert.equal(restored.mode, 'physical');
    assert.equal(await page.getByRole('slider').count(), 0);
    assert.equal((await page.evaluate(() => window.__experience.audio())).mode, 'physical');
    restored.camera.forEach((value, i) => assert(Math.abs(value - initial.camera[i]) < .01));
  }
  const sound = page.getByRole('button', { name: 'Sound' });
  await sound.click();
  await page.waitForFunction(() => {
    const audio = window.__experience.audio();
    return audio.master < .001 && !audio.audible;
  });
  await sound.click();
  await page.waitForFunction(() => window.__experience.audio().master > .4);
  // Orbit + wheel, then return from a rapidly interrupted transition.
  await movePointer(.66, .60); await page.mouse.down(); await movePointer(.74, .65, { steps: 12 }); await page.mouse.up();
  await page.mouse.wheel(0, -250); await page.waitForTimeout(400);
  assert.notDeepEqual((await snapshot()).camera, initial.camera, 'Orbit and zoom must move the camera');
  await page.keyboard.press('1'); await page.waitForTimeout(150); await page.keyboard.press('2'); await page.waitForTimeout(150); await page.keyboard.press('3'); await settle();
  assert.equal((await snapshot()).mode, 'french');
  await page.keyboard.press('Escape'); await settle(); assert.equal((await snapshot()).mode, 'physical');
  // Objective labels must be usable by keyboard.
  await page.getByRole('button', { name: 'Hyper Cyberpunk', exact: true }).first().focus(); await page.keyboard.press('Enter'); await settle();
  assert.equal((await snapshot()).mode, 'cyberpunk');
  if ((await snapshot()).walk === 'walking') await page.getByRole('button',{name:'Pause walk'}).click();
  const beforeLook = await snapshot();
  await movePointer(.625, .40); await page.mouse.down(); await movePointer(.73, .45, { steps: 8 }); await page.mouse.up();
  await page.waitForTimeout(100);
  const afterLook = await snapshot();
  assert.deepEqual(afterLook.camera, beforeLook.camera, 'Looking around must keep the viewpoint at the person');
  assert.notDeepEqual(afterLook.direction, beforeLook.direction, 'Dragging must turn the first-person view');
  if ((await snapshot()).walk === 'paused') await page.getByRole('button',{name:'Continue walk'}).click();
  // Reduced motion snaps the camera, without hiding any person.
  await page.emulateMedia({ reducedMotion: 'reduce' }); await page.keyboard.press('Escape');
  await page.waitForFunction(() => window.__experience.snapshot().mode === 'physical' && !window.__experience.snapshot().transitioning);
  await page.keyboard.press('1'); await page.waitForFunction(() => !window.__experience.snapshot().transitioning);
  assert.equal((await snapshot()).mode, 'rainforest');
  const reduced = await snapshot();
  await page.waitForTimeout(250);
  const afterReduced = await snapshot();
  assert.deepEqual(afterReduced.vehicles, reduced.vehicles, 'Traffic should be stationary with reduced motion');
  assert.deepEqual(afterReduced.aircraft, reduced.aircraft, 'Aircraft should be stationary with reduced motion');
  assert.deepEqual(afterReduced.boats, reduced.boats, 'Boats should be stationary with reduced motion');
  // Compact viewport has no horizontal overflow or inaccessible controls.
  await page.setViewportSize({ width: 390, height: 844 }); await page.keyboard.press('Escape'); await settle();
  assert.equal(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), true);
  await page.keyboard.press('3'); await settle();
  const compactSlider = page.getByRole('slider', { name: 'Perception Blend' });
  assert(await compactSlider.isVisible());
  await compactSlider.press('Home');
  await settleBlend('french', 0);
  await page.screenshot({ path: `${out}mobile.png` });
  await page.keyboard.press('Escape'); await settle();
  await page.setViewportSize(desktop);
  const plan = page.getByRole('button', { name: 'City Plan' });
  await plan.click();
  await page.waitForFunction(() => window.__experience.snapshot().planView && !window.__experience.snapshot().transitioning);
  assert.equal(await plan.getAttribute('aria-pressed'), 'true');
  assert((await snapshot()).camera[1] > 400, 'Plan view must be an aerial view of the live city');
  assert.equal((await snapshot()).cityUUID, initial.cityUUID);
  await page.screenshot({ path: `${out}city-plan.png` });
  await plan.click();
  await page.waitForFunction(() => !window.__experience.snapshot().planView && !window.__experience.snapshot().transitioning);
  assert.equal(await plan.getAttribute('aria-pressed'), 'false');
  await page.emulateMedia({ reducedMotion: 'no-preference' });
  const beforeNetwork = await snapshot();
  assert.equal(beforeNetwork.chapter, 'explore');
  assert.equal(beforeNetwork.visited.length, 3);
  assert.equal(beforeNetwork.networkVisited, false);
  assert.equal(beforeNetwork.projections, 0);
  assert(beforeNetwork.festivalTime > initial.festivalTime);
  const networkControl = page.getByRole('button', { name: 'Perception Network', exact: true });
  const nextStep = page.getByRole('button', { name: 'Open Perception Network', exact: true });
  await nextStep.waitFor();
  assert.equal(await networkControl.getAttribute('data-next'), 'true');
  await nextStep.click();
  // The aerial shot can hand off to the countdown as soon as the network visit is recorded.
  await page.waitForFunction(() => {
    const state = window.__experience.snapshot();
    return state.networkView && state.camera[1] > 70;
  });
  await page.waitForFunction(() => {
    const state = window.__experience.snapshot();
    return state.networkVisited && state.projections >= 6 && state.networkSectors === 12;
  });
  assert.equal(await nextStep.count(), 0);
  const linked = await snapshot();
  assert.equal(linked.cityUUID, initial.cityUUID);
  assert.equal(linked.people.length, 3);
  assert.equal(linked.networkLinks, initial.people.length + initial.walkers.length + initial.districtPedestrians.length);
  await page.screenshot({ path: `${out}perception-network.png` });
  await page.waitForFunction(() => window.__experience.snapshot().countdown === 30, null, { timeout: 80000 });
  assert.equal((await page.evaluate(() => window.__experience.audio())).score.cue, 'countdown');
  const climax = await snapshot();
  assert.equal(climax.orbitRing, true, 'The full countdown should be framed on the tower ribbon');
  assert(climax.christmasTower && Object.values(climax.routes).some(route=>route==='walking'));
  assert(climax.climaxAt > beforeNetwork.festivalTime);
  await page.screenshot({ path: `${out}night-climax.png` });
  for (const shot of ['street','rainforest','cyberpunk','french','fireworks','tree']) {
    await page.waitForFunction(name=>window.__experience.snapshot().montage===name,shot);
    const scene=await snapshot();
    assert(scene.countdown>0 && scene.christmasTower && scene.obstacleOverlaps === 0);
    if (shot==='fireworks') {
      await page.waitForFunction(()=>{const s=window.__experience.snapshot();return s.montage==='fireworks'&&s.fireworkActive});
    }
  }
  await page.waitForFunction(()=>window.__experience.snapshot().countdown===0);
  const zero=await snapshot();
  assert(Object.values(zero.routes).every(route=>route==='shore'));
  assert.equal(zero.fireworkActive,false);
  await page.waitForFunction(() => {
    const state = window.__experience.snapshot();
    return state.chapter==='outage' && state.split===null && state.storyTime>2;
  });
  const interrupted = await snapshot();
  assert.equal((await page.evaluate(() => window.__experience.audio())).score.cue, null);
  assert.equal(interrupted.pedestrianOverlaps,0);
  assert.equal(interrupted.obstacleOverlaps,0);
  assert.equal(interrupted.christmasTower,false);
  assert(interrupted.camera[1] > 40 && interrupted.direction[1] < -.7,'The outage should start with an elevated street shot');
  assert.equal(interrupted.visited.length,3);
  assert.equal(interrupted.countdown,null);
  assert.equal(interrupted.orbitRing,false);
  assert.equal(interrupted.harborFireworkActive,false);
  assert.equal(interrupted.projections,0);
  await page.screenshot({ path: `${out}network-fault.png` });
  await assertStackedPanels('faces');
  assert.equal((await page.evaluate(() => window.__experience.audio())).score.cue, 'finale');
  const closeup = await snapshot();
  assert.deepEqual(closeup.leadDetails,[true,true,true]);
  assert.equal(closeup.leadModels.length,3);
  const [west,middle,east] = closeup.people.map(person=>person.position[0]);
  assert(middle-west > 10 && east-middle > 10);
  assert(closeup.renderScale <= 1.55);
  await page.waitForFunction(() => {
    const s=window.__experience.snapshot();
    return s.split==='faces' && s.reactions[1].speaking > .1;
  });
  await page.screenshot({path:`${out}split-blackout.png`});
  await page.waitForFunction(() => window.__experience.audio().dialogueCues === 3);
  await page.waitForFunction(() => {
    const s=window.__experience.snapshot();
    return s.split==='harbor' && s.eyesight.tears > .75 && s.eyesight.rubbing > .25 && Math.abs(s.eyesight.scan) > .01;
  });
  await assertStackedPanels('harbor');
  await page.screenshot({ path: `${out}night-outage.png` });
  await page.waitForFunction(() => {
    const state=window.__experience.snapshot();
    return state.split==='harbor' && state.harborFireworkActive && state.sharedBlend < .25;
  });
  await page.screenshot({path:`${out}perceived-fireworks.png`});
  await page.waitForFunction(() => {
    const state=window.__experience.snapshot();
    return state.split==='harbor' && state.harborFireworkActive && state.sharedBlend > .99;
  });
  const shared = await snapshot();
  assert(shared.renderScale <= shared.pixelScale, 'The harbor split must respect the adaptive render budget');
  await page.screenshot({path:`${out}shared-fireworks.png`});
  await page.waitForFunction(() => {
    const audio = window.__experience.audio(), state=window.__experience.snapshot();
    // The story clock can run slower than the audio clock under heavy rendering load.
    return audio.recordedCues >= 4 && audio.dialogueCues === 3 && audio.reflectionCues >= 1 && state.storyTime > 20.5;
  });
  await page.getByRole('slider').waitFor({ state: 'hidden' });
  await page.locator('.perception-option').first().waitFor({ state: 'hidden' });
  await page.waitForFunction(() => {
    const state = window.__experience.snapshot();
    return state.weights.physical === 1 && state.storyTime > 2.25 && Object.values(state.power).every(power => power === 0);
  });
  await page.keyboard.press('1');
  await page.keyboard.press('Escape');
  const during = await snapshot();
  assert.equal(during.mode, 'physical');
  assert.equal(during.snowfall, initial.snowfall);
  assert.equal(during.districtPedestrians.length, initial.districtPedestrians.length);
  assert.equal(during.camera[0], shared.camera[0]);
  assert.equal(during.camera[2], shared.camera[2]);
  assert.deepEqual(during.cityStructure, initial.cityStructure);
  assert.deepEqual(during.pedestrianIdentities, initial.pedestrianIdentities);
  assert(during.wardrobe.every(outfits => outfits.every(visible => !visible)));
  assert(Object.values(during.overlays).every(layer => !layer.visible));
  assert(during.crowd.every(person => person.visible));
  assert(during.crowd.some(person => Math.abs(person.head) > .2), 'Some people should look around');
  assert(during.crowd.some((person, i) => person.response === 'run' &&
    Math.hypot(person.position[0]-interrupted.crowd[i].position[0],person.position[2]-interrupted.crowd[i].position[2]) > .10));
  await page.waitForFunction(() => {
    const state = window.__experience.snapshot();
    return state.chapter === 'ascent' && state.camera[1] > 12 && state.camera[1] < 170;
  });
  assert.equal(await page.getByRole('button', { name: 'Replay' }).count(), 0);
  const stoppedTraffic = await snapshot();
  const replay = page.getByRole('button', { name: 'Replay' });
  await page.waitForFunction(() => {
    const state = window.__experience.snapshot();
    return state.chapter === 'harbor' && state.phaseTime > 6.6 && state.harborFireworkActive;
  }, null, { timeout: 45000 });
  const harbor = await snapshot();
  assert(harbor.direction[2] > .89, 'The summit view should turn toward open water');
  assert(Object.values(harbor.power).every(power => power === 0));
  assert.equal(harbor.networkLinks, 0);
  assert.equal(await replay.count(), 0);
  await page.screenshot({ path: `${out}winter-harbor-finale.png` });
  await page.waitForFunction(() => {
    const state = window.__experience.snapshot();
    return state.chapter === 'harbor' && state.phaseTime > 11.4 && state.harborFireworkActive;
  }, null, { timeout: 18000 });
  assert.equal(await replay.count(), 0, 'The title should wait for the extended bloom.');
  await page.screenshot({ path: `${out}winter-last-bloom.png` });
  await replay.waitFor({ state: 'visible', timeout: 25000 });
  const ending = await snapshot();
  assert.equal(ending.chapter, 'finale');
  assert(ending.camera[1] > 203 && ending.camera[1] < 216);
  assert(ending.direction[2] > .89 && ending.direction[1] < -.15);
  assert.deepEqual(ending.cityStructure, initial.cityStructure);
  const endingAudio = await page.evaluate(() => window.__experience.audio());
  assert(endingAudio.score.cue === 'finale' && endingAudio.score.playing, 'The closing title should carry the same music as the portrait sequence');
  assert.equal(endingAudio.reflectionCues, 4, 'All four first-person voice lines should play before the title');
  assert.equal(endingAudio.crowdGain, 0);
  assert(endingAudio.fireworkCues >= 7);
  assert.equal(ending.fireworkActive, false);
  assert(ending.exposure < initial.exposure * .92);
  assert.deepEqual(ending.vehicles, stoppedTraffic.vehicles);
  assert.deepEqual(ending.boats, stoppedTraffic.boats);
  await page.screenshot({ path: `${out}night-finale.png` });
  await replay.click();
  await page.getByRole('button', { name: 'English' }).waitFor();
  const reset = await snapshot();
  assert.equal(reset.chapter, 'intro');
  assert.equal(reset.networkVisited, false);
  assert.equal(reset.festivalTime, 0);
  assert.equal(reset.climaxAt, null);
  assert.deepEqual(reset.visited, []);
  assert.equal(reset.cityUUID, initial.cityUUID);
  assert.equal((await page.evaluate(() => window.__experience.audio())).failure, false);
  assert.equal((await page.evaluate(() => window.__experience.audio())).score.playing, false);
  assert.deepEqual(errors, []);
  console.log(`Verified full night story, shared geometry, live blending, ${linked.projections} projections, citywide links, coordinated blackout, traffic stop, harbor fireworks and replay.`);
} finally {
  if (errors.length) console.error(errors);
  await browser.close();
}
