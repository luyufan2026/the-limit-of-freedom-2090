import * as T from 'three';
import type { PerceptionMix } from './perception';
import { ASCENT_DURATION, CROWD_HOLD, HARBOR_TURN, PREVIEW_PERIOD, SHARED_LAUNCH } from './story';

export const LIFT_TIME = 1.08;
export const PREVIEW_FIREWORKS = [
  { launch: .25, x: -14, z: 93, height: 25, span: 13, color: '#f5ba7b' },
  { launch: 2.02, x: 22, z: 111, height: 35, span: 17, color: '#b1c5ef' },
  { launch: 3.85, x: 5, z: 127, height: 40, span: 16, color: '#efacf4' },
] as const;

export const COUNTDOWN_FIREWORKS = [
  { launch: 15.03, x: -8, z: 121, height: 20, span: 9, color: '#f7d59d' },
  { launch: 17.45, x: 31, z: 138, height: 22, span: 11, color: '#ffc3c3' },
] as const;

const summitOffset = CROWD_HOLD + ASCENT_DURATION - SHARED_LAUNCH;
export const MAIN_BURST = summitOffset + HARBOR_TURN + 1.63;
export const HARBOR_FIREWORKS = [
  { launch: .12, x: 20, z: 160, height: 41, span: 21, color: '#e8bd9b', stretch: 5.4 },
  { launch: 8.95, x: -48, z: 191, height: 57, span: 26, color: '#d2ddf1' },
  { launch: 12.5, x: 47, z: 215, height: 68, span: 27, color: '#f2c78f' },
  { launch: 15.4, x: -14, z: 204, height: 70, span: 27, color: '#f4daa8' },
  { launch: summitOffset + HARBOR_TURN+.28, x: -82, z: 214, height: 74, span: 34, color: '#efa181' },
  { launch: summitOffset + HARBOR_TURN+.93, x: 88, z: 234, height: 81, span: 37, color: '#c4d4ee' },
  { launch: MAIN_BURST, x: 7, z: 225, height: 98, span: 58, color: '#ffe1a1', stretch: 2.55 },
] as const;
type Cue = (typeof PREVIEW_FIREWORKS | typeof HARBOR_FIREWORKS | typeof COUNTDOWN_FIREWORKS)[number];
const burstElevation = (cue: Cue) => cue.height * 1.82;
const burstSpread = (cue: Cue) => cue.span * 2.06;
const burstStretch = (cue: Cue) => 'stretch' in cue ? cue.stretch : 1;
const displayDuration = (cue: Cue) => LIFT_TIME + 2.83 * burstStretch(cue);

/** Gives the renderer and sound mixer the same list of shells for the current story phase. */
export function readFireworkShow(festival: number, climaxAt: number | null, harborTime: number | null = null, countdownTime: number | null = null) {
  if (harborTime !== null) return { cues: HARBOR_FIREWORKS as readonly Cue[], time: harborTime, cycle: -3 };
  if (countdownTime !== null) return { cues: COUNTDOWN_FIREWORKS as readonly Cue[], time: countdownTime, cycle: -4 };
  return climaxAt === null
    ? { cues: PREVIEW_FIREWORKS as readonly Cue[], time: festival % PREVIEW_PERIOD, cycle: Math.floor(festival / PREVIEW_PERIOD) }
    : { cues: [] as readonly Cue[], time: 0, cycle: -1 };
}

function buildDisplay(scene: T.Scene, events: readonly Cue[]) {
  const position: number[] = [], velocity: number[] = [], colors: number[] = [], cues: number[] = [];
  const trailSegments: number[] = [], timing: number[] = [];
  const warm = new T.Color('#ffead4');
  let seed = 9081;
  function random() {
    seed = (Math.imul(seed,1664525)+1013904223) >>> 0;
    return seed / 4294967296;
  }
  for (const [index, cue] of events.entries()) {
    const color = new T.Color(cue.color);
    const stretch = burstStretch(cue);
    const willow = index % 4 === 2;
    const ring = index % 5 === 1;
    const count = 196;
    for (let i = 0; i < count; i++) {
      const inner = i >= 152;
      const ordinal = inner ? i-152 : i;
      const size = inner ? 44 : 152;
      const t = (ordinal+.5)/size;
      const latitude = 2*t-1;
      const longitude = (ordinal*2.399963 + index*.71) % (2*Math.PI);
      const radial = Math.sqrt(1-latitude*latitude);
      const petal = .94 + .15*Math.cos(longitude*6 + latitude*3);
      const span = burstSpread(cue)*(inner ? .43 : (.92 + random()*.25) * petal);
      const xyRing = ring && !inner;
      const vx = xyRing ? Math.cos(t*Math.PI*2)*span : Math.cos(longitude)*radial*span;
      const vy = xyRing ? Math.sin(t*Math.PI*2)*span*.93 : (latitude + (willow && !inner ? .19 : 0))*span;
      const vz = xyRing ? vy*.25 + (random()-.5)*span*.17 : Math.sin(longitude)*radial*span;
      const tint = color.clone().lerp(warm, inner ? .62+random()*.24 : random()*.34);
      const root = position.length/3;
      const delay = inner ? .13 : random()*.055;
      for (let trail = 0; trail < 7; trail++) {
        position.push(cue.x,burstElevation(cue),cue.z);
        velocity.push(vx,vy,vz);
        colors.push(tint.r,tint.g,tint.b);
        cues.push(cue.launch,delay + trail*(willow ? .074 : .047),.79+random()*.80,willow && !inner ? -1 : 0);
        timing.push(stretch);
        if (trail > 0) trailSegments.push(root+trail-1,root+trail);
      }
    }
    for (let i=0;i<17;i++) {
      position.push(cue.x,burstElevation(cue),cue.z);
      velocity.push((random()-.5)*1.8,0,(random()-.5)*1.8);
      colors.push(warm.r,warm.g,warm.b);
      cues.push(cue.launch,i*.038,1.24,1);
      timing.push(1);
    }
  }
  const geometry = new T.BufferGeometry();
  geometry.setAttribute('position',new T.Float32BufferAttribute(position,3));
  geometry.setAttribute('sparkVelocity',new T.Float32BufferAttribute(velocity,3));
  geometry.setAttribute('sparkColor',new T.Float32BufferAttribute(colors,3));
  geometry.setAttribute('cue',new T.Float32BufferAttribute(cues,4));
  geometry.setAttribute('stretch',new T.Float32BufferAttribute(timing,1));
  const uniforms = { time: { value: 0 }, gentle: { value: 0 }, style: { value: new T.Vector3() }, pixel: { value: 1 } };
  const material = new T.ShaderMaterial({
    uniforms, transparent: true, depthWrite: false, blending: T.AdditiveBlending,
    vertexShader: `
      attribute vec3 sparkVelocity, sparkColor;
      attribute vec4 cue;
      attribute float stretch;
      uniform float time, gentle, pixel;
      uniform vec3 style;
      varying vec3 tint;
      varying float power;
      void main() {
        float sinceLift = time-cue.x;
        float life = (sinceLift-${LIFT_TIME.toFixed(2)}) / stretch - cue.y;
        bool rocket = cue.w > .5;
        vec3 p = position;
        if (rocket) {
          float rise = clamp((sinceLift-cue.y)/${LIFT_TIME.toFixed(2)},0.,1.);
          p.y = .5 + (p.y-.5)*(1.-pow(1.-rise,1.22));
          p.xz += sparkVelocity.xz*cue.y*rise;
          power = step(0., sinceLift-cue.y)*(1.-smoothstep(1.08,1.20,sinceLift))*exp(-cue.y*7.)*.73;
        } else {
          float age = max(0.,life);
          vec3 v = sparkVelocity;
          float radial = max(1., length(v));
          vec3 grid = floor(v/radial*3.5 + .5) / 3.5 * radial;
          v = mix(v, grid, style.y);
          v.xz += style.x * age * 4.4 * vec2(sin(v.y*.21), cos(v.x*.14));
          p += v*(1.-exp(-age*mix(1.12,.75,style.z)));
          float willow = step(.5,-cue.w);
          p.y -= age*age*(mix(4.8,8.7,style.z) + willow*3.9);
          float longevity = 1.28 + cue.z*.58 + willow*.36;
          float ramp = smoothstep(0.,.076+gentle*.22,life);
          float twinkle = 1. - (.19-.19*gentle)*pow(.5+.5*sin(age*mix(21.,15.,step(1.5,stretch))+sparkVelocity.x),5.);
          power = ramp * (1.-smoothstep(.48,longevity,life))*twinkle * exp(-cue.y*4.75);
        }
        float hue = fract(abs(sparkVelocity.x) * .314 + abs(sparkVelocity.z) * .127);
        vec3 green = mix(vec3(.08,.60,.16),vec3(1.,.72,.19),hue);
        vec3 neon = mix(vec3(.06,.38,1.),vec3(1.,.05,.61),smoothstep(.2,.8,hue));
        vec3 gold = mix(vec3(1.,.55,.17),vec3(1.,.94,.67),hue);
        tint = rocket ? sparkColor : sparkColor * (1. - style.x - style.y - style.z) + green*style.x + neon*style.y + gold*style.z;
        vec4 localView = modelViewMatrix * vec4(p,1.);
        gl_Position = power > .003 ? projectionMatrix * localView : vec4(2.,2.,2.,1.);
        gl_PointSize = clamp((rocket ? 4.1 : 2.85)*cue.z*pow(214./max(46.,-localView.z),.54),1.3,7.2)*pixel;
      }
    `,
    fragmentShader: `
      varying vec3 tint;
      varying float power;
      void main() {
        float r = length(gl_PointCoord*2.-1.);
        float light = exp(-4.8*r*r) * (1.-smoothstep(.59,1.,r));
        gl_FragColor = vec4(tint*3.9,light*power);
        #include <colorspace_fragment>
      }
    `,
  });
  const trailGeometry = new T.BufferGeometry();
  for (const [name, attribute] of Object.entries(geometry.attributes)) trailGeometry.setAttribute(name, attribute);
  trailGeometry.setIndex(trailSegments);
  const trailMaterial = new T.ShaderMaterial({
    uniforms, transparent: true, depthWrite: false, blending: T.AdditiveBlending,
    vertexShader: material.vertexShader.replace(
      'power > .003 ? projectionMatrix * localView : vec4(2.,2.,2.,1.)',
      'projectionMatrix * localView',
    ),
    fragmentShader: `
      varying vec3 tint;
      varying float power;
      void main() {
        gl_FragColor = vec4(tint*2.,power*.32);
        #include <colorspace_fragment>
      }
    `,
  });
  const trails = new T.LineSegments(trailGeometry, trailMaterial);
  trails.name = 'Fireworks petal and willow trails';
  trails.frustumCulled = false;
  trails.visible = false;
  trails.renderOrder = 3;
  scene.add(trails);
  const display = new T.Points(geometry, material);
  display.name = 'Harbor fireworks';
  display.frustumCulled = false;
  display.visible = false;
  display.renderOrder = 3;
  scene.add(display);
  return {
    update(t: number, reduced: boolean, mix: PerceptionMix, pixel: number) {
      uniforms.time.value = t;
      uniforms.gentle.value = Number(reduced);
      uniforms.style.value.set(mix.weights.rainforest,mix.weights.cyberpunk,mix.weights.french);
      uniforms.pixel.value = pixel;
      display.visible = trails.visible = events.some(cue => t >= cue.launch && t < cue.launch+displayDuration(cue));
    },
    active: () => display.visible,
  };
}

export function addFireworks(scene: T.Scene) {
  const preview = buildDisplay(scene, PREVIEW_FIREWORKS);
  const sea = buildDisplay(scene, HARBOR_FIREWORKS);
  const previewsAtZero = buildDisplay(scene,COUNTDOWN_FIREWORKS);
  const bounce = new T.PointLight('#ffbf8b', 0, 220, 2);
  scene.add(bounce);
  const rainGlow = new T.Color('#b3e786'), cyberGlow = new T.Color('#8e84ff'), frenchGlow = new T.Color('#ffdab4');
  let flashPower = 0;
  return {
    update(festival: number, climaxAt: number | null, reduced: boolean, mix: PerceptionMix, pixel: number, visible: boolean, harborTime: number | null, countdownTime: number | null = null) {
      const show = readFireworkShow(festival,climaxAt,harborTime,countdownTime);
      preview.update(visible && show.cycle >= 0 ? show.time : -1, reduced, mix, pixel);
      previewsAtZero.update(visible && show.cycle === -4 ? show.time : -1,reduced,mix,pixel);
      sea.update(visible && show.cycle === -3 ? show.time : -1, reduced, mix, pixel);
      flashPower = 0;
      for (const cue of visible ? show.cues : []) {
        const burstAge = show.time - cue.launch - LIFT_TIME;
        const flash = T.MathUtils.smoothstep(burstAge, 0, reduced ? .3 : .12)
          * (1 - T.MathUtils.smoothstep(burstAge, .18, reduced ? 1.2 : .82));
        if (flash <= flashPower) continue;
        flashPower = flash;
        bounce.position.set(cue.x, burstElevation(cue) * .70, cue.z);
        const weights = mix.weights;
        bounce.color.set(cue.color).multiplyScalar(weights.physical);
        bounce.color.r += rainGlow.r*weights.rainforest + cyberGlow.r*weights.cyberpunk + frenchGlow.r*weights.french;
        bounce.color.g += rainGlow.g*weights.rainforest + cyberGlow.g*weights.cyberpunk + frenchGlow.g*weights.french;
        bounce.color.b += rainGlow.b*weights.rainforest + cyberGlow.b*weights.cyberpunk + frenchGlow.b*weights.french;
      }
      bounce.intensity = flashPower * (reduced ? 1600 : harborTime !== null ? 7300 : 4700);
    },
    flash: () => flashPower,
    active: () => preview.active() || previewsAtZero.active() || sea.active(),
    harborActive: () => sea.active(),
  };
}
