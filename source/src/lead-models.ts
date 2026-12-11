import * as T from 'three';
import type { GLTF } from 'three/addons/loaders/GLTFLoader.js';
import type { PerceptionMix, PersonalMode } from './perception';

type LeadRig = {
  group: T.Group; body: T.Group; head: T.Group; arms: T.Group[]; eyes: T.Group[];
  faceFocus: T.Object3D;
};
type Expression = { opening: number; alarm: number; speaking: number };
const readyPose: Expression = { opening: 1, alarm: 0, speaking: 0 };
const dimensions = {rainforest:1.78,cyberpunk:1.81,french:1.72};
const neutral = {rainforest:'#d1b299',cyberpunk:'#aebbd0',french:'#dfd5cb'};
const suits = {
  rainforest: new T.Color('#a2b576'),
  cyberpunk: new T.Color('#8eabe7'),
  french: new T.Color('#c4929a'),
};

function bindActor(gltf: GLTF, rig: LeadRig, mode: PersonalMode) {
  const model = gltf.scene;
  const node = (name: string) => model.getObjectByName('mixamorig'+name) ?? model.getObjectByName('mixamorig:'+name);
  const head = node('Head'), leftEye = node('LeftEye'), rightEye = node('RightEye');
  const arm = node('LeftArm'), elbow = node('LeftForeArm'), hand = node('LeftHand');
  const clothRoot = model.getObjectByName('Outfit_original');
  const idleClip = T.AnimationClip.findByName(gltf.animations,'Idle');
  const walkClip = T.AnimationClip.findByName(gltf.animations,'Walk');
  if (!head || !leftEye || !rightEye || !arm || !elbow || !hand || !clothRoot || !idleClip || !walkClip) {
    throw new Error('Incomplete lead character rig');
  }
  const bounds = new T.Box3().setFromObject(model,true);
  const origin = bounds.getCenter(new T.Vector3());
  const scale = dimensions[mode]/(bounds.max.y-bounds.min.y);
  model.scale.setScalar(scale);
  model.position.set(-origin.x*scale,-bounds.min.y*scale,-origin.z*scale);
  // The street controller owns translation. Imported clips only move the rig in place.
  for (const clip of [idleClip,walkClip]) {
    for (const track of clip.tracks) if (track.name.endsWith('Hips.position')) {
      for (let i=0;i<track.values.length;i+=3) { track.values[i]=0; track.values[i+2]=0; }
    }
  }

  const cloth: T.MeshStandardMaterial[] = [];
  const faces: T.Mesh[] = [];
  model.traverse(object => {
    if (!(object instanceof T.Mesh)) return;
    object.frustumCulled = false;
    if (object.morphTargetDictionary) faces.push(object);
    for (const material of Array.isArray(object.material) ? object.material : [object.material]) {
      if (material instanceof T.MeshStandardMaterial) {
        const skin = material.name.endsWith('_head');
        material.envMapIntensity = skin ? .56 : .48;
        if (material.normalMap) material.normalScale.multiplyScalar(skin ? .90 : .68);
      }
    }
  });
  clothRoot.traverse(object => {
    if (!(object instanceof T.Mesh) || !(object.material instanceof T.MeshStandardMaterial)) return;
    object.material = object.material.clone();
    cloth.push(object.material);
  });

  const mixer = new T.AnimationMixer(model);
  const poseOverrides = [head, arm, elbow].map(bone => ({ bone, animated: bone.quaternion.clone() }));
  const idle = mixer.clipAction(idleClip).play();
  const walking = mixer.clipAction(walkClip).setEffectiveWeight(0).play();
  idle.time = mode === 'french' ? .8 : mode === 'cyberpunk' ? .41 : 0;
  const garment = new T.Color(), base = new T.Color(neutral[mode]);
  const previous = rig.group.position.clone();
  const bodyQ=new T.Quaternion(), anchorQ=new T.Quaternion(), inverse=new T.Quaternion(), delta=new T.Quaternion();
  const aim=new T.Quaternion(), rotation=new T.Quaternion();
  const eyeL=new T.Vector3(), eyeR=new T.Vector3(), point=new T.Vector3(), scratch=new T.Vector3();
  const shoulder=new T.Vector3(), wrist=new T.Vector3(), along=new T.Vector3(), bend=new T.Vector3(), elbowGoal=new T.Vector3();
  let gait=0, clock=0;
  const offset = new T.Vector3();
  function steer(bone: T.Object3D, child: T.Object3D, target: T.Vector3, amount: number) {
    if (!bone.parent) return;
    bone.getWorldPosition(point);
    offset.copy(target).sub(point).normalize();
    inverse.copy(bone.parent.getWorldQuaternion(anchorQ)).invert();
    offset.applyQuaternion(inverse);
    scratch.copy(child.position).normalize().applyQuaternion(bone.quaternion);
    aim.setFromUnitVectors(scratch,offset);
    rotation.copy(aim).multiply(bone.quaternion);
    bone.quaternion.slerp(rotation,amount);
  }

  function expression(values: Record<string,number>) {
    for (const mesh of faces) {
      if (!mesh.morphTargetDictionary || !mesh.morphTargetInfluences) continue;
      for (const [name,value] of Object.entries(values)) {
        const index=mesh.morphTargetDictionary[name];
        if (index !== undefined) mesh.morphTargetInfluences[index]=value;
      }
    }
  }

  return {
    model,
    move(dt: number, reduced: boolean, reaction: Expression) {
      const distance = previous.distanceTo(rig.group.position);
      previous.copy(rig.group.position);
      const speed = dt > .001 && distance < 1.0 ? distance/dt : 0;
      gait += (T.MathUtils.smoothstep(speed,.10,.62)-gait)*(1-Math.exp(-dt*9));
      idle.setEffectiveWeight(1-gait);
      walking.setEffectiveWeight(gait);
      walking.setEffectiveTimeScale(T.MathUtils.clamp(speed/1.22,.58,1.48));
      // The mixer can skip writing an unchanged track, especially at a paused time.
      // Restore the unmodified clip pose before applying the next procedural layer.
      for (const {bone, animated} of poseOverrides) bone.quaternion.copy(animated);
      mixer.update(reduced ? 0 : dt);
      for (const {bone, animated} of poseOverrides) animated.copy(bone.quaternion);
      clock += reduced ? 0 : dt;

      rig.body.getWorldQuaternion(bodyQ);
      if (head.parent) {
        head.parent.getWorldQuaternion(anchorQ);
        delta.copy(anchorQ).invert().multiply(bodyQ).multiply(rig.head.quaternion)
          .multiply(inverse.copy(bodyQ).invert()).multiply(anchorQ);
        head.quaternion.premultiply(delta);
      }
      leftEye.getWorldPosition(eyeL);
      rightEye.getWorldPosition(eyeR);
      point.copy(eyeL).lerp(eyeR,.5).add(offset.set(0,-.085,.025).applyQuaternion(bodyQ));
      rig.faceFocus.position.copy(rig.head.worldToLocal(point));
      const wave = T.MathUtils.smoothstep(-rig.arms[1].rotation.x,.40,.95);
      const reach = wave*.82;
      if (reach > .01) {
        arm.getWorldPosition(shoulder);
        wrist.copy(shoulder).add(offset.set(.048,-.12,.34).applyQuaternion(bodyQ));
        along.copy(wrist).sub(shoulder);
        const upper=elbow.position.length()*scale, lower=hand.position.length()*scale;
        const range=T.MathUtils.clamp(along.length(),.10,upper+lower-.006);
        along.normalize();
        bend.set(.82,-.52,.32).applyQuaternion(bodyQ);
        bend.addScaledVector(along,-bend.dot(along)).normalize();
        const depth=(upper*upper+range*range-lower*lower)/(2*range);
        elbowGoal.copy(shoulder).addScaledVector(along,depth).addScaledVector(bend,Math.sqrt(Math.max(0,upper*upper-depth*depth)));
        steer(arm,elbow,elbowGoal,reach);
        steer(elbow,hand,wrist,reach);
      }

      const blinkTime = (clock + (mode==='french' ? 1.1 : mode==='cyberpunk' ? 2.4 : .32)) % 4.6;
      const restingBlink = Math.sin(Math.PI*T.MathUtils.clamp((blinkTime-4.25)/.24,0,1))**2;
      const blink = Math.max(1-reaction.opening,restingBlink);
      expression({
        eyeBlinkLeft: blink, eyeBlinkRight: blink,
        eyeLookUpLeft: Math.max(0,-rig.head.rotation.x)*.48,
        eyeLookUpRight: Math.max(0,-rig.head.rotation.x)*.48,
        browInnerUp: .41*reaction.alarm,
        jawOpen: .13*reaction.alarm + .49*reaction.speaking,
      });
    },
    style(mix: PerceptionMix, own: boolean) {
      if (own) garment.copy(base);
      else mix.color(garment,{physical:base,...suits},color=>color);
      for (const material of cloth) material.color.copy(garment);
    },
  };
}

export function disposeModel(model: T.Object3D) {
  const textures=new Set<T.Texture>(), geometries=new Set<T.BufferGeometry>(), materials=new Set<T.Material>();
  model.traverse(object=>{
    if(!(object instanceof T.Mesh)) return;
    geometries.add(object.geometry);
    for(const material of Array.isArray(object.material)?object.material:[object.material]){
      if(materials.has(material)) continue;
      materials.add(material);
      for(const value of Object.values(material)) if(value instanceof T.Texture) textures.add(value);
    }
  });
  geometries.forEach(geometry=>geometry.dispose());
  materials.forEach(material=>material.dispose());
  textures.forEach(texture=>texture.dispose());
}

export async function createCharacterLoader() {
  const [{ GLTFLoader }, { MeshoptDecoder }] = await Promise.all([
    import('three/addons/loaders/GLTFLoader.js'),
    import('./vendor/meshopt-decoder.js'),
  ]);
  // Decode compressed meshes without requiring WebAssembly under the site's CSP.
  return new GLTFLoader().setMeshoptDecoder(MeshoptDecoder);
}

/** Attaches the detailed figures to the same rigs used for movement, picking, and camera tracking. */
export function loadLeadModels(people: (LeadRig & {person: {id: PersonalMode}})[]) {
  const actors = new Map<PersonalMode,ReturnType<typeof bindActor>>();
  let request: Promise<void[]> | undefined, disposed = false;
  return {
    load() {
      if (request) return request;
      request = createCharacterLoader().then(async loader => {
        if (disposed) return [];
        return Promise.all(people.map(async rig => {
          const id = rig.person.id;
          let gltf: GLTF | undefined;
          try {
            gltf = await loader.loadAsync(`${import.meta.env.BASE_URL}people/${id}.glb?v=street-closeup-2`);
            if (disposed) {
              disposeModel(gltf.scene);
              return;
            }
            const actor = bindActor(gltf, rig, id);
            const streetMeshes: T.Mesh[] = [];
            rig.body.traverse(object => {
              if (object instanceof T.Mesh) streetMeshes.push(object);
            });
            rig.body.add(actor.model);
            actor.move(0, false, readyPose);
            for (const mesh of streetMeshes) mesh.visible = false;
            actors.set(id, actor);
          } catch (error) {
            if (gltf) {
              gltf.scene.removeFromParent();
              disposeModel(gltf.scene);
            }
            console.warn(`Retaining the street figure for ${id}.`, error);
          }
        }));
      }).catch(error => {
        console.warn('Keeping the original street figures because the character loader could not start.', error);
        return [];
      });
      return request;
    },
    update(dt: number,reduced: boolean,reactions: readonly Expression[]) {
      people.forEach((rig,index)=>actors.get(rig.person.id)?.move(dt,reduced,reactions[index] ?? readyPose));
    },
    style(mix: PerceptionMix, owner: PersonalMode | 'physical') {
      actors.forEach((actor,id)=>actor.style(mix,id===owner));
    },
    has: (id: PersonalMode) => actors.has(id),
    status: () => Array.from(actors.keys()),
    dispose() { disposed=true; },
  };
}
