import { CROWD_HOLD, CROWD_REACT, FACE_START, LEAD_LINES, STORY_RATE } from './story';
import { MODES, type Mode } from './perception';
import { readFireworkShow, LIFT_TIME } from './fireworks';
import type { PerceptionMix } from './perception';
import type { Language } from './locale';
import { reflectionFile, reflections, closingDialogue } from './firework-dialogue';
export type Soundscape = ReturnType<typeof createSoundscape>;

// Music cues use the same story events as the city entrance, countdown, and closing shots.
const scoreTracks = {
  opening: { file: 'harbor-instrumental.mp3', level: .72, fadeIn: .4 },
  countdown: { file: 'countdown-photograph.mp3', level: .53, fadeIn: .24 },
  finale: { file: 'finale-some-other-place.mp3', level: .54, fadeIn: 4.6 },
} as const;
type ScoreCue = keyof typeof scoreTracks;
// A short repeat protects the title cue if rendering slows down and the score gets ahead of the picture.
const finaleHold = { start: 74.4, end: 89, titleSeconds: 6 };

function renderBed(context: AudioContext, mode: Mode) {
  const duration = 12;
  const rate = 24000;
  const buffer = context.createBuffer(2, duration * rate, rate);
  for (let channel = 0; channel < 2; channel++) {
    const samples = buffer.getChannelData(channel);
    let seed = 127 + channel * 991;
    let low = 0;
    let mid = 0;
    for (let i = 0; i < samples.length; i++) {
      seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
      const noise = seed / 2147483648 - 1;
      low += (noise - low) * .012;
      mid += (noise - mid) * .15;
      const time = i / rate;
      const wave = (frequency: number) => Math.sin(2 * Math.PI * frequency * time);
      const swell = .55 + .4 * wave(1 / 6 + channel / 12);
      const chirp = (start: number, length: number, frequency: number, bend: number) => {
        const age = time - start - channel * .021;
        if (age < 0 || age > length) return 0;
        const env = Math.sin(Math.PI * age / length) ** 2;
        return env * Math.sin(2 * Math.PI * (frequency * age + bend * age * age));
      };
      let sample: number;
      if (mode === 'physical') {
        const pass = Math.exp(-((time - 5.6) ** 2) / 2.5);
        const engine = Math.sin(2 * Math.PI * (47 * time + 8 * Math.exp(-time / 4)));
        sample = .40 * low + pass * (.8 * low + .07 * engine) + .022 * chirp(8.8, .68, 345, -27);
      } else if (mode === 'cyberpunk') {
        const pulse = Math.exp(-(time % 1.5) * 9);
        sample = .13 * mid + .035 * noise + .075 * wave(49) + .032 * wave(97) + pulse * (.04 * wave(61) + .06 * mid);
        sample += .044 * chirp(2.7, .22, 780, -1400) + .035 * chirp(9.2, .38, 260, 428);
      } else if (mode === 'rainforest') {
        const leaves = (.31 + .69 * wave(.28 + channel * .087) ** 6) * (.22 * mid + .048 * (noise - mid));
        const insects = .010 * wave(3190 + channel * 101) * (.25 + .75 * wave(6.5) ** 2);
        sample = .46 * low * swell + leaves * swell + insects;
        sample += .074 * chirp(1.52, .32, 1360, 1950) + .075 * chirp(1.94, .22, 2050, -2000);
        sample += .065 * chirp(4.21, .38, 825, -148) + .044 * chirp(4.58, .26, 1030, 835);
        sample += .075 * chirp(8.06, .29, 1830, 1290) + .061 * chirp(8.45, .27, 2030, -1750);
      } else {
        const age = time - 5.1 - channel * .048;
        const resonance = age > 0 ? Math.exp(-age * 1.9) * Math.min(1, age * 48) : 0;
        const bell = resonance * (.054 * Math.sin(age * 2 * Math.PI * 441) + .013 * Math.sin(age * 2 * Math.PI * 1017));
        sample = (.32 * low + .075 * mid) * swell + bell;
        sample += .024 * chirp(2.28, .17, 1170, 440) + .020 * chirp(2.56, .15, 1310, -200);
      }
      const edge = Math.min(time, duration - time);
      samples[i] = sample * Math.min(1, edge * 10);
    }
  }
  return buffer;
}

const crowdVoices = [
  { clip: 0, at: CROWD_REACT, trim: .47, length: 1.18, rate: 1, level: 1.6, side: -.34 },
  { clip: 1, at: .82, trim: .36, length: 1.24, rate: 1.04, level: 1.65, side: .44 },
  { clip: 1, at: 2.08, trim: 1.69, length: 1.35, rate: .92, level: 1.31, side: -.65 },
  { clip: 0, at: 3.12, trim: .54, length: .85, rate: .79, level: .99, side: .31 },
  { clip: 1, at: 4.56, trim: .77, length: .88, rate: 1.16, level: 1.09, side: .69 },
  { clip: 1, at: 5.88, trim: 1.69, length: 1.17, rate: 1.12, level: .81, side: -.76 },
  { clip: 0, at: 7.12, trim: .47, length: 1.04, rate: .89, level: .77, side: -.22 },
  { clip: 1, at: 8.16, trim: .36, length: 1.01, rate: .95, level: .55, side: .68 },
];
const leadVoices = LEAD_LINES.map(({at,duration},index)=>({
  clip: index+2, at, trim: 0, length: duration, rate: 1, level: [1.45,2.3,2.6][index],
  side: [-.62,.03,.62][index],
}));
const reflectionSides = { rainforest: -.25, cyberpunk: 0, french: .25 };
const outageVoices = [
  ...crowdVoices.map(voice => ({ ...voice, kind: 'crowd' as const })),
  ...leadVoices.map(voice => ({ ...voice, kind: 'lead' as const })),
];

function renderFailure(context: AudioContext) {
  const rate = 22050;
  const length = (CROWD_HOLD + 5.2) / STORY_RATE;
  const buffer = context.createBuffer(2, Math.ceil(rate*length), rate);
  const footfalls = [1.12,1.37,1.67,1.89,2.12,2.35,2.59,2.86,3.14,3.35,3.59,3.83,4.14,4.39,4.64,5.21,5.54,5.91,6.29,6.83,7.25,7.7,8.04,8.26,8.55,8.71,9.01,9.29,9.59,10.1,10.85,11.6,12.2];
  for (let side = 0; side < 2; side++) {
    const track = buffer.getChannelData(side);
    let rng = 424 + side*111;
    let bass = 0, detail = 0;
    for (let i = 0; i < track.length; i++) {
      const t = i/rate;
      rng = (Math.imul(1664525,rng) + 1013904223) >>> 0;
      const noise = rng / 2147483648 - 1;
      bass += .024 * (noise - bass);
      detail += .22 * (noise - detail);
      const hit = Math.max(0, t < .31 ? t-.04 : t-.31);
      const discharge = (Math.sin(2*Math.PI*(105*hit-68*hit*hit))*.20 + noise*.14) * Math.exp(-24*hit) * Math.min(1,hit*480);
      const street = (.055*bass + .014*detail) * Math.min(1,Math.max(0,t-.24));
      let steps = 0;
      for (const [j, at] of footfalls.entries()) {
        const age = t - (CROWD_REACT+at*.72)/STORY_RATE - (j % 2 ? .016*side : 0);
        if (age <= 0 || age >= .105) continue;
        const shape = Math.sin(Math.PI*age/.105)**2 * Math.exp(-age*18);
        steps += shape*(.25*bass + .13*detail + .082*Math.sin(age*2*Math.PI*(68+j%5*8)));
      }
      track[i] = (discharge + street + steps) * Math.min(1,(length-t)*2);
    }
  }
  return buffer;
}

function renderBoom(context: AudioContext) {
  const rate = 22050;
  const buffer = context.createBuffer(1, rate*2, rate);
  const output = buffer.getChannelData(0);
  let seed = 6123, low = 0, detail = 0;
  for (let i=0;i<output.length;i++) {
    const t = i/rate;
    seed = (Math.imul(1664525,seed) + 1013904223) >>> 0;
    const noise = seed/2147483648-1;
    low += .021*(noise-low);
    detail += .16*(noise-detail);
    const attack = Math.min(1,t*310);
    const crack = attack * (.34*detail+.15*noise) * Math.exp(-27*t);
    const body = attack * (.43*low + .35*Math.sin(2*Math.PI*(49*t-11*t*t))) * Math.exp(-6.3*t);
    const echoAge = Math.max(0,t-.155);
    const echo = Math.min(1,echoAge*60) * (.14*detail+.18*low) * Math.exp(-5.6*echoAge);
    output[i] = crack + body + echo;
  }
  return buffer;
}

/** Mixes the score, speech, ambience, and effects through one master sound control. */
export function createSoundscape(v2 = false) {
  const dialogue = v2 ? closingDialogue : reflections;
  let paused = false;
  let context: AudioContext | undefined;
  let master: GainNode | undefined;
  let atmosphere: GainNode | undefined;
  let mode: Mode = 'physical';
  let audible = false;
  let strength = 0;
  const beds = new Map<Mode, GainNode>();
  let failureStart: number | null = null;
  let failureBuffer: AudioBuffer | undefined;
  let failureSound: { source: AudioBufferSourceNode; gain: GainNode; filter: BiquadFilterNode; voices: DynamicsCompressorNode } | undefined;
  let recordedVoices: (AudioBuffer | null)[] | undefined;
  const reflectionTracks = new Map<Language, (AudioBuffer | null | undefined)[]>();
  const loadingReflections = new Set<Language>();
  let language: Language = 'en';
  let outageClock = 0, nextVoice = 0, nextReflection = 0;
  let activeReflection: AudioBufferSourceNode | undefined;
  let voiceCount = 0, dialogueCount = 0, reflectionCount = 0;
  let boomBuffer: AudioBuffer | undefined;
  const scoreBuffers: Partial<Record<ScoreCue, AudioBuffer | null>> = {};
  const loadingScores = new Set<ScoreCue>();
  let scoreSource: AudioBufferSourceNode | undefined;
  let scoreGain: GainNode | undefined, scoreDuck: GainNode | undefined;
  let scoreCue: ScoreCue | null = null;
  let scoreLevel: number = scoreTracks.opening.level;
  let countdownStarted = false, finaleStarted = false;
  let countdownClock = 0, titleClock: number | null = null;
  let fireworksBus: { lowpass: BiquadFilterNode; accent: BiquadFilterNode; level: GainNode; duck: GainNode } | undefined;
  let fireworkMixRevision = -1, fireworkDistance = -1;
  const activeEffects = new Set<AudioBufferSourceNode>();
  let fireworkCues = 0, lastCue = -1, showCycle = -2;
  let strainSound: { oscillator: OscillatorNode; level: GainNode } | undefined;
  let distance = 0;
  let playedFailure = false;

  async function loadClip(engine: AudioContext, file: string) {
    try {
      const response = await fetch(`${import.meta.env.BASE_URL}audio/${file}`);
      return response.ok ? await engine.decodeAudioData(await response.arrayBuffer()) : null;
    } catch { return null; }
  }

  // Original procedural ambient score for V2; the existing published cues remain in the classic experience.
  function originalScore(engine: AudioContext, cue: ScoreCue) {
    const rate = 16000, duration = cue === 'finale' ? 104 : cue === 'opening' ? 70 : 36;
    const buffer = engine.createBuffer(1, rate*duration, rate);
    const samples=buffer.getChannelData(0);
    const chords = [[110,164.81,220,277.18],[98,146.83,196,246.94],[82.41,123.47,164.81,220],[130.81,196,261.63,329.63]];
    const measure = cue === 'countdown' ? 4 : 7;
    for(let i=0;i<samples.length;i++) {
      const time=i/rate, bar=Math.floor(time/measure), local=time%measure;
      const notes=chords[bar%chords.length];
      const envelope=Math.min(1,local/.8,(measure-local)/1.3)*Math.min(1,time/2,(duration-time)/2);
      let value=0;
      for(let n=0;n<notes.length;n++) {
        const phase=2*Math.PI*notes[n]*time;
        value+=(Math.sin(phase+Math.sin(time*.4+n)*.35)+.15*Math.sin(phase*2))* .035;
      }
      const pluck=local%1.75, note=notes[Math.floor(local/1.75)%4]*2;
      value+=Math.sin(2*Math.PI*note*time)*Math.exp(-pluck*3)*Math.min(1,pluck/.035)*.042;
      samples[i]=value*envelope;
    }
    return buffer;
  }

  function preloadScore(cue: ScoreCue) {
    if (!context || loadingScores.has(cue) || scoreBuffers[cue]) return;
    if(v2){scoreBuffers[cue]=originalScore(context,cue);syncScore();return;}
    loadingScores.add(cue);
    void loadClip(context, scoreTracks[cue].file).then(buffer => {
      loadingScores.delete(cue);
      scoreBuffers[cue] = buffer;
      syncScore();
    });
  }

  // The same mixer handles dialogue, pause, visibility and mute. A late decode
  // cannot start a line after a cut, even when the viewer skips several shots.
  let lineRequest = 0;
  let previewLine: AudioBufferSourceNode | undefined;
  let lineIndex: number | null = null;
  const previewPath = (index: number) => `visual-q/${language === 'en' ? 'en' : 'zh'}-${index}.mp3`;
  function stopPreviewLine() {
    lineRequest++;
    previewLine?.stop();
    previewLine = undefined;
    lineIndex = null;
  }
  function speakPreview(index: number) {
    stopPreviewLine();
    if (!v2 || !context || !master || !audible) return;
    const request = lineRequest;
    const output = master;
    void loadClip(context, previewPath(index)).then(clip => {
      if (request !== lineRequest || !clip || !audible) return;
      lineIndex = index;
      previewLine = playVoice(clip, output, {
        offset: 0, duration: clip.duration, rate: 1, volume: 1.08, side: 0,
      }, () => {
        if (request !== lineRequest) return;
        lineIndex = null;
        previewLine = undefined;
      });
    });
  }

  function preloadReflections() {
    const engine = context, current = language;
    if (!engine || loadingReflections.has(current)) return;
    const tracks = reflectionTracks.get(current) ?? dialogue.map(() => undefined);
    if (tracks.every(Boolean)) return;
    reflectionTracks.set(current, tracks);
    loadingReflections.add(current);
    void Promise.all(dialogue.map(async (_, index) => {
      if (tracks[index]) return;
      if (v2) {
        tracks[index] = await loadClip(engine, previewPath(14 + index));
        return;
      }
      const name = reflectionFile(current, index);
      tracks[index] = await loadClip(engine, `${name}.mp3`) ?? await loadClip(engine, `${name}.m4a`);
    })).finally(() => loadingReflections.delete(current));
  }

  function ensureAudio() {
    if (context) return;
    context = new AudioContext();
    master = context.createGain();
    master.gain.value = 0;
    master.connect(context.destination);
    atmosphere = context.createGain();
    atmosphere.connect(master);
    scoreGain = context.createGain();
    scoreDuck = context.createGain();
    scoreGain.gain.value = 0;
    scoreGain.connect(scoreDuck).connect(master);
    const lowpass = context.createBiquadFilter(), accent = context.createBiquadFilter(), level = context.createGain();
    lowpass.type = 'lowpass';
    lowpass.frequency.value = 3920;
    accent.type = 'peaking';
    accent.frequency.value = 530;
    accent.Q.value = .85;
    const duck = context.createGain();
    lowpass.connect(accent).connect(level).connect(duck).connect(atmosphere);
    fireworksBus = { lowpass, accent, level, duck };
    const engine = context;
    void Promise.all(['crowd-gasp', 'startled-yell', 'what-was-that', 'hello-anybody-there', 'what-happened-here']
      .map(name => loadClip(engine, `${name}.mp3`))).then(clips => { recordedVoices = clips; });
    preloadScore(scoreCue ?? 'opening');
    preloadReflections();
  }

  function adjust(gain: AudioParam, value: number, timeConstant: number) {
    const now = context!.currentTime;
    if (typeof gain.cancelAndHoldAtTime === 'function') gain.cancelAndHoldAtTime(now);
    else gain.cancelScheduledValues(now);
    gain.setTargetAtTime(value, now, timeConstant);
  }

  function syncVolume() {
    if (master) adjust(master.gain, audible && !document.hidden ? .58 : 0, .035);
  }

  function syncScore() {
    if (!scoreCue || scoreSource || !context || !scoreGain || !audible || document.hidden) return;
    const buffer = scoreBuffers[scoreCue];
    if (!buffer) return;
    // Start from the current scene time when a track loads late or sound is enabled partway through.
    let offset = scoreCue === 'countdown' ? countdownClock : scoreCue === 'finale'
      ? Math.max(0, outageClock - FACE_START / STORY_RATE) + (titleClock ?? 0) : 0;
    if (scoreCue === 'finale' && offset >= finaleHold.end) {
      offset = finaleHold.start + (offset - finaleHold.end) % (finaleHold.end - finaleHold.start);
    }
    if (offset >= buffer.duration) return;
    const source = context.createBufferSource();
    source.buffer = buffer;
    if (scoreCue === 'finale') {
      source.loopStart = finaleHold.start;
      source.loopEnd = finaleHold.end;
      source.loop = titleClock === null || titleClock < finaleHold.titleSeconds;
    }
    source.connect(scoreGain);
    scoreSource = source;
    source.onended = () => {
      source.disconnect();
      if (scoreSource === source) {
        scoreSource = undefined;
        scoreCue = null;
      }
    };
    const gain = scoreGain.gain;
    gain.cancelScheduledValues(context.currentTime);
    gain.setValueAtTime(0, context.currentTime);
    gain.linearRampToValueAtTime(scoreLevel, context.currentTime + scoreTracks[scoreCue].fadeIn);
    source.start(0, offset < .18 ? 0 : offset);
  }

  function startScore(cue: ScoreCue) {
    stopScore(0);
    scoreCue = cue;
    scoreLevel = scoreTracks[cue].level;
    preloadScore(cue);
    syncScore();
  }

  function setOpeningLevel(value: number) {
    scoreLevel = value;
    if (scoreCue === 'opening' && scoreGain && scoreSource) adjust(scoreGain.gain, value, .28);
  }

  function stopScore(fade: number) {
    scoreCue = null;
    if (!scoreSource || !scoreGain || !context) return;
    const now = context.currentTime;
    if (fade > 0) adjust(scoreGain.gain, 0, fade / 4);
    scoreSource.stop(now + fade);
    if (fade === 0) {
      scoreSource.disconnect();
      scoreSource = undefined;
    }
  }

  function recoverOutput() {
    const engine = context;
    if (paused || !audible || document.hidden || !engine || engine.state === 'running' || engine.state === 'closed') return false;
    void engine.resume().catch(() => {});
    return true;
  }

  function change(next: Mode, enabled: boolean, blend: number) {
    audible = enabled;
    if (failureStart === null) {
      mode = next;
      strength = next === 'physical' ? 0 : blend;
    }
    if (!context && !enabled) return;
    try {
      ensureAudio();
      const running = context!;
      recoverOutput();
      syncScore();
      if (failureStart !== null) {
        if (enabled) playFailure();
        syncVolume();
        return;
      }
      if (enabled) for (const id of ['physical', next] as const) {
        if (beds.has(id)) continue;
        const source = running.createBufferSource();
        source.buffer = renderBed(running, id);
        source.loop = true;
        const gain = running.createGain();
        gain.gain.value = 0;
        source.connect(gain).connect(master!);
        source.start();
        beds.set(id, gain);
      }
      for (const id of MODES) {
        const bed = beds.get(id);
        const target = id === 'physical' ? 1 - strength : id === next ? strength : 0;
        if (bed) adjust(bed.gain, enabled ? target : 0, .11);
      }
      syncVolume();
    } catch {
      // Visual controls stay usable in browsers that deny audio.
    }
  }

  function playFailure() {
    if (!context || failureStart === null || playedFailure) return;
    const offset = outageClock;
    failureBuffer ??= renderFailure(context);
    if (offset >= failureBuffer.duration) return;
    const source = context.createBufferSource();
    source.buffer = failureBuffer;
    const filter = context.createBiquadFilter();
    filter.type = 'lowpass';
    const gain = context.createGain(), background = context.createGain();
    const voices = context.createDynamicsCompressor();
    voices.threshold.value = -15;
    voices.knee.value = 16;
    voices.ratio.value = 3;
    voices.attack.value = .006;
    voices.release.value = .18;
    background.gain.value = .55;
    source.connect(background).connect(filter).connect(gain).connect(atmosphere!);
    voices.connect(filter);
    failureSound = { source, gain, filter, voices };
    playedFailure = true;
    setDistance(distance);
    source.onended = () => { source.disconnect(); background.disconnect(); };
    source.start(0,Math.max(0,offset));
  }

  function playVoice(clip: AudioBuffer, output: AudioNode,
    { offset, duration, rate, volume, side }: { offset: number; duration: number; rate: number; volume: number; side: number },
    onEnded?: () => void) {
    const engine = context!;
    const node = engine.createBufferSource(), level = engine.createGain(), pan = engine.createStereoPanner();
    node.buffer = clip;
    node.playbackRate.value = rate;
    pan.pan.value = side;
    const start = engine.currentTime, stop = start + duration / rate;
    level.gain.setValueAtTime(0, start);
    level.gain.linearRampToValueAtTime(volume, start + .02);
    level.gain.setValueAtTime(volume, Math.max(start + .02, stop - .075));
    level.gain.linearRampToValueAtTime(0, stop);
    node.connect(level).connect(pan).connect(output);
    activeEffects.add(node);
    node.onended = () => {
      activeEffects.delete(node);
      node.disconnect(); level.disconnect(); pan.disconnect();
      onEnded?.();
    };
    node.start(start, offset, duration);
    return node;
  }

  // Start crowd and portrait recordings once each, using the story clock and their clip lengths.
  function playOutageVoices() {
    const session = failureSound;
    if (!session || !recordedVoices || context?.state !== 'running' || document.hidden || !audible) return;
    while (nextVoice < outageVoices.length) {
      const event = outageVoices[nextVoice];
      const age = outageClock-event.at/STORY_RATE;
      if (age < 0) break;
      nextVoice++;
      const clip = recordedVoices[event.clip];
      if (!clip) continue;
      const elapsed = age*event.rate;
      const offset = event.trim+elapsed;
      const duration = Math.min(event.length-elapsed,clip.duration-offset);
      if (duration < .08) continue;
      const speaking = event.kind === 'lead';
      playVoice(clip, session.voices, { offset, duration, rate: event.rate, volume: event.level, side: event.side }, speaking ? () => {
        if (scoreDuck && !activeReflection) adjust(scoreDuck.gain, 1, .3);
      } : undefined);
      if (speaking) {
        if (scoreDuck) adjust(scoreDuck.gain, .26, .052);
        dialogueCount++;
      } else voiceCount++;
    }
  }

  // Keep the first-person reflections close to the listener while the fireworks and score dip in level.
  function playReflections() {
    if (activeReflection || nextReflection >= dialogue.length || !master || !atmosphere ||
      context?.state !== 'running' || failureStart === null || !audible || document.hidden) return;
    while (nextReflection < dialogue.length) {
      const cue = dialogue[nextReflection];
      const age = outageClock - cue.at / STORY_RATE;
      if (age < 0) return;
      const clip = reflectionTracks.get(language)?.[nextReflection];
      // A slow decode may arrive a few frames late. Preserve the first words when it does.
      if (!clip && age < cue.duration[language]) return;
      nextReflection++;
      const offset = age < .7 ? 0 : age;
      if (!clip || offset >= clip.duration - .1) continue;
      const source = playVoice(clip, master, {
        offset, duration: clip.duration - offset, rate: 1, volume: 1.3, side: reflectionSides[cue.speaker],
      }, () => {
        if (activeReflection !== source) return;
        activeReflection = undefined;
        if (atmosphere) adjust(atmosphere.gain, 1, .18);
        if (scoreDuck) adjust(scoreDuck.gain, 1, .32);
      });
      activeReflection = source;
      adjust(atmosphere.gain, .2, .035);
      if (scoreDuck) adjust(scoreDuck.gain, .34, .055);
      reflectionCount++;
      return;
    }
  }

  function setDistance(value: number) {
    distance = value;
    if (!failureSound) return;
    failureSound.gain.gain.value = (1-value) ** 2 * .94;
    failureSound.filter.frequency.value = 8200 * (1-value) ** 2 + 430;
  }
  function updateStory(
    value: number,
    festival: number,
    climaxAt: number | null,
    mix: PerceptionMix,
    strain: number,
    drop: number,
    harborTime: number | null,
    outageTime: number,
    countdownTime: number | null,
    titleTime: number | null = null,
  ) {
    setDistance(value);
    outageClock = outageTime/STORY_RATE;
    titleClock = titleTime === null ? null : titleTime / STORY_RATE;
    if (countdownTime !== null) {
      countdownClock = countdownTime / STORY_RATE;
      if (!countdownStarted) {
        countdownStarted = true;
        startScore('countdown');
      }
    }
    if (scoreCue === 'countdown' && outageTime >= CROWD_REACT) stopScore(2.2);
    if (!finaleStarted && outageTime >= FACE_START) {
      finaleStarted = true;
      startScore('finale');
    }
    if (scoreCue === 'finale' && scoreSource?.loop && titleClock !== null && titleClock >= finaleHold.titleSeconds) {
      scoreSource.loop = false;
    }
    playOutageVoices();
    playReflections();
    if (context && master && strain > .015 && !strainSound && failureStart === null) {
      const oscillator = context.createOscillator(), level = context.createGain();
      oscillator.type = 'triangle';
      oscillator.frequency.value = 52;
      level.gain.value = 0;
      oscillator.connect(level).connect(master);
      oscillator.start();
      strainSound = { oscillator, level };
    }
    if (strainSound && context) {
      adjust(strainSound.oscillator.frequency, 52 + strain*52 + drop*36, .08);
      for (const [id,bed] of beds) {
        adjust(bed.gain, audible && failureStart === null ? mix.weights[id]*(1-drop*.88) : 0, .12);
      }
      adjust(strainSound.level.gain, failureStart === null ? strain*(.024 + drop*.064) : 0, .08);
    }
    const range = harborTime === null ? value : .26;
    const { rainforest, cyberpunk, french } = mix.weights;
    if (fireworksBus && (fireworkMixRevision !== mix.revision || Math.abs(fireworkDistance - range) > .004)) {
      const { lowpass, accent, level } = fireworksBus;
      fireworkMixRevision = mix.revision;
      fireworkDistance = range;
      adjust(lowpass.frequency, (3920 - rainforest*1980 + cyberpunk*2350 - french*650) * (1 - range*.72), .055);
      adjust(accent.frequency, 530 + cyberpunk*1440 + french*220, .055);
      adjust(accent.Q, .85 + cyberpunk*4.2, .055);
      adjust(accent.gain, rainforest*1.6 + french*5.6 + cyberpunk*17, .055);
      adjust(level.gain, 1 - range*.68, .055);
    }
    if (festival <= 0) return;
    const show = readFireworkShow(festival,climaxAt,harborTime,countdownTime);
    if (show.cycle !== showCycle) { showCycle = show.cycle; lastCue = -1; }
    for (let i = lastCue + 1; i < show.cues.length; i++) {
      const cue = show.cues[i];
      const age = show.time - cue.launch - LIFT_TIME - .22;
      if (age < 0) break;
      lastCue = i;
      fireworkCues++;
      if (!context || !fireworksBus || !audible || age > .62) continue;
      boomBuffer ??= renderBoom(context);
      const node = context.createBufferSource(), level = context.createGain(), pan = context.createStereoPanner();
      node.buffer = boomBuffer;
      node.playbackRate.value = .82 + (i % 4) * .09 + cyberpunk*.18 - french*.10;
      level.gain.value = harborTime === null ? .94 + (i % 3) * .13 : 'stretch' in cue ? 2.05 : 1.13 + i*.10;
      pan.pan.value = Math.max(-.8, Math.min(.8, cue.x/117));
      node.connect(level).connect(pan).connect(fireworksBus.lowpass);
      activeEffects.add(node);
      node.onended = () => {
        activeEffects.delete(node);
        node.disconnect(); level.disconnect(); pan.disconnect();
      };
      node.start(0, age);
    }
  }
  function beginFailure() {
    failureStart = performance.now();
    mode = 'physical';
    strength = 0;
    preloadReflections();
    for (const gain of beds.values()) adjust(gain.gain, 0, .038);
    if (context && fireworksBus) {
      const now = context.currentTime;
      const duck = fireworksBus.duck.gain;
      duck.cancelScheduledValues(now);
      duck.setValueAtTime(1, now);
      const crowdAt = now + CROWD_REACT/STORY_RATE;
      duck.setValueAtTime(1,crowdAt-.28);
      duck.linearRampToValueAtTime(.27,crowdAt+.10);
      duck.setValueAtTime(.27,now+(CROWD_HOLD+.3)/STORY_RATE);
      duck.linearRampToValueAtTime(1,now+(CROWD_HOLD+1.8)/STORY_RATE);
    }
    if (audible) playFailure();
  }
  function clearFailure() {
    activeReflection = undefined;
    if (atmosphere) adjust(atmosphere.gain, 1, .035);
    if (scoreDuck) adjust(scoreDuck.gain, 1, .035);
    if (failureSound) {
      failureSound.source.stop();
      failureSound.voices.disconnect();
      failureSound.gain.disconnect();
      failureSound.filter.disconnect();
    }
    for (const source of activeEffects) source.stop();
    activeEffects.clear();
    fireworkCues = 0; lastCue = -1; showCycle = -2;
    if (context && fireworksBus) {
      const now = context.currentTime;
      fireworksBus.duck.gain.cancelScheduledValues(now);
      fireworksBus.duck.gain.setValueAtTime(1, now);
    }
    if (strainSound) { strainSound.oscillator.stop(); strainSound.oscillator.disconnect(); strainSound.level.disconnect(); strainSound = undefined; }
    voiceCount = dialogueCount = reflectionCount = nextVoice = nextReflection = outageClock = 0;
    failureSound = undefined;
    failureStart = null;
    playedFailure = false;
    distance = 0;
  }
  function visibility() {
    syncVolume();
    syncScore();
    if (!document.hidden) recoverOutput();
    else if ((v2 || scoreCue === 'countdown' || failureStart !== null) && context) void context.suspend().catch(() => {});
  }

  document.addEventListener('visibilitychange', visibility);
  document.addEventListener('fullscreenchange', recoverOutput);
  document.addEventListener('webkitfullscreenchange', recoverOutput);
  return {
    change, beginFailure, speakPreview, stopPreviewLine,
    setPaused(value:boolean) {paused=value;if(context)void (value?context.suspend():context.resume()).catch(()=>{});},
    setLanguage(next: Language) {
      language = next;
      preloadReflections();
    },
    interrupt() {
      if (!context || !master || !audible) return;
      const start = context.currentTime;
      for (const [delay, frequency] of [[0,620],[.17,510],[.23,355]]) {
        const pulse = context.createOscillator(), level = context.createGain();
        pulse.type = 'triangle';
        pulse.frequency.setValueAtTime(frequency,start+delay);
        pulse.frequency.exponentialRampToValueAtTime(frequency*.62,start+delay+.07);
        level.gain.setValueAtTime(0,start+delay);
        level.gain.linearRampToValueAtTime(.045,start+delay+.025);
        level.gain.linearRampToValueAtTime(0,start+delay+.08);
        pulse.connect(level).connect(master);
        pulse.start(start+delay);
        pulse.stop(start+delay+.09);
        pulse.onended = () => { pulse.disconnect(); level.disconnect(); };
      }
    }, updateStory, recoverOutput, setOpeningLevel,
    endOpening() {
      if (scoreCue === 'opening') stopScore(1.4);
      preloadScore('countdown');
      preloadScore('finale');
    },
    beginOpening() { startScore('opening'); },
    replay(enabled: boolean) {
      clearFailure();
      stopScore(0);
      countdownStarted = finaleStarted = false;
      countdownClock = 0;
      titleClock = null;
      change('physical', enabled, 0);
    },
    snapshot: () => ({
      mode, audible, strength, lineIndex, state: context?.state, beds: [...beds.keys()],
      gains: Object.fromEntries([...beds].map(([id, bed]) => [id, bed.gain.value])),
      score: { cue: scoreCue, playing: !!scoreSource, level: scoreGain?.gain.value ?? 0, duck: scoreDuck?.gain.value ?? 1, loop: scoreSource?.loop ?? false },
      fireworkCutoff: fireworksBus?.lowpass.frequency.value, master: master?.gain.value, recordedCues: voiceCount, dialogueCues: dialogueCount, reflectionCues: reflectionCount, fireworkDuck: fireworksBus?.duck.gain.value ?? 1, fireworkCues, failure: failureStart !== null, distance, crowdGain: failureSound?.gain.gain.value ?? 0,
    }),
    dispose: () => {
      stopPreviewLine();
      stopScore(0);
      document.removeEventListener('visibilitychange', visibility);
      document.removeEventListener('fullscreenchange', recoverOutput);
      document.removeEventListener('webkitfullscreenchange', recoverOutput);
      clearFailure();
      if (context) void context.close();
    },
  };
}
