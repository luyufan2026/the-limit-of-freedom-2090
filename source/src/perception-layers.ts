import * as T from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import type { PerceptionMix, PersonalMode } from './perception';

export interface Facade {
  x: number;
  z: number;
  width: number;
  height: number;
  yaw: number;
}

type Point = [number, number, number];
type Finishes = { color: string; roughness?: number; metalness?: number; vertexColors?: boolean };

function seededRandom(seed: number) {
  return () => {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    return seed / 4294967296;
  };
}

function makeLayer(scene: T.Scene, name: string, translucent = false) {
  const group = new T.Group();
  group.name = name;
  group.visible = false;
  scene.add(group);
  const pieces = new Map<T.Material, T.BufferGeometry[]>();
  const surfaces: T.MeshStandardMaterial[] = [];
  function finish(props: Finishes) {
    const material = new T.MeshStandardMaterial({
      ...props, alphaHash: !translucent, transparent: translucent, depthWrite: !translucent,
      side: translucent ? T.FrontSide : T.DoubleSide, roughness: props.roughness ?? .78,
    });
    surfaces.push(material);
    return material;
  }
  function add(geometry: T.BufferGeometry, material: T.Material) {
    // Shape and tube generators differ in indexing. Normalize them before batching.
    const piece = geometry.index ? geometry.toNonIndexed() : geometry;
    if (piece !== geometry) geometry.dispose();
    const batch = pieces.get(material);
    if (batch) batch.push(piece);
    else pieces.set(material, [piece]);
  }
  function bake() {
    for (const [material, parts] of pieces) {
      const geometry = mergeGeometries(parts);
      if (geometry) {
        const mesh = new T.Mesh(geometry, material);
        mesh.receiveShadow = material instanceof T.MeshStandardMaterial;
        if (translucent && material instanceof T.MeshStandardMaterial) mesh.renderOrder = surfaces.indexOf(material);
        group.add(mesh);
      }
      parts.forEach(part => part.dispose());
    }
    pieces.clear();
  }
  return { group, finish, add, bake, show(weight: number) {
    group.visible = weight > 0;
    for (const material of surfaces) {
      material.opacity = weight;
      if (translucent) material.depthWrite = weight === 1;
    }
  }};
}

type Layer = ReturnType<typeof makeLayer>;

function facadeTools(face: Facade, layer: Layer) {
  const sin = Math.sin(face.yaw), cos = Math.cos(face.yaw);
  function world([x, y, depth]: Point) {
    return new T.Vector3(face.x + x * cos + depth * sin, y, face.z - x * sin + depth * cos);
  }
  function place(geometry: T.BufferGeometry, material: T.Material, x: number, y: number, depth: number) {
    const point = world([x, y, depth]);
    layer.add(geometry.rotateY(face.yaw).translate(point.x, point.y, point.z), material);
  }
  function box(w: number, h: number, d: number, x: number, y: number, depth: number, material: T.Material) {
    place(new T.BoxGeometry(w, h, d), material, x, y, depth);
  }
  function tube(points: Point[], radius: number, material: T.Material) {
    const curve = new T.CatmullRomCurve3(points.map(world));
    layer.add(new T.TubeGeometry(curve, Math.max(8, points.length * 3), radius, 5, false), material);
  }
  return { place, world, box, tube };
}

function leafMesh(layer: Layer, material: T.Material) {
  const positions: number[] = [], colors: number[] = [], uvs: number[] = [];
  const tint = new T.Color();
  const up = new T.Vector3(0, 1, 0);

  function blade(root: T.Vector3, aim: T.Vector3, length: number, width: number, shade: number, lobed = false) {
    const along = aim.clone().normalize();
    const widthAxis = new T.Vector3().crossVectors(up, along).normalize();
    const normal = new T.Vector3().crossVectors(along, widthAxis).normalize();
    const rows = 7;
    const grid: T.Vector3[][] = [];
    for (let row = 0; row <= rows; row++) {
      const t = row / rows;
      const edge = Math.sin(Math.PI * t) ** .70 * (lobed && row % 2 === 0 ? .54 : 1);
      const center = root.clone().addScaledVector(along, length * t).addScaledVector(normal, length * (.20 * Math.sin(t * Math.PI) - t * t * .13));
      grid.push([-1, 0, 1].map(side => center.clone()
        .addScaledVector(widthAxis, side * width * edge)
        .addScaledVector(normal, -Math.abs(side) * width * edge * .18)));
    }
    for (let row = 0; row < rows; row++) for (let col = 0; col < 2; col++) {
      for (const [y, x] of [[row, col], [row+1,col], [row,col+1], [row,col+1], [row+1,col], [row+1,col+1]]) {
        const point = grid[y][x];
        positions.push(point.x, point.y, point.z);
        const rib = x === 1 ? .085 : 0;
        tint.setHSL(.20 + shade * .102, .41 + shade * .36, .18 + shade * .24 + rib);
        colors.push(tint.r, tint.g, tint.b);
        uvs.push(x / 2, y / rows);
      }
    }
  }
  return { blade, bake() {
    const geometry = new T.BufferGeometry();
    geometry.setAttribute('position', new T.Float32BufferAttribute(positions, 3));
    geometry.setAttribute('color', new T.Float32BufferAttribute(colors, 3));
    geometry.setAttribute('uv', new T.Float32BufferAttribute(uvs, 2));
    geometry.computeVertexNormals();
    layer.add(geometry, material);
  }};
}

function rainforest(scene: T.Scene, facades: Facade[]) {
  const layer = makeLayer(scene, 'Amazon Rainforest overlays');
  const random = seededRandom(480);
  const leaves = leafMesh(layer, layer.finish({ color: '#ebf4d5', roughness: .43, vertexColors: true }));
  const vine = layer.finish({ color: '#3b4724' });
  const moss = layer.finish({ color: '#466438', roughness: .94 });
  moss.onBeforeCompile = shader => {
    shader.vertexShader = 'varying vec2 growthUV;\n' + shader.vertexShader;
    shader.vertexShader = shader.vertexShader.replace('#include <uv_vertex>', '#include <uv_vertex>\ngrowthUV = uv;');
    shader.fragmentShader = 'varying vec2 growthUV;\n' + shader.fragmentShader;
    shader.fragmentShader = shader.fragmentShader.replace('#include <alphahash_fragment>', `
      vec2 p = growthUV * vec2(17., 24.);
      float ridges = sin(p.x + sin(p.y * .74) * 1.48) * .49 + sin(p.x * .36 - p.y * .62) * .27;
      float grit = fract(sin(dot(floor(p * 5.), vec2(123.2,312.6))) * 42758.38);
      float patches = smoothstep(.13,.56,ridges + grit * .42) * (1. - smoothstep(.20,.91,growthUV.y));
      diffuseColor.a *= patches * .78;
      diffuseColor.rgb *= .64 + grit * .55;
      #include <alphahash_fragment>
    `);
  };
  for (const face of facades) {
    const wall = facadeTools(face, layer);
    wall.place(new T.PlaneGeometry(face.width - .2, face.height - .3), moss, 0, face.height / 2, .52);
    const columns = Math.round(face.width * 1.12);
    for (let i = 0; i < columns; i++) {
      const x = (i / columns - .5) * face.width + random() * .49;
      const top = (i % 4 ? .83 + random() * .14 : .45 + random() * .29) * face.height;
      const bottom = i % 3 === 0 ? .52 : Math.max(.64, top - 2.4 - random() * face.height * .71);
      const phase = random() * 6.28;
      const points: Point[] = [];
      const count = Math.ceil((top - bottom) / .31);
      for (let row = 0; row <= count; row++) {
        const y = bottom + (top - bottom) * row / count;
        const sway = Math.sin(y * 1.7 + phase) * .18 + Math.sin(y * .63 + phase) * .26;
        const depth = .55 + Math.sin(y * 1.18 + phase) * .098;
        const center: Point = [x + sway, y, depth];
        points.push(center);
        const side = row % 2 ? 1 : -1;
        const direction = wall.world([x + sway + side * .43, y - .20 + random() * .31, depth + .20]).sub(wall.world(center));
        if (row > 0) leaves.blade(wall.world(center), direction, .18 + random() * .34, .07 + random() * .12, random() * .85, row % 3 === 0);
      }
      wall.tube(points, .018 + random() * .016, vine);
    }
    // Tropical understory stays on the building side of the pedestrian paths.
    for (let clump = 0; clump < Math.floor(face.width / 2.2); clump++) {
      const x = (clump + .5) / Math.floor(face.width / 2.2) * face.width - face.width / 2;
      const root = wall.world([x, .28, .83]);
      const fronds = 5 + (clump % 3);
      for (let n = 0; n < fronds; n++) {
        const angle = n * 2.399 + random() * .34;
        const direction = new T.Vector3(Math.cos(angle), .40 + random() * .72, Math.sin(angle));
        leaves.blade(root, direction, .59 + random() * 1.28, .15 + random() * .21, .40 + random() * .50, n % 2 === 0);
      }
    }
  }
  // Feather palms at the edge of the avenue. Each frond has independent leaflets.
  for (const [x, z, height] of [[-7.24,-10.2,5.4],[7.24,-12.2,6.7],[-7.24,-24.3,6.9],[7.24,-26.5,6.0],[-14,-8.2,4.9],[17.2,-8.5,5.9],[-16,8.2,5.3],[15,8.0,5.4]]) {
    const crown = new T.Vector3(x + .45, height, z + .24);
    const trunk = new T.CatmullRomCurve3([new T.Vector3(x,.27,z), new T.Vector3(x-.12,height*.55,z), crown]);
    layer.add(new T.TubeGeometry(trunk, 12, .15, 9, false), vine);
    for (let f = 0; f < 9; f++) {
      const angle = f * 2.399;
      const front = new T.Vector3(Math.cos(angle),0,Math.sin(angle));
      const side = new T.Vector3(-front.z,0,front.x);
      const length = 1.77 + random() * .74;
      const ridge = Array.from({ length: 7 }, (_, i) => crown.clone().addScaledVector(front, length*i/6)
        .add(new T.Vector3(0,.61*Math.sin(i/6*Math.PI)-.45*i/6,0)));
      layer.add(new T.TubeGeometry(new T.CatmullRomCurve3(ridge), 13, .014, 5, false), vine);
      for (let i = 1; i <= 11; i++) for (const hand of [-1,1]) {
        const t = i/12;
        const root = crown.clone().addScaledVector(front, length*t).add(new T.Vector3(0,.61*Math.sin(t*Math.PI)-.45*t,0));
        const aim = side.clone().multiplyScalar(hand*.8).addScaledVector(front,.61).add(new T.Vector3(0,-.36,0));
        leaves.blade(root, aim, .15 + .59*Math.sin(t*Math.PI), .035 + .039*(1-t), .50 + random()*.32);
      }
    }
  }
  leaves.bake();
  layer.bake();
  return layer;
}

function archShape(radius: number, spring: number, bottom: number) {
  const shape = new T.Shape();
  shape.moveTo(-radius, bottom);
  shape.lineTo(radius, bottom);
  shape.lineTo(radius, spring);
  shape.absarc(0, spring, radius, 0, Math.PI, false);
  shape.lineTo(-radius, bottom);
  return shape;
}

function archTrim(radius: number, spring: number, thick: number, depth: number) {
  const shape = new T.Shape();
  shape.absarc(0, spring, radius + thick, 0, Math.PI, false);
  shape.lineTo(-radius, spring);
  shape.absarc(0, spring, radius, Math.PI, 0, true);
  shape.closePath();
  return new T.ExtrudeGeometry(shape, { depth, bevelSize: .023, bevelThickness: .02, bevelSegments: 2, steps: 1, curveSegments: 16 });
}

function stoneVeins(material: T.MeshStandardMaterial) {
  material.onBeforeCompile = shader => {
    shader.vertexShader = 'varying vec3 stonePoint;\n' + shader.vertexShader;
    shader.vertexShader = shader.vertexShader.replace('#include <project_vertex>', 'stonePoint = position;\n#include <project_vertex>');
    shader.fragmentShader = 'varying vec3 stonePoint;\n' + shader.fragmentShader;
    shader.fragmentShader = shader.fragmentShader.replace('#include <color_fragment>', `
      #include <color_fragment>
      vec3 p = stonePoint * 9.;
      float vein = pow(.5 + .5 * sin(p.y*.89 + p.x*.23 + sin(p.z*.31+p.y*.26)*2.4 + sin(p.x*.43-p.z*.47)*1.3),8.);
      float mottling = sin(p.y*.26 + sin(p.x*.09)*2.) * sin(p.z*.17 + p.x*.31);
      diffuseColor.rgb *= .93 + mottling*.086 - vein*.11;
    `);
  };
}

function french(scene: T.Scene, facades: Facade[]) {
  const layer = makeLayer(scene, 'Classical French overlays', true);
  const limestone = layer.finish({ color: '#d9c4a8' });
  const recess = layer.finish({ color: '#616d6e', roughness: .38, metalness: .20 });
  const marble = layer.finish({ color: '#f2dfc1', roughness: .46 });
  const iron = layer.finish({ color: '#484038', roughness: .53, metalness: .34 });
  stoneVeins(limestone);
  stoneVeins(marble);
  for (const face of facades) {
    const wall = facadeTools(face, layer);
    const bays = Math.max(3, Math.round(face.width / 2.46));
    const span = face.width / bays;
    const stories = Math.max(2, Math.floor((face.height + .45) / 2.86));
    const course = (face.height - 3) / (stories - 1);
    for (let floor = 0; floor < stories; floor++) {
      const base = floor === 0 ? .27 : 3 + (floor - 1) * course;
      const rising = floor === 0 ? 2.73 : course;
      const radius = Math.min(span * .32, rising * .28);
      const spring = rising * (floor ? .57 : .64);
      const bottom = floor ? .36 : .19;
      const stoneDepth = .87;
      wall.box(face.width, .16, .49, 0, base + .047, stoneDepth + .01, marble);
      wall.box(face.width, .079, .62, 0, base + .133, stoneDepth + .03, limestone);
      for (let bay = 0; bay < bays; bay++) {
        const x = (bay + .5) * span - face.width / 2;
        const shaft = (span - 2*radius) / 2 + .035;
        const surround = new T.Shape();
        surround.moveTo(-span/2, .12);
        surround.lineTo(span/2, .12);
        surround.lineTo(span/2, rising);
        surround.lineTo(-span/2, rising);
        surround.closePath();
        surround.holes.push(archShape(radius, spring, bottom));
        wall.place(new T.ShapeGeometry(surround, 14), limestone, x, base, stoneDepth);
        wall.place(new T.ShapeGeometry(archShape(radius, spring, bottom), 14), recess, x, base, stoneDepth - .002);
        wall.place(archTrim(radius, spring, .13, .102), marble, x, base, stoneDepth);
        for (const side of [-1, 1]) {
          const jamb = x + side * (radius + .056);
          wall.box(.12, spring - bottom, .17, jamb, base + (spring + bottom)/2, stoneDepth+.025, marble);
          wall.box(shaft * .70, .18, .29, jamb, base + bottom + .09, stoneDepth+.048, marble);
          for (let block = 1; block <= 4; block++) {
            const y = base + bottom + block * (spring-bottom)/5;
            wall.box(shaft * .75, .012, .021, x + side * (span/2 - shaft * .42), y, stoneDepth+.006, iron);
          }
        }
        wall.box(.19, .22, .18, x, base + spring + radius + .095, stoneDepth+.097, marble);
        wall.box(.045, spring - bottom + radius*.83, .042, x, base + (spring+bottom+radius*.83)/2, stoneDepth+.015, iron);
        wall.box(radius * 1.98, .039, .043, x, base + spring, stoneDepth+.015, iron);
        if (floor === 1 && bay % 2 === 0) {
          wall.box(radius * 2.5, .13, .59, x, base + bottom - .12, stoneDepth+.26, marble);
          wall.box(radius * 2.43, .049, .06, x, base + bottom + .48, stoneDepth+.51, iron);
          for (let rail = -3; rail <= 3; rail++) {
            wall.box(.026, .55, .031, x + rail * radius*.33, base + bottom + .18, stoneDepth+.51, iron);
          }
        }
        if (floor === 0 && bay > 0) {
          const column = x - span/2;
          const profile = [[.21,.0],[.21,.16],[.16,.21],[.125,.29],[.113,2.10],[.15,2.18],[.187,2.23],[.187,2.34]];
          wall.place(new T.LatheGeometry(profile.map(([r,h]) => new T.Vector2(r,h)), 16), marble, column, .35, stoneDepth+.075);
          wall.box(.37, .105, .33, column, 2.70, stoneDepth+.10, marble);
        }
      }
    }
    wall.box(face.width+.13, .21, .56, 0, face.height-.025, .94, marble);
    wall.box(face.width+.19, .063, .70, 0, face.height+.115, .98, marble);
    for (let n = 0; n < Math.floor(face.width/.37); n++) {
      wall.box(.105,.13,.22,n*.37-face.width*.48,face.height-.20,1.09,limestone);
    }
  }
  layer.bake();
  return layer;
}

function signalAtlas() {
  const canvas = document.createElement('canvas');
  canvas.width = 1024;
  canvas.height = 1024;
  const ink = canvas.getContext('2d')!;
  const layouts = [
    ['SPECTRA', 'SYNTHETIC VISION', '#ff50cf'],
    ['AFTERIMAGE', 'LIVE CHANNEL 09', '#5ce5ff'],
    ['NOCTURNE', 'CITY SIGNAL NETWORK', '#ba80ff'],
    ['ORBITAL', '2090  /  EAST DISTRICT', '#71d8ff'],
  ];
  layouts.forEach(([title, tagline, accent], index) => {
    ink.save();
    ink.translate(index % 2 * 512, Math.floor(index / 2) * 512);
    ink.fillStyle = '#140e28';
    ink.fillRect(0,0,512,512);
    const gradient = ink.createRadialGradient(268,215,21,268,215,286);
    gradient.addColorStop(0, accent + '99');
    gradient.addColorStop(1, accent + '00');
    ink.fillStyle = gradient;
    ink.fillRect(0,0,512,512);
    ink.strokeStyle = accent;
    ink.lineWidth = 3;
    ink.strokeRect(13,13,486,486);
    ink.strokeStyle = accent + '60';
    ink.lineWidth = 1;
    for (let row = 37; row < 495; row += 17) {
      ink.beginPath();
      ink.moveTo(24,row);
      ink.lineTo(486,row);
      ink.stroke();
    }
    ink.strokeStyle = accent;
    for (let ring = 0; ring < 9; ring++) {
      ink.beginPath();
      ink.ellipse(257,210,86 + ring*11,33 + ring*4,-.62 + ring*.14,0,2*Math.PI);
      ink.stroke();
    }
    ink.fillStyle = '#fff4ff';
    ink.font = '700 52px system-ui';
    ink.fillText(title,34,382);
    ink.fillStyle = accent;
    ink.font = '600 20px monospace';
    ink.fillText(tagline,37,420);
    for (let tick = 0; tick < 18; tick++) {
      ink.fillRect(36 + tick*7,451, 2 + tick%3, 16 + tick%5);
    }
    ink.restore();
  });
  const map = new T.CanvasTexture(canvas);
  map.colorSpace = T.SRGBColorSpace;
  map.minFilter = T.LinearFilter;
  return map;
}

function cyberpunk(scene: T.Scene, facades: Facade[]) {
  const layer = makeLayer(scene, 'Hyper Cyberpunk overlays');
  const cyan = layer.finish({ color: '#22485f', roughness: .39 });
  const pink = layer.finish({ color: '#4d205b', roughness: .42 });
  const purple = layer.finish({ color: '#302775', roughness: .43 });
  const colors = [cyan, pink, purple];
  for (const [i, material] of colors.entries()) {
    material.emissive.set(['#32cbff','#ff2ab5','#8d55ff'][i]);
    material.emissiveIntensity = 2.9;
  }
  const uniforms = { atlas: { value: signalAtlas() }, level: { value: 0 }, time: { value: 0 } };
  const screens = new T.ShaderMaterial({
    uniforms, transparent: true, depthWrite: false,
    vertexShader: `
      varying vec2 screenUv;
      void main() { screenUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.); }
    `,
    fragmentShader: `
      varying vec2 screenUv;
      uniform sampler2D atlas;
      uniform float level, time;
      void main() {
        vec3 texel = texture2D(atlas, screenUv).rgb;
        float sweep = smoothstep(.92,.99,fract(screenUv.y * 2. - time * .17));
        float scan = .88 + .12*sin(screenUv.y * 335. - time*2.0);
        gl_FragColor = vec4(texel * (1.9 * scan + sweep * .75), level * .94);
        #include <colorspace_fragment>
      }
    `,
  });
  const grid = new T.ShaderMaterial({
    uniforms: { level: uniforms.level, time: uniforms.time },
    transparent: true, depthWrite: false, side: T.DoubleSide, blending: T.AdditiveBlending,
    vertexShader: `
      varying vec2 gridUv;
      void main() { gridUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.); }
    `,
    fragmentShader: `
      varying vec2 gridUv;
      uniform float level, time;
      void main() {
        vec2 tile = gridUv * vec2(9.,21.);
        vec2 edge = abs(fract(tile-.5)-.5) / max(fwidth(tile),vec2(.015));
        float wire = 1. - smoothstep(.15,1.15,min(edge.x,edge.y));
        float pulse = pow(.5+.5*sin(gridUv.y*17.+time*2.3),8.);
        float cell = fract(sin(dot(floor(tile),vec2(78.34,31.22)))*45721.1);
        float pixels = step(.91,cell) * smoothstep(.8,.97,fract(time*.22+cell));
        vec3 light = mix(vec3(.10,.52,1.25),vec3(1.32,.06,.72),pulse*.64+gridUv.x*.21);
        gl_FragColor = vec4(light,level * (wire*(.27+pulse*.25)+pixels*.30));
        #include <colorspace_fragment>
      }
    `,
  });
  for (const [index, face] of facades.entries()) {
    const wall = facadeTools(face, layer);
    const color = colors[index % colors.length];
    const half = face.width * .48;
    for (const y of [3.03, face.height * .60, face.height - .18]) {
      wall.box(face.width * .95, y === 3.03 ? .083 : .039, .095, 0, y, .70, color);
    }
    for (const side of [-1,1]) {
      wall.box(.083, face.height - 3.03, .087, side * half, (face.height + 3.03) / 2, .71, color);
    }
    wall.place(new T.PlaneGeometry(face.width*.96, face.height-3.05), grid, 0, (face.height+3.05)/2, .65);
    const slots = face.width > 9 ? 2 : 1;
    for (let slot = 0; slot < slots; slot++) {
      const variant = (index + slot) % 4;
      const width = 2.22 + (index % 3) * .58;
      const height = width * (index % 2 === 0 ? 1.3 : 1.02);
      const x = (slot - (slots-1)/2) * face.width * .47;
      const y = 4.28 + height * .50 + (index % 3) * .62;
      const frameDepth = .67;
      const plane = new T.PlaneGeometry(width, height);
      const uvs = plane.getAttribute('uv');
      for (let i = 0; i < uvs.count; i++) {
        uvs.setXY(i, variant % 2 * .5 + .002 + uvs.getX(i) * .496, variant < 2 ? .502 + uvs.getY(i) * .496 : .002 + uvs.getY(i) * .496);
      }
      wall.place(plane, screens, x, y, frameDepth+.025);
      for (const side of [-1,1]) {
        wall.box(.057, height, .071, x + width*.5*side, y, frameDepth, color);
        wall.box(width+.052, .051, .073, x, y + height*.5*side, frameDepth, color);
      }
    }
  }
  const holoMaterial = new T.ShaderMaterial({
    uniforms: { level: uniforms.level, time: uniforms.time },
    transparent: true, side: T.DoubleSide, depthWrite: false, blending: T.AdditiveBlending,
    vertexShader: `
      varying vec2 holoUv;
      varying vec3 holoNormal;
      void main() {
        holoUv=uv; holoNormal=normalize(normalMatrix*normal);
        gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
      }
    `,
    fragmentShader: `
      varying vec2 holoUv;
      varying vec3 holoNormal;
      uniform float level, time;
      void main() {
        vec2 p = vec2(holoUv.x + time*.046, holoUv.y) * vec2(15.,10.);
        vec2 cell = abs(fract(p-.5)-.5)/max(fwidth(p),vec2(.009));
        float lines = 1.-smoothstep(.3,1.2,min(cell.x,cell.y));
        float ripple = pow(.5+.5*sin(holoUv.y*25.-time*2.3),13.);
        float edge = pow(1.-abs(holoNormal.z),3.);
        gl_FragColor=vec4(mix(vec3(.14,.83,1.4),vec3(1.2,.19,.91),ripple),level*(.37*lines+.16*edge+.18*ripple));
        #include <colorspace_fragment>
      }
    `,
  });
  for (const [x, y, z] of [[-5.9,4.5,-12.5],[5.5,5.3,-19],[15,4.75,6.6]]) {
    const globe = new T.Mesh(new T.SphereGeometry(.87,30,20), holoMaterial);
    globe.position.set(x,y,z);
    layer.group.add(globe);
    layer.add(new T.TorusGeometry(.91,.026,8,50).rotateX(Math.PI*.40).translate(x,y-.33,z), cyan);
    layer.add(new T.TorusGeometry(.80,.018,8,50).rotateX(Math.PI*.50).translate(x,y-.76,z), pink);
  }
  const lights = [
    new T.PointLight('#ff29a9',0,12,2),
    new T.PointLight('#1d9dff',0,16,2),
    new T.PointLight('#9a48ff',0,11,2),
  ];
  const lightPoints = [[5.35,3,-11],[-5.9,3,-8],[6.2,3,-23]] as const;
  lights.forEach((light,i) => {
    const [x, y, z] = lightPoints[i];
    light.position.set(x, y, z);
    scene.add(light);
  });
  layer.bake();
  return { group: layer.group, show(weight: number, time: number) {
    layer.show(weight);
    uniforms.level.value = weight;
    uniforms.time.value = time;
    colors.forEach((material,i) => { material.emissiveIntensity = 2.75 + .34*Math.sin(time*2.15+i*2); });
    lights.forEach((light,i) => { light.intensity = (i === 1 ? 55 : 42) * weight; });
  }};
}

export function addPerceptionLayers(scene: T.Scene, facades: Facade[]) {
  const factories = {
    rainforest: () => rainforest(scene, facades),
    cyberpunk: () => cyberpunk(scene, facades),
    french: () => french(scene, facades),
  };
  type LayerInstance = { group: T.Group; show(weight: number, time: number): void };
  const ready: Partial<Record<PersonalMode, LayerInstance>> = {};
  const modes = ['rainforest','cyberpunk','french'] as const;
  return {
    load(mode: PersonalMode) {
      ready[mode] ??= factories[mode]();
    },
    update(mix: PerceptionMix, time: number) {
      for (const mode of modes) ready[mode]?.show(mix.weights[mode], time);
    },
    state() {
      return Object.fromEntries(modes.map(mode => {
        const group = ready[mode]?.group;
        return [mode, { visible: group?.visible ?? false, meshes: group?.children.length ?? 0 }];
      }));
    },
  };
}
