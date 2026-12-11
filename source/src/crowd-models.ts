import * as T from 'three';
import { clone } from 'three/addons/utils/SkeletonUtils.js';
import { createCharacterLoader, disposeModel } from './lead-models';
import type { PerceptionMix } from './perception';
import type { GLTF } from 'three/addons/loaders/GLTFLoader.js';

export type Resident = {
  readonly position: T.Vector3;
  readonly yaw: number;
  readonly size: number;
  readonly coat: T.Color;
  readonly lean?: number;
  readonly look?: T.Euler;
};

const variants = ['arjun_smart', 'olivia_smart', 'kenji_formal'];
const outfits = {
  physical: new T.Color('#fff8f1'), rainforest: new T.Color('#bec17e'),
  cyberpunk: new T.Color('#a6abff'), french: new T.Color('#f5d2ad'),
};

function prepare(asset: GLTF) {
  const idle = T.AnimationClip.findByName(asset.animations, 'Idle');
  const walk = T.AnimationClip.findByName(asset.animations, 'Walk');
  if (!idle || !walk) throw new Error('Missing pedestrian movement clips');
  for (const clip of [idle, walk]) {
    for (const track of clip.tracks) {
      if (!track.name.endsWith('Hips.position')) continue;
      for (let i = 0; i < track.values.length; i += 3) {
        track.values[i] = track.values[i + 2] = 0;
      }
    }
  }
  const bounds = new T.Box3().setFromObject(asset.scene, true);
  const center = bounds.getCenter(new T.Vector3());
  const scale = 1.73 / (bounds.max.y - bounds.min.y);
  asset.scene.scale.setScalar(scale);
  asset.scene.position.set(-center.x*scale, -bounds.min.y*scale, -center.z*scale);
  return { model: asset.scene, idle, walk };
}

function makeResident(template: ReturnType<typeof prepare>, subject: Resident, index: number) {
  const model = clone(template.model);
  const mount = new T.Group();
  mount.add(model);
  const cloth: T.MeshStandardMaterial[] = [];
  model.getObjectByName('Outfit_original')?.traverse(object => {
    if (!(object instanceof T.Mesh) || !(object.material instanceof T.MeshStandardMaterial)) return;
    object.material = object.material.clone();
    cloth.push(object.material);
  });
  const mixer = new T.AnimationMixer(model);
  const idle = mixer.clipAction(template.idle).play();
  const walking = mixer.clipAction(template.walk).setEffectiveWeight(0).play();
  idle.time = (index * .71) % template.idle.duration;
  walking.time = (index * .317) % template.walk.duration;
  const head = model.getObjectByName('mixamorigHead') ?? model.getObjectByName('mixamorig:Head');
  const headPose = head?.quaternion.clone();
  const headOffset = new T.Quaternion();
  const tint = new T.Color();
  const coat = new T.Color('#fff8f4').lerp(subject.coat,.43);
  let gait = 0;
  let previousMix: PerceptionMix | undefined;
  let revision = -1;

  return {
    mount,
    update(subject: Resident, dt: number, speed: number, reduced: boolean) {
      mount.position.copy(subject.position);
      mount.rotation.set(subject.lean ?? 0, subject.yaw, 0, 'YXZ');
      mount.scale.setScalar(subject.size);
      gait = T.MathUtils.lerp(gait, T.MathUtils.smoothstep(speed,.07,.51),1-Math.exp(-dt*9));
      idle.setEffectiveWeight(1-gait);
      walking.setEffectiveWeight(gait).setEffectiveTimeScale(T.MathUtils.clamp(speed/1.2,.55,1.75));
      if (head && headPose) head.quaternion.copy(headPose);
      mixer.update(reduced ? 0 : dt);
      if (head && headPose && subject.look) {
        headPose.copy(head.quaternion);
        head.quaternion.multiply(headOffset.setFromEuler(subject.look));
      }
    },
    style(perception: PerceptionMix) {
      if (previousMix === perception && revision === perception.revision) return;
      previousMix = perception;
      revision = perception.revision;
      perception.color(tint, outfits, color => color).multiply(coat);
      for (const material of cloth) material.color.copy(tint);
    },
    dispose() {
      mixer.stopAllAction();
      mount.removeFromParent();
      for (const material of cloth) material.dispose();
    },
  };
}

export function addResidentModels(scene: T.Scene, residents: Resident[]) {
  const root = new T.Group();
  root.name = 'Detailed street residents';
  scene.add(root);
  const templates = new Map<number,ReturnType<typeof prepare>>();
  const previous = residents.map(subject=>subject.position.clone());
  const instances = new Map<number,ReturnType<typeof makeResident>>();
  const active = new Set<number>();
  let request: Promise<void> | undefined;
  let disposed = false;
  let perception: PerceptionMix | undefined;

  return {
    load() {
      request ??= createCharacterLoader().then(async loader => {
        if (disposed) return;
        await Promise.all(variants.map(async (variant,index) => {
          try {
            const asset = await loader.loadAsync(`${import.meta.env.BASE_URL}people/${variant}.glb?v=holiday-crowds`);
            if (disposed) { disposeModel(asset.scene); return; }
            templates.set(index,prepare(asset));
          } catch (error) {
            console.warn(`Street resident model unavailable for ${variant}.`,error);
          }
        }));
      }).catch(error=>console.warn('The street resident model loader could not start.',error));
      return request;
    },
    update(camera: T.Camera, closeViews: T.Vector3[], dt: number, reduced: boolean) {
      const viewpoints = closeViews.length ? closeViews : [camera.position];
      const nearest = [];
      for (const [index,subject] of residents.entries()) {
        let distance = Infinity;
        for (const eye of viewpoints) distance = Math.min(distance,eye.distanceToSquared(subject.position));
        const template = templates.get(index % variants.length);
        if (template && distance < 43**2) nearest.push({index,subject,distance,template});
      }
      nearest.sort((a,b)=>a.distance-b.distance);
      const next = new Set<number>();
      for (const {index,subject,template} of nearest.slice(0,closeViews.length ? 9 : 20)) {
        let instance = instances.get(index);
        if (!instance) {
          instance = makeResident(template,subject,index);
          instances.set(index,instance);
        }
        const distance = previous[index].distanceTo(subject.position);
        const speed = dt > .001 && distance < .8 ? distance / dt : 0;
        instance.update(subject,dt,speed,reduced);
        if (perception) instance.style(perception);
        if (!active.has(index)) root.add(instance.mount);
        next.add(index);
      }
      for (const index of active) if (!next.has(index)) instances.get(index)?.mount.removeFromParent();
      active.clear();
      for (const index of next) active.add(index);
      residents.forEach((subject,index)=>previous[index].copy(subject.position));
    },
    setPerception(mix: PerceptionMix) {
      perception = mix;
      for (const index of active) instances.get(index)?.style(mix);
    },
    shows: (index: number) => active.has(index),
    status: () => ({ templates: templates.size, active: [...active] }),
    dispose() {
      disposed = true;
      root.removeFromParent();
      for (const instance of instances.values()) instance.dispose();
      for (const template of templates.values()) disposeModel(template.model);
    },
  };
}
