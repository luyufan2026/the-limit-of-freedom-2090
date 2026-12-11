import * as T from 'three';
import type { PerceptionMix } from './perception';

export function addSnowfall(scene: T.Scene) {
  const count = 4200;
  const points = new Float32Array(count*3);
  const seeds = new Float32Array(count*2);
  let state = 27683;
  function random() {
    state = (Math.imul(state,1664525) + 1013904223) >>> 0;
    return state / 4294967296;
  }
  for (let i = 0; i < count; i++) {
    points.set([random(), random(), random()], i*3);
    seeds.set([random(), i < 2150 ? 0 : 1], i*2);
  }
  const geometry = new T.BufferGeometry();
  geometry.setAttribute('position', new T.BufferAttribute(points,3));
  geometry.setAttribute('flake', new T.BufferAttribute(seeds,2));
  const white = new T.Color('#e1edff');
  const tint = { physical: white, rainforest: new T.Color('#e8efd7'), cyberpunk: new T.Color('#dedafc'), french: new T.Color('#fff0d5') };
  const uniforms = {
    time: { value: 0 }, gain: { value: .85 }, pixel: { value: 1 }, light: { value: 1 },
    tint: { value: white.clone() },
  };
  const snow = new T.Points(geometry, new T.ShaderMaterial({
    uniforms, transparent: true, depthWrite: false,
    vertexShader: `
      uniform float time, pixel, light;
      attribute vec2 flake;
      varying float opacity;
      void main() {
        float layer = flake.y, seed = flake.x;
        float span = mix(49.,202.,layer), height = mix(31.,114.,layer);
        vec2 breeze = vec2(.91,-.39) * time
          + vec2(sin(time*.73 + seed*32.), cos(time*.38 + seed*21.)) * mix(1.2,2.4,layer);
        vec3 p;
        p.xz = cameraPosition.xz + mod(position.xz*span + breeze - cameraPosition.xz, span) - span*.5;
        float base = max(.1, cameraPosition.y - height*.70);
        p.y = base + mod(position.y*height - time*(.82+seed*1.68) - base, height);
        vec4 view = modelViewMatrix * vec4(p,1.);
        float depth = -view.z;
        float eyeDistance = length(view.xyz);
        float fadeIn = smoothstep(.95,3.9, eyeDistance);
        float fadeOut = 1. - smoothstep(span*.37,span*.65,eyeDistance);
        opacity = fadeIn*fadeOut * (.36+.50*seed) * mix(1.,.83,layer) * mix(.46,1.,light);
        gl_Position = projectionMatrix * view;
        gl_PointSize = pixel * clamp(mix(34.,64.,layer)*(.65+.69*seed)/max(depth,2.5), .98, 6.5);
      }
    `,
    fragmentShader: `
      uniform float gain;
      uniform vec3 tint;
      varying float opacity;
      void main() {
        vec2 uv = gl_PointCoord - .5;
        float radius = length(vec2(uv.x,uv.y*.87));
        float soft = 1. - smoothstep(.11,.49,radius);
        gl_FragColor = vec4(tint, soft * gain * opacity);
        #include <colorspace_fragment>
      }
    `,
  }));
  snow.name = 'Citywide snowfall';
  snow.frustumCulled = false;
  snow.renderOrder = 5;
  scene.add(snow);
  return {
    count,
    update(mix: PerceptionMix, time: number, pixel: number, power: number, plan: boolean) {
      uniforms.time.value = time;
      uniforms.pixel.value = pixel;
      uniforms.light.value = power;
      uniforms.gain.value = mix.value(1,.76,.92,1) * (plan ? .74 : 1);
      mix.color(uniforms.tint.value, tint, color => color);
    },
  };
}
