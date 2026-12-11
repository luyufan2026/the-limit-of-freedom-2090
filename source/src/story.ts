import * as T from 'three';
import type { Mode, PersonalMode } from './perception';

export type Chapter = 'intro' | 'opening' | 'news' | 'returning' | 'introductions' | 'explore' | 'climax' | 'fault' | 'outage' | 'ascent' | 'harbor' | 'finale';

// Scene cues use story seconds. Divide by STORY_RATE to schedule a real-time audio event.
export const STORY_RATE = .8;
export const OPENING_DURATION = 11;
export const RETURN_DURATION = 3.3;
export const CHARACTER_BEAT = 3.15;
export const NETWORK_BEAT = 2.55;
export const COUNTDOWN_SECONDS = 30;
export const COUNTDOWN_START = 3.8;
export const CLIMAX_DURATION = COUNTDOWN_START + COUNTDOWN_SECONDS * STORY_RATE;
export const FAULT_DURATION = .64;
export const CROWD_REACT = .24;
export const FACE_START = 8.6;
export const LEAD_LINES = [
  { at: 10.35, duration: .70 },
  { at: 13.50, duration: 3.70 },
  { at: 17.80, duration: 1.60 },
] as const;
export const FACE_CUT = 20.5;
export const SHARED_LAUNCH = 21.52;
export const SHARED_REVEAL = 33.0;
export const CROWD_HOLD = 44;
export const ASCENT_DURATION = 14;
export const HARBOR_TURN = 3.35;
export const HARBOR_DURATION = 15.3;
export const PREVIEW_PERIOD = 10;

/** Keeps the story clock and progression separate from rendering, input, and audio. */
export function createStory() {
  const visits = new Set<PersonalMode>();
  let chapter: Chapter = 'intro';
  // Phase resets at every cut. Time starts at the blackout, and festival time tracks the firework shows.
  let phase = 0, time = 0, festival = 0;
  let climaxAt: number | null = null;
  let networkVisited = false;
  function enter(next: Chapter) { chapter = next; phase = 0; }
  return {
    get chapter() { return chapter; },
    get phase() { return phase; },
    get time() { return time; },
    get festival() { return festival; },
    get climaxAt() { return climaxAt; },
    get networkVisited() { return networkVisited; },
    get visited() { return Array.from(visits); },
    start() {
      if (chapter !== 'intro') return false;
      enter('opening');
      return true;
    },
    advance(dt: number, mode: Mode, settled: boolean, network: boolean, newsDone: boolean, reduced: boolean, approachingWaterfront: boolean) {
      phase += dt;
      switch (chapter) {
        case 'opening':
          if (phase >= (reduced ? 2 : OPENING_DURATION)) enter('news');
          break;
        case 'news':
          if (newsDone) enter('returning');
          break;
        case 'returning':
          if (phase >= (reduced ? .5 : RETURN_DURATION)) enter('introductions');
          break;
        case 'introductions':
          if (phase >= 3 * CHARACTER_BEAT) enter('explore');
          break;
        case 'explore': {
          festival += dt;
          if (settled) {
            if (mode !== 'physical') visits.add(mode);
            if (network) networkVisited = true;
          }
          // Wait for the three views, the network visit, and the coastal walk before using a gap between preview bursts.
          const beat = festival % PREVIEW_PERIOD;
          if (visits.size === 3 && networkVisited && settled && approachingWaterfront && beat >= 7.85) {
            climaxAt = festival;
            enter('climax');
          }
          break;
        }
        case 'climax':
          festival += dt;
          if (phase >= CLIMAX_DURATION) enter('fault');
          break;
        case 'fault':
          time += dt;
          festival += dt;
          if (phase >= FAULT_DURATION) enter('outage');
          break;
        case 'outage':
        case 'ascent':
        case 'harbor':
          time += dt;
          festival += dt;
          if (chapter === 'outage' && time >= CROWD_HOLD) enter('ascent');
          else if (chapter === 'ascent' && phase >= ASCENT_DURATION) enter('harbor');
          else if (chapter === 'harbor' && phase >= HARBOR_DURATION) enter('finale');
          break;
      }
      return chapter;
    },
    reset() {
      enter('intro');
      time = festival = 0;
      climaxAt = null;
      networkVisited = false;
      visits.clear();
    },
  };
}

export const DISCONNECT = .15;

export function networkLoad(elapsed: number) {
  const settle = T.MathUtils.smoothstep(elapsed, .4, COUNTDOWN_START);
  const strain = T.MathUtils.smoothstep(elapsed, CLIMAX_DURATION-4.4, CLIMAX_DURATION);
  return .19*settle + .81*strain;
}

export function countdownShot(seconds: number) {
  if (seconds < 3) return 'ribbon';
  if (seconds < 8) return 'street';
  if (seconds < 12) return 'rainforest';
  if (seconds < 16) return 'cyberpunk';
  if (seconds < 20) return 'french';
  return seconds < 25.1 ? 'fireworks' : 'tree';
}

/** Converts the scene clock to the 30-second countdown shown on the tower. */
export function festivalCountdown(phase: number) {
  return Math.max(0, Math.min(COUNTDOWN_SECONDS, Math.ceil((CLIMAX_DURATION-phase)/STORY_RATE)));
}

/** Lets each group of lamps, windows, or signals lose power on its own cue. */
export function gridPower(time: number, delay = 0) {
  return 1 - T.MathUtils.smoothstep(time, .075 + delay, .26 + delay);
}

/** Follows a curved path past the skyline, easing the view toward the open water. */
export function createTowerShot(camera: T.PerspectiveCamera, summit: T.Vector3) {
  const start = camera.position.clone();
  const end = summit.clone().add(new T.Vector3(8, 2.8, 11));
  const path = new T.CatmullRomCurve3([
    start,
    start.clone().add(new T.Vector3(0, 16, 0)),
    new T.Vector3(start.x + 4, 49, start.z - 11),
    new T.Vector3(26, 114, -57),
    new T.Vector3(47, 177, -120),
    end,
  ]);
  const from = camera.quaternion.clone();
  const horizon = new T.Quaternion().setFromRotationMatrix(new T.Matrix4().lookAt(end, new T.Vector3(244, 0, -91), camera.up));
  const field = camera.fov;
  return (progress: number, reduced: boolean) => {
    const t = reduced ? 1 : T.MathUtils.clamp(T.MathUtils.smootherstep(progress,0,1),0,1);
    path.getPointAt(t, camera.position);
    camera.quaternion.slerpQuaternions(from, horizon, T.MathUtils.smootherstep(t, .06, .89));
    const fov = T.MathUtils.lerp(field, 67, t);
    if (fov !== camera.fov) { camera.fov = fov; camera.updateProjectionMatrix(); }
  };
}
