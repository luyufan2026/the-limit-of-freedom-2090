import * as T from 'three';
import type { DistrictStreet } from './city-plan';
import type { PedestrianSpacing } from './pedestrian-spacing';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

export function groundShadow(width: number, depth: number, opacity: number) {
  const shadow = new T.Mesh(new T.PlaneGeometry(2, 2), new T.ShaderMaterial({
    transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -1,
    uniforms: { opacity: { value: opacity } },
    vertexShader: `
      varying vec2 shadowUV;
      void main() {
        shadowUV = uv;
        vec4 point = vec4(position, 1.);
        #ifdef USE_INSTANCING
          point = instanceMatrix * point;
        #endif
        gl_Position = projectionMatrix * modelViewMatrix * point;
      }
    `,
    fragmentShader: `
      varying vec2 shadowUV;
      uniform float opacity;
      void main() {
        float radius = length(shadowUV * 2. - 1.);
        gl_FragColor = vec4(.008, .01, .012, opacity * (1.-smoothstep(.24,1.,radius)));
      }
    `,
  }));
  shadow.rotation.x = -Math.PI / 2;
  shadow.scale.set(width, depth, 1);
  return shadow;
}

export function pedestrianMotion(body: T.Group, arms: T.Group[], legs: T.Group[], group: T.Group,
  movement: { x: number; z: number; pause: number; speed: number; phase: number; restHeading?: number }, spacing: PedestrianSpacing) {
  const start = group.position.clone();
  const walkTime = Math.hypot(movement.x, movement.z) / movement.speed;
  const cycle = 2 * (walkTime + movement.pause);
  const forwardHeading = Math.atan2(movement.x, movement.z);
  const initialHeading = group.rotation.y;
  const destination = new T.Vector3();
  const alongX = Math.abs(movement.x) > Math.abs(movement.z);
  const side = Math.sign(alongX ? start.z : start.x);
  const withinLane = (x: number,z: number) => {
    const across = (alongX ? z : x)*side;
    return across > 4.98 && across < (alongX ? 8.46 : 7.28);
  };
  let place = true;
  let time = movement.phase;
  let stride = 0;
  let gait = 0;
  function move(dt: number, stopped = false, stoppedHeading = movement.restHeading) {
    if (!stopped) time = (time + dt) % cycle;
    const away = time >= walkTime + movement.pause;
    const legTime = time % (walkTime + movement.pause);
    const t = T.MathUtils.clamp((legTime - movement.pause) / walkTime, 0, 1);
    const easing = t - .025 * Math.sin(t * Math.PI * 2);
    const progress = away ? 1 - easing : easing;
    destination.set(start.x + movement.x * progress, start.y, start.z + movement.z * progress);
    const beforeX = group.position.x, beforeZ = group.position.z;
    let moved = 0;
    if (place) {
      group.position.copy(destination);
      place = false;
    } else if (!stopped) {
      moved = spacing.advance(group.position,destination,dt*movement.speed*1.25,withinLane);
    }
    const heading = stopped && stoppedHeading !== undefined ? stoppedHeading
      : moved > .001 ? Math.atan2(group.position.x-beforeX,group.position.z-beforeZ)
      : forwardHeading + (away ? Math.PI : 0);
    const turn = Math.atan2(Math.sin(heading - group.rotation.y), Math.cos(heading - group.rotation.y));
    const blend = 1 - Math.exp(-dt * 11);
    group.rotation.y += turn * blend;
    const walking = moved > dt*.07;
    gait = T.MathUtils.lerp(gait, walking ? 1 : 0, blend);
    if (walking) stride += dt * 2 * Math.PI * (1.05 + movement.speed * .42);
    const swing = Math.sin(stride) * gait;
    for (let i = 0; i < 2; i++) {
      const direction = i === 0 ? 1 : -1;
      legs[i].rotation.x = swing * direction * .51;
      arms[i].rotation.x = -swing * direction * .29;
    }
    body.position.y = -.025 * Math.abs(swing);
  }
  return Object.assign(move, { reset() {
    time = movement.phase;
    stride = gait = 0;
    place = true;
    group.rotation.y = initialHeading;
    move(0);
  } });
}

const LANE = 2.62;
const HALF_STREET = 48;
const TURN = Math.PI * LANE;
const STRAIGHT = HALF_STREET * 2;
export const TRAFFIC_LOOP = 2 * (STRAIGHT + TURN);

const DISTRICT_LANE = 1.58;
const DISTRICT_TURN = Math.PI * DISTRICT_LANE;

export function districtTrafficLoop(length: number) { return 2*(length + DISTRICT_TURN); }

export function driveDistrict(group: T.Group, distance: number, road: DistrictStreet) {
  const half = road.length + DISTRICT_TURN;
  const leg = distance % half;
  const direction = distance >= half ? -1 : 1;
  const angle = Math.max(0, leg-road.length)/DISTRICT_LANE;
  const along = (Math.min(leg, road.length)-road.length/2 + Math.sin(angle)*DISTRICT_LANE)*direction;
  const across = Math.cos(angle)*DISTRICT_LANE*direction;
  group.position.x = road.x + road.dx*along + road.dz*across;
  group.position.z = road.z + road.dz*along - road.dx*across;
  group.rotation.y = Math.atan2(road.dx, road.dz) - angle + (direction === 1 ? 0 : Math.PI);
}

export function drive(group: T.Group, distance: number, avenue: boolean) {
  const opposite = distance >= TRAFFIC_LOOP / 2;
  const leg = distance % (TRAFFIC_LOOP / 2);
  const direction = opposite ? -1 : 1;
  let x = (leg - HALF_STREET) * direction;
  let z = LANE * direction;
  let heading = Math.PI / 2;
  if (leg >= STRAIGHT) {
    const curve = (leg - STRAIGHT) / LANE;
    x = (HALF_STREET + Math.sin(curve) * LANE) * direction;
    z = Math.cos(curve) * LANE * direction;
    heading += curve;
  }
  group.position.x = avenue ? z : x;
  group.position.z = avenue ? -x : z;
  group.rotation.y = heading + (opposite ? Math.PI : 0) + (avenue ? Math.PI / 2 : 0);
}

// Bake static details within each rig part. Joint groups keep their own transforms.
export function batchRigPart(parent: T.Group) {
  const materials = new Map<T.Material, T.Mesh<T.BufferGeometry, T.Material>[]>();
  for (const object of parent.children) {
    if (!(object instanceof T.Mesh) || Array.isArray(object.material) || object.material.transparent) continue;
    const list = materials.get(object.material) ?? [];
    list.push(object);
    materials.set(object.material, list);
  }
  for (const [material, meshes] of materials) {
    if (meshes.length < 2) continue;
    const geometries = meshes.map(mesh => {
      mesh.updateMatrix();
      const geometry = mesh.geometry.index ? mesh.geometry.toNonIndexed() : mesh.geometry.clone();
      return geometry.applyMatrix4(mesh.matrix);
    });
    const combined = mergeGeometries(geometries);
    geometries.forEach(geometry => geometry.dispose());
    if (!combined) continue;
    parent.remove(...meshes);
    meshes.forEach(mesh => mesh.geometry.dispose());
    parent.add(new T.Mesh(combined, material));
  }
}
