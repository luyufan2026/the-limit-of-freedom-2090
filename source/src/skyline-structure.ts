import * as T from 'three';
import type { Mode, PerceptionMix } from './perception';

export const SKYLINE_CENTER = { x: 22, z: -169 };
const slices = 108;
const sectors = 120;
const fullTurn = 2 * Math.PI;

const finishes = {
  physical: { metal: '#777d7b', edge: '#c8c2a9', warm: '#9ec8fb', haze: .30, gleam: .89 },
  rainforest: { metal: '#5c7158', edge: '#b9c79a', warm: '#d2c184', haze: .65, gleam: .37 },
  cyberpunk: { metal: '#2a275a', edge: '#9985ed', warm: '#f538ca', haze: .55, gleam: .70 },
  french: { metal: '#b6a48a', edge: '#f1dfbd', warm: '#e5bb8c', haze: .49, gleam: .23 },
};

type Sail = { side: number; height: number; spread: number; depth: number; turn: number };
const sails: Sail[] = [
  { side: -1, height: 189, spread: 49, depth: 31, turn: -.18 },
  { side: 1, height: 204, spread: 54, depth: 39, turn: .34 },
];

export function insideStructureGrounds(x: number, z: number, clearance = 0) {
  return ((x - SKYLINE_CENTER.x) / (80 + clearance)) ** 2 + ((z - SKYLINE_CENTER.z) / (43 + clearance)) ** 2 < 1;
}

function pointOnSail(sail: Sail, height: number, angle: number, lift = 0) {
  const taper = 1 - height;
  const shoulder = taper ** 3.6;
  const slender = taper ** 1.44;
  const width = .025 + shoulder * sail.spread + 7.8 * slender;
  const depth = .024 + shoulder * sail.depth + 5.8 * slender;
  const shift = sail.side * (3.5 + 20 * taper ** 2.2);
  const twist = sail.turn + sail.side * height * .34;
  const pleats = 1 + (.062 * Math.cos(5 * angle + height * 2.4) + .037 * Math.sin(9 * angle - height * 2)) * taper;
  const x = Math.cos(angle) * (width * pleats + lift);
  const z = Math.sin(angle) * (depth * pleats + lift);
  return new T.Vector3(
    SKYLINE_CENTER.x + shift + x * Math.cos(twist) - z * Math.sin(twist),
    .12 + height * sail.height,
    SKYLINE_CENTER.z + sail.side * (4.5 * taper) + z * Math.cos(twist) + x * Math.sin(twist),
  );
}

function meshSurface(sections: number, columns: number, point: (height: number, column: number) => T.Vector3) {
  const xyz: number[] = [];
  const uv: number[] = [];
  const indices: number[] = [];
  for (let row = 0; row <= sections; row++) {
    const height = row / sections;
    for (let col = 0; col <= columns; col++) {
      const fraction = col / columns;
      xyz.push(...point(height, fraction).toArray());
      uv.push(fraction, height);
      if (row === 0 || col === 0) continue;
      const b = row * (columns + 1) + col;
      const a = b - columns - 1;
      indices.push(a - 1, b - 1, a, a, b - 1, b);
    }
  }
  const geometry = new T.BufferGeometry();
  geometry.setIndex(indices);
  geometry.setAttribute('position', new T.Float32BufferAttribute(xyz, 3));
  geometry.setAttribute('uv', new T.Float32BufferAttribute(uv, 2));
  geometry.computeVertexNormals();
  return geometry;
}

function mainSail(sail: Sail) {
  const geometry = meshSurface(slices, sectors, (height, fraction) => pointOnSail(sail, height, fraction * fullTurn));
  // The first and last vertex of each ring represent the same point.
  const normals = geometry.getAttribute('normal');
  const normal = new T.Vector3();
  const other = new T.Vector3();
  for (let row = 0; row <= slices; row++) {
    const first = row * (sectors + 1);
    const last = first + sectors;
    normal.fromBufferAttribute(normals, first).add(other.fromBufferAttribute(normals, last)).normalize();
    normals.setXYZ(first, normal.x, normal.y, normal.z);
    normals.setXYZ(last, normal.x, normal.y, normal.z);
  }
  return geometry;
}

function facadeBands(sail: Sail) {
  const positions: number[] = [];
  const indices: number[] = [];
  const length = 74;
  for (let i = 0; i < 19; i++) {
    const angle = (i + .2) / 19 * fullTurn;
    const first = positions.length / 3;
    const end = .65 + .29 * ((i * 7 % 19) / 18);
    for (let row = 0; row <= length; row++) {
      const height = row / length * end;
      const width = (i % 4 === 0 ? .027 : .010) * (1 - .35 * height);
      const bend = Math.sin(height * 2.8) * .055 * sail.side;
      positions.push(
        ...pointOnSail(sail, height, angle + bend - width, .19).toArray(),
        ...pointOnSail(sail, height, angle + bend + width, .19).toArray(),
      );
      if (row > 0) {
        const a = first + (row - 1) * 2;
        indices.push(a, a + 2, a + 1, a + 1, a + 2, a + 3);
      }
    }
  }
  const geometry = new T.BufferGeometry();
  geometry.setIndex(indices);
  geometry.setAttribute('position', new T.Float32BufferAttribute(positions, 3));
  geometry.computeVertexNormals();
  return geometry;
}

export function addSkylineStructure(city: T.Group, daylight: T.Texture) {
  const structure = new T.Group();
  structure.name = 'Swept twin spires';
  city.add(structure);

  const start = finishes.physical;
  const haze = { value: start.haze };
  const sheen = { value: start.gleam };
  const glint = { value: new T.Color(start.warm) };
  const skin = new T.MeshStandardMaterial({ color: start.metal, metalness: .52, roughness: .32, envMap: daylight, envMapIntensity: .66, side: T.DoubleSide });
  const trim = new T.MeshStandardMaterial({ color: start.edge, metalness: .57, roughness: .29, envMap: daylight, envMapIntensity: .57, side: T.DoubleSide });
  const fogChunk = `
    #ifdef USE_FOG
      float distant = min(towerHaze, smoothstep(fogNear, fogFar, vFogDepth));
      gl_FragColor.rgb = mix(gl_FragColor.rgb, fogColor, distant);
    #endif
  `;
  skin.onBeforeCompile = shader => {
    shader.uniforms.towerHaze = haze;
    shader.uniforms.towerSheen = sheen;
    shader.uniforms.towerGlint = glint;
    shader.vertexShader = 'varying vec2 skinUV;\n' + shader.vertexShader.replace('#include <uv_vertex>', '#include <uv_vertex>\n skinUV = uv;');
    shader.fragmentShader = 'varying vec2 skinUV; uniform float towerHaze, towerSheen; uniform vec3 towerGlint;\n' + shader.fragmentShader;
    shader.fragmentShader = shader.fragmentShader.replace('#include <color_fragment>', `
      #include <color_fragment>
      float a = skinUV.x;
      float h = skinUV.y;
      float panel = a*132.0 + .13*sin(h*4.0 + a*25.13);
      float spacing = 1.0 - smoothstep(.11,.65,fwidth(panel));
      float seam = 1.0 - smoothstep(.04,.14,abs(fract(panel)-.5));
      float pleat = sin(a*31.415+h*2.7)*.5+.5;
      float streak = pow(.5+.5*sin(a*56.55 + sin(a*18.85+h*6.)*.8), 6.0);
      diffuseColor.rgb *= (.64 + .32*pleat + .12*streak - .12*seam*spacing);
      diffuseColor.rgb = mix(diffuseColor.rgb, towerGlint, streak*towerSheen*.19);
    `);
    shader.fragmentShader = shader.fragmentShader.replace('#include <emissivemap_fragment>', `
      #include <emissivemap_fragment>
      float grazing = pow(1.0 - clamp(abs(dot(normal, normalize(vViewPosition))),0.0,1.0),3.0);
      float ribbon = pow(.5+.5*sin(skinUV.x*18.85+skinUV.y*.8),10.0);
      float rail = pow(.5 + .5*cos(skinUV.x*37.699+skinUV.y*1.16),60.);
      totalEmissiveRadiance += towerGlint * towerSheen * rail * .76 * smoothstep(.01,.16,skinUV.y);
      totalEmissiveRadiance += towerGlint * towerSheen * (.11*grazing + .14*ribbon);
    `);
    shader.fragmentShader = shader.fragmentShader.replace('#include <fog_fragment>', fogChunk);
  };
  trim.onBeforeCompile = shader => {
    shader.uniforms.towerHaze = haze;
    shader.fragmentShader = 'uniform float towerHaze;\n' + shader.fragmentShader.replace('#include <fog_fragment>', fogChunk);
  };
  for (const sail of sails) {
    const surface = new T.Mesh(mainSail(sail), skin);
    surface.castShadow = true;
    surface.receiveShadow = true;
    structure.add(surface, new T.Mesh(facadeBands(sail), trim));
  }

  const targets = Object.fromEntries(Object.entries(finishes).map(([mode, p]) => [mode, {
    metal: new T.Color(p.metal), edge: new T.Color(p.edge), warm: new T.Color(p.warm),
  }])) as Record<Mode, Record<'metal' | 'edge' | 'warm', T.Color>>;

  return {
    group: structure,
    summit: pointOnSail(sails[1], 1, 0),
    update(mix: PerceptionMix, power: number) {
      mix.color(skin.color, targets, item => item.metal);
      mix.color(trim.color, targets, item => item.edge);
      skin.envMapIntensity = mix.value(.64, .64, .35, .34) * (.38 + .62 * power);
      skin.metalness = mix.value(.52, .42, .62, .08);
      skin.roughness = mix.value(.32, .49, .31, .78);
      trim.envMapIntensity = skin.envMapIntensity;
      mix.color(glint.value, targets, item => item.warm);
      haze.value = mix.profile(finishes, item => item.haze);
      sheen.value = mix.profile(finishes, item => item.gleam) * power;
    },
  };
}
