import * as T from 'three';

export const SCREEN = new T.Vector3(22, 10.6, -124);
export const SCREEN_EYE = new T.Vector3(22, 10.6, -101);
export const NETWORK_EYE = new T.Vector3(200, 242, 203);
export const NETWORK_TARGET = new T.Vector3(16, 66, -165);
export const HARBOR_TARGET = new T.Vector3(12, 115, 211);

export function createCameraShot(
  camera: T.PerspectiveCamera,
  stops: T.Vector3[],
  target: T.Vector3,
  endField: number,
  turnStart = 0,
) {
  const path = new T.CatmullRomCurve3([camera.position.clone(), ...stops]);
  const end = stops[stops.length - 1];
  const from = camera.quaternion.clone(), field = camera.fov;
  const facing = new T.Quaternion().setFromRotationMatrix(new T.Matrix4().lookAt(end, target, camera.up));
  return (fraction: number, reduced = false) => {
    const t = reduced ? 1 : T.MathUtils.clamp(T.MathUtils.smootherstep(fraction,0,1),0,1);
    path.getPointAt(t, camera.position);
    camera.quaternion.slerpQuaternions(from, facing, T.MathUtils.smootherstep(t, turnStart, 1));
    const fov = T.MathUtils.lerp(field, endField, t);
    if (fov !== camera.fov) {
      camera.fov = fov;
      camera.updateProjectionMatrix();
    }
  };
}

export function createStreetArrival(camera: T.PerspectiveCamera) {
  const intersection = new T.Vector3(-.5, 1.65, -8);
  // Cut from the broadcast to the south approach. Every stop stays above the avenue.
  camera.position.set(.4, 12.5, 23);
  camera.fov = 51;
  camera.lookAt(intersection);
  camera.updateProjectionMatrix();
  return createCameraShot(camera, [
    new T.Vector3(.6, 6.9, 16),
    new T.Vector3(.4, 3.3, 8.4),
    new T.Vector3(.25, 2.25, 3.8),
  ], intersection, 47);
}

export function createOutageOverview(camera: T.PerspectiveCamera) {
  const intersection = new T.Vector3(-1, .15, 1.4);
  camera.position.set(22,58,22);
  camera.fov = 48;
  camera.lookAt(intersection);
  camera.updateProjectionMatrix();
  return createCameraShot(camera, [new T.Vector3(14,53,18), new T.Vector3(8,44,13)], intersection, 45);
}

const sidewalkViews = [
  { across: -3.45, forward: 2.45, finishAcross: -3.9, finishForward: 2.12 },
  { across: 3.35, forward: 3.15, finishAcross: 3.75, finishForward: 2.73 },
  { across: 3.55, forward: 3.55, finishAcross: 4.05, finishForward: 3.12 },
];

export function streetPortraitHeading(actor: T.Vector3, index: number) {
  const view = sidewalkViews[index];
  return Math.atan2(view.across - actor.x, view.forward) * .76;
}

export function createStreetPortrait(camera: T.PerspectiveCamera, actor: T.Vector3, index: number) {
  const view = sidewalkViews[index];
  const chest = actor.clone().add(new T.Vector3(0, 1.42, 0));
  camera.position.set(view.across, 2.15, actor.z + view.forward);
  const end = new T.Vector3(view.finishAcross, 2.02, actor.z + view.finishForward);
  const portraitField = (eye: T.Vector3, frameHeight: number) =>
    T.MathUtils.radToDeg(2 * Math.atan(frameHeight / (2 * eye.distanceTo(chest))));
  camera.fov = portraitField(camera.position, 1.72);
  camera.lookAt(chest);
  camera.updateProjectionMatrix();
  return createCameraShot(camera, [end], chest, portraitField(end, 1.46));
}

export function createPromenadeTracking(isClear: (x:number,z:number,radius:number)=>boolean) {
  const focus = new T.Vector3(), candidate = new T.Vector3();
  const offsets = [[-2.65,2.1],[2.65,2.1],[0,2.95],[0,-2.5]];
  return (camera:T.PerspectiveCamera,actor:T.Group) => {
    focus.copy(actor.position).y+=1.08;
    let positioned=false;
    for(const [across,forward] of offsets) {
      const x=actor.position.x+across,z=actor.position.z+forward;
      let clear=true;
      for(const t of [.20,.40,.60,.80,1]) {
        if(!isClear(actor.position.x+across*t,actor.position.z+forward*t,.17)) { clear=false; break; }
      }
      if(!clear) continue;
      candidate.set(x,actor.position.y+2.32,z);
      positioned=true;
      break;
    }
    if (!positioned) candidate.copy(actor.position).add(new T.Vector3(0,4.2,.58));
    camera.position.copy(candidate);
    camera.fov=46;
    camera.updateProjectionMatrix();
    camera.lookAt(focus);
  };
}

export function createHarborShot(camera: T.PerspectiveCamera, summit: T.Vector3) {
  return createCameraShot(
    camera,
    [summit.clone().add(new T.Vector3(13, 4.1, 18)), summit.clone().add(new T.Vector3(10, 4.6, 26))],
    HARBOR_TARGET,
    48,
  );
}
