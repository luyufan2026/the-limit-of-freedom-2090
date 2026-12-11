import * as T from 'three';
import type { DistrictStreet } from './city-plan';
import { drive, driveDistrict } from './street-life';

type Car = { group: T.Group; offset: number; avenue: boolean; district?: DistrictStreet; loop: number; kind: string };
type Footprint = { x: number; z: number; fx: number; fz: number; length: number; width: number };

function overlaps(a: Footprint, b: Footprint) {
  const x = b.x - a.x, z = b.z - a.z;
  if (Math.abs(x) > 6 || Math.abs(z) > 6) return false;
  const along = Math.abs(a.fx*b.fx + a.fz*b.fz);
  const across = Math.abs(a.fx*b.fz - a.fz*b.fx);
  return Math.abs(x*a.fx + z*a.fz) < a.length + b.length*along + b.width*across
    && Math.abs(x*a.fz - z*a.fx) < a.width + b.width*along + b.length*across
    && Math.abs(x*b.fx + z*b.fz) < b.length + a.length*along + a.width*across
    && Math.abs(x*b.fz - z*b.fx) < b.width + a.width*along + a.length*across;
}

/** Resolves vehicle spacing so the animated routes can share crossings. */
export function controlTraffic(cars: Car[]) {
  const pulse = new T.Group();
  const states = cars.map(car => ({
    car, distance: 0, speed: 0, mileage: 0, waiting: 0,
    footprint: { x: 0, z: 0, fx: 0, fz: 1, length: car.kind === 'shuttle' && !car.district ? 2.78 : 2.52, width: 1.12 },
  }));
  const probe: Footprint = { x: 0, z: 0, fx: 0, fz: 1, length: 0, width: 0 };
  const crosswalk: Footprint = { x: 0, z: 0, fx: 0, fz: 1, length: .43, width: .43 };
  const reservedLane: Footprint = { x: 0, z: 0, fx: 0, fz: 1, length: 4.75, width: 1.58 };
  let pedestrian: T.Vector3 | undefined;
  let reserved = false;
  const crossesMainWalk = (car: Car) => !car.avenue && !car.district;
  let crossing: boolean | null = null;
  function position(car: Car, distance: number) {
    const phase = distance % car.loop;
    if (car.district) driveDistrict(pulse, phase, car.district);
    else drive(pulse, phase, car.avenue);
    probe.x = pulse.position.x; probe.z = pulse.position.z;
    probe.fx = Math.sin(pulse.rotation.y); probe.fz = Math.cos(pulse.rotation.y);
  }
  function apply(state: typeof states[number]) {
    state.car.group.position.x = probe.x;
    state.car.group.position.z = probe.z;
    state.car.group.rotation.y = pulse.rotation.y;
    Object.assign(state.footprint, probe);
  }
  function atJunction(car: Car, footprint: Footprint) {
    return !car.district && Math.abs(car.avenue ? footprint.z : footprint.x) < 6.65;
  }
  function reset() {
    crossing = null;
    pedestrian = undefined;
    reserved = false;
    for (const [i, state] of states.entries()) {
      const { car, footprint } = state;
      probe.length = footprint.length; probe.width = footprint.width;
      let distance = car.offset;
      for (let retry = 0; retry < 144; retry++) {
        position(car, distance);
        const onCrosswalk = !car.district && !car.avenue
          && Math.abs(Math.abs(probe.x)-6.08) < footprint.length + .6;
        if (!atJunction(car, probe) && !onCrosswalk && !states.slice(0, i).some(other => overlaps(probe, other.footprint))) break;
        distance += 1.13;
      }
      state.distance = distance; state.speed = 0; state.mileage = 0; state.waiting = 0;
      apply(state);
    }
  }

  function step(dt: number) {
    if (!dt) return;
    const occupants = states.filter(state => atJunction(state.car, state.footprint));
    if (occupants.length) crossing = occupants[0].car.avenue;
    else {
      let first: typeof states[number] | undefined;
      for (const state of states) {
        if (state.car.district) continue;
        const { x, z, fx, fz } = state.footprint;
        const ahead = state.car.avenue ? z*fz : x*fx;
        if (ahead < -12 || ahead >= -6.63) continue;
        if (!first || state.waiting > first.waiting) first = state;
      }
      crossing = first?.car.avenue ?? null;
    }
    if (pedestrian) { crosswalk.x = pedestrian.x; crosswalk.z = pedestrian.z; }
    for (const state of states) {
      const { car, footprint } = state;
      probe.length = footprint.length; probe.width = footprint.width;
      const desired = Math.min(3.9 + (car.offset % 8)*.21, state.speed + dt*3.1);
      const allowed = (advance: number) => {
        position(car, state.distance + advance);
        if (atJunction(car, probe) && !atJunction(car, footprint) && crossing !== null && car.avenue !== crossing) return false;
        if (pedestrian && overlaps(probe, crosswalk)) return false;
        if (reserved && crossesMainWalk(car) && !overlaps(footprint,reservedLane) && overlaps(probe,reservedLane)) return false;
        return !states.some(other => other !== state && overlaps(probe, other.footprint));
      };
      const target = allowed(desired*dt + .75) ? desired : Math.max(.51, state.speed - dt*8.4);
      let advance = Math.min(desired,target)*dt;
      if (!allowed(advance)) {
        advance *= .40;
        if (!allowed(advance)) advance = 0;
      }
      state.speed = advance/dt;
      state.waiting = advance < .08*dt ? state.waiting + dt : Math.max(0,state.waiting - dt*.37);
      if (!advance) continue;
      state.distance += advance;
      state.mileage += advance;
      position(car,state.distance);
      apply(state);
      if (crossing === null && atJunction(car, footprint)) crossing = car.avenue;
    }
  }
  reset();
  return {
    reset, advance(dt: number) {
      const ticks = Math.ceil(dt / .029);
      for (let i = 0; i < ticks; i++) step(dt/ticks);
    },
    mileage: (index: number) => states[index].mileage,
    protect(position?: T.Vector3, reservation?: number) {
      pedestrian = position;
      reserved = reservation !== undefined;
      if (reservation !== undefined) reservedLane.x = reservation;
    },
    crosswalkClear: () => reserved && !states.some(state =>
      crossesMainWalk(state.car) && overlaps(state.footprint,reservedLane)) ,
    clearFor(point: T.Vector3) {
      crosswalk.x = point.x; crosswalk.z = point.z;
      return !states.some(state => overlaps(state.footprint, crosswalk));
    },
    overlaps: () => states.reduce((total,state,i) => total + states.slice(i+1).filter(other => overlaps(state.footprint,other.footprint)).length,0),
  };
}
