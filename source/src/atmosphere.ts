import * as T from 'three';
import type { Mode, PerceptionMix } from './perception';

const climates = {
  physical: { zenith: '#121934', horizon: '#364860', cloud: '#344966', glow: '#8b6782', thickness: .72, near: 255, far: 735, rain: 0 },
  rainforest: { zenith: '#101e28', horizon: '#52614a', cloud: '#607150', glow: '#af8f59', thickness: .80, near: 15, far: 145, rain: .09 },
  cyberpunk: { zenith: '#110c2f', horizon: '#573782', cloud: '#373359', glow: '#ba4d9a', thickness: .91, near: 28, far: 160, rain: .22 },
  french: { zenith: '#29263e', horizon: '#656078', cloud: '#777086', glow: '#bd966c', thickness: .65, near: 62, far: 265, rain: 0 },
};

export function addAtmosphere(scene: T.Scene) {
  const colors = Object.fromEntries(Object.entries(climates).map(([mode, climate]) => [mode, {
    top: new T.Color(climate.zenith),
    horizon: new T.Color(climate.horizon),
    cloud: new T.Color(climate.cloud),
    glow: new T.Color(climate.glow),
  }])) as Record<Mode, { top: T.Color; horizon: T.Color; cloud: T.Color; glow: T.Color }>;
  const uniforms = {
    skyTop: { value: colors.physical.top.clone() },
    horizon: { value: colors.physical.horizon.clone() },
    cloud: { value: colors.physical.cloud.clone() },
    glow: { value: colors.physical.glow.clone() },
    thickness: { value: climates.physical.thickness },
    time: { value: 0 },
  };
  const sky = new T.Mesh(new T.SphereGeometry(1, 20, 12), new T.ShaderMaterial({
    uniforms, side: T.BackSide, depthWrite: false, depthTest: false,
    vertexShader: `
      varying vec3 direction;
      void main() {
        direction = position;
        mat4 skyView = viewMatrix;
        skyView[3] = vec4(0.,0.,0.,1.);
        vec4 clip = projectionMatrix * skyView * vec4(position, 1.);
        gl_Position = clip.xyww;
      }
    `,
    fragmentShader: `
      varying vec3 direction;
      uniform vec3 skyTop, horizon, cloud, glow;
      uniform float thickness, time;
      float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
      float noise(vec2 p) {
        vec2 i = floor(p), f = fract(p);
        vec2 u = f*f*(3.0-2.0*f);
        return mix(mix(hash(i),hash(i+vec2(1,0)),u.x),mix(hash(i+vec2(0,1)),hash(i+vec2(1,1)),u.x),u.y);
      }
      float fbm(vec2 p) {
        float n = .52*noise(p);
        n += .25*noise(p*2.03);
        n += .13*noise(p*4.07);
        n += .06*noise(p*8.14);
        return n;
      }
      void main() {
        vec3 ray = normalize(direction);
        vec3 result = mix(horizon, skyTop, smoothstep(-.035,.69,ray.y));
        vec3 lightDirection = normalize(vec3(.66,.13,-.74));
        float sunlight = pow(max(0.,dot(lightDirection, ray)), 4.0)*smoothstep(-.15,.077,ray.y);
        result = mix(result, glow, sunlight*.43);
        if (ray.y > .012) {
          vec2 skyPosition = vec2(2.4*ray.x + 1.45*ray.z, 8.9*ray.y + 1.25*ray.z);
          vec2 drift = vec2(time*.007,time*.003);
          vec2 stratusUV = skyPosition + drift;
          float sheetGrain = fbm(stratusUV*1.6+vec2(3.,11.));
          float sheet = fbm(stratusUV + vec2(sheetGrain*.45,sheetGrain*.22));
          float shelf = smoothstep(.27,.60,sheet) * smoothstep(.035,.20,ray.y);
          vec3 underside = mix(skyTop*.44,cloud*.44,sheetGrain);
          vec3 silver = mix(cloud*.83,glow*.92,sunlight*.55);
          result = mix(result,mix(underside,silver,smoothstep(.19,.68,sheetGrain)*sunlight),shelf*.84);
          vec2 uv = ray.xz / (ray.y + .18) * 2.8 + vec2(time*.031, time*.008);
          float n = fbm(uv + .31*vec2(fbm(uv*.69),fbm(uv*.72+5.)));
          float body = smoothstep(.74 - thickness*.45, .79-thickness*.31,n);
          float light = smoothstep(.41,.66,fbm(uv+vec2(.19,.12)));
          result = mix(result, mix(cloud*(.55+.23*sunlight),mix(cloud,glow,sunlight*.30),light), body*smoothstep(.012,.20,ray.y)*(.53+.47*sunlight));
        }
        gl_FragColor = vec4(result, 1.);
        #include <colorspace_fragment>
      }
    `,
  }));
  sky.frustumCulled = false;
  sky.renderOrder = -1000;
  scene.add(sky);

  const fog = new T.Fog(colors.physical.horizon, climates.physical.near, climates.physical.far);
  scene.fog = fog;
  const rainUniforms = { time: { value: 0 }, intensity: { value: 0 } };
  const drops = new Float32Array(1050 * 6);
  for (let i = 0; i < drops.length; i += 6) {
    drops[i] = drops[i + 3] = Math.random() * 68 - 34;
    drops[i + 1] = Math.random() * 25;
    drops[i + 4] = drops[i + 1] + .25 + Math.random() * .28;
    drops[i + 2] = drops[i + 5] = Math.random() * 62 - 31;
  }
  const rainGeometry = new T.BufferGeometry().setAttribute('position', new T.BufferAttribute(drops, 3));
  const rain = new T.LineSegments(rainGeometry, new T.ShaderMaterial({
    uniforms: rainUniforms,
    transparent: true,
    depthWrite: false,
    vertexShader: `
      uniform float time;
      varying float distanceToCamera;
      void main() {
        vec3 p = position;
        p.y = mod(p.y - time * 9.5, 25.);
        p.x += p.y * .17;
        vec4 view = modelViewMatrix * vec4(p, 1.);
        distanceToCamera = length(view.xyz);
        gl_Position = projectionMatrix * view;
      }
    `,
    fragmentShader: `
      uniform float intensity;
      varying float distanceToCamera;
      void main() {
        float a = smoothstep(.12, 1., distanceToCamera) * (1. - smoothstep(3., 39., distanceToCamera));
        gl_FragColor = vec4(.64, .8, .94, a * intensity * .58);
      }
    `,
  }));
  rain.frustumCulled = false;
  rain.visible = false;
  rain.renderOrder = 5;
  scene.add(rain);
  return {
    update(mix: PerceptionMix, time: number, overhead = false) {
      mix.color(uniforms.skyTop.value, colors, item => item.top);
      mix.color(uniforms.horizon.value, colors, item => item.horizon);
      mix.color(uniforms.cloud.value, colors, item => item.cloud);
      mix.color(uniforms.glow.value, colors, item => item.glow);
      uniforms.thickness.value = mix.profile(climates, item => item.thickness);
      uniforms.time.value = time;
      fog.color.copy(uniforms.horizon.value);
      fog.near = overhead ? 630 : mix.profile(climates, item => item.near);
      fog.far = overhead ? 1180 : mix.profile(climates, item => item.far);
      rainUniforms.time.value = time;
      rainUniforms.intensity.value = mix.profile(climates, item => item.rain);
      rain.visible = rainUniforms.intensity.value > .015;
    },
  };
}
