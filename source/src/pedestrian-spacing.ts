import type { Vector3 } from 'three';

type Boundary = (x: number, z: number) => boolean;
const turns = [38, -38, 67, -67, 91, -91].map(degrees => {
  const radians = degrees * Math.PI / 180;
  return {cos: Math.cos(radians), sin: Math.sin(radians)};
});

export function createPedestrianSpacing(clear: (x: number,z: number,radius: number) => boolean = ()=>true) {
  const residents = new Map<Vector3, number>();

  function freeDistance(position: Vector3, dx: number, dz: number, distance: number) {
    const radius = residents.get(position) ?? .33;
    for (const [other,size] of residents) {
      if (other === position) continue;
      const x = other.x-position.x, z = other.z-position.z;
      const gap = radius + size;
      const forward = x*dx + z*dz;
      if (forward <= 0 || forward >= distance + gap) continue;
      const sideways = x*dz - z*dx;
      if (Math.abs(sideways) >= gap) continue;
      distance = Math.min(distance,Math.max(0,forward-Math.sqrt(gap*gap-sideways*sideways)-.002));
    }
    const samples=Math.ceil(distance/.11);
    for (let i=1; i<=samples; i++) {
      const sample=distance*i/samples;
      if (!clear(position.x+dx*sample,position.z+dz*sample,radius)) return distance*(i-1)/samples;
    }
    return distance;
  }

  function advance(position: Vector3, target: Vector3, maxStep: number, allowed?: Boundary) {
    const x = target.x-position.x, z = target.z-position.z;
    const remaining = Math.hypot(x,z);
    const step = Math.min(remaining,maxStep);
    if (step < .0001) return 0;
    const dx = x/remaining, dz = z/remaining;
    const probe = Math.min(remaining,step + .50);
    let headingX = dx, headingZ = dz, actual = freeDistance(position,dx,dz,probe);
    const direct = Math.min(step,actual);
    if (allowed && !allowed(position.x+dx*direct,position.z+dz*direct)) actual = 0;
    if (actual < probe && (remaining > .055 || actual < step)) {
      const sideStep = step*.82;
      for (const {cos,sin} of turns) {
        const sideX = dx*cos+dz*sin;
        const sideZ = dz*cos-dx*sin;
        if (allowed && !allowed(position.x+sideX*sideStep,position.z+sideZ*sideStep)) continue;
        const room = freeDistance(position,sideX,sideZ,Math.min(probe,.63));
        if (room < sideStep || room < actual+.07) continue;
        headingX = sideX;
        headingZ = sideZ;
        actual = sideStep;
        break;
      }
    }
    const movement = Math.min(step,actual);
    position.x += headingX*movement;
    position.z += headingZ*movement;
    return movement;
  }

  function hasRoom(position: Vector3, x: number, z: number, margin = 0) {
    const radius = residents.get(position) ?? .33;
    for (const [other,size] of residents) {
      if (other === position) continue;
      if ((other.x-x)**2+(other.z-z)**2 < (radius+size-margin)**2) return false;
    }
    return true;
  }

  return {
    add(position: Vector3, size = 1) { residents.set(position,.34*size); },
    advance,
    spreadAtStart(allowed: Boundary) {
      for (const position of residents.keys()) {
        const radius = residents.get(position) ?? .33;
        if (clear(position.x,position.z,radius) && hasRoom(position,position.x,position.z)) continue;
        let placed = false;
        for (const distance of [.32,.64,.96,1.28,1.7,2.3,3.1,4.2,5.5,7.1]) {
          for (let i=0; i<16; i++) {
            const angle = i*Math.PI/8;
            const x = position.x+Math.sin(angle)*distance, z = position.z+Math.cos(angle)*distance;
            if (!allowed(x,z) || !clear(x,z,radius) || !hasRoom(position,x,z)) continue;
            position.x = x;
            position.z = z;
            placed = true;
            break;
          }
          if (placed) break;
        }
      }
    },
    obstacleOverlaps: () => [...residents].filter(([position,radius])=>!clear(position.x,position.z,radius-.008)).length,
    overlaps: () => [...residents.keys()].filter(position=>!hasRoom(position,position.x,position.z,.012)).length,
  };
}
export type PedestrianSpacing = ReturnType<typeof createPedestrianSpacing>;
