import * as T from 'three';

export type SteelTrim = 'stainless' | 'darkSteel' | 'curtain' | 'interior';
type V = [number, number, number];
type Box = (size: V, center: V, material: SteelTrim) => void;
type Surface = (geometry: T.BufferGeometry, material: SteelTrim) => void;

interface Building {
  x: number;
  z: number;
  width: number;
  depth: number;
  height: number;
  index: number;
}

function faceGeometry(positions: number[], indices: number[]) {
  const geometry = new T.BufferGeometry();
  geometry.setAttribute('position', new T.Float32BufferAttribute(positions, 3));
  geometry.setIndex(indices);
  geometry.computeVertexNormals();
  return geometry;
}

function addApron(positions: number[], indices: number[], point: (u: number, y: number, depth: number) => V,
  center: number, height: number, width: number, cellHeight: number, flare: number) {
  const count = 20;
  const profile = [
    { ratio: 1, depth: .23 + flare },
    { ratio: .90, depth: .51 + flare },
    { ratio: .76, depth: .29 + flare },
    { ratio: .65, depth: .065 },
  ];
  const start = positions.length / 3;
  for (let row = 0; row < profile.length; row++) {
    const { ratio, depth } = profile[row];
    for (let i = 0; i < count; i++) {
      const angle = i / count * Math.PI * 2;
      const x = Math.cos(angle);
      const y = Math.sin(angle);
      const diamond = (Math.sqrt(x*x+.013) + Math.sqrt(y*y+.013)) * .90;
      positions.push(...point(center + x / diamond * width * .5 * ratio, height + y / diamond * cellHeight * .5 * ratio,
        depth + .105 * (1 - Math.abs(y))));
      if (row === 0) continue;
      const a = start + (row - 1) * count + i;
      const b = start + (row - 1) * count + (i + 1) % count;
      indices.push(a, b, a + count, b, b + count, a + count);
    }
  }
}

// Each floor edge wraps the building and turns down at the rim, like folded sheet metal.
function foldedSlab(building: Building, height: number, reach: number, phase: number) {
  const positions: number[] = [];
  const indices: number[] = [];
  const rings = [
    { spread: -.14, height: -.15 },
    { spread: reach * .76, height: -.10 },
    { spread: reach, height: .055 },
    { spread: reach * .88, height: .11 },
    { spread: -.16, height: .19 },
  ];
  const steps = 48;
  for (let ring = 0; ring < rings.length; ring++) {
    for (let i = 0; i < steps; i++) {
      const angle = i / steps * Math.PI * 2;
      const x = Math.cos(angle);
      const z = Math.sin(angle);
      const wave = Math.sin(angle * 3 + phase) * .21 + Math.sin(angle * 2 - phase) * .07;
      const band = rings[ring];
      const radial = band.spread + wave * Math.max(0,band.spread);
      positions.push(
        building.x + Math.sign(x) * Math.abs(x) ** .30 * (building.width / 2 + Math.min(radial,.13)),
        height + band.height + wave * .62,
        building.z + Math.sign(z) * Math.abs(z) ** .27 * (building.depth / 2 + radial),
      );
      if (ring === 0) continue;
      const a = (ring - 1) * steps + i;
      const b = (ring - 1) * steps + (i + 1) % steps;
      indices.push(a, b, a + steps, b, b + steps, a + steps);
    }
  }
  return faceGeometry(positions, indices);
}

export function detailStreetBuilding(building: Building, box: Box, add: Surface) {
  const { x, z, width, depth, height, index } = building;
  const family = [0, 5, 9].includes(index) ? 'lattice'
    : [1, 3, 7, 8].includes(index) ? 'terrace'
      : 'pier';
  const base = 3.15;
  const top = height + .14;
  const floors = Math.max(3,Math.round((top-base)/2.47));
  const floor = (top-base)/floors;
  const facingStreet = z < 0 ? 1 : -1;
  const facingAvenue = x < 0 ? 1 : -1;

  for (const direction of ['front','side'] as const) for (const sign of [-1, 1]) {
    const front = direction === 'front';
    const span = front ? width : depth;
    const streetFacing = sign === (front ? facingStreet : facingAvenue);
    const point = (u: number, y: number, offset: number): V => front
      ? [x + u, y, z + sign * (depth / 2 + offset)]
      : [x + sign * (width / 2 + offset), y, z + u];
    const panel = (u: number, y: number, offset: number, w: number, h: number, d: number, material: SteelTrim) =>
      box(front ? [w,h,d] : [d,h,w], point(u,y,offset),material);

    // Glass sits towards the inside of the steel plane, so the ribs stay visible from the side.
    panel(0,(base+top)/2,.017,span-.08,top-base,.058,'curtain');
    const bays = Math.round(span / (family === 'pier' ? .68 : .57));
    for(let i=0;i<=bays;i++) {
      const u = (i / bays - .5) * (span-.19);
      const strong = family === 'pier' && (i === 0 || i === bays || i%4===0);
      const projection = strong ? .46 : family === 'lattice' ? .12 : .24;
      const lo = base + (strong && i%2===0 ? -.48 : 0);
      const hi = top + (strong ? .44 : .03);
      panel(u,(lo+hi)/2,projection*.47,strong ? .172 : .075,hi-lo,projection,'stainless');
      if(strong) {
        panel(u+(i%2===0 ? .12 : -.12), (base+top)/2, projection*.44,.079,top-base,projection*.95,'darkSteel');
      }
      if(streetFacing && i>0 && i<bays && (i+index)%5===0) {
        const tier = (i*3+index)%floors;
        panel(u+.13,base+(tier+.57)*floor,.066,.16,floor*.44,.032,'interior');
      }
    }

    for(let level=0;level<=floors;level++) {
      const y = base+floor*level;
      panel(0,y,.066,span-.08,.115,.16,'darkSteel');
      if(family==='pier') {
        const length = level%2===0 ? span-.085 : span*.65;
        panel(0,y+.046,level%2===0 ? .148 : .20,length,.102,level%2===0 ? .23 : .34,'stainless');
      }
    }
    if(family==='pier') {
      for(const end of [-1,1]) {
        panel(end*span*.432,base+1.27,.21,.22,3.15,.66,'darkSteel');
        panel(end*span*.365,top+.19,.19,.18,1.24,.49,'stainless');
      }
      if(streetFacing) {
        panel(0,top+.32,.255,span*.89,.56,.60,'stainless');
        panel(0,top+.07,.28,span*.73,.105,.64,'darkSteel');
      }
    }
    if(family==='lattice' && streetFacing) {
      const positions: number[] = [];
      const indices: number[] = [];
      const columns = Math.round(span/2.0);
      const cellW = (span-.08)/columns;
      const rows = floors*2+1;
      const cellH = (top-base)/((rows-1)/2+1);
      for(let row=0;row<rows;row++) {
        for(let col=0;col<columns;col++) {
          const u=(col + .5 + (row%2)*.5 - columns*.5)*cellW;
          if(Math.abs(u) + cellW*.49 > span/2+.02) continue;
          const mid=base+cellH*(.52+row*.5);
          addApron(positions,indices,point,u,mid,cellW*.997,cellH*.997,.06*Math.sin(row*.7+col*.95));
        }
      }
      add(faceGeometry(positions,indices),'stainless');
    }
  }
  if(family==='terrace') {
    for(let level=1;level<=floors;level++) {
      const y = base+floor*level;
      add(foldedSlab(building,y,.38+(level%2===0 ? .26 : .03),index+level*.69),'stainless');
      if (level % 2 === 1) {
        box([width*.41,.032,.071],[x+Math.sin(level+index)*width*.15,y-.13,z+facingStreet*(depth/2+.17)],'interior');
      }
    }
    add(foldedSlab(building,top+.46,.48,index+.85),'darkSteel');
  }
}

// Instance a lighter shell on nearby blocks. The city keeps its original footprint.
export function detailDistrictBuilding(
  origin: { x: number; z: number }, width: number, depth: number, height: number, heading: number,
  box: (size: V, center: V, material: SteelTrim, heading: number) => void,
) {
  const cos = Math.cos(heading), sin = Math.sin(heading);
  const point = (x: number, y: number, z: number): V => [origin.x + x*cos + z*sin,y,origin.z - x*sin + z*cos];
  const head = height+.20;
  const floors = Math.max(2,Math.floor(height/2.63));
  const deepCorners = Math.sin(origin.x*.12+origin.z*.09) > .13;
  for(const sign of [-1,1]) {
    for(let j=0;j<=Math.ceil(width/.87);j++) {
      const u = (j/Math.ceil(width/.87)-.5)*(width-.15);
      box([.068,height+.18,deepCorners && j%3===0 ? .39 : .29],point(u,height*.51,sign*(depth/2+.04)),'stainless',heading);
    }
    for(let j=0;j<=Math.ceil(depth/.95);j++) {
      const u = (j/Math.ceil(depth/.95)-.5)*(depth-.15);
      box([.28,height+.18,.067],point(sign*(width/2+.04),height*.51,u),'stainless',heading);
    }
  }
  detailRoof(width, depth, head, Math.floor(Math.abs(origin.x + origin.z)),
    (size, [x, y, z], material) => box(size, point(x, y, z), material, heading));
  for(let level=1;level<=floors;level++) {
    const y=head*(level/floors);
    const reach = level === floors ? .53 : deepCorners && level%2===0 ? .37 : .22;
    box([width+reach,.113,depth+reach],point(0,y,0),level===floors?'stainless':'darkSteel',heading);
  }
}

export function detailRoof(width: number, depth: number, level: number, variant: number, box: Box) {
  for (const side of [-1, 1]) {
    box([width, .32, .115], [0, level + .16, side * (depth / 2 - .05)], 'darkSteel');
    box([.115, .32, depth], [side * (width / 2 - .05), level + .16, 0], 'darkSteel');
    box([width + .035, .05, .17], [0, level + .34, side * (depth / 2 - .05)], 'stainless');
    box([.17, .05, depth - .20], [side * (width / 2 - .05), level + .34, 0], 'stainless');
  }
  const x = width * (variant % 2 === 0 ? -.23 : .21);
  const z = -depth * .18;
  box([1.45, .16, 1.76], [x, level + .08, z], 'darkSteel');
  box([1.24, .59, 1.59], [x, level + .43, z], 'stainless');
  box([1.04, .035, 1.39], [x, level + .74, z], 'darkSteel');
  for (let i = 0; i < 10; i++) {
    box([.99, .023, .039], [x, level + .768, z + (i - 4.5) * .134], 'stainless');
  }
  for (const side of [-1, 1]) {
    box([.030, .29, 1.17], [x + side * .625, level + .42, z], 'darkSteel');
    for (let i = 0; i < 6; i++) {
      box([.043, .024, 1.12], [x + side * .642, level + .31 + i * .045, z], 'stainless');
    }
  }
  if (variant % 3 === 1) {
    const hatch = depth * .29;
    box([1.32, .31, .89], [-x, level + .17, hatch], 'darkSteel');
    box([1.49, .085, 1.05], [-x, level + .34, hatch], 'stainless');
    box([.184, .08, .048], [-x, level + .41, hatch + .31], 'darkSteel');
  } else {
    const length = Math.min(2.35, depth * .35);
    box([.96, .18, length], [-x, level + .12, depth * .18], 'darkSteel');
    box([.77, .038, length - .16], [-x, level + .226, depth * .18], 'curtain');
    for (const cross of [-1, 0, 1]) {
      box([.91, .034, .047], [-x, level + .25, depth * .18 + cross * length * .26], 'stainless');
    }
  }
}
