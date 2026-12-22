import * as T from 'three';
import { shotSeconds } from './narrative/characters';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { addAtmosphere } from './atmosphere';
import { addAirTraffic, makeDaylightEnvironment } from './aerial';
import { addMarineTraffic } from './marine';
import { buildWorld, PEOPLE } from './world';
import { createCinematicRenderer } from './cinematic';
import { PerceptionMix, type Mode, type PersonalMode } from './perception';
import { ASCENT_DURATION, STORY_RATE, FACE_START, FACE_CUT, SHARED_REVEAL, CHARACTER_BEAT, NETWORK_BEAT, COUNTDOWN_START, SHARED_LAUNCH, CLIMAX_DURATION, CROWD_HOLD, DISCONNECT, FAULT_DURATION, HARBOR_TURN, OPENING_DURATION, RETURN_DURATION, createStory, createTowerShot, countdownShot, festivalCountdown, networkLoad, type Chapter } from './story';
import { createBroadcast } from './broadcast';
import { createTowerChristmas } from './tower-christmas';
import { createPerceptionNetwork } from './perception-network';
import { createCameraShot, createHarborShot, createOutageOverview, createPromenadeTracking, createStreetArrival, createStreetPortrait, streetPortraitHeading, NETWORK_EYE, NETWORK_TARGET } from './story-camera';
import { addFireworks } from './fireworks';
import { waterfrontEyesight } from './eyesight';
import { addHolidayDecor } from './holiday-decor';
import { copy, type Language } from './locale';
import { createSplitView } from './split-view';
import { createAssistantPortraits } from './assistant-portraits';
import { addCareerSites } from './narrative/career-sites';
import { addFountain } from './narrative/fountain';
import { addSnowfall } from './snowfall';

export type Experience = ReturnType<typeof createExperience>;

/** Owns the live Three.js scene. React subscribes to chapter changes and sends input back here. */
export function createExperience(
  host: HTMLElement,
  onHover: (mode: Mode | null) => void,
  onSelect: (mode: Mode) => void,
  onReady: () => void,
  onError: (message: string) => void,
  onChapter: (chapter: Chapter) => void,
  onStoryAudio: (
    distance: number,
    festival: number,
    climaxAt: number | null,
    mix: PerceptionMix,
    strain: number,
    drop: number,
    harborTime: number | null,
    outageTime: number,
    countTime: number | null,
    titleTime: number | null,
  ) => void,
  v2 = false,
) {
  const scene = new T.Scene();
  const camera = new T.PerspectiveCamera(53, 1, 2.9, 940);
  const home = new T.Vector3(38, 105, 276), homeTarget = new T.Vector3(22, 42, -77);
  const openingEye = new T.Vector3(116, 143, 309), openingTarget = new T.Vector3(18, 65, -111);
  const mapEye = new T.Vector3(22, 530, -77), mapTarget = new T.Vector3(22, 1, -148);
  camera.position.copy(openingEye); camera.lookAt(openingTarget);
  camera.layers.enable(1);
  const renderer = new T.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
  const nativeScale = Math.min(window.devicePixelRatio || 1, 1.12);
  let pixelScale = nativeScale;
  renderer.setPixelRatio(pixelScale);
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = T.PCFSoftShadowMap;
  renderer.shadowMap.autoUpdate = false; renderer.shadowMap.needsUpdate = true;
  renderer.toneMapping = T.ACESFilmicToneMapping; renderer.toneMappingExposure = .94;
  renderer.domElement.setAttribute('aria-label', 'Interactive waterfront city. Drag to orbit, scroll to zoom, or select a person to enter their perception.');
  renderer.domElement.setAttribute('role', 'img');
  host.appendChild(renderer.domElement);
  const controls = new OrbitControls(camera, renderer.domElement); controls.target.copy(homeTarget);
  controls.enableDamping = true; controls.dampingFactor = .07; controls.enablePan = false;
  controls.minDistance = 18; controls.maxDistance = 620; controls.minPolarAngle = .09; controls.maxPolarAngle = Math.PI / 2.24;
  controls.saveState();
  const hemi = new T.HemisphereLight('#cbd9e9', '#655d56', 1.24);
  scene.add(hemi);
  const sun = new T.DirectionalLight('#ffe5c5', 2.58);
  sun.castShadow = true;
  sun.shadow.mapSize.set(2048, 2048);
  sun.shadow.normalBias = .055;
  sun.shadow.bias = -.00022;
  scene.add(sun, sun.target);
  const sunDirection = new T.Vector3(.78, .49, -.35).normalize();

  function frameShadows(wide: boolean) {
    const shadowCamera = sun.shadow.camera;
    sun.target.position.set(0, 0, wide ? -190 : 0);
    sun.position.copy(sun.target.position).addScaledVector(sunDirection, wide ? 635 : 78);
    const width = wide ? 415 : 45;
    const height = wide ? 375 : 44;
    Object.assign(shadowCamera, { left: -width, right: width, top: height, bottom: -height, near: 1, far: wide ? 1350 : 165 });
    shadowCamera.updateProjectionMatrix();
    renderer.shadowMap.needsUpdate = true;
  }

  frameShadows(true);
  const daylight = makeDaylightEnvironment(renderer);
  scene.environment = daylight.texture;
  scene.environmentIntensity = .23;
  const world = buildWorld(scene, daylight.texture, () => { renderer.shadowMap.needsUpdate = true; });
  const careerSites = v2 ? addCareerSites(scene,world.streetObstacles.clear,world.streetObstacles.circle) : null;
  const fountain = v2 ? addFountain(scene,world.streetObstacles.clear,world.streetObstacles.circle) : null;
  const flight = addAirTraffic(scene);
  const harbor = addMarineTraffic(scene, daylight.texture);
  const cinema = createCinematicRenderer(renderer);
  const atmosphere = addAtmosphere(scene);
  const fireworks = addFireworks(scene);
  const holidays = addHolidayDecor(scene, world.districtStreets,world.streetObstacles.circle);
  world.prepareStreet();
  const snow = addSnowfall(scene);
  const broadcast = createBroadcast(scene, world.summit, renderer, v2);
  const christmasTower = createTowerChristmas(scene,world.summit);
  const splitView = createSplitView(renderer, scene, world.people);
  const portraits = createAssistantPortraits(renderer,host);
  const holoTarget = world.summit.clone().add(new T.Vector3(0,-22,2));
  const holoEye = holoTarget.clone().add(new T.Vector3(28,52,159));
  const countdownEnd = holoEye.clone().add(new T.Vector3(19,-8,8));
  const trackPromenade = createPromenadeTracking(world.streetObstacles.clear);
  const treeFocus = world.summit.clone().add(new T.Vector3(0,-94,0));
  const treeEye = treeFocus.clone().add(new T.Vector3(62,25,303));
  const previewFocus = new T.Vector3(10,25,127);
  function fitBroadcast(weight = 1) {
    const fit = Math.max(1,1.10/camera.aspect);
    camera.position.sub(holoTarget).multiplyScalar(T.MathUtils.lerp(1,fit,weight)).add(holoTarget);
  }
  // Visual Q directs the existing city while the theatrical story waits at its intro.
  // These are camera positions only. All shots share the same scene, models and renderer.
  let preview: { index: number; progress: number; blend: number } | null = null;
  const historyShots = [
    [116,143,309, 18,65,-111, 53],
    [52,73,158, 8,30,-94, 49],
    [0,12,32, 0,4,-15, 50],
    [200,242,203, 16,66,-165, 51],
    [22,58,22, 0,0,0, 45],
    [.4,3.3,8.4, -.5,1.65,-8, 47],
    [116,143,309, 18,65,-111, 53],
  ];
  let previewShot: ReturnType<typeof createCameraShot> | undefined;
  function cuePreview(index: number, amount: number) {
    if (!v2 || story.chapter !== 'intro') return;
    const actor = world.people[index - historyShots.length];
    if (preview?.index !== index) {
      preview = { index, progress: 0, blend: amount };
      camera.clearViewOffset();
      if (actor) {
        const order = index - historyShots.length;
        frameShadows(false);
        world.loadPerception(actor.person.id);
        previewShot = createStreetPortrait(camera,actor.group.position,order);
        world.gesture(actor.person.id,streetTime);
      } else {
        const [x,y,z,tx,ty,tz,field] = historyShots[index];
        camera.position.set(x,y,z);
        camera.fov = field;
        camera.lookAt(tx,ty,tz);
        camera.updateProjectionMatrix();
        const end = new T.Vector3(x + (y > 40 ? -12 : .35),y*.97,z - (y>40 ? 14 : .65));
        previewShot = createCameraShot(camera,[end],new T.Vector3(tx,ty,tz),field-2);
        if (index === 3) prepareNetwork();
        if (index === 4) world.loadPerception("french");
        if (index === 5) PEOPLE.forEach(person=>world.loadPerception(person.id));
      }
    }
    preview.blend = amount;
  }
  let narrativeReady = !v2;
  let paused = false;
  let fountainView = false;
  let sharedView: { mode: Mode; blend: number } | null = null;
  const strengths: Record<PersonalMode,number> = { rainforest: 1, cyberpunk:1, french:1 };
  const routes: Record<PersonalMode,'idle'|'walking'|'paused'|'shore'> = { rainforest:'idle', cyberpunk:'idle', french:'idle' };
  const walkingSpeed = 1.48;
  let language: Language = 'en';
  let introIndex = -1;
  let split: 'faces' | 'harbor' | null = null;
  let sharedBlend = 0;
  let splitQuality = 1, splitSlowFrames = 0;
  const lastEye = new T.Vector3(), lastLook = new T.Vector3();
  let approachTime = 0;
  const shoreCenter = new T.Vector3(1.6,2.4,54);
  const shoreLook = new T.Vector3(11,20,135);
  const leadOffset = new T.Vector3();
  function anIntroduction(index: number) {
    const lead = world.people[index];
    shot = createStreetPortrait(camera, lead.group.position, index);
    world.gesture(lead.person.id,streetTime);
  }
  let networkLayer: ReturnType<typeof createPerceptionNetwork> | undefined;
  function prepareNetwork() {
    networkLayer ??= createPerceptionNetwork(scene, world.summit, [
      ...world.people.map(person => person.group.position), ...world.walkers.map(person => person.group.position),
    ], world.districtCrowd.networkPositions);
  }
  const festivalLights = new T.InstancedMesh(new T.BoxGeometry(.33, .18, 3.1), new T.MeshBasicMaterial({ color: '#4cb1e8', transparent: true, opacity: .8 }), 30);
  const marker = new T.Matrix4();
  for (let i = 0; i < festivalLights.count; i++) {
    const side = i % 2 ? 1 : -1;
    festivalLights.setMatrixAt(i, marker.makeTranslation(9.45*side, .29, -103 + Math.floor(i/2)*5.8));
    festivalLights.setColorAt(i, new T.Color(i % 5 ? '#d2efff' : '#f8adad'));
  }
  scene.add(festivalLights);
  const raycaster = new T.Raycaster(), pointer = new T.Vector2(), projected = new T.Vector3();
  const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)');
  let mode: Mode = 'physical', hover: Mode | null = null, disposed = false, suspended = false, frame = 0;
  let planView = false, networkView = false, networkOpacity = 0;
  let lastPersonal: Mode = 'physical';
  let shot: ReturnType<typeof createCameraShot> | undefined;
  let strength = 0;
  const perception = new PerceptionMix();
  const story = createStory();
  let towerShot: ReturnType<typeof createTowerShot> | undefined;

  const overviewTarget = homeTarget.clone();
  let walk: 'idle' | 'walking' | 'paused' | 'shore' = 'idle';

  const eyeOffset = new T.Vector3(0, 1.64, .32);
  let transition: { from: T.Vector3; to: T.Vector3; fromLook: T.Vector3; toLook: T.Vector3; start: number; duration: number } | null = null;
  let yaw = 0, pitch = 0, drag: { x: number; y: number; lastX: number; lastY: number; moved: boolean; id: number } | null = null;
  const currentLook = homeTarget.clone();
  const labels = new Map<Mode, HTMLButtonElement>();
  let frames = 0, elapsed = 0, fps = 0, slowIntervals = 0;
  const moonTint = new T.Color('#829fda');
  const lights = {
    physical: { sun: new T.Color('#ffd2a7'), sky: new T.Color('#97b2e3'), ground: new T.Color('#454264'), intensity: .83, hemi: 1.03, exposure: 1.02 },
    rainforest: { sun: new T.Color('#ffe5ad'), sky: new T.Color('#d4e4b9'), ground: new T.Color('#445532'), intensity: 1.35, hemi: 1.15, exposure: 1.15 },
    cyberpunk: { sun: new T.Color('#7d91ef'), sky: new T.Color('#6866de'), ground: new T.Color('#572456'), intensity: .53, hemi: .86, exposure: 1.19 },
    french: { sun: new T.Color('#ffe5bf'), sky: new T.Color('#d3dce4'), ground: new T.Color('#8a7761'), intensity: 1.31, hemi: 1.20, exposure: 1.12 },
  };
  // Switch views within the shared scene and keep the blend value saved for each person.
  function setMode(next: Mode, showPlan = false, showNetwork = false) {
    if (story.chapter !== 'explore' || fountainView || (next === mode && next !== 'physical')) return false;
    if (mode !== 'physical' && routes[mode] === 'paused') routes[mode] = 'walking';
    if (next !== 'physical') { world.loadPerception(next); lastPersonal = next; }
    walk = next === 'physical' ? 'idle' : routes[next];
    networkView = next === 'physical' && showNetwork;
    if (networkView) prepareNetwork();
    planView = next === 'physical' && showPlan;
    strength = next === 'physical' ? 0 : strengths[next];
    overviewTarget.copy(networkView ? NETWORK_TARGET : planView ? mapTarget : homeTarget);
    if ((next === 'physical') !== (mode === 'physical')) frameShadows(next === 'physical');
    mode = next; hover = null; onHover(null); host.style.cursor = next === 'physical' ? 'grab' : 'ew-resize';
    controls.enabled = false;
    const person = world.people.find(p => p.person.id === next);
    const facing = person && new T.Vector3(...person.person.direction).normalize();
    const position = person && facing
      ? person.group.position.clone().addScaledVector(new T.Vector3(facing.x, 0, facing.z).normalize(), .32).add(new T.Vector3(0, 1.64, 0))
      : (networkView ? NETWORK_EYE : planView ? mapEye : home).clone();
    const target = facing ? position.clone().addScaledVector(facing, 10) : overviewTarget.clone();
    if (facing) { yaw = Math.atan2(facing.x, facing.z); pitch = Math.asin(facing.y); }
    // Start from the current rendered view, so rapid changes never jump to stale positions.
    const look = camera.position.clone().add(camera.getWorldDirection(new T.Vector3()).multiplyScalar(10));
    transition = { from: camera.position.clone(), to: position, fromLook: look, toLook: target, start: performance.now(), duration: reduceMotion.matches ? 0 : 1900 / STORY_RATE };
    return true;
  }
  function resize() {
    const { width, height } = host.getBoundingClientRect();
    if (!width || !height) return;
    camera.aspect = width / height;
    camera.updateProjectionMatrix();
    renderer.setSize(width, height);
    cinema.resize();
    world.waterfront.resize(width, height);
  }
  const observer = new ResizeObserver(resize); observer.observe(host); resize();
  // Invisible hit volumes follow the leads as they walk and deal with clicks independently of model detail.
  function pick(event: PointerEvent) {
    const rect = host.getBoundingClientRect();
    pointer.set((event.clientX - rect.left) / rect.width * 2 - 1, -(event.clientY - rect.top) / rect.height * 2 + 1);
    raycaster.setFromCamera(pointer, camera);
    if (networkView) return;
    return raycaster.intersectObjects(world.people.map(p => p.hit), false)[0]?.object.userData.person as Mode | undefined;
  }
  function down(e: PointerEvent) {
    if (story.chapter !== 'explore' || fountainView || e.button !== 0) return;
    drag = { x: e.clientX, y: e.clientY, lastX: e.clientX, lastY: e.clientY, moved: false, id: e.pointerId };
    renderer.domElement.setPointerCapture(e.pointerId);
  }
  function move(e: PointerEvent) {
    if (story.chapter !== 'explore') return;
    if (drag) {
      if (Math.hypot(e.clientX - drag.x, e.clientY - drag.y) > 5) drag.moved = true;
      if (mode !== 'physical' && !transition) {
        yaw -= (e.clientX - drag.lastX) * .004; pitch = T.MathUtils.clamp(pitch + (e.clientY - drag.lastY) * .003, -.65, .65);
      }
      drag.lastX = e.clientX; drag.lastY = e.clientY;
    }
    const next = !transition ? pick(e) ?? null : null;
    if (next !== hover) { hover = next; onHover(next); }
    host.style.cursor = next ? 'pointer' : drag ? 'grabbing' : mode === 'physical' ? 'grab' : 'ew-resize';
  }
  function up(e: PointerEvent) {
    if (story.chapter === 'explore' && drag && !drag.moved && !transition) { const next = pick(e); if (next) onSelect(next); }
    drag = null;
    if (renderer.domElement.hasPointerCapture(e.pointerId)) renderer.domElement.releasePointerCapture(e.pointerId);
  }
  function leave() { hover = null; onHover(null); }
  function cancel() { drag = null; leave(); }
  function lostContext(e: Event) { e.preventDefault(); suspended = true; onError('The 3D connection was interrupted. Reload the experience to continue.'); }
  function visibility() { last = performance.now(); }
  renderer.domElement.addEventListener('pointerdown', down);
  renderer.domElement.addEventListener('pointermove', move);
  renderer.domElement.addEventListener('pointerup', up);
  renderer.domElement.addEventListener('pointerleave', leave);
  renderer.domElement.addEventListener('pointercancel', cancel);
  renderer.domElement.addEventListener('webglcontextlost', lostContext);
  document.addEventListener('visibilitychange', visibility);
  let last = performance.now();
  let streetTime = 0;
  let overviewOpened = 0;
  let renderedAt = 0;
  let harborTime = 0;
  // Advance the story, update the world and audio, and then draw the active camera shot.
  function animate(now: number) {
    if (disposed) return;
    frame = requestAnimationFrame(animate);
    if (document.hidden || suspended || paused) return;
    const frameInterval = split ? 32 : preview && preview.index < 3 ? 100 : preview ? 32 : story.chapter === 'intro' || story.chapter === 'finale' ? 94 : story.chapter === 'news' ? 45 : 0;
    if (now - renderedAt < frameInterval) return;
    renderedAt = now;
    const realDt = Math.max(0, (now - last) / 1000);
    last = now;
    // Reduce the split-screen resolution if three views take too long to render.
    if (split) {
      splitSlowFrames = realDt > .055 ? splitSlowFrames + 1 : 0;
      if (splitSlowFrames >= 4 && splitQuality > .62) {
        splitQuality = Math.max(.62, splitQuality * .85);
        splitSlowFrames = 0;
      }
    }
    const blend = reduceMotion.matches ? 1 : 1 - Math.exp(-realDt * 2.7);
    const reduced = reduceMotion.matches;
    const motionDt = reduced ? 0 : Math.min(.1, realDt);
    streetTime += motionDt;
    const previous = story.chapter;
    const dt = Math.min(.15, realDt)*STORY_RATE;
    const settled = !transition && (!networkView || networkOpacity > .82);
    const chapter = story.advance(dt, mode, settled, networkView, broadcast.done(story.phase), reduced, world.countdownReady() && narrativeReady);
    if (chapter !== previous) {
      if (chapter === 'news') {
        broadcast.begin();
        camera.position.copy(holoEye);
        camera.lookAt(holoTarget);
        shot = createCameraShot(camera, [holoEye.clone().add(new T.Vector3(35,9,4))], holoTarget, 46);
      }
      if (chapter === 'returning') {
        broadcast.end();
        frameShadows(false);
        shot = createStreetArrival(camera);
      }
      if (chapter === 'introductions') introIndex = -1;
      if (chapter === 'explore') {
        frameShadows(true);
        camera.position.copy(home); camera.lookAt(homeTarget);
        camera.fov = 53; camera.updateProjectionMatrix();
        shot = undefined;
        controls.target.copy(homeTarget);
        controls.enabled = true;
        controls.update();
        host.style.cursor = 'grab';
      }
      if (chapter === 'climax') {
        if (drag && renderer.domElement.hasPointerCapture(drag.id)) renderer.domElement.releasePointerCapture(drag.id);
        controls.enabled = false;
        drag = null;
        host.style.cursor = 'default';
        leave();
        prepareNetwork();
        const lastLead = world.people.find(person => person.person.id === lastPersonal) ?? world.people[0];
        lastEye.copy(lastLead.group.position).add(eyeOffset);
        lastLook.copy(lastEye).add(leadOffset.set(0,.45,8));
        camera.position.copy(lastEye); camera.lookAt(lastLook);
        camera.fov = 50; camera.updateProjectionMatrix();
        shot = createCameraShot(camera, [
          new T.Vector3(lastEye.x-3, 74, 141),
          new T.Vector3(29, 164, 112), holoEye,
        ], holoTarget, 46, .06);
      }
      if (chapter === 'fault') {
        world.beginOutage();
        mode = 'physical';
        strength = 0;
        planView = networkView = false;
      }
      if (chapter === 'outage') {
        shot = createOutageOverview(camera);
        frameShadows(false);
      }
      if (chapter === 'ascent') {
        camera.position.copy(shoreCenter); camera.lookAt(shoreLook);
        frameShadows(true);
        towerShot = createTowerShot(camera, world.summit);
      }
      if (chapter === 'harbor') {
        towerShot?.(1, reduced);
        shot = createHarborShot(camera, world.summit);
      }
      onChapter(chapter);
    }
    if (preview) preview.progress = Math.min(1, preview.progress + realDt / (shotSeconds[preview.index] ?? 10.5));
    const previewActor = preview ? preview.index - historyShots.length : -1;
    const exploring = chapter === 'explore';
    const inFestival = story.festival > 0;
    const harborPhase = story.time >= SHARED_LAUNCH && chapter !== 'finale' ? story.time - SHARED_LAUNCH : null;
    const countTime = chapter === 'climax' ? Math.max(0,story.phase-COUNTDOWN_START) : null;
    const montage = countTime === null ? null : countdownShot(countTime/STORY_RATE);
    const countdown = chapter === 'fault' ? 0
      : chapter === 'climax' && story.phase >= COUNTDOWN_START ? festivalCountdown(story.phase) : null;
    split = chapter === 'outage' && story.time >= FACE_START
      ? (story.time < FACE_CUT ? 'faces' : 'harbor') : null;
    const povTime = Math.max(0,story.time-FACE_CUT);
    sharedBlend = split === 'harbor' ? T.MathUtils.smootherstep(story.time, SHARED_LAUNCH+2.1, SHARED_REVEAL) : 0;
    const powerLost = chapter === 'fault' || chapter === 'outage' || chapter === 'ascent' || chapter === 'harbor' || chapter === 'finale';
    const gridTime = Math.max(0, story.time - DISCONNECT);
    const load = story.climaxAt === null || powerLost ? 0 : networkLoad(story.festival-story.climaxAt);
    const drop = v2 && powerLost ? T.MathUtils.smoothstep(story.time,.15,3.25) : Number(powerLost);
    const towerPulse = countdown !== null && countdown > 0 && !reduced
      ? .8 + .2*Math.pow(.5+.5*Math.cos(story.phase*2*Math.PI/STORY_RATE),3) : 1;
    const networkTarget = Number(preview?.index === 3 || exploring && networkView || chapter === 'climax' && story.phase > NETWORK_BEAT && story.phase < COUNTDOWN_START+3.1);
    networkOpacity = T.MathUtils.lerp(networkOpacity, networkTarget, 1 - Math.exp(-dt * 2.7));
    networkLayer?.update(split || powerLost ? 0 : networkOpacity, story.festival, load, drop, reduced, camera);
    const personalInterrupt = chapter === 'climax' && story.phase < NETWORK_BEAT;
    const fadingPersonal = v2 && powerLost && story.time < 3.25 && lastPersonal !== 'physical';
    const signal = personalInterrupt || fadingPersonal ? lastPersonal : exploring ? sharedView?.mode ?? mode : 'physical';
    const cinematicTransition = exploring || personalInterrupt || fadingPersonal;
    const amount = (personalInterrupt || fadingPersonal) && lastPersonal !== 'physical' ? strengths[lastPersonal] : sharedView?.blend ?? strength;
    const fade = reduced ? 1 : 1 - Math.exp(-realDt * (exploring && transition ? 4.6 : 18));
    if (preview) {
      const diverging = preview.index === 5;
      // The same winter street passes from her warm memory to the snow outside.
      if (diverging) {
        const warmth = 1 - T.MathUtils.smootherstep(preview.progress, .23, .76);
        perception.update('french', warmth, blend);
      } else {
        const lead = world.people[previewActor];
        perception.update(lead?.person.id ?? 'physical', preview.blend, blend);
      }
    } else if (split === 'faces') perception.update('physical', 0, 1);
    else perception.update(cinematicTransition ? signal : 'physical', amount * (1 - drop), fade);
    world.update(perception, streetTime, fountainView ? 'physical' : signal, gridTime, drop*.34, towerPulse);
    fountain?.update(perception,streetTime);
    careerSites?.update(perception,world.powerState().posters,streetTime);
    const introducing = previewActor >= 0 ? previewActor : chapter === 'introductions' ? Math.min(2, Math.floor(story.phase / CHARACTER_BEAT)) : -1;
    const subject = world.people[introducing];
    const heading = subject && streetPortraitHeading(subject.group.position, introducing);
    world.animateStreet(motionDt, subject?.person.id ?? mode, streetTime, powerLost ? story.time : null, reduced, fireworks.flash(), heading);
    if (exploring || chapter === 'climax') {
      if (exploring) approachTime += dt;
      for (const [index,person] of world.people.entries()) {
        const id = person.person.id;
        if (routes[id] === 'idle' && approachTime > 3 + index*2.9) routes[id] = 'walking';
        const released = chapter === 'climax' && story.phase >= COUNTDOWN_START + [0,1.45,3.2][index];
        if (routes[id] === 'walking' && (exploring || released)) {
          if (world.walkToCoast(id, Math.min(.13,realDt), walkingSpeed, streetTime, reduced,exploring)) routes[id] = 'shore';
        }
      }
      if (mode !== 'physical') walk = routes[mode];
    }
    world.animateLeads(Math.min(.1,realDt),reduced);
    flight.update(streetTime);
    const shipSpeed = 1 - T.MathUtils.smoothstep(story.time, .6, 3.15);
    harborTime += motionDt * shipSpeed;
    harbor.update(harborTime, streetTime, shipSpeed);
    atmosphere.update(perception, streetTime, planView);
    fireworks.update(story.festival, story.climaxAt, reduced, perception, pixelScale, inFestival && chapter !== 'finale', harborPhase,countTime);
    const towerPower = world.powerState().tower;
    holidays.update(world.powerState().streets * (1 - drop*.74));
    festivalLights.material.opacity = towerPower * (1 - drop*.67);
    festivalLights.visible = festivalLights.material.opacity > .02;
    broadcast.update(chapter === 'news' ? story.phase : streetTime, chapter === 'intro' || chapter === 'opening' || chapter === 'news', countdown,
      chapter === 'fault' ? 1-T.MathUtils.smoothstep(story.phase,.20,FAULT_DURATION) : towerPower*towerPulse);
    christmasTower.update(
      countdown === null ? null : (countTime ?? CLIMAX_DURATION-COUNTDOWN_START)/STORY_RATE,
      chapter==='fault' ? 1-T.MathUtils.smoothstep(story.phase,0,.48) : towerPulse,reduced,
    );
    if (exploring) {
      const fov = T.MathUtils.lerp(camera.fov, mode === 'physical' && !planView ? 53 : 48, blend);
      if (Math.abs(fov - camera.fov) > .001) { camera.fov = fov; camera.updateProjectionMatrix(); }
    }
    function lightFor(mix: PerceptionMix) {
      mix.color(sun.color, lights, light => light.sun);
      mix.color(hemi.color, lights, light => light.sky);
      mix.color(hemi.groundColor, lights, light => light.ground);
      const night = T.MathUtils.smoothstep(gridTime, .05, 2.0);
      sun.color.lerp(moonTint, night);
      sun.intensity = mix.profile(lights, light => light.intensity) * (1 - night * .68) * (1 - drop * .16);
      hemi.intensity = mix.profile(lights, light => light.hemi) * (1 - night * .65);
      renderer.toneMappingExposure = mix.profile(lights, light => light.exposure) * (1 - night * .16);
      scene.environmentIntensity = mix.value(.27, .23, .08, .21) * (1 - night * .8);
    }
    lightFor(perception);
    const overhead = T.MathUtils.clamp((story.time - CROWD_HOLD) / ASCENT_DURATION, 0, 1);
    onStoryAudio(chapter === 'ascent' || chapter === 'harbor' || chapter === 'finale' ? T.MathUtils.smoothstep(camera.position.y, 4, 130) : chapter === 'outage' && !split ? .14 : 0,
      chapter === 'finale' ? 0 : story.festival, story.climaxAt, perception, load, drop, harborPhase, story.time,
      countdown === null ? null : countTime, chapter === 'finale' ? story.phase : null);
    if (preview) {
      previewShot?.(preview.progress, reduced);
      if (previewActor >= 0 && camera.aspect > 1.1) {
        const width = host.clientWidth, height = host.clientHeight;
        camera.setViewOffset(width,height,-width*.19,0,width,height);
      } else if (camera.view?.enabled) camera.clearViewOffset();
    } else if (chapter === 'opening') {
      const openingProgress = story.phase / OPENING_DURATION;
      const jump = reduced && story.phase > .45;
      shot?.(openingProgress, jump);
      fitBroadcast(jump ? 1 : T.MathUtils.smoothstep(openingProgress,.62,1));
    } else if (chapter === 'news') {
      shot?.(story.phase / 20, reduced);
      fitBroadcast();
    } else if (chapter === 'returning') {
      shot?.(story.phase / RETURN_DURATION, reduced);
    } else if (chapter === 'introductions') {
      if (introducing !== introIndex) { introIndex = introducing; anIntroduction(introducing); }
      shot?.((story.phase % CHARACTER_BEAT)/CHARACTER_BEAT, reduced);
    } else if (chapter === 'climax') {
      if (story.phase < COUNTDOWN_START) {
        const progress = T.MathUtils.clamp((story.phase-.68)/(COUNTDOWN_START-.68),0,1);
        shot?.(progress,reduced && story.phase > .7);
        fitBroadcast(T.MathUtils.smoothstep(progress,.62,1));
      } else if (montage === 'ribbon') {
        camera.position.lerpVectors(holoEye,countdownEnd,reduced ? 0 : T.MathUtils.smoothstep(countTime ?? 0,0,2.4));
        camera.lookAt(holoTarget);
        camera.fov = 46;
        camera.updateProjectionMatrix();
        fitBroadcast();
      } else if (montage === 'street') {
        const walker = world.walkers[14].group.position;
        camera.position.set(-.2,3.2,Math.max(9,walker.z+4.8));
        camera.lookAt(leadOffset.set(walker.x,1.22,walker.z));
        camera.fov = 48;
        camera.updateProjectionMatrix();
      } else if (montage === 'fireworks') {
        camera.position.set(25,9,76);
        camera.lookAt(previewFocus);
        camera.fov = 49;
        camera.updateProjectionMatrix();
      } else if (montage === 'tree') {
        camera.position.copy(treeEye);
        if (!reduced) camera.position.x -= ((countTime ?? 0)/STORY_RATE-25.1)*2.8;
        camera.lookAt(treeFocus);
        camera.fov = 50;
        camera.updateProjectionMatrix();
        const fit = Math.max(1,.81/camera.aspect);
        camera.position.sub(treeFocus).multiplyScalar(fit).add(treeFocus);
      } else {
        const lead = world.people.find(person=>person.person.id===montage);
        if (lead) trackPromenade(camera,lead.group);
      }
    } else if (chapter === 'outage') {
      if (!split) shot?.(story.phase/(FACE_START-FAULT_DURATION),reduced);
    } else if (chapter === 'ascent') {
      towerShot?.(overhead, reduced);
    } else if (chapter === 'harbor' || chapter === 'finale') {
      shot?.(chapter === 'finale' ? 1 : story.phase / HARBOR_TURN, reduced);
    } else if (exploring && fountainView && fountain) {
      camera.position.set(fountain.position.x+5.5,2.8,fountain.position.z+6.5);
      camera.lookAt(fountain.position.x,1.25,fountain.position.z);
    } else if (exploring && transition) {
      const lead = world.people.find(person => person.person.id === mode);
      if (lead && routes[lead.person.id] === 'walking') {
        transition.to.copy(lead.group.position).add(eyeOffset);
        transition.toLook.copy(transition.to).add(leadOffset.set(Math.sin(yaw)*10,Math.sin(pitch)*10,Math.cos(yaw)*10));
      }
      const t = transition.duration ? Math.min((now - transition.start) / transition.duration, 1) : 1;
      const smooth = t * t * (3 - 2 * t);
      camera.position.lerpVectors(transition.from, transition.to, smooth);
      currentLook.lerpVectors(transition.fromLook, transition.toLook, smooth); camera.lookAt(currentLook);
      if (t === 1) {
        if (mode === 'physical') { controls.target.copy(overviewTarget); controls.enabled = true; controls.update(); }
        transition = null;
      }
    } else if (exploring && mode === 'physical') { controls.update(); }
    else if (exploring) {
      if (walk === 'walking' || walk === 'shore') {
        const person = world.people.find(entry => entry.person.id === mode);
        if (person) {
          const dt = Math.min(.10, realDt);
          camera.position.copy(person.group.position).add(eyeOffset);
          if (!drag) {
            yaw *= Math.exp(-dt*.52);
            pitch += (.14-pitch)*(1-Math.exp(-dt*.59));
          }

        }
      }
      currentLook.copy(camera.position).add(new T.Vector3(Math.sin(yaw) * Math.cos(pitch), Math.sin(pitch), Math.cos(yaw) * Math.cos(pitch)));
      camera.lookAt(currentLook);
    }
    const near = T.MathUtils.clamp(camera.position.y * .028, .08, 12);
    if (Math.abs(near - camera.near) > .002) {
      camera.near = near;
      camera.updateProjectionMatrix();
    }
    for (const p of world.people) {
      const label = labels.get(p.person.id);
      if (label) {
        projected.copy(p.group.position).add(new T.Vector3(0, 2.2, 0)).project(camera);
        const visible = exploring && mode === 'physical' && !networkView && !transition && projected.z < 1 && projected.z > -1 && Math.abs(projected.x) < .96 && Math.abs(projected.y) < .9;
        label.style.visibility = visible ? 'visible' : 'hidden';
        label.style.transform = `translate(${(projected.x * .5 + .5) * host.clientWidth}px, ${(-projected.y * .5 + .5) * host.clientHeight}px) translate(-50%, -100%)`;
      }
      p.ring.visible = exploring && mode === 'physical' && !networkView;
      p.ring.scale.setScalar(hover === p.person.id ? 1.3 : 1);
    }
    snow.update(perception, streetTime, pixelScale, world.powerState().streets, planView);
    world.detailCrowd(camera, split, motionDt, reduced);
    const cssPixels = host.clientWidth * host.clientHeight;
    const preferredScale = split === 'faces' && cssPixels
      ? Math.max(pixelScale, Math.min(1.55, Math.sqrt(2700000 / cssPixels))) : pixelScale;
    const renderScale = split ? preferredScale * splitQuality : pixelScale;
    if (renderScale !== renderer.getPixelRatio()) {
      renderer.setPixelRatio(renderScale);
      if (!split) cinema.resize();
    }
    if (split) {
      world.waterfront.useSkyOnly();
      // The grid stays down in every view. Only the afterimage of the fireworks carries a personal style.
      const applyPersonalView = split === 'harbor' && sharedBlend < 1
        ? (mix: PerceptionMix) => fireworks.update(story.festival,story.climaxAt,reduced,mix,renderScale,true,harborPhase)
        : undefined;
      splitView.render(strengths, sharedBlend, split, split === 'harbor' ? povTime : story.time-FACE_START, reduced, applyPersonalView);
    } else {
      if (now - overviewOpened > 320) world.waterfront.reflect(renderer, scene, camera, mode, planView, streetTime, perception.revision);
      cinema.render(scene, camera, perception, planView);
    }
    if (signal !== 'physical' && ((exploring && !transition) || personalInterrupt)) {
      portraits.render(signal, amount, streetTime, reduced);
    }
    if (frameInterval > 0) return;
    frames++;
    elapsed += realDt;
    if (elapsed > 1.25) {
      fps = Math.round(frames / elapsed);
      slowIntervals = fps < 33 ? slowIntervals + 1 : 0;
      frames = 0;
      elapsed = 0;
      if (slowIntervals >= 2 && pixelScale > .82) {
        pixelScale = Math.max(.82, pixelScale - .14);
        renderer.setPixelRatio(pixelScale);
        resize();
      }
    }
  }
  world.update(perception, 0);
  broadcast.update(0,true,null,1);
  world.detailCrowd(camera);
  renderer.shadowMap.needsUpdate = false;
  cinema.render(scene, camera, perception);
  overviewOpened = performance.now();
  last = overviewOpened;
  const firstShadows = window.setTimeout(() => { renderer.shadowMap.needsUpdate = true; }, 335);
  frame = requestAnimationFrame(animate);
  onReady();
  return {
    setMode,
    cuePreview,
    previewProgress: () => preview?.progress ?? 0,
    preparePreview() {
      if (v2) void world.loadLeads().then(()=>world.loadResidents());
    },
    setPaused(value:boolean) {paused=value;last=performance.now();broadcast.setPaused(value);},
    setNarrativeReady(value:boolean) { narrativeReady = value; },
    configureInitial(values: Record<PersonalMode,number>) { for(const id of PEOPLE) strengths[id.id] = T.MathUtils.clamp(values[id.id]/100,0,1); },
    focusFountain(value:boolean) {
      if(!fountain || story.chapter !== 'explore') return false;
      fountainView=value; transition=null; controls.enabled=false;
      if(value) { planView=networkView=false; networkOpacity=0; camera.fov=49; camera.updateProjectionMatrix(); }
      if(!value) sharedView=null;
      return true;
    },
    setSharedView(next:PersonalMode|null,blend:number) {
      if(story.chapter!=='explore'||!fountainView)return false;
      sharedView={mode:next??'physical',blend:T.MathUtils.clamp(blend,0,1)};
      if(next)world.loadPerception(next);
      return true;
    },
    start(selected: Language) {
      language = selected;
      broadcast.setLanguage(selected);
      void world.loadLeads().then(()=>world.loadResidents());
      renderer.domElement.setAttribute('aria-label',copy[language].visual);
      if (!story.start()) return false;
      if (preview) {
        preview = null;
        previewShot = undefined;
        camera.clearViewOffset();
        camera.position.copy(openingEye);
        camera.lookAt(openingTarget);
        camera.fov = 53;
        camera.updateProjectionMatrix();
        frameShadows(true);
      }
      controls.enabled = false;
      shot = createCameraShot(camera, [
        new T.Vector3(62,143,202), new T.Vector3(33,174,41),
        new T.Vector3(42,215,-13), holoEye,
      ], holoTarget, 46, .18);
      onChapter('opening');
      return true;
    },
    personalReady: () => story.chapter === 'explore' && mode !== 'physical' && !transition,
    walkingStatus: () => walk,
    toggleWalk() {
      if (story.chapter !== 'explore' || mode === 'physical' || transition || walk === 'shore') return walk;
      routes[mode] = walk = walk === 'walking' ? 'paused' : 'walking';
      return walk;
    },
    gesture() {
      if (story.chapter === 'explore') world.gesture(mode, streetTime);
    },
    progress: () => ({ visited: story.visited, networkVisited: story.networkVisited }),
    news: () => broadcast.caption(story.phase),
    currentBlend: () => Math.round(strength*100),
    narrative: () => ({ split, sharedBlend, phase: story.phase, storyTime: story.time, chapter: story.chapter, mode: mode === 'physical' ? lastPersonal : mode, approachTime, countdown: broadcast.countdown() }),
    setMuted: broadcast.setMuted,
    setBlend(value: number) {
      if (story.chapter !== 'explore' || mode === 'physical' || fountainView) return false;
      strength = strengths[mode] = T.MathUtils.clamp(value, 0, 1);
      return true;
    },
    // Reset the existing scene, routes, and camera so Replay can start without reloading the page.
    replay() {
      if (story.chapter !== 'finale') return false;
      story.reset();
      narrativeReady=!v2; fountainView=false; sharedView=null;
      towerShot = undefined;
      shot = undefined;
      mode = lastPersonal = 'physical';
      strength = networkOpacity = 0;
      planView = networkView = false;
      transition = null;
      walk = 'idle';
      for (const { id } of PEOPLE) { routes[id] = 'idle'; strengths[id] = 1; }
      approachTime = 0;
      introIndex = -1;
      split = null;
      sharedBlend = splitSlowFrames = 0;
      splitQuality = 1;
      streetTime = harborTime = 0;
      world.resetStreet();
      broadcast.end();
      camera.fov = 53;
      camera.updateProjectionMatrix();
      controls.reset();
      controls.enabled = false;
      camera.position.copy(openingEye);
      camera.lookAt(openingTarget);
      host.style.cursor = 'default';
      frameShadows(true);
      onChapter('intro');
      return true;
    },
    bindPortrait: portraits.bind,
    bindLabel: (id: Mode, el: HTMLButtonElement | null) => { if (el) labels.set(id, el); else labels.delete(id); },
    // Read-only diagnostics used by the browser checks in development.
    snapshot: () => ({
      mode,
      previewIndex: preview?.index ?? null,
      fountainView, fountainPosition:fountain?.position.toArray()??null, narrativeReady, sharedView,
      split,
      sharedBlend,
      introIndex,
      routes: { ...routes },
      countdown: broadcast.countdown(),
      montage: story.chapter === 'climax' && story.phase >= COUNTDOWN_START
        ? countdownShot((story.phase - COUNTDOWN_START) / STORY_RATE)
        : null,
      leadModels: world.leadModels(),
      residentModels: world.residentModels(),
      christmasTower: christmasTower.visible(),
      leadDetails: world.people.map(person => person.body.visible),
      orbitRing: broadcast.orbitRingVisible(),
      reactions: world.leadReactionState(),
      eyesight: split === 'harbor' ? waterfrontEyesight(story.time - FACE_CUT, reduceMotion.matches) : null,
      language,
      chapter: story.chapter,
      storyTime: story.time,
      phaseTime: story.phase,
      festivalTime: story.festival,
      climaxAt: story.climaxAt,
      networkVisited: story.networkVisited,
      networkView,
      projections: networkLayer?.count() ?? 0,
      networkLinks: networkLayer?.links() ?? 0,
      networkSectors: networkLayer?.sectors() ?? 0,
      fireworkActive: fireworks.active(),
      harborFireworkActive: fireworks.harborActive(),
      exposure: renderer.toneMappingExposure,
      pixelScale,
      renderScale: renderer.getPixelRatio(),
      visited: story.visited,
      power: world.powerState(),
      crowd: world.crowdState(),
      wardrobe: world.wardrobeState(),
      snowfall: snow.count,
      snowmen: holidays.snowmanCount,
      districtsDecorated: holidays.districtCount,
      districtPedestrians: world.districtCrowd.positions(),
      blend: strength,
      weights: { ...perception.weights },
      overlays: world.overlayState(),
      planView,
      plan: world.plan,
      walk,
      trafficOverlaps: world.trafficOverlaps(),
      pedestrianOverlaps: world.pedestrianOverlaps(),
      obstacleOverlaps: world.obstacleOverlaps(),
      transitioning: !!transition,
      camera: camera.position.toArray(),
      direction: camera.getWorldDirection(new T.Vector3()).toArray(),
      cityUUID: world.city.uuid,
      skylineUUID: world.skyline.uuid,
      aircraft: flight.fleet.children.map(aircraft => aircraft.position.toArray()),
      boats: harbor.fleet.children.map(boat => boat.position.toArray()),
      cityObjects: world.city.children.length,
      cityStructure: world.city.children.map(o => ({
        uuid: o.uuid,
        position: o.position.toArray(),
        scale: o.scale.toArray(),
        rotation: o.rotation.toArray(),
        instances: o instanceof T.InstancedMesh ? o.count : 1,
      })),
      vehicles: world.traffic.children.map(o => o.position.toArray()),
      walkers: world.walkers.map(o => o.group.position.toArray()),
      pedestrianIdentities: world.walkers.map(o => ({
        id: o.group.uuid,
        visible: o.group.visible,
        colors: o.colors,
      })),
      people: world.people.map(p => {
        const screen = p.group.position.clone().add(new T.Vector3(0, 1, 0)).project(camera);
        return {
          id: p.person.id,
          position: p.group.position.toArray(),
          visible: p.group.visible,
          colors: p.colors,
          screen: [
            (screen.x * .5 + .5) * host.clientWidth,
            (-screen.y * .5 + .5) * host.clientHeight,
          ],
        };
      }),
      drawCalls: cinema.calls,
      triangles: cinema.triangles,
      fps,
    }),
    dispose: () => {
      world.disposeLeads(); world.disposeResidents(); portraits.dispose(); broadcast.dispose(); splitView.dispose(); networkLayer?.dispose();
      disposed = true; clearTimeout(firstShadows); cancelAnimationFrame(frame); observer.disconnect(); controls.dispose();
      renderer.domElement.removeEventListener('pointerdown', down); renderer.domElement.removeEventListener('pointermove', move); renderer.domElement.removeEventListener('pointerup', up); renderer.domElement.removeEventListener('pointerleave', leave); renderer.domElement.removeEventListener('pointercancel', cancel); renderer.domElement.removeEventListener('webglcontextlost', lostContext); document.removeEventListener('visibilitychange', visibility);
      const geos = new Set<T.BufferGeometry>(), mats = new Set<T.Material>(), textures = new Set<T.Texture>();
      scene.traverse(object => {
        if (!(object instanceof T.Mesh || object instanceof T.LineSegments || object instanceof T.Points)) return;
        geos.add(object.geometry);
        for (const material of Array.isArray(object.material) ? object.material : [object.material]) {
          if (mats.has(material)) continue;
          mats.add(material);
          for (const value of Object.values(material)) if (value instanceof T.Texture) textures.add(value);
          if (material instanceof T.ShaderMaterial) {
            for (const uniform of Object.values(material.uniforms)) {
              if (uniform.value instanceof T.Texture && !uniform.value.isRenderTargetTexture) textures.add(uniform.value);
            }
          }
        }
      });
      geos.forEach(g => g.dispose()); mats.forEach(m => m.dispose()); textures.forEach(t => t.dispose()); sun.shadow.dispose(); daylight.dispose(); world.waterfront.dispose(); cinema.dispose(); renderer.dispose(); renderer.domElement.remove();
    },
  };
}
