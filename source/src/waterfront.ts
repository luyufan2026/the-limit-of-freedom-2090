import * as T from 'three';
import { Reflector } from 'three/addons/objects/Reflector.js';
import type { Mode, PerceptionMix } from './perception';

const shore = [
  [-625, -18], [-320, -16], [-232, -7], [-176, 15], [-151, 15], [-141, 24],
  [-99, 29], [-84, 40], [-60, 44], [-35, 55], [4, 62], [44, 58],
  [65, 53], [87, 39], [118, 34], [139, 11], [156, 10], [171, -27],
  [189, -34], [207, -26], [229, -7], [254, -5], [278, -17], [328, -10], [625, 5],
] as const;

const waterFinishes = {
  physical: { deep: '#101f33', light: '#526f97', horizon: '#364860', glow: '#8b6782', glints: .44 },
  rainforest: { deep: '#303e32', light: '#b2bc94', horizon: '#52614a', glow: '#af8f59', glints: .68 },
  cyberpunk: { deep: '#17152f', light: '#667bda', horizon: '#46307e', glow: '#c95db8', glints: .59 },
  french: { deep: '#364351', light: '#ae9980', horizon: '#656078', glow: '#bd966c', glints: .51 },
};

export function bankAt(x: number) {
  for (let i = 1; i < shore.length; i++) {
    const [right, end] = shore[i];
    const [left, start] = shore[i - 1];
    if (x <= right) return T.MathUtils.lerp(start, end, T.MathUtils.clamp((x - left) / (right - left), 0, 1));
  }
  return shore[shore.length - 1][1];
}

function landGeometry() {
  const land = new T.Shape();
  land.moveTo(-625, 780);
  land.lineTo(625, 780);
  for (let i = shore.length - 1; i >= 0; i--) land.lineTo(shore[i][0], -shore[i][1]);
  land.closePath();
  const geometry = new T.ExtrudeGeometry(land, { depth: 2.4, bevelEnabled: false });
  geometry.rotateX(-Math.PI / 2);
  geometry.translate(0, -2.44, 0);
  return geometry;
}

function quayGeometry() {
  const positions: number[] = [];
  const indices: number[] = [];
  for (let i = 0; i < shore.length; i++) {
    const [x, z] = shore[i];
    positions.push(x, .02, z + .02, x, .02, z - (Math.abs(x) < 96 ? 5.3 : 3.2));
    if (i > 0) {
      const a = i * 2;
      indices.push(a - 2, a, a - 1, a - 1, a, a + 1);
    }
  }
  const geometry = new T.BufferGeometry();
  geometry.setIndex(indices);
  geometry.setAttribute('position', new T.Float32BufferAttribute(positions, 3));
  geometry.computeVertexNormals();
  return geometry;
}

export function addWaterfront(city: T.Group, ground: T.Material, stone: T.Material) {
  const land = new T.Mesh(landGeometry(), ground);
  land.receiveShadow = true;
  const quay = new T.Mesh(quayGeometry(), stone);
  city.add(land, quay);

  const start = waterFinishes.physical;
  const river = new Reflector(new T.PlaneGeometry(1900, 2000), {
    textureWidth: 480,
    textureHeight: 300,
    multisample: 0,
    clipBias: .0018,
    shader: {
      name: 'Harbor surface',
      uniforms: {
        color: { value: null },
        tDiffuse: { value: null },
        textureMatrix: { value: null },
        reflectionSize: { value: new T.Vector2(480, 300) },
        reflectionActive: { value: 0 },
        roughness: { value: .28 },
        time: { value: 0 },
        deep: { value: new T.Color(start.deep) },
        light: { value: new T.Color(start.light) },
        horizon: { value: new T.Color(start.horizon) },
        glow: { value: new T.Color(start.glow) },
        glints: { value: start.glints },
      },
      vertexShader: `
        uniform mat4 textureMatrix;
        varying vec3 waterPoint;
        varying vec4 mirrorPoint;

        void main() {
          vec4 p = modelMatrix * vec4(position, 1.0);
          waterPoint = p.xyz;
          mirrorPoint = textureMatrix * vec4(position, 1.0);
          gl_Position = projectionMatrix * viewMatrix * p;
        }
      `,
      fragmentShader: `
        uniform float time, glints, roughness, reflectionActive;
        uniform vec3 deep, light, horizon, glow;
        uniform sampler2D tDiffuse;
        uniform vec2 reflectionSize;
        varying vec3 waterPoint;
        varying vec4 mirrorPoint;

        float hash(vec2 point) {
          return fract(sin(dot(point,vec2(127.1,311.7)))*43758.5453);
        }

        float noise(vec2 p) {
          vec2 i = floor(p), f = fract(p);
          vec2 u = f*f*(3.-2.*f);
          return mix(mix(hash(i),hash(i+vec2(1,0)),u.x),mix(hash(i+vec2(0,1)),hash(i+vec2(1,1)),u.x),u.y);
        }

        void wave(inout vec2 slope, vec2 p, vec2 direction, float frequency, float speed, float amplitude, float warp) {
          float phase = dot(p,direction)*frequency - time*speed + warp;
          float resolved = 1.0-smoothstep(.75,3.8,fwidth(phase));
          slope += direction * (amplitude*frequency*cos(phase)*resolved);
        }

        vec3 skyForRay(vec3 ray) {
          float sunlight = pow(max(0.,dot(normalize(vec3(.66,.13,-.74)),ray)),4.) * smoothstep(-.15,.077,ray.y);
          return mix(horizon,glow,sunlight*.43);
        }

        void main() {
          vec2 p = waterPoint.xz;
          vec3 eye = normalize(cameraPosition-waterPoint);
          float gust = noise(p * vec2(.048,.088) + vec2(time*.006,0.));
          float eddy = noise(p*vec2(.13,.18) + vec2(-time*.026,time*.019));
          vec2 slope = vec2(0.);
          wave(slope,p,vec2(.21,.978),.73,.87,.119,gust*3.9);
          wave(slope,p,vec2(-.49,.872),1.27,1.40,.071,eddy*6.4);
          wave(slope,p,vec2(.79,.612),2.70,2.05,.033,gust*3.4 + eddy*2.2);
          wave(slope,p,vec2(-.89,.456),4.18,2.74,.019,eddy*9.2);
          wave(slope,p,vec2(.34,.94),8.2,4.10,.010,gust*5.9);
          wave(slope,p,vec2(-.15,.988),13.1,5.40,.0052,eddy*7.1);
          vec3 normal = normalize(vec3(-slope.x*.66,1.,-slope.y*.66));
          float film = clamp(dot(normal,eye),0.,1.);
          float fresnel = .041 + .959 * pow(1.-film,4.7);
          vec3 reflectionRay = reflect(-eye, normal);
          vec3 reflected = skyForRay(reflectionRay)*(.46+.19*max(reflectionRay.y,0.));

          if (reflectionActive > 0.001 && mirrorPoint.w > 0.) {
            vec3 ripple = mat3(viewMatrix) * (normal - vec3(0,1,0));
            vec2 mirrorUV = mirrorPoint.xy/mirrorPoint.w + ripple.xy*vec2(.095,.12)*(1.+roughness*.48);
            float border = smoothstep(.008,.064,min(min(mirrorUV.x,mirrorUV.y),min(1.-mirrorUV.x,1.-mirrorUV.y)));
            vec2 blur = (1.1+2.8*roughness)/reflectionSize;
            vec3 mirrored = texture2D(tDiffuse,clamp(mirrorUV,vec2(.002),vec2(.998))).rgb*.54;
            mirrored += texture2D(tDiffuse,clamp(mirrorUV+blur*vec2(.45,1.),vec2(.002),vec2(.998))).rgb*.23;
            mirrored += texture2D(tDiffuse,clamp(mirrorUV-blur*vec2(.45,1.),vec2(.002),vec2(.998))).rgb*.23;
            reflected = mix(reflected,mirrored*vec3(.77,.90,.94),border*reflectionActive);
          }

          vec3 waterColor = deep * (.76+.17*gust+.11*eddy);
          vec3 color = mix(waterColor,reflected,clamp(fresnel+.025,.0,.97));
          vec3 sunDirection = normalize(vec3(.71,.39,-.585));
          vec3 halfway = normalize(eye+sunDirection);
          float sharpness = mix(392.,74.,roughness);
          float highlight = pow(max(dot(normal,halfway),0.),sharpness);
          float spread = pow(max(dot(reflectionRay,sunDirection),0.),9.);
          color += light * glints * (highlight*.29 + spread*.044);
          color = mix(color, skyForRay(-eye), smoothstep(340.,790.,distance(cameraPosition,waterPoint)));
          gl_FragColor = vec4(color, 1.);
          #include <colorspace_fragment>
        }
      `,
    },
  });
  river.position.set(0, -1.15, -145);
  river.rotation.x = -Math.PI / 2;
  river.name = 'River beyond the city quay';
  city.add(river);

  // Refresh the small mirror buffer only when it contributes to the view.
  // The main render keeps moving continuously between reflection passes.
  const material = river.material as T.ShaderMaterial;
  const uniforms = material.uniforms;
  const renderMirror = river.onBeforeRender.bind(river);
  river.onBeforeRender = () => {};
  const lastCamera = new T.Matrix4();
  const lastProjection = new T.Matrix4();
  const direction = new T.Vector3();
  let lastCapture = -Infinity;
  let lastSceneTime = -Infinity;
  let lastMode: Mode | undefined;
  let lastRevision = -1;
  let resizePending = true;

  const targets = Object.fromEntries(Object.entries(waterFinishes).map(([mode, finish]) => [mode, {
    deep: new T.Color(finish.deep), light: new T.Color(finish.light), horizon: new T.Color(finish.horizon), glow: new T.Color(finish.glow),
  }])) as Record<Mode, Record<'deep' | 'light' | 'horizon' | 'glow', T.Color>>;
  return {
    useSkyOnly() { uniforms.reflectionActive.value = 0; },
    resize(width: number, height: number) {
      const scale = Math.min(.33, 480 / Math.max(width, height));
      const w = Math.max(2, Math.floor(width * scale));
      const h = Math.max(2, Math.floor(height * scale));
      river.getRenderTarget().setSize(w, h);
      uniforms.reflectionSize.value.set(w, h);
      resizePending = true;
    },
    reflect(renderer: T.WebGLRenderer, scene: T.Scene, camera: T.PerspectiveCamera, mode: Mode, plan: boolean, elapsed: number, revision: number) {
      camera.getWorldDirection(direction);
      const canSeeWater = camera.position.y > .4 && !plan &&
        (camera.position.z > 52 || (direction.z > .27 && (camera.position.z > -42 || camera.position.y > 28)));
      uniforms.reflectionActive.value = canSeeWater ? 1 : 0;
      if (!canSeeWater) {
        resizePending = true;
        return;
      }

      const now = performance.now();
      const viewChanged = !lastCamera.equals(camera.matrixWorld) || !lastProjection.equals(camera.projectionMatrix);
      const shouldCapture = resizePending || lastMode !== mode ||
        (viewChanged ? now - lastCapture > 82 : (elapsed !== lastSceneTime || revision !== lastRevision) && now - lastCapture > 162);
      if (!shouldCapture) return;

      scene.updateMatrixWorld();
      renderMirror(renderer, scene, camera, river.geometry, material, null as never);
      lastCamera.copy(camera.matrixWorld);
      lastProjection.copy(camera.projectionMatrix);
      lastCapture = now;
      lastSceneTime = elapsed;
      lastMode = mode;
      lastRevision = revision;
      resizePending = false;
    },
    dispose() {
      river.getRenderTarget().dispose();
    },
    update(mix: PerceptionMix, time: number) {
      uniforms.time.value = time;
      mix.color(uniforms.deep.value, targets, item => item.deep);
      mix.color(uniforms.light.value, targets, item => item.light);
      mix.color(uniforms.horizon.value, targets, item => item.horizon);
      mix.color(uniforms.glow.value, targets, item => item.glow);
      uniforms.glints.value = mix.profile(waterFinishes, item => item.glints);
      uniforms.roughness.value = mix.value(.28, .26, .57, .20);
    },
  };
}
