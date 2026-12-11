import * as T from 'three';
import { HDRLoader } from 'three/addons/loaders/HDRLoader.js';
import { materialAsset } from './material-scans';
import { batchRigPart } from './street-life';

export function makeDaylightEnvironment(renderer: T.WebGLRenderer) {
  const width = 256;
  const height = 128;
  const pixels = new Float32Array(width * height * 4);
  const loft = new T.Color('#a4b5c7');
  const ground = new T.Color('#484640');
  const dusk = new T.Color('#e0c5a5');
  const sample = new T.Color();
  for (let y = 0; y < height; y++) for (let x = 0; x < width; x++) {
    const latitude = (y + .5) / height * Math.PI;
    const elevation = -Math.cos(latitude);
    const azimuth = (x + .5) / width * 2 * Math.PI;
    const east = Math.cos(azimuth);
    const above = T.MathUtils.smoothstep(elevation, -.13, .78);
    const horizon = Math.exp(-((elevation * 3.2) ** 2));
    const highlights = Math.exp(-(((east - .57) * 4.1) ** 2)) * horizon;
    const cloudBands = .5 + .5 * Math.sin(azimuth * 3.0 + elevation * 14. + Math.sin(azimuth * 7));
    sample.copy(ground).lerp(loft, above).lerp(dusk, .38 * horizon + highlights * .39);
    sample.multiplyScalar(1.04 + .61 * highlights + cloudBands * .18 * Math.max(0, elevation));
    const i = (y * width + x) * 4;
    pixels[i] = sample.r;
    pixels[i + 1] = sample.g;
    pixels[i + 2] = sample.b;
    pixels[i + 3] = 1;
  }
  const texture = new T.DataTexture(pixels, width, height, T.RGBAFormat, T.FloatType);
  texture.mapping = T.EquirectangularReflectionMapping;
  texture.needsUpdate = true;
  const generator = new T.PMREMGenerator(renderer);
  const environment = generator.fromEquirectangular(texture);
  texture.dispose();
  let released = false;
  function releaseFilter() {
    if (released) return;
    released = true;
    generator.dispose();
  }
  environment.addEventListener('dispose', releaseFilter);
  new HDRLoader().setDataType(T.FloatType).load(materialAsset('overcast-sky.hdr'), sky => {
    try {
      if (released) return;
      const radiance = sky.image.data as Float32Array;
      // Match the exposure of the reference sky to the directional light in the scene.
      for (let i = 0; i < radiance.length; i += 4) {
        radiance[i] *= .53;
        radiance[i + 1] *= .53;
        radiance[i + 2] *= .53;
      }
      generator.fromEquirectangular(sky, environment);
    } finally {
      sky.dispose();
      releaseFilter();
    }
  }, undefined, releaseFilter);
  return environment;
}

function sweptPlane(material: T.Material, side: number, span: number, length: number, tail = false) {
  const vertices = new Float32Array([
    .5 * length, .14, side * .07,
    -.36 * length, .15, span * side,
    -.72 * length, .13, span * side,
    -.39 * length, .12, side * .05,
  ]);
  const geometry = new T.BufferGeometry();
  geometry.setAttribute('position', new T.BufferAttribute(vertices, 3));
  geometry.setIndex([0, 1, 2, 0, 2, 3]);
  geometry.setAttribute('uv', new T.Float32BufferAttribute([0, 0, 0, 1, 1, 1, 1, 0], 2));
  geometry.computeVertexNormals();
  const wing = new T.Mesh(geometry, material);
  if (tail) wing.position.x = -1.16;
  return wing;
}

function createAircraft(scale: number, color: string) {
  const aircraft = new T.Group();
  const skin = new T.MeshStandardMaterial({ color, roughness: .47, metalness: .34, side: T.DoubleSide });
  const trim = new T.MeshStandardMaterial({ color: '#303a41', roughness: .35, metalness: .37 });
  const sections = [[-2.46,.035],[-2.25,.13],[-1.9,.23],[-1.23,.31],[.75,.33],[1.51,.28],[1.83,.18],[2.08,.025]];
  const fuselage = new T.Mesh(new T.LatheGeometry(sections.map(([x, r]) => new T.Vector2(r, x)), 14), skin);
  fuselage.rotation.z = -Math.PI / 2;
  aircraft.add(fuselage);
  for (const side of [-1, 1]) {
    aircraft.add(sweptPlane(skin, side, 1.78, 1.25));
    aircraft.add(sweptPlane(skin, side, .66, .66, true));
    const engine = new T.Mesh(new T.CapsuleGeometry(.13, .45, 4, 10), trim);
    engine.rotation.z = Math.PI / 2;
    engine.position.set(-.35, -.06, side * .82);
    aircraft.add(engine);
  }
  const fin = sweptPlane(skin, 1, .74, .79, true);
  fin.rotation.x = -Math.PI / 2;
  aircraft.add(fin);
  const cockpit = new T.Mesh(new T.SphereGeometry(1, 16, 8), trim);
  cockpit.position.set(1.37, .19, 0);
  cockpit.scale.set(.39, .12, .235);
  aircraft.add(cockpit);
  const marker = new T.Mesh(new T.SphereGeometry(.065, 8, 6), new T.MeshBasicMaterial({ color: '#ffeccc' }));
  marker.position.set(-.36, .16, 1.75);
  aircraft.add(marker);
  batchRigPart(aircraft);
  aircraft.scale.setScalar(scale);
  return aircraft;
}

export function addAirTraffic(scene: T.Scene) {
  const fleet = new T.Group();
  fleet.name = 'Air traffic';
  scene.add(fleet);
  const paths = [
    { scale: 2.0, color: '#343b42', center: -112, height: 117, z: -121, width: 80, depth: 42, speed: .072, phase: .97 },
    { scale: 1.68, color: '#585957', center: 201, height: 123, z: -206, width: 107, depth: 54, speed: -.056, phase: 2.03 },
    { scale: 1.24, color: '#635951', center: 169, height: 92, z: -364, width: 105, depth: 42, speed: .069, phase: .65 },
  ].map(route => {
    const plane = createAircraft(route.scale, route.color);
    fleet.add(plane);
    return { plane, ...route };
  });
  function update(time: number) {
    for (const route of paths) {
      const a = time * route.speed + route.phase;
      route.plane.position.set(route.center + Math.cos(a) * route.width, route.height + Math.sin(a * 2) * 3, route.z + Math.sin(a) * route.depth);
      const vx = -Math.sin(a) * route.width * route.speed;
      const vz = Math.cos(a) * route.depth * route.speed;
      route.plane.rotation.set(.10 * Math.sin(a), Math.atan2(-vz, vx), -.04 * Math.cos(a), 'YXZ');
    }
  }
  update(0);
  return { fleet, update };
}
