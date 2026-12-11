import * as T from 'three';
import type { DistrictStreet } from './city-plan';
import type { PerceptionMix } from './perception';
import type { PedestrianSpacing } from './pedestrian-spacing';

export function addDistrictCrowd(scene: T.Scene, streets: DistrictStreet[], spacing: PedestrianSpacing) {
  const crowd = streets.flatMap((street, index) => [-1, 1].map((side, member) => ({
    street, side, phase: (index*.327 + member*.417) % 1,
    offset: 7 + index*13 % 21, speed: .76 + index%6*.071, size: .87 + index%9*.028,
    position: new T.Vector3(), yaw: 0, step: 0,
    coat: new T.Color(['#774744','#514e67','#6c735d','#938477','#524658','#78634e'][index%6]),
    skin: new T.Color(['#a46a52','#94674f','#634936','#bf886f','#a57356'][index%5]),
  })));
  const cloth = new T.MeshStandardMaterial({ roughness: .94 });
  const anatomy = new T.MeshStandardMaterial({ roughness: .89 });
  const slacks = new T.MeshStandardMaterial({ color: '#3e404d', roughness: .93 });
  function instanced(geometry: T.BufferGeometry, material: T.Material, count: number) {
    const mesh = new T.InstancedMesh(geometry, material, count);
    mesh.frustumCulled = false;
    mesh.instanceMatrix.setUsage(T.DynamicDrawUsage);
    scene.add(mesh);
    return mesh;
  }
  const coats = instanced(new T.CapsuleGeometry(.19, .35, 3, 8), cloth, crowd.length);
  const heads = instanced(new T.SphereGeometry(.125, 9, 6), anatomy, crowd.length);
  const legs = instanced(new T.CapsuleGeometry(.073, .49, 2, 6), slacks, crowd.length*2);
  heads.name = 'Pedestrians in the radial districts';
  for (const [index, actor] of crowd.entries()) heads.setColorAt(index, actor.skin);

  const warmth = new T.Color('#999e66'), ultraviolet = new T.Color('#6666a0'), neutral = new T.Color('#917869');
  const color = new T.Color();
  const pose = new T.Object3D();
  const hidden = new T.Matrix4().makeScale(0,0,0);
  let elapsed = 0, revision = -1;
  let placing = true;
  const destination = new T.Vector3();
  function update(dt: number, failure: number | null, reduced: boolean) {
    if (reduced) return;
    if (failure === null) elapsed += dt;
    for (const [index, actor] of crowd.entries()) {
      const { street, side, size } = actor;
      const delay = (index % 13) * .085;
      const reaction = failure === null || reduced ? 0 : Math.max(0, failure-delay);
      const run = index % 8 === 3 ? Math.min(reaction, 2.3)*2.05 : 0;
      const region = street.length * .79;
      const distance = (elapsed*actor.speed + actor.phase*region*2 + run) % (region*2);
      const outbound = distance < region;
      const along = (outbound ? distance : 2*region - distance) - region/2;
      const across = side * (street.width/2 + .92);
      destination.set(street.x+street.dx*along+street.dz*across,.07,street.z+street.dz*along-street.dx*across);
      const beforeX = actor.position.x, beforeZ = actor.position.z;
      const running = index % 8 === 3 && reaction > 0 && reaction < 2.3;
      let moved = 0;
      if (placing) actor.position.copy(destination);
      else if (failure === null || running) {
        moved = spacing.advance(actor.position,destination,dt*(running ? 2.3 : actor.speed*1.19),(x,z)=>
          Math.abs((x-street.x)*street.dz-(z-street.z)*street.dx-across) < .84);
      }
      const turn = index % 3 === 0 ? Math.sin(Math.min(reaction, 1.45)*1.08)*1.42 : 0;
      const heading = moved > .001 ? Math.atan2(actor.position.x-beforeX,actor.position.z-beforeZ)
        : Math.atan2(street.dx, street.dz) + (outbound ? 0 : Math.PI);
      const angle = Math.atan2(Math.sin(heading+turn-actor.yaw),Math.cos(heading+turn-actor.yaw));
      actor.yaw += angle*(placing ? 1 : 1-Math.exp(-dt*11));
      actor.step = Math.sin((elapsed*actor.speed + run)*7.8 + actor.offset)
        * (moved > dt*.05 ? .37 : 0);
    }
    placing = false;
  }
  function draw(isDetailed: (index: number) => boolean) {
    for (const [index, actor] of crowd.entries()) {
      if (isDetailed(index)) {
        coats.setMatrixAt(index,hidden);
        heads.setMatrixAt(index,hidden);
        legs.setMatrixAt(index*2,hidden);
        legs.setMatrixAt(index*2+1,hidden);
        continue;
      }
      const { size, yaw, step } = actor;
      pose.rotation.set(0, yaw, 0); pose.scale.setScalar(size);
      pose.position.copy(actor.position); pose.position.y += 1.12*size;
      pose.updateMatrix(); coats.setMatrixAt(index, pose.matrix);
      pose.position.y += .47*size;
      pose.updateMatrix(); heads.setMatrixAt(index, pose.matrix);
      for (const [offset, shin] of [-1, 1].entries()) {
        pose.position.copy(actor.position);
        pose.position.x += Math.cos(yaw)*shin*.094*size;
        pose.position.z -= Math.sin(yaw)*shin*.094*size;
        pose.position.y += .39*size;
        pose.rotation.set(step*shin, yaw, 0, 'YXZ');
        pose.updateMatrix(); legs.setMatrixAt(index*2+offset, pose.matrix);
      }
    }
    coats.instanceMatrix.needsUpdate = heads.instanceMatrix.needsUpdate = legs.instanceMatrix.needsUpdate = true;
  }
  update(0, null, false);
  for (const actor of crowd) spacing.add(actor.position,actor.size);
  draw(()=>false);
  return {
    count: crowd.length,
    networkPositions: crowd.map(actor => actor.position),
    update, draw, residents: crowd,
    setPerception(mix: PerceptionMix) {
      if (mix.revision === revision) return;
      revision = mix.revision;
      mix.color(color, { physical: cloth.color, rainforest: warmth, cyberpunk: ultraviolet, french: neutral }, value => value);
      const tint = color.clone();
      for (const [index, actor] of crowd.entries()) coats.setColorAt(index, color.copy(actor.coat).multiply(tint));
      if (coats.instanceColor) coats.instanceColor.needsUpdate = true;
    },
    reset() { elapsed = 0; placing = true; update(0, null, false); },
    positions: () => crowd.map(actor => actor.position.toArray()),
  };
}
