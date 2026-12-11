import { leadReactions } from './lead-reactions';
import { loadLeadModels } from './lead-models';
import * as T from 'three';
import { textureBrushedSteel, textureCurtainGlass, textureFacade, texturePaving, textureSurface } from './surfaces';
import { batchRigPart, districtTrafficLoop, groundShadow, pedestrianMotion, TRAFFIC_LOOP } from './street-life';
import { createStreetPoster } from './street-posters';
import { addSkylineStructure } from './skyline-structure';
import { addWaterfront, bankAt } from './waterfront';
import { buildRoadVehicle, type CarKind } from './road-vehicles';
import { makeWheelParts } from './wheels';
import { addCityPlan, type DistrictStreet } from './city-plan';
import { addDistrictCrowd } from './district-crowd';
import { addResidentModels } from './crowd-models';
import { createPedestrianSpacing } from './pedestrian-spacing';
import { createStreetObstacles } from './street-obstacles';
import { findSidewalkPath, sidewalkSegmentClear } from './sidewalk-path';
import { controlTraffic } from './traffic-control';
import { detailDistrictBuilding, detailRoof, detailStreetBuilding, type SteelTrim } from './steel-architecture';
import { addTreeInstances, loadLeaves, makeTreeGeometry, type TreeLocation } from './foliage';
import { applyScannedSurface } from './material-scans';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import type { Mode, PerceptionMix } from './perception';
import { addPerceptionLayers, type Facade } from './perception-layers';
import { createWardrobe } from './wardrobe';
import { createCrowdReaction } from './crowd-reaction';
import { CROWD_REACT, gridPower } from './story';

export const PEOPLE = [
  { id: 'rainforest' as const, letter: 'A', name: 'Amazon Rainforest', color: '#91b968', position: [-6.25, .24, 6.4], direction: [.08, .32, 1], coat: '#a76b42', skin: '#a86b4d', hair: '#302923' },
  { id: 'cyberpunk' as const, letter: 'B', name: 'Hyper Cyberpunk', color: '#bb83ee', position: [6.3, .24, -6.3], direction: [-.07, .32, 1], coat: '#344960', skin: '#c99270', hair: '#242527' },
  { id: 'french' as const, letter: 'C', name: 'French Classicism', color: '#d9ba88', position: [6.3, .24, 6.4], direction: [-.1, .29, 1], coat: '#d0c4af', skin: '#714b37', hair: '#24211f' },
];

const palettes = {
  physical: { stainless: '#c7cdd1', darkSteel: '#58636b', curtain: '#283743', interior: '#e2c394', cityStone: '#b3b4bb', cityConcrete: '#989dab', cityBrick: '#a5a6ae', cityRoof: '#bbbabb', cityPaving: '#6e7177', stone: '#bcb7aa', brick: '#a57866', pale: '#d2cbbb', trim: '#e0d9c9', road: '#797e7c', walk: '#cbc8c2', glass: '#333e54', leaf: '#647963', metal: '#424d4d', line: '#d7cfb9', light: '#e8d8af', cyberpunk: '#82d9e8' },
  rainforest: { stainless: '#899379', darkSteel: '#536250', curtain: '#263d36', interior: '#d0c590', cityStone: '#aeb397', cityConcrete: '#82917a', cityBrick: '#a3a287', cityRoof: '#9a9b7d', cityPaving: '#59604a', stone: '#849070', brick: '#6e654e', pale: '#b3b48d', trim: '#c4c199', road: '#656456', walk: '#969379', glass: '#3a5c4b', leaf: '#527e3b', metal: '#505c41', line: '#d0c7a4', light: '#e5d39a', cyberpunk: '#82d9e8' },
  cyberpunk: { stainless: '#847eb8', darkSteel: '#2d2d57', curtain: '#10172e', interior: '#f187f7', cityStone: '#545480', cityConcrete: '#434d75', cityBrick: '#545478', cityRoof: '#536383', cityPaving: '#20293d', stone: '#333d60', brick: '#413950', pale: '#3a4066', trim: '#676eb0', road: '#2a304e', walk: '#515575', glass: '#323864', leaf: '#3d4d5f', metal: '#596691', line: '#c4b2e6', light: '#d78bff', cyberpunk: '#69bfff' },
  french: { stainless: '#ddd0b8', darkSteel: '#a79a85', curtain: '#54616a', interior: '#edca98', cityStone: '#d7c4a6', cityConcrete: '#beaf9d', cityBrick: '#c7b399', cityRoof: '#a49d90', cityPaving: '#908e85', stone: '#c7b798', brick: '#a58d78', pale: '#e4d4b7', trim: '#efe1c3', road: '#7d7a73', walk: '#cbbc9d', glass: '#637577', leaf: '#6c805a', metal: '#6a6255', line: '#e6d9c3', light: '#ffe0ad', cyberpunk: '#82d9e8' },
};
type Category = keyof typeof palettes.physical;

/** Builds the shared physical city, its residents, and the systems that animate the streets. */
export function buildWorld(scene: T.Scene, daylight: T.Texture, updateShadows: () => void) {
  const streetObstacles = createStreetObstacles();
  const city = new T.Group(); city.name = 'Shared physical city'; scene.add(city);
  const materials = new Map<Category, T.MeshStandardMaterial>();
  const feederTime = { value: 0 };
  const lampPulse = { value: 1 };
  const posters: T.MeshStandardMaterial[] = [];
  const streetPools: T.BufferGeometry[] = [];
  const targets = Object.fromEntries(Object.entries(palettes).map(([mode, palette]) => [mode, Object.fromEntries(Object.entries(palette).map(([key, color]) => [key, new T.Color(color)]))])) as Record<Mode, Record<Category, T.Color>>;
  function mat(key: Category) {
    if (materials.has(key)) return materials.get(key)!;
    const material = new T.MeshStandardMaterial({ color: palettes.physical[key], roughness: key === 'glass' ? .28 : .86, metalness: key === 'glass' ? .28 : .04, transparent: key === 'cyberpunk', opacity: key === 'cyberpunk' ? 0 : 1, emissive: key === 'cyberpunk' ? palettes.physical.cyberpunk : '#000000', emissiveIntensity: key === 'cyberpunk' ? .6 : 0, depthWrite: key !== 'cyberpunk' } );
    if (key === 'brick') textureSurface(material, 'masonry');
    if (key === 'pale' || key === 'stone') textureSurface(material, 'stone');
    if (key === 'road') {
      textureSurface(material, 'asphalt');
      applyScannedSurface(material, 'road');
      material.envMap = daylight;
      material.envMapIntensity = .34;
    }
    if (key === 'cityStone' || key === 'cityConcrete' || key === 'cityBrick') {
      textureFacade(material, key === 'cityStone' ? .58 : key === 'cityConcrete' ? .67 : .53, feederTime, lampPulse);
      material.envMap = daylight;
      material.envMapIntensity = .27;
      material.metalness = .23;
    }
    if (key === 'stainless' || key === 'darkSteel') {
      material.envMap = daylight;
      material.envMapIntensity = key === 'stainless' ? 1.0 : .66;
      material.metalness = key === 'stainless' ? .79 : .58;
      material.roughness = key === 'stainless' ? .30 : .43;
      material.side = key === 'stainless' ? T.DoubleSide : T.FrontSide;
      textureBrushedSteel(material);
    }
    if (key === 'glass') {
      material.envMap = daylight;
      material.envMapIntensity = .75;
      textureCurtainGlass(material, true);
    }
    if (key === 'curtain') {
      material.envMap = daylight;
      material.envMapIntensity = .69;
      material.metalness = .36;
      material.roughness = .22;
      textureCurtainGlass(material);
    }
    if (key === 'interior') {
      material.emissive.set(palettes.physical.interior);
      material.emissiveIntensity = .16;
    }
    if (key === 'cityPaving') texturePaving(material, 2.15);
    if (key === 'cityRoof' || key === 'walk') {
      texturePaving(material, key === 'cityRoof' ? 1.38 : 1.62);
      applyScannedSurface(material, 'slab');
    }
    materials.set(key, material);
    return material;
  }
  const geometries = { box: new T.BoxGeometry(1, 1, 1), cylinder: new T.CylinderGeometry(1, 1, 1, 10), sphere: new T.IcosahedronGeometry(1, 1) };
  const batches = new Map<string, { geometry: T.BufferGeometry; material: T.Material; matrices: T.Matrix4[] }>();
  const dummy = new T.Object3D();
  function part(shape: keyof typeof geometries, size: number[], position: number[], category: Category, rotation = 0) {
    const key = `${shape}:${category}`;
    if (!batches.has(key)) batches.set(key, { geometry: geometries[shape], material: mat(category), matrices: [] });
    dummy.position.set(...position as [number, number, number]); dummy.scale.set(...size as [number, number, number]); dummy.rotation.set(0, rotation, 0); dummy.updateMatrix();
    batches.get(key)!.matrices.push(dummy.matrix.clone());
  }
  const box = (size: number[], pos: number[], category: Category, rotation = 0) => {
    part('box',size,pos,category,rotation);
    if (size[1] > .22 && pos[1]-size[1]/2 < 1.88 && pos[1]+size[1]/2 > .54) {
      streetObstacles.rectangle(pos[0],pos[2],size[0],size[2],rotation);
    }
  };
  const cyl = (r: number,h: number,pos: number[],category: Category) => {
    part('cylinder',[r,h,r],pos,category);
    if (pos[1]-h/2 < 1.88 && pos[1]+h/2 > .54) streetObstacles.circle(pos[0],pos[2],r);
  };

  // Physical geometry is shared across all perspectives.
  const waterfront = addWaterfront(city, mat('cityPaving'), mat('cityRoof'));
  for (const x of [-6.08, 6.08]) {
    const start = 26.9, end = bankAt(x)-2.5;
    box([2.15,.24,end-start], [x,.125,(start+end)/2], 'walk');
    box([.085,.055,end-start], [x-Math.sign(x)*1.02,.245,(start+end)/2], 'stone');
  }
  const skyline = addSkylineStructure(city, daylight);
  box([62, .12, 54], [0, -.03, 0], 'stone');
  box([62, .08, 10], [0, .02, 0], 'road');
  box([10, .08, 54], [0, .025, 0], 'road');
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) {
    box([25.9, .25, 21.9], [sx * 18.05, .12, sz * 16.05], 'walk');
    for (let j = 0; j < 15; j++) box([.025, .006, 2.5], [sx * (5.2 + j * 1.8), .253, sz * 6.5], 'stone');
    for (let j = 0; j < 12; j++) box([2.5, .006, .025], [sx * 6.5, .253, sz * (5.2 + j * 1.8)], 'stone');
  }
  for (const side of [-1, 1]) {
    for (const along of [-27.8, -18.1, -10.9, 11.0, 20.3, 28.8]) {
      box([1.06, .019, .35], [along, .065, side * 4.79], 'darkSteel');
      for (let slat = 0; slat < 10; slat++) {
        box([.025, .013, .30], [along + (slat - 4.5) * .096, .079, side * 4.79], 'metal');
      }
    }
  }
  for (let i = 0; i < 9; i++) {
    const o = (i - 4) * .85;
    for (const side of [-1, 1]) {
      box([.45, .012, 2.2], [o, .075, side * 7], 'line');
      box([2.2, .012, .45], [side * 7, .075, o], 'line');
    }
  }
  for (let i = -28; i <= 28; i += 5) if (Math.abs(i) > 10) {
    box([2.1, .012, .075], [i, .075, -.15], 'line'); box([2.1, .012, .075], [i, .075, .15], 'line');
  }
  for (let i = -24; i <= 24; i += 5) if (Math.abs(i) > 10) box([.10, .012, 2.2], [0, .075, i], 'line');

  const signCanvas = document.createElement('canvas');
  signCanvas.width = 512;
  const signRow = 96;
  const signRows = 16;
  signCanvas.height = signRow * signRows;
  const signInk = signCanvas.getContext('2d')!;
  const signSlots = new Map<string, number>();
  const signPieces: T.BufferGeometry[] = [];
  function sign(text: string, pos: [number,number,number], width: number, rotation = 0) {
    let slot = signSlots.get(text);
    if (slot === undefined) {
      slot = signSlots.size;
      signSlots.set(text,slot);
      const offset = slot * signRow;
      signInk.fillStyle = '#394944';
      signInk.fillRect(0,offset,512,signRow);
      signInk.font = '500 39px sans-serif';
      signInk.textAlign = 'center';
      signInk.fillStyle = '#e6e4d7';
      signInk.fillText(text,256,offset+62);
    }
    const geometry = new T.PlaneGeometry(width,width * signRow / 512);
    const uv = geometry.getAttribute('uv');
    for (let i = 0; i < uv.count; i++) {
      const rowUV = (2 + uv.getY(i) * (signRow - 4)) / signRow;
      uv.setY(i,(signRows - slot - 1 + rowUV) / signRows);
    }
    geometry.rotateY(rotation);
    geometry.translate(...pos);
    signPieces.push(geometry);
  }

  const steelSurfaces = new Map<SteelTrim,T.BufferGeometry[]>();
  function collectSteel(geometry: T.BufferGeometry, finish: SteelTrim) {
    const group = steelSurfaces.get(finish) ?? [];
    group.push(geometry);
    steelSurfaces.set(finish,group);
  }

  const facades: Facade[] = [];
  function building(x: number, z: number, w: number, d: number, h: number, index: number) {
    const frontSign = z < 0 ? 1 : -1;
    const front = z + frontSign * d / 2;
    const avenueSign = -Math.sign(x);
    const avenue = x + avenueSign * w / 2;
    facades.push({ x, z: front, width: w, height: h, yaw: frontSign > 0 ? 0 : Math.PI });
    if (Math.abs(x) < 13) facades.push({ x: avenue, z, width: d, height: h, yaw: avenueSign * Math.PI / 2 });
    const finishes: Category[] = ['cityStone', 'cityConcrete', 'cityBrick'];
    const finish = finishes[index % finishes.length];
    box([w-.018,h,d-.018], [x,h/2+.25,z], finish);
    detailStreetBuilding({x,z,width:w,depth:d,height:h,index},box,collectSteel);
    box([w+.08,.17,d+.08], [x,h+.34,z], 'cityRoof');
    if (index % 3 === 1) {
      box([w*.69,2.78,d*.56],[x,h+1.82,z+.42],finish);
      box([w*.70,.16,d*.57],[x,h+3.23,z+.42],'cityRoof');
      detailRoof(w*.69,d*.56,h+3.31,index, (size, [dx, y, dz], finish) => box(size,[x+dx,y,z+.42+dz],finish));
    }
    detailRoof(w,d,h+.43,index, (size, [dx, y, dz], finish) => box(size,[x+dx,y,z+dz],finish));
    box([w+.15,.13,d+.10],[x,3.26,z],'metal');
    box([w+.18,.21,.9],[x,2.88,front+frontSign*.43],'stainless');

    // Ground-floor shop glazing sits between the metal facade and the stone pavement.
    for(let j=0;j<3;j++){
      const bay=x+(j-1)*w/3;
      box([w/3-.22,2.16,.12],[bay,1.53,front+frontSign*.07],'glass');
      box([.10,2.45,.22],[bay-w/6,1.48,front+frontSign*.11],'trim');
      box([.047,2.16,.16],[bay,1.53,front+frontSign*.13],'metal');
      box([w/3-.19,.047,.14],[bay,2.11,front+frontSign*.13],'metal');
      box([w/3-.24,.048,.043],[bay,2.47,front+frontSign*.14],'interior');
      if (j === 1) {
        box([.30,.033,.057],[bay-.20,1.25,front+frontSign*.15],'stainless');
        box([.30,.033,.057],[bay+.20,1.25,front+frontSign*.15],'stainless');
      }
    }
    box([w,.24,.28],[x,.41,front+frontSign*.1],'cityRoof');
    if(Math.abs(x)<13){
      for(let j=0;j<5;j++){
        const zz=z+(j-2)*2.42;
        box([.123,2.29,2.13],[avenue+avenueSign*.07,1.57,zz],'glass');
        box([.34,2.48,.13],[avenue+avenueSign*.12,1.64,zz-1.13],'trim');
        box([.14,2.29,.064],[avenue+avenueSign*.14,1.57,zz],'darkSteel');
        box([.20,.050,2.13],[avenue+avenueSign*.14,2.10,zz],'metal');
        box([.038,.038,1.9],[avenue+avenueSign*.14,2.61,zz],'interior');
      }
      box([.13,.055,d-.48],[avenue+avenueSign*.11,3.12,z],'cyberpunk');
    }
    const signs = ['CORNER BOOKS','BODEGA','STUDIO','LAUNDRY','COFFEE','DELI','GALLERY','RECORDS','BAKERY','FLOWERS','WORKSHOP','MARKET'];
    sign(signs[index],[x,2.48,front+frontSign*.14],Math.min(w-.7,4.75),frontSign>0?0:Math.PI);
  }
  let index = 0;
  for (const sz of [-1, 1]) for (const sx of [-1, 1]) for (let j = 0; j < 3; j++) {
    building(sx * (11.2 + j * 7.5), sz * 15.9, 7.15, 13.5, [10.8, 15.6, 12.8, 14, 9.2, 17.4, 12.5, 16, 10, 14.5, 11.4, 15][index], index++);
  }
  for(const [finish,pieces] of steelSurfaces) {
    const merged = mergeGeometries(pieces);
    if(!merged) continue;
    const mesh = new T.Mesh(merged,mat(finish));
    mesh.name = `Folded facade panels: ${finish}`;
    mesh.castShadow = mesh.receiveShadow = true;
    city.add(mesh);
    pieces.forEach(piece=>piece.dispose());
  }
  // Streets divide the massing into blocks. Each block has individual lots and a courtyard.
  let randomState = 613;
  function random() {
    randomState = (Math.imul(1664525, randomState) + 1013904223) >>> 0;
    return randomState / 4294967296;
  }

  const treeLocations: TreeLocation[] = [];
  const treeGeometry = makeTreeGeometry();
  const leafMap = loadLeaves(updateShadows);
  const { districtStreets, ...plan } = addCityPlan(city, {
    pavement: mat('cityRoof'), boulevard: mat('road'), garden: mat('leaf'), marking: mat('line'),
  }, box, tree, (origin,width,depth,height,heading) => {
    detailDistrictBuilding(origin,width,depth,height,heading,box);
    if (facades.length >= 30 || origin.z > -31 || origin.z < -78 || Math.abs(origin.x) > 33 || height < 7) return;
    const angle = Math.atan2(-origin.x, -origin.z);
    const quarterTurn = Math.round((angle - heading) / (Math.PI / 2));
    const yaw = heading + quarterTurn * Math.PI / 2;
    const side = quarterTurn % 2 !== 0;
    const offset = (side ? width : depth) / 2;
    facades.push({
      x: origin.x + Math.sin(yaw) * offset, z: origin.z + Math.cos(yaw) * offset,
      width: side ? depth : width, height, yaw,
    });
  });
  const layers = addPerceptionLayers(scene, facades);
  const spacing = createPedestrianSpacing(streetObstacles.clear);
  const canWalkHere = (x: number,z: number) =>
    z < bankAt(x)-.6 && (Math.abs(x) < 7.48 || Math.abs(z) < 8.76 || Math.abs(x) > 31 || Math.abs(z) > 27);
  const districtCrowd = addDistrictCrowd(scene, districtStreets, spacing);

  for (const x of [-149, -111, -75, -26, 54, 84, 118, 154, 199, 225]) {
    const bank = bankAt(x);
    const length = 11.5 + random() * 16;
    const width = 3.5 + random() * 5;
    box([width, .55, length], [x, -.13, bank + length / 2 - 2], 'cityConcrete');
    box([width * .64, .31, length - 2], [x, .22, bank + length / 2 - 2], 'cityStone');
    for (const side of [-1, 1]) {
      for (const along of [.2, .52, .83]) cyl(.13, 1.68, [x + side * (width / 2 - .25), -.53, bank + length*along - 2], 'metal');
    }
    if (length > 19) {
      box([width * .66, 1.9, 4.4], [x, 1.1, bank + 5.4], 'stone');
      box([width * .72, .13, 4.65], [x, 2.10, bank + 5.4], 'metal');
    }
  }

  function posterKiosk(x: number, z: number, index: number, angle: number) {
    const frame = new T.Group();
    frame.position.set(x, .24, z);
    streetObstacles.rectangle(x,z,1.33,.28,angle);
    frame.rotation.y = angle;
    city.add(frame);
    const backing = new T.Mesh(new T.BoxGeometry(1.33, 1.94, .21), mat('metal'));
    backing.position.y = 1.38;
    frame.add(backing);
    for (const side of [-1, 1]) {
      const poster = createStreetPoster((index + Number(side < 0)) % 3, 1.18);
      poster.position.set(0, 1.38, .11 * side);
      poster.rotation.y = side === 1 ? 0 : Math.PI;
      frame.add(poster);
      posters.push(poster.material);
      const stand = new T.Mesh(new T.BoxGeometry(.11, .68, .26), mat('metal'));
      stand.position.set(side * .48, .34, 0);
      frame.add(stand);
    }
  }
  posterKiosk(-9.3, -7.37, 0, .37);
  posterKiosk(10.8, -7.35, 1, -.3);
  posterKiosk(13.7, 7.32, 2, Math.PI + .35);
  posterKiosk(-13.7, 7.28, 1, Math.PI - .36);

  function tree(x: number, z: number, seed: number) {
    box([1.5, .08, 1.5], [x, .28, z], 'stone');
    const scale=.87+.19*random();
    treeLocations.push({x,y:.30,z,scale,rotation:seed});
    streetObstacles.circle(x,z,.22*scale);
  }
  for (const s of [-1, 1]) for (const x of [-26.5, -17.5, 17.5, 26.5]) tree(x, s * 6.65, x);
  for (const x of [-6.6, 6.6]) for (const z of [-21, 21]) tree(x, z, z);
  const sidewalkTrees = addTreeInstances(city, treeGeometry, treeLocations, leafMap);
  const treeTint = {
    physical: new T.Color('#bcc4b0'), rainforest: new T.Color('#dfedac'),
    cyberpunk: new T.Color('#616ebb'), french: new T.Color('#b3bd95'),
  };
  function lamp(x: number, z: number) {
    cyl(.16, .25, [x, .36, z], 'metal'); cyl(.065, 4.7, [x, 2.7, z], 'metal');
    const side = -Math.sign(x);
    box([1.05, .07, .07], [x + side * .48, 5, z], 'metal');
    box([.65, .09, .35], [x + side * .9, 4.94, z], 'light');
    const pool = new T.PlaneGeometry(7.2, 7.8).rotateX(-Math.PI / 2).translate(x + side*.88, .264, z);
    pool.setAttribute('delay', new T.Float32BufferAttribute(Array(4).fill(.17 + streetPools.length*.13), 1));
    streetPools.push(pool);
  }
  for (const x of [-6, 6]) for (const z of [-10.8, 10.8]) lamp(x > 0 && z < 0 ? 7.16 : x, z);
  const poolGeometry = mergeGeometries(streetPools);
  streetPools.forEach(pool => pool.dispose());
  const poolLight = new T.ShaderMaterial({
    transparent: true, depthWrite: false, blending: T.AdditiveBlending,
    uniforms: { failure: feederTime, lampPulse },
    vertexShader: `
      attribute float delay;
      varying vec2 lampUV;
      varying float feeder;
      void main() {
        lampUV = uv; feeder = delay;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.);
      }
    `,
    fragmentShader: `
      uniform float failure, lampPulse;
      varying vec2 lampUV;
      varying float feeder;
      void main() {
        float falloff = 1. - smoothstep(.06,.49,length(lampUV - .5));
        float power = 1. - smoothstep(feeder+.075, feeder+.26, failure);
        gl_FragColor = vec4(.86,.48,.20,power * lampPulse * falloff * falloff * .15);
      }
    `,
  });
  const streetLightPools = new T.Mesh(poolGeometry, poolLight);
  city.add(streetLightPools);
  const signalBulbs = ['#bc493e','#c18a37','#489b5a'].map(color =>
    new T.MeshStandardMaterial({ color, emissive: color, roughness: .47 }));
  const signalLens = new T.SphereGeometry(1, 10, 8);
  for (const [x, z] of [[-5.6, -5.6], [5.6, 5.6]]) {
    cyl(.07, 3.6, [x, 2.05, z], 'metal');
    box([.38, .94, .3], [x, 3.5, z], 'metal');
    for (const [i, material] of signalBulbs.entries()) {
      const lens = new T.Mesh(signalLens, material);
      lens.scale.set(.112,.112,.055);
      lens.position.set(x, 3.76 - i * .26, z + .17);
      city.add(lens);
    }
    sign('W 12 ST', [x + .5, 3, z + .18], 1.5);
  }
  for (const x of [-12, 12]) for (const z of [-6.4, 6.4]) {
    box([1.8, .12, .6], [x, .72, z], 'brick');
    box([1.8, .55, .09], [x, 1.02, z + Math.sign(z) * .25], 'brick');
    for (const d of [-.65, .65]) box([.10, .45, .45], [x + d, .45, z], 'metal');
  }
  for (const x of [-8, 8]) cyl(.29, .85, [x, .7, -6.5], 'metal');
  const traffic = new T.Group();
  traffic.name = 'Moving traffic';
  scene.add(traffic);
  const paints: Record<CarKind, [string, string]> = {
    capsule: ['#d1c8b6','#9eaaa9'], sculpted: ['#aab7c1','#c2c8ce'], shuttle: ['#dedbd1','#d6d3c7'],
  };
  const templates = new Map<CarKind, ReturnType<typeof buildRoadVehicle>>();
  function car(kind: CarKind, tint: number, offset: number, avenue: boolean, district?: DistrictStreet) {
    let prototype = templates.get(kind);
    if (!prototype) {
      prototype = buildRoadVehicle(kind, '#ffffff', daylight);
      templates.set(kind, prototype);
    }
    const group = new T.Group();
    group.name = kind;
    group.position.y = prototype.group.position.y;
    traffic.add(group);
    return { group, kind, color: new T.Color(paints[kind][tint % 2]), wheels: prototype.wheels, offset, avenue, district, loop: district ? districtTrafficLoop(district.length) : TRAFFIC_LOOP };
  }
  const halfLoop = TRAFFIC_LOOP / 2;
  const quarterLoop = TRAFFIC_LOOP / 4;
  const cars = [0,1].flatMap(direction => {
    const phase = direction * halfLoop;
    return [
      car('capsule',direction,18+phase,false), car('sculpted',direction,33+phase,false),
      car('shuttle',direction,48+phase,false), car('capsule',direction+1,6+phase,false),
      car('sculpted',direction+1,58+phase,false), car('capsule',direction,76+phase,false),
      car('capsule',direction,21+phase,true), car('sculpted',direction+1,42+phase,true),
      car('capsule',direction+1,23+quarterLoop+phase,true), car('shuttle',direction,41+quarterLoop+phase,true),
      car('sculpted',direction,11+quarterLoop+phase,true), car('capsule',direction,32+quarterLoop+phase,true),
    ];
  });
  for (const section of districtStreets) {
    if (section.length < 23 || (section.belt + section.spoke) % 2) continue;
    const loop = districtTrafficLoop(section.length);
    const offset = ((section.spoke*17 + section.belt*23) % 89) / 190 * loop;
    cars.push(car('capsule', section.spoke, offset, false, section));
    cars.push(car(section.belt % 3 === 2 ? 'shuttle' : 'sculpted', section.belt, offset + loop/2, false, section));
  }
  const shells = [...templates.entries()].flatMap(([kind, template]) => {
    const fleet = cars.filter(car => !car.district && car.kind === kind);
    return template.group.children.flatMap(child => {
      if (!(child instanceof T.Mesh)) return [];
      child.updateMatrix();
      const mesh = new T.InstancedMesh(child.geometry, child.material, fleet.length);
      mesh.receiveShadow = child.receiveShadow;
      mesh.frustumCulled = false;
      if (child.material === template.paint) fleet.forEach((car, index) => mesh.setColorAt(index, car.color));
      scene.add(mesh);
      return [{ mesh, fleet, local: child.matrix.clone() }];
    });
  });
  const districtFleet = cars.filter(car => car.district);
  const districtPaint = new T.MeshStandardMaterial({ color: '#ffffff', roughness: .47, metalness: .28 });
  const districtGlass = new T.MeshStandardMaterial({ color: '#29394e', roughness: .40, metalness: .43 });
  const districtHeadlights = new T.MeshBasicMaterial({ color: '#ffe5b6' });
  const districtTaillights = new T.MeshBasicMaterial({ color: '#b8464b' });
  const distantShells = [
    [new T.SphereGeometry(1, 14, 8).scale(.98,.35,2.41).translate(0,.50,0), districtPaint],
    [new T.SphereGeometry(1, 12, 7).scale(.75,.35,1.55).translate(0,.875,.05), districtGlass],
    [new T.BoxGeometry(1.24,.10,.09).translate(0,.48,2.14), districtHeadlights],
    [new T.BoxGeometry(1.24,.09,.09).translate(0,.48,-2.14), districtTaillights],
  ] as const;
  for (const [geometry, material] of distantShells) {
    const mesh = new T.InstancedMesh(geometry, material, districtFleet.length);
    mesh.frustumCulled = false;
    if (material === districtPaint) districtFleet.forEach((entry, i) => mesh.setColorAt(i, entry.color));
    scene.add(mesh);
    shells.push({ mesh, fleet: districtFleet, local: new T.Matrix4() });
  }
  const { tires, rims } = makeWheelParts((cars.length - districtFleet.length) * 4, daylight);
  scene.add(tires, rims);
  const rim = new T.Object3D();
  const tireMatrix = new T.Matrix4();
  const trafficControl = controlTraffic(cars);
  function moveTraffic(dt: number) {
    trafficControl.advance(dt);
    let index = 0;
    for (const [carIndex, vehicle] of cars.entries()) {
      vehicle.group.updateMatrix();
      if (vehicle.district) continue;
      for (const wheel of vehicle.wheels) {
        rim.position.copy(wheel);
        const side = Math.sign(wheel.x);
        rim.rotation.set(side * trafficControl.mileage(carIndex) / .32, side < 0 ? Math.PI : 0, 0, 'YXZ');
        rim.updateMatrix();
        tireMatrix.multiplyMatrices(vehicle.group.matrix, rim.matrix);
        tires.setMatrixAt(index, tireMatrix);
        rims.setMatrixAt(index, tireMatrix);
        index++;
      }
    }
    for (const shell of shells) {
      for (const [i, vehicle] of shell.fleet.entries()) {
        tireMatrix.multiplyMatrices(vehicle.group.matrix, shell.local);
        shell.mesh.setMatrixAt(i, tireMatrix);
      }
      shell.mesh.instanceMatrix.needsUpdate = true;
    }
    tires.instanceMatrix.needsUpdate = rims.instanceMatrix.needsUpdate = true;
  }
  moveTraffic(0);
  const signsGeometry = mergeGeometries(signPieces);
  if (signsGeometry) {
    const texture = new T.CanvasTexture(signCanvas);
    texture.colorSpace = T.SRGBColorSpace;
    texture.minFilter = T.LinearFilter;
    texture.generateMipmaps = false;
    city.add(new T.Mesh(signsGeometry, new T.MeshStandardMaterial({ map: texture, roughness: .9 })));
  }
  signPieces.forEach(piece => piece.dispose());
  for (const { geometry, material, matrices } of batches.values()) {
    const mesh = new T.InstancedMesh(geometry, material, matrices.length);
    matrices.forEach((matrix, i) => mesh.setMatrixAt(i, matrix));
    mesh.castShadow = material !== mat('cyberpunk'); mesh.receiveShadow = true; mesh.computeBoundingSphere(); city.add(mesh);
  }

  const wardrobe = createWardrobe();
  function pedestrian(p: { position: number[]; coat: string; skin: string; hair: string; trousers?: string }, lead = false) {
    const group = new T.Group();
    group.position.set(...p.position as [number, number, number]);
    scene.add(group);
    const body = new T.Group();
    group.add(body);
    const shadow = groundShadow(.36, .24, .3);
    shadow.position.y = .013;
    group.add(shadow);
    const head = new T.Group();
    head.position.y = 1.43;
    body.add(head);
    const forearms: T.Group[] = [];
    const eyes: T.Group[] = [];
    const arms: T.Group[] = [];
    const legs: T.Group[] = [];
    // Garment tags are separate from the baked facial colors.
    const coat = new T.Color(p.coat), skin = new T.Color(p.skin), hair = new T.Color(p.hair);
    const trousers = new T.Color(p.trousers ?? '#353b3c');
    const lightDirection = new T.Vector3(-.55, .76, .38).normalize();
    const add = (geometry: T.BufferGeometry, pigment: T.Color, x: number, y: number, z: number, parent = body, finish = 1) => {
      const normals = geometry.getAttribute('normal');
      const localPositions = geometry.getAttribute('position');
      const colors = [], cloth = [];
      const garment = pigment === coat ? 1 : pigment === trousers ? 2 : 0;
      for (let i = 0; i < normals.count; i++) {
        const light = lightDirection.x * normals.getX(i) + lightDirection.y * normals.getY(i) + lightDirection.z * normals.getZ(i);
        const crease = 1 - .07 * Math.sin(localPositions.getY(i) * 66 + localPositions.getX(i) * 19) ** 6;
        const shade = (.52 + .57 * Math.max(0, light) + .16 * Math.max(0, normals.getY(i))) * crease * finish;
        colors.push(shade * pigment.r, shade * pigment.g, shade * pigment.b);
        cloth.push(garment, shade);
      }
      geometry.setAttribute('color', new T.Float32BufferAttribute(colors, 3));
      geometry.setAttribute('garment', new T.Float32BufferAttribute(cloth, 2));
      const mesh = new T.Mesh(geometry, wardrobe.anatomy);
      mesh.position.set(x, y, z);
      parent.add(mesh);
      return mesh;
    };
    function joint(parent: T.Group, x: number, y: number) {
      const pivot = new T.Group();
      pivot.position.set(x, y, 0);
      parent.add(pivot);
      return pivot;
    }
    const eyeWhite = new T.Color('#a49b8f');
    for (const side of [-1, 1]) {
      const leg = joint(body, side * .100, .80);
      legs.push(leg);
      add(new T.CylinderGeometry(.088, .069, .37, 16, 4), trousers, 0, -.188, 0, leg);
      add(new T.CylinderGeometry(.073, .063, .36, 14, 4), trousers, 0, -.54, -.007, leg);
      const shoe = add(new RoundedBoxGeometry(.145, .112, .255, 3, .037), hair, 0, -.739, .055, leg);
      shoe.rotation.y = side * .072;
      add(new RoundedBoxGeometry(.153, .026, .263, 2, .011), hair, 0, -.783, .055, leg, .56);
      const arm = joint(body, side * .185, 1.31);
      arm.rotation.z = side * .16;
      arms.push(arm);
      const sleeve = lead ? joint(arm,0,-.245) : arm;
      const cuff = lead ? .245 : 0;
      if (lead) {
        forearms.push(sleeve);
        add(new T.CapsuleGeometry(.065,.17,5,14),coat,0,-.14,0,arm);
        add(new T.CapsuleGeometry(.058,.15,5,14),coat,0,-.091,0,sleeve);
      } else {
        add(new T.CapsuleGeometry(.067,.36,5,14),coat,0,-.225,0,arm);
      }
      add(new T.CylinderGeometry(.061,.051,.085,12),coat,0,-.448+cuff,.016,sleeve);
      add(new T.CylinderGeometry(.060,.058,.017,12),coat,0,-.463+cuff,.016,sleeve,.64);
      add(new T.SphereGeometry(.042,13,10).scale(.85,1.4,.72),skin,0,-.519+cuff,.019,sleeve);
      add(new T.SphereGeometry(.023,9,7).scale(.73,1.45,.72),skin,-side*.026,-.509+cuff,.047,sleeve);
      if (lead) batchRigPart(sleeve);
      batchRigPart(leg);
      batchRigPart(arm);
    }
    const jacket = new T.LatheGeometry([
      [.02, .798], [.148, .813], [.174, .839], [.171, .91], [.159, 1.04],
      [.187, 1.22], [.203, 1.285], [.164, 1.34], [.086, 1.393], [.02, 1.399],
    ].map(([radius, y]) => new T.Vector2(radius, y)), 28);
    add(jacket.scale(1, 1, .62), coat, 0, 0, 0);
    add(new T.CylinderGeometry(.067, .078, .085, 16), coat, 0, 1.38, 0);
    add(new T.CylinderGeometry(.058, .066, .12, 14), skin, 0, 1.428, .009);
    add(new T.BoxGeometry(.011, .362, .011, 1, 8), hair, 0, 1.056, .112);
    for (const side of [-1, 1]) {
      const pocket = add(new T.BoxGeometry(.101, .012, .014, 4), hair, side * .094, .981, .092);
      pocket.rotation.z = -side * .34;
      add(new T.SphereGeometry(.031, 12, 9).scale(.61, 1, .64), skin, side * .114, .147, -.004, head);
      add(new T.SphereGeometry(.014, 8, 6).scale(.72, 1, .55), skin, side * .122, .145, .009, head, .76);
      const eye = lead ? new T.Group() : head;
      if (lead) {
        eye.position.set(side*.043,.192,.131);
        head.add(eye);
        eyes.push(eye);
      }
      add(new T.SphereGeometry(.019, 12, 6).scale(1, .33, .38), eyeWhite, lead ? 0 : side*.043, lead ? 0 : .192, lead ? 0 : .131, eye);
      add(new T.SphereGeometry(.0067, 8, 6).scale(1, 1, .45), hair, lead ? 0 : side*.043, lead ? .001 : .193, lead ? .009 : .138, eye);
      const brow = add(new T.CapsuleGeometry(.0038, .026, 2, 6), hair, side * .045, .209, .133, head);
      brow.rotation.z = Math.PI/2 + side*.14;
      const lapel = add(new T.BoxGeometry(.032, .139, .011), coat, side*.066, 1.305, .093, body, .72);
      lapel.rotation.z = side*.40;
    }
    add(new T.SphereGeometry(.134, lead ? 36 : 24, lead ? 28 : 18).scale(p.coat === '#d0c4af' ? .86 : .82, p.coat === '#344960' ? 1.14 : 1.19, .94), skin, 0, .180, .015, head);
    const sweep = p.coat === '#344960' ? .55 : p.coat === '#d0c4af' ? .63 : .61;
    const cap = add(new T.SphereGeometry(.133, lead ? 40 : 22, lead ? 22 : 13, 0, Math.PI * 2, 0, Math.PI * sweep).scale(.89,.96,1.03),hair,0,.237,-.010,head);
    cap.rotation.x = p.coat === '#344960' ? -.10 : -.22;
    if (p.coat === '#d0c4af') cap.rotation.z = -.12;
    add(new T.SphereGeometry(.026, 13, 10).scale(.67, 1.13, .78), skin, 0, .170, .132, head);
    add(new T.SphereGeometry(.026, 12, 6).scale(1, .19, .42), skin, 0, .122, .132, head, .63);
    const pigments = [coat, skin, hair, trousers];
    batchRigPart(head);
    batchRigPart(body);
    const outfits = wardrobe.attach(body);
    return { group, body, head, eyes, forearms, arms, legs, shadow, outfits, colors: pigments.map(pigment => pigment.getHexString()) };
  }

  const selectablePaths = [
    { x: -4.1, z: 0, pause: 2.5, phase: 1.7 },
    { x: 0, z: -3.25, pause: 2.7, phase: .8 },
    // Stop short of the lamp at the south curb.
    { x: -.24, z: 3.05, pause: 3, phase: .2 },
  ];
  const people = PEOPLE.map((p, index) => {
    const model = pedestrian(p, true);
    const { group, body, arms, legs } = model;
    const restHeading = Math.atan2(p.direction[0], p.direction[2]);
    group.name = `Person ${p.letter}`;
    group.rotation.y = restHeading;
    const move = pedestrianMotion(body, arms, legs, group, { ...selectablePaths[index], speed: .64, restHeading },spacing);
    move(0);
    const ring = new T.Mesh(new T.RingGeometry(.48, .53, 48), new T.MeshBasicMaterial({ color: p.color, side: T.DoubleSide, transparent: true, opacity: .85 })); ring.rotation.x = -Math.PI / 2; ring.position.y = .022; group.add(ring);
    const hit = new T.Mesh(new T.CapsuleGeometry(.4, 1.05, 3, 8), new T.MeshBasicMaterial({ visible: false })); hit.position.y = 1; hit.userData.person = p.id; group.add(hit);
    const faceFocus = new T.Object3D();
    faceFocus.position.set(0,.104,.025);
    model.head.add(faceFocus);
    return { ...model, hit, ring, person: p, move, faceFocus };
  });
  const sidewalkRoutes = [
    { x: -26, z: -7.48, dx: 15, dz: 0, coat: '#8d5357' },
    { x: -28, z: 5.72, dx: 12, dz: 0, coat: '#c8b698' },
    { x: 28, z: 5.72, dx: -13, dz: 0, coat: '#475a72' },
    { x: 15, z: -5.72, dx: 12, dz: 0, coat: '#ac8262' },
    { x: -5.43, z: -10, dx: 0, dz: -16, coat: '#596c54' },
    { x: 5.46, z: 11, dx: 0, dz: 14, coat: '#b68c65' },
    { x: -6.20, z: 26, dx: 0, dz: -13, coat: '#5b596d' },
    { x: 6.16, z: -26, dx: 0, dz: 12, coat: '#b4aab0' },
    { x: -15, z: -6.9, dx: -11, dz: 0, coat: '#c3a158' },
    { x: 26, z: -7.1, dx: -12, dz: 0, coat: '#51878a' },
    { x: 10.6, z: 7.0, dx: 0, dz: 0, coat: '#9b7068' },
    { x: 19.6, z: 6.8, dx: 8, dz: 0, coat: '#71616e' },
    { x: -6.18, z: -24, dx: 0, dz: 12, coat: '#82939a' },
    { x: 5.73, z: -10, dx: 0, dz: -12.9, coat: '#593f39' },
    { x: -5.55, z: 13, dx: 0, dz: 11, coat: '#a38a58' },
    { x: 6.19, z: 23.8, dx: 0, dz: 0, coat: '#576e58' },
    { x: -8.3, z: -7.2, dx: -8, dz: 0, coat: '#ccb78e' },
    { x: 12.5, z: -6.7, dx: 9, dz: 0, coat: '#537b89' },
    { x: 6.05, z: -20.5, dx: 0, dz: 7.8, coat: '#9c785e' },
    { x: -5.87, z: -17.2, dx: 0, dz: 6.1, coat: '#8f6272' },
    { x: -13.1, z: 7.3, dx: -9, dz: 0, coat: '#7d8d65' },
    { x: 15.3, z: 7.1, dx: 5.7, dz: 0, coat: '#626f91' },
    { x: -5.9, z: 16.5, dx: 0, dz: 8.2, coat: '#8e7358' },
    { x: 6.05, z: 15.7, dx: 0, dz: 7.9, coat: '#567b78' },
  ];
  const walkers = sidewalkRoutes.map((route, index) => {
    const model = pedestrian({
      position: [route.x, .24, route.z],
      coat: route.coat,
      skin: ['#aa785a', '#784d3f', '#c79278', '#986955'][index % 4],
      hair: ['#302827', '#222023', '#514138'][index % 3],
      trousers: ['#353b3c','#343148','#54483f','#393b53'][index % 4],
    });
    model.group.name = `Pedestrian ${index + 1}`;
    const stationary = route.dx === 0 && route.dz === 0;
    model.group.rotation.y = stationary ? (index % 2 ? -.45 : .55) : Math.atan2(route.dx, route.dz);
    model.body.scale.setScalar(.87 + .19 * ((index * 7) % 11) / 10);
    const initialHeading = model.group.rotation.y;
    const move = stationary ? Object.assign(() => {}, { reset() {
      model.group.position.set(route.x, .24, route.z);
      model.group.rotation.y = initialHeading;
    } }) : pedestrianMotion(model.body, model.arms, model.legs, model.group, {
      x: route.dx, z: route.dz, pause: .8 + (index % 3) * .69, speed: .72 + .13 * (index % 4), phase: index * 1.38 + 2,
    },spacing);
    move(0);
    return { ...model, move, stationary };
  });
  const actors = [...people, ...walkers];
  for (const actor of actors) spacing.add(actor.group.position,actor.body.scale.x);
  const residents = addResidentModels(scene, [
    ...walkers.map(walker=>({
      position: walker.group.position,
      get yaw() { return walker.group.rotation.y; },
      get size() { return walker.body.scale.x; },
      get lean() { return walker.body.rotation.x; },
      look: walker.head.rotation,
      coat: new T.Color('#'+walker.colors[0]),
    })),
    ...districtCrowd.residents,
  ]);
  // At skyline distance, instance the small silhouettes and keep the same actor transforms.
  const remoteMaterial = new T.MeshBasicMaterial({ fog: false, toneMapped: false });
  const remoteParts = [
    { geometry: new T.CapsuleGeometry(.14,.32,2,7), y: 1.12, scale: [.99,1,.78], color: 0, leg: null },
    { geometry: new T.SphereGeometry(.112,8,6), y: 1.61, scale: [.84,1.16,.90], color: 1, leg: null },
    { geometry: new T.CapsuleGeometry(.067,.58,2,6), y: .428, scale: [1,1,1], color: 3, leg: 0 },
    { geometry: new T.CapsuleGeometry(.067,.58,2,6), y: .428, scale: [1,1,1], color: 3, leg: 1 },
  ].map(part => {
    const mesh = new T.InstancedMesh(part.geometry, remoteMaterial, actors.length);
    mesh.frustumCulled = false;
    actors.forEach((actor,i) => mesh.setColorAt(i,new T.Color('#'+actor.colors[part.color])));
    scene.add(mesh);
    return { ...part, mesh };
  });
  const farTransform = new T.Object3D();
  const actorTransform = new T.Matrix4();
  let nearPeople = true;
  const hiddenActor = new T.Matrix4().makeScale(0, 0, 0);
  const closeViews = people.map(person=>person.group.position);
  function detailCrowd(camera: T.Camera, split: 'faces' | 'harbor' | null = null, dt = 0, reduced = false) {
    residents.update(camera, split ? closeViews : [], dt, reduced);
    districtCrowd.draw(index=>residents.shows(walkers.length+index));
    nearPeople = camera.position.lengthSq() < (nearPeople ? 113 : 103)**2;
    // Split cameras are at the waterfront even when the main camera is still high above it.
    const nearLeads = nearPeople || split !== null;
    const nearWalkers = nearPeople && split !== 'faces';
    for (const person of people) person.body.visible = person.shadow.visible = nearLeads;
    for (const [index,walker] of walkers.entries()) {
      const detailed = residents.shows(index);
      walker.shadow.visible = nearWalkers || detailed;
      walker.body.visible = nearWalkers && !detailed;
    }
    for (const part of remoteParts) part.mesh.visible = !nearLeads || !nearWalkers;
    if (nearLeads && nearWalkers) return;
    actors.forEach((actor,i) => {
      if (i < people.length ? nearLeads : nearWalkers || residents.shows(i-people.length)) {
        for (const part of remoteParts) part.mesh.setMatrixAt(i,hiddenActor);
        return;
      }
      actor.group.updateMatrix();
      actor.body.updateMatrix();
      actorTransform.multiplyMatrices(actor.group.matrix,actor.body.matrix);
      for (const part of remoteParts) {
        const leg = part.leg === null ? 0 : actor.legs[part.leg].rotation.x;
        const x = part.leg === null ? 0 : part.leg === 0 ? -.087 : .087;
        farTransform.position.set(x,part.y,leg * -.29);
        farTransform.scale.set(...part.scale as [number,number,number]);
        farTransform.rotation.set(leg,0,0);
        farTransform.updateMatrix();
        tireMatrix.multiplyMatrices(actorTransform,farTransform.matrix);
        part.mesh.setMatrixAt(i,tireMatrix);
      }
    });
    for (const part of remoteParts) part.mesh.instanceMatrix.needsUpdate = true;
  }
  for (const part of remoteParts) part.mesh.visible = false;
  const crowd = createCrowdReaction(actors,spacing,canWalkHere);
  const reactions = leadReactions(people);
  const heroModels = loadLeadModels(people);
  function animateLeads(dt: number,reduced: boolean) {
    heroModels.update(dt,reduced,reactions.expressions());
  }
  const guided = new Set<Mode>();
  let crossingPerson: T.Vector3 | undefined;
  let reserveCrosswalk = false;
  const nextStep = new T.Vector3();
  const crossingCandidate = new T.Vector3();
  const gestureUntil = new Map<Mode, number>();
  function gesture(mode: Mode, time: number) {
    if (mode !== 'physical') gestureUntil.set(mode, time + 1.1);
  }
  const shoreMarks = { rainforest: -12.2, cyberpunk: .65, french: 14.5 };
  const sidewalkLanes = { rainforest: -5.20, cyberpunk: 5.17, french: 5.38 };
  const assemblyZ = { rainforest: 42.5, cyberpunk: 42.0, french: 44.25 };
  const coastLegs = new Map<Mode, number>();
  const walkPaths = new Map<Mode, {leg:number; path:T.Vector3[]; check:number}>();
  function walkToCoast(mode: Mode, dt: number, pace: number, elapsed: number, reduced: boolean, waitAtAssembly = false) {
    if (mode === 'physical') return true;
    const p = people.find(entry => entry.person.id === mode);
    if (!p) return true;
    const body = p.group.position;
    const mark = shoreMarks[mode];
    const sidewalk = sidewalkLanes[mode];
    const corner = Math.min(bankAt(sidewalk),bankAt(mark))-5.4;
    const end = bankAt(mark)-3.15;
    const leg = coastLegs.get(mode) ?? (Math.abs(body.x-sidewalk) > 1.10 ? 0 : 1);
    coastLegs.set(mode,leg);
    guided.add(mode);
    if (waitAtAssembly && leg >= 2) return false;
    const step = dt*pace;
    // Keep aiming down the sidewalk after a sidestep so the next step doesn't undo the pass.
    const crossingZ = leg === 0 ? body.z : leg === 1 ? assemblyZ[mode] : leg === 4 ? end : corner;
    nextStep.set(leg < 3 ? sidewalk : mark,.245,crossingZ);
    if (mode === 'cyberpunk') reserveCrosswalk = body.z > -7.3 && body.z < 5.18;
    const holdingAtCurb = mode === 'cyberpunk' && reserveCrosswalk && body.z < -4.85 && !trafficControl.crosswalkClear();
    const crossing = Math.abs(body.z) < 4.65;
    if (crossing) crossingPerson = body;
    else if (crossingPerson === body) crossingPerson = undefined;
    const beforeX = body.x, beforeZ = body.z;
    const laneAllows = (x:number,z:number) => {
      const across=x*Math.sign(sidewalk);
      return canWalkHere(x,z) && (leg>=3 || (across>4.94 && across<7.28)
        || leg===0 && Math.abs(x-sidewalk)<=Math.abs(beforeX-sidewalk)+.07);
    };
    const staticAllows = (x:number,z:number)=>laneAllows(x,z) && streetObstacles.clear(x,z,.352);
    let route=walkPaths.get(mode);
    if(!route || route.leg!==leg) {
      route={leg,path:findSidewalkPath(body,nextStep,staticAllows),check:.25};
      walkPaths.set(mode,route);
    }
    route.check-=dt;
    if(route.check<=0) {
      if(!route.path.length || !sidewalkSegmentClear(body,route.path[0],staticAllows)) {
        route.path=findSidewalkPath(body,nextStep,staticAllows);
      }
      route.check=.26;
    }
    while(route.path.length>1 && Math.hypot(body.x-route.path[0].x,body.z-route.path[0].z)<.17) route.path.shift();
    const destination=route.path[0] ?? nextStep;
    const moved=spacing.advance(body,destination,step,(x,z)=>
      laneAllows(x,z) && (!holdingAtCurb || z < -4.85)
        && (Math.abs(z)>=5.1 || trafficControl.clearFor(crossingCandidate.set(x,.245,z))));
    if (moved > .0001) {
      const angle = Math.atan2(body.x-beforeX,body.z-beforeZ);
      const turn = Math.atan2(Math.sin(angle-p.group.rotation.y),Math.cos(angle-p.group.rotation.y));
      p.group.rotation.y += turn * (1-Math.exp(-dt*9));
    }
    body.y = nextStep.y;
    const stride = reduced || step === 0 ? 0 : Math.sin(elapsed*pace*5.7)*Math.min(1,moved/step);
    p.legs[0].rotation.x = stride*.49; p.legs[1].rotation.x = -stride*.49;
    p.arms[0].rotation.x = -stride*.26;
    const remaining = (gestureUntil.get(mode) ?? 0)-elapsed;
    p.arms[1].rotation.x = remaining > 0 ? -1.02*Math.sin(Math.PI*remaining/1.1) : stride*.26;
    const reached = Math.hypot(body.x-nextStep.x,body.z-nextStep.z) < .046;
    if (!reached) return false;
    if (leg < 4) {
      coastLegs.set(mode,leg+1);
      return false;
    }
    p.group.rotation.y = 0;
    return true;
  }

  function animateStreet(dt: number, selected: Mode, elapsed: number, storyTime: number | null, reduced: boolean, fireworks: number, selectedHeading?: number) {
    districtCrowd.update(dt, storyTime, reduced);
    trafficControl.protect(storyTime === null ? crossingPerson : undefined, storyTime === null && reserveCrosswalk ? 6.16 : undefined);
    if (storyTime !== null) {
      moveTraffic(dt * (1 - T.MathUtils.smoothstep(storyTime, .68, 3.2)));
      crowd.update(Math.max(0, storyTime-CROWD_REACT), reduced, dt);
      reactions.update(storyTime, reduced);
      return;
    }
    moveTraffic(dt);
    for (const [i, person] of people.entries()) {
      const id = person.person.id;
      if (!guided.has(id)) {
        const heading = id === selected ? selectedHeading : undefined;
        person.move(dt, id === selected, heading);
        if (reduced && heading !== undefined) person.group.rotation.y = heading;
      }
      else {
        for (const part of [...person.arms, ...person.legs]) part.rotation.x *= Math.exp(-dt*5);
      }
      const browse = (elapsed + i*4.3) % 11;
      const action = gestureUntil.get(id) ?? 0;
      const hand = elapsed < action
        ? Math.sin(Math.PI * T.MathUtils.clamp((action-elapsed)/1.1,0,1))
        : !reduced && id !== selected && browse > 7.6 ? Math.sin(Math.PI * (browse-7.6)/3.4)*.74 : 0;
      if (hand > 0) person.arms[1].rotation.x = -hand*1.16;
      person.arms[1].rotation.z = .16 + hand*.20;
      person.head.rotation.x = T.MathUtils.lerp(person.head.rotation.x, -.34 * fireworks * (1 - i*.13), 1 - Math.exp(-dt*3.1));
    }
    for (const [i, walker] of walkers.entries()) {
      walker.move(dt);
      if (i % 3 !== 2) {
        const lookUp = fireworks * (.10 + (i % 5)*.06);
        walker.head.rotation.x = T.MathUtils.lerp(walker.head.rotation.x, -lookUp, 1 - Math.exp(-dt*(2.7+(i%5)*.3)));
      }
      if (walker.stationary) {
        walker.head.rotation.y = Math.sin(elapsed*.75 + i)*.32;
        walker.arms[1].rotation.x = -.46 * Math.max(0,Math.sin(elapsed*1.45 + i))**5;
      }
    }
  }
  function resetStreet() {
    reactions.update(-1,false);
    guided.clear();
    coastLegs.clear();
    walkPaths.clear();
    gestureUntil.clear();
    crossingPerson = undefined;
    reserveCrosswalk = false;
    trafficControl.reset();
    districtCrowd.reset();
    moveTraffic(0);
    for (const actor of actors) {
      actor.body.rotation.x = 0;
      actor.body.position.y = 0;
      actor.head.rotation.set(0,0,0);
      actor.arms.forEach((part, i) => part.rotation.set(0,0,i === 0 ? -.16 : .16));
      actor.legs.forEach(part => part.rotation.set(0,0,0));
      actor.move.reset();
    }
    spacing.spreadAtStart(canWalkHere);
  }
  const canopy = buildRainforestCanopy(scene, random, treeGeometry, leafMap,streetObstacles.circle);
  mat('cyberpunk').emissiveIntensity = 2.5;
  const outages = { posters: 1, streets: 1, windows: 1, tower: 1 };
  const baseReflections = new Map(Array.from(materials.values(), material => [material, material.envMapIntensity]));
  function update(mix: PerceptionMix, elapsed: number, selected: Mode = 'physical', failure = 0, flash = 0, towerPulse = 1) {
    feederTime.value = failure;
    lampPulse.value = 1 - flash * 2.5;
    const headlights = gridPower(failure, 2.25);
    for (const template of templates.values()) template.light(headlights);
    districtHeadlights.color.setRGB(.065 + headlights*.94, .065 + headlights*.78, .068 + headlights*.51);
    districtTaillights.color.setRGB(.055 + headlights*.62, .028 + headlights*.039, .035 + headlights*.063);
    outages.posters = gridPower(failure, .52);
    outages.streets = gridPower(failure, .78);
    outages.windows = gridPower(failure, 1.18);
    outages.tower = gridPower(failure);
    waterfront.update(mix, elapsed);
    skyline.update(mix, outages.tower * lampPulse.value * towerPulse);
    for (const [i, poster] of posters.entries()) {
      const light = gridPower(failure, .52 + i*.042);
      poster.emissiveIntensity = .52 * light * lampPulse.value;
      poster.color.setScalar(.073 + .927 * light);
    }
    streetLightPools.visible = failure < 2.05;
    signalBulbs.forEach((material, i) => {
      material.emissiveIntensity = (i === 2 ? 1.3 : .12) * outages.streets * lampPulse.value;
      material.color.copy(material.emissive).multiplyScalar(.14 + .86 * outages.streets);
    });
    // Apply perception to the existing materials and layers while the story controls which lights still work.
    const artificialReflection = .24 + .76 * gridPower(failure, .8);
    for (const [key, material] of materials) {
      if (material.envMap) material.envMapIntensity = baseReflections.get(material)! * artificialReflection;
      mix.color(material.color, targets, palette => palette[key]);
      if (key === 'cyberpunk') material.opacity = mix.weights.cyberpunk * .92;
      if (key === 'road') material.roughness = mix.value(.91, .58, .34, .86);
      if (key === 'stainless') {
        material.metalness = mix.value(.79, .57, .62, .17);
        material.roughness = mix.value(.30, .45, .28, .68);
      }
      if (key === 'darkSteel') {
        material.metalness = mix.value(.58, .36, .46, .11);
        material.roughness = mix.value(.43, .54, .39, .73);
      }
      if (key === 'interior' || key === 'glass' || key === 'cyberpunk') {
        mix.color(material.emissive, targets, palette => palette[key]);
      }
      if (key === 'interior') material.emissiveIntensity = outages.windows * lampPulse.value * mix.value(1.48, .95, 1.69, 1.05);
      if (key === 'glass') material.emissiveIntensity = outages.windows * mix.value(.035, .01, .45, .02);
      if (key === 'light') {
        material.emissive.copy(material.color);
        material.emissiveIntensity = 2.65 * outages.streets * lampPulse.value;
        material.color.multiplyScalar(.15 + .85 * outages.streets);
      }
    }
    mix.color(sidewalkTrees.leaves.color, treeTint, color => color);
    canopy.update(mix.weights.rainforest);
    layers.update(mix, elapsed);
    wardrobe.set(mix);
    districtCrowd.setPerception(mix);
    residents.setPerception(mix);
    heroModels.style(mix,selected);
    for (const person of people) wardrobe.show(person.outfits,mix,heroModels.has(person.person.id) || person.person.id===selected);
    for (const walker of walkers) wardrobe.show(walker.outfits,mix,false);
  }
  return {
    city, skyline: skyline.group, summit: skyline.summit, plan, people, traffic, walkers, waterfront, districtStreets, districtCrowd,
    update, animateStreet, detailCrowd, resetStreet, beginOutage: crowd.begin, overlayState: layers.state, loadPerception: layers.load,
    powerState: () => ({ ...outages }), crowdState: crowd.state,
    trafficOverlaps: trafficControl.overlaps,
    streetObstacles, prepareStreet:()=>spacing.spreadAtStart(canWalkHere),
    countdownReady:()=>people.every(person=>(coastLegs.get(person.person.id) ?? 0)>=2),
    obstacleOverlaps: spacing.obstacleOverlaps, pedestrianOverlaps: spacing.overlaps, gesture, walkToCoast, leadReactionState: reactions.state, animateLeads,
    loadLeads: heroModels.load, leadModels: heroModels.status, disposeLeads: heroModels.dispose,
    loadResidents: residents.load, residentModels: residents.status, disposeResidents: residents.dispose,
    wardrobeState: () => actors.map(actor => actor.outfits.map(outfit => outfit.visible)),
  };
}

function buildRainforestCanopy(scene: T.Scene, random: () => number, geometry: ReturnType<typeof makeTreeGeometry>, leafMap: T.Texture, blockTree: (x:number,z:number,radius:number)=>void) {
  const positions: TreeLocation[] = [];
  function plant(x: number, z: number) {
    const scale=1.65+random()*1.38;
    positions.push({x,y:.22,z,scale,rotation:random()*2*Math.PI});
    blockTree(x,z,.19*scale);
  }
  for (const side of [-1, 1]) {
    for (const z of [-37, -29, -23, -15, -10, 11, 17, 24, 32, 40]) {
      plant(side * (8.25 + random() * .64), z + random() * .70);
    }
    for (const x of [10, 16, 23, 29, 37, 43]) {
      plant(x * side, -8.3 - random() * .4);
      plant(x * side, 8.45 + random() * .6);
    }
  }
  const { trunks, crowns, leaves, bark } = addTreeInstances(scene, geometry, positions, leafMap, true);
  leaves.color.set('#afc5a1');
  leaves.opacity = bark.opacity = 0;
  trunks.visible = crowns.visible = false;
  return {
    update(weight: number) {
      leaves.opacity = bark.opacity = weight;
      trunks.visible = crowns.visible = weight > 0;
    },
  };
}
