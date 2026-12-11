import * as T from 'three';
import { insideStructureGrounds, SKYLINE_CENTER } from './skyline-structure';
import { bankAt } from './waterfront';

type LotDetail = (origin: Point, width: number, depth: number, height: number, heading: number) => void;
type BlockMaterial = 'cityStone' | 'cityConcrete' | 'cityBrick' | 'cityRoof' | 'metal';
type BlockBuilder = (size: [number, number, number], position: [number, number, number], material: BlockMaterial, heading?: number) => void;
type StreetFinish = 'pavement' | 'boulevard' | 'garden' | 'marking';
type Point = { x: number; z: number };

const RINGS = [78, 122, 179, 248, 331, 427, 542, 683];
const stretchX = 1.13;
const stretchZ = .88;
const fullTurn = Math.PI * 2;
const firstBearing = Math.atan2(-SKYLINE_CENTER.x / stretchX, (-29 - SKYLINE_CENTER.z) / stretchZ);
const SPOKES = [0, .43, .86, 1.46, 2.01, 2.56, 3.11, 3.65, 4.22, 4.73, 5.21, 5.77, fullTurn].map(angle => angle + firstBearing);

function polar(radius: number, angle: number): Point {
  return {
    x: SKYLINE_CENTER.x + Math.sin(angle) * radius * stretchX,
    z: SKYLINE_CENTER.z + Math.cos(angle) * radius * stretchZ,
  };
}

export interface DistrictStreet {
  x: number;
  z: number;
  dx: number;
  dz: number;
  length: number;
  width: number;
  spoke: number;
  belt: number;
}

function districtStreets() {
  const streets: DistrictStreet[] = [];
  for (const [spoke, angle] of SPOKES.slice(0, -1).entries()) {
    const root = polar(0, angle), sample = polar(1, angle);
    const reach = Math.hypot(sample.x - root.x, sample.z - root.z);
    const dx = (sample.x-root.x)/reach, dz = (sample.z-root.z)/reach;
    const width = spoke % 3 === 0 ? 13.4 : 8.1;
    function safe(radius: number) {
      const point = polar(radius, angle);
      const side = width/2 + 2.4;
      return shoreDistance({ x: point.x - dz*side, z: point.z + dx*side }) > 3 &&
        shoreDistance({ x: point.x + dz*side, z: point.z - dx*side }) > 3;
    }
    for (let belt = 0; belt < RINGS.length-1; belt++) {
      const from = RINGS[belt]+10;
      const to = RINGS[belt+1]-10;
      if (!safe(from)) break;
      let end = to;
      if (!safe(to)) {
        let low = from;
        for (let i = 0; i < 12; i++) {
          const test = (low+end)/2;
          if (safe(test)) low = test; else end = test;
        }
        end = low;
      }
      const length = (end-from)*reach;
      if (length < 13) continue;
      const center = polar((from+end)/2, angle);
      if (!isCoreStreet(center, 3)) streets.push({ ...center, dx, dz, width, length, spoke, belt });
      if (end < to) break;
    }
  }
  return streets;
}

function interpolate(a: Point, b: Point, fraction: number): Point {
  return { x: T.MathUtils.lerp(a.x, b.x, fraction), z: T.MathUtils.lerp(a.z, b.z, fraction) };
}

function shoreDistance(point: Point) {
  return Math.min(bankAt(point.x) - 1.5 - point.z, 616 - Math.abs(point.x), point.z + 771);
}

function clipAtShore(polygon: readonly Point[]) {
  const clipped: Point[] = [];
  let last = polygon[polygon.length - 1];
  let previousInside = shoreDistance(last) >= 0;
  for (const next of polygon) {
    const inside = shoreDistance(next) >= 0;
    if (inside !== previousInside) {
      let low = 0;
      let high = 1;
      for (let i = 0; i < 16; i++) {
        const mid = (low + high) / 2;
        if ((shoreDistance(interpolate(last, next, mid)) >= 0) === previousInside) low = mid;
        else high = mid;
      }
      clipped.push(interpolate(last, next, (low + high) / 2));
    }
    if (inside) clipped.push(next);
    last = next;
    previousInside = inside;
  }
  return clipped;
}

function angleFor(x: number, z: number) {
  return Math.atan2(-z, x);
}

function isCoreStreet(point: Point, margin = 0) {
  const width = 34 + margin;
  return Math.abs(point.x) < width && Math.abs(point.z) < 29 + margin;
}

export function addCityPlan(city: T.Group, materials: Record<StreetFinish, T.Material>, box: BlockBuilder, plant: (x: number, z: number, phase: number) => void, detail: LotDetail) {
  const vertices: Record<StreetFinish, number[]> = { pavement: [], boulevard: [], garden: [], marking: [] };
  const levels: Record<StreetFinish, number> = { pavement: .014, boulevard: .025, garden: .041, marking: .046 };
  let seed = 521;
  let lots = 0;

  function random() {
    seed = (Math.imul(1664525, seed) + 1013904223) >>> 0;
    return seed / 4294967296;
  }

  function face(quad: readonly Point[], finish: StreetFinish) {
    const points = clipAtShore(quad);
    if (points.length < 3) return;
    const triangles = vertices[finish];
    const y = levels[finish];
    const a = points[0];
    for (let i = 1; i < points.length - 1; i++) {
      const b = points[i];
      const c = points[i + 1];
      const normalY = (b.z - a.z) * (c.x - a.x) - (b.x - a.x) * (c.z - a.z);
      if (normalY >= 0) triangles.push(a.x, y, a.z, b.x, y, b.z, c.x, y, c.z);
      else triangles.push(a.x, y, a.z, c.x, y, c.z, b.x, y, b.z);
    }
  }

  function strip(inner: number, outer: number, from: number, to: number, finish: StreetFinish) {
    const steps = Math.max(1, Math.ceil((to - from) * outer / 7));
    for (let i = 0; i < steps; i++) {
      const a = T.MathUtils.lerp(from, to, i / steps);
      const b = T.MathUtils.lerp(from, to, (i + 1) / steps);
      const quad = [polar(inner, a), polar(outer, a), polar(outer, b), polar(inner, b)];
      if (quad.some(point => !isCoreStreet(point, 1))) face(quad, finish);
    }
  }

  function street(angle: number, inner: number, outer: number, width: number, finish: StreetFinish, offset = 0) {
    const origin = polar(0, angle);
    const along = polar(1, angle);
    const norm = Math.hypot(along.x - origin.x, along.z - origin.z);
    const side = { x: (along.z - origin.z) / norm, z: -(along.x - origin.x) / norm };
    const steps = Math.max(1, Math.ceil((outer - inner) / 8));
    for (let i = 0; i < steps; i++) {
      const a = polar(T.MathUtils.lerp(inner, outer, i / steps), angle);
      const b = polar(T.MathUtils.lerp(inner, outer, (i + 1) / steps), angle);
      const quad = [offset + width/2, offset - width/2].flatMap((d, index) => {
        const heads = index === 0 ? [a, b] : [b, a];
        return heads.map(point => ({ x: point.x + d*side.x, z: point.z + d*side.z }));
      });
      if (quad.some(point => !isCoreStreet(point, .15))) face(quad, finish);
    }
  }

  // The first ring is a civic forecourt at the towers. Larger rings tie the districts together.
  strip(0, RINGS[0] - 4.4, firstBearing, firstBearing + fullTurn, 'pavement');
  for (let index = 0; index < RINGS.length; index++) {
    const radius = RINGS[index];
    const lane = index === 0 ? 5.8 : index === 1 || index === 3 ? 5.1 : 3.35;
    strip(radius - lane - 1.1, radius + lane + 1.1, firstBearing, firstBearing + fullTurn, 'pavement');
    strip(radius - lane, radius + lane, firstBearing, firstBearing + fullTurn, 'boulevard');
  }

  for (let i = 0; i < SPOKES.length-1; i++) {
    const bearing = SPOKES[i];
    const next = SPOKES[i+1];
    const wide = i === 0 || i === 3 || i === 6 || i === 9;
    const width = wide ? 13.4 : 8.1;
    street(bearing, RINGS[0], RINGS[RINGS.length-1], width + 3.1, 'pavement');
    street(bearing, RINGS[0], RINGS[RINGS.length-1], width, 'boulevard');
    const gardenInset = 8.5 / RINGS[0];
    strip(RINGS[0]-10.2, RINGS[0]-7.4, bearing+gardenInset, next-gardenInset, 'garden');
    strip(RINGS[0]+8.0, RINGS[0]+10.0, bearing+gardenInset, next-gardenInset, 'garden');
    if (wide) {
      for (let radius = RINGS[0] + 14; radius < 336; radius += 8) {
        if (RINGS.some(ring => Math.abs(ring - radius) < 7)) continue;
        street(bearing,radius,radius+3,.15,'marking');
      }
    }
  }

  const solids: BlockMaterial[] = ['cityStone', 'cityConcrete', 'cityBrick', 'cityStone'];
  function building(point: Point, width: number, depth: number, heading: number, radius: number, district: number) {
    // The two waterfront walks extend from the central sidewalks through the shore district.
    const reach = Math.hypot(width, depth)/2;
    if (point.z + reach > 27 && point.z - reach < 63 && Math.abs(Math.abs(point.x)-6.08) < 1.22 + reach) return;
    const along = { x: Math.cos(heading), z: -Math.sin(heading) };
    const normal = { x: Math.sin(heading), z: Math.cos(heading) };
    for (const side of [-1, 1]) for (const end of [-1, 1]) {
      const x = point.x + side*(width/2+.3)*along.x + end*(depth/2+.3)*normal.x;
      const z = point.z + side*(width/2+.3)*along.z + end*(depth/2+.3)*normal.z;
      if (shoreDistance({x,z}) < 2.5 || isCoreStreet({x,z}) || insideStructureGrounds(x,z,2.3)) return;
    }
    const nearBank = bankAt(point.x) - point.z;
    const coastScale = nearBank < 22 ? .65 : 1;
    const density = .52 + .48 * Math.exp(-(((radius - 150) / 185) ** 2));
    const height = (3.7 + random()*3.4 + random()**2 * 17 * density * district)*coastScale;
    const roof = radius < 338;
    let type = solids[Math.floor(random()*solids.length)];
    if (district < .69 && random() < .38) type = 'cityConcrete';
    box([width,height,depth],[point.x,height/2+.065,point.z],type,heading);
    if (Math.abs(point.x) < 86 && point.z > -94 && height > 5.0) {
      detail(point,width,depth,height,heading);
    }
    if (roof) {
      box([width*.96,.14,depth*.95],[point.x,height+.13,point.z],'cityRoof',heading);
      if (height > 9 && random() > .31) {
        const hx=point.x+along.x*width*.21;
        const hz=point.z+along.z*width*.21;
        box([width*.25,.57,depth*.34],[hx,height+.44,hz],'metal',heading);
      }
    }
    lots++;
  }

  function frontage(start: Point, end: Point, radius: number, district: number, inset: number, fill: number) {
    const length = Math.hypot(end.x-start.x,end.z-start.z);
    const available = length-2*inset;
    if (available < 5.7) return;
    const houses = Math.max(1,Math.floor(available/8));
    const width = available/houses;
    const heading = angleFor(end.x-start.x,end.z-start.z);
    for (let i = 0; i < houses; i++) {
      if (random() > fill) continue;
      const center = interpolate(start,end,(inset+(i+.5)*width)/length);
      building(center,width*(.76+random()*.19),4.7+random()*2.1,heading,radius,district);
    }
  }

  for (let belt = 0; belt < RINGS.length-1; belt++) {
    const from = RINGS[belt];
    const to = RINGS[belt+1];
    const radius = (from+to)/2;
    for (let i = 0; i < SPOKES.length-1; i++) {
      const bearing = SPOKES[i];
      const next = SPOKES[i+1];
      const district = .66 + .34 * Math.sin(i*.91+belt*.53)**2;
      const arcLength = (next-bearing)*radius;
      const parcels = Math.max(1,Math.round(arcLength/40));
      const subBelts = to-from > 86 ? 3 : to-from > 50 ? 2 : 1;
      const skipPlot = (i===2 || i===10) && belt===1;
      if (skipPlot) {
        strip(from+6.5,to-6.5,bearing+10/from,next-10/from,'garden');
        const middle = (bearing+next)/2;
        street(middle,from+5.5,to-5.5,2.7,'marking');
        strip(radius-1.1,radius+1.1,bearing+10/from,next-10/from,'marking');
        for (const side of [-1,1]) for (const lane of [11,18,34,42]) {
          for (const angle of [.072,.133,.191]) {
            const point=polar(from+lane,middle+angle*side);
            if (shoreDistance(point)>5 && !isCoreStreet(point,2)) plant(point.x,point.z,lane+angle);
          }
        }
        continue;
      }

      for (let j = 1; j < parcels; j++) {
        const divider=T.MathUtils.lerp(bearing,next,j/parcels);
        street(divider,from,to,5.0,'boulevard');
      }

      for (let band = 0; band < subBelts; band++) {
        const lo=T.MathUtils.lerp(from,to,band/subBelts);
        const hi=T.MathUtils.lerp(from,to,(band+1)/subBelts);
        if (band > 0) strip(lo-2.35,lo+2.35,bearing,next,'boulevard');

        for (let j = 0; j < parcels; j++) {
          const a=T.MathUtils.lerp(bearing,next,j/parcels);
          const b=T.MathUtils.lerp(bearing,next,(j+1)/parcels);
          const leftGap=(j===0 ? 8.4 : 3.4)/radius;
          const rightGap=(j===parcels-1 ? 8.4 : 3.4)/radius;
          const inner=lo+(band===0 ? 6.1 : 3.7);
          const outer=hi-(band===subBelts-1 ? 6.1 : 3.7);
          strip(inner,outer,a+leftGap,b-rightGap,'pavement');

          const lowFront=inner+3.2;
          const highFront=outer-3.2;
          const leftFront=a+leftGap+3.15/radius;
          const rightFront=b-rightGap-3.15/radius;
          const innerGap = 1.75 + (j === 0 ? 2.3 : 0);
          frontage(polar(lowFront,leftFront),polar(lowFront,rightFront),radius,district,innerGap,.95);
          frontage(polar(highFront,leftFront),polar(highFront,rightFront),radius,district,2.55,.91);
          if (highFront-lowFront>14.5) {
            frontage(polar(lowFront,leftFront),polar(highFront,leftFront),radius,district,5.3,.84);
            frontage(polar(lowFront,rightFront),polar(highFront,rightFront),radius,district,5.3,.84);
          }
        }
      }
    }
  }

  for (const finish of Object.keys(vertices) as StreetFinish[]) {
    const geometry = new T.BufferGeometry();
    geometry.setAttribute('position', new T.Float32BufferAttribute(vertices[finish],3));
    geometry.computeVertexNormals();
    const mesh = new T.Mesh(geometry,materials[finish]);
    mesh.name = `City plan: ${finish}`;
    mesh.receiveShadow = true;
    city.add(mesh);
  }
  return { spokes: SPOKES.length-1, rings: RINGS.length, lots, districtStreets: districtStreets() };
}
