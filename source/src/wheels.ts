import * as T from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

function wheelProfile(profile: [number, number][]) {
  return new T.LatheGeometry(profile.map(([radius, axle]) => new T.Vector2(radius, axle)), 40)
    .rotateZ(-Math.PI / 2);
}

export function makeWheelParts(count: number, environment: T.Texture) {
  const rubber = new T.MeshStandardMaterial({ color: '#232527', roughness: .91, metalness: 0 });
  const aluminum = new T.MeshStandardMaterial({
    color: '#a1a19d', roughness: .36, metalness: .71, envMap: environment, envMapIntensity: .65,
  });
  const tire = wheelProfile([
    [0,-.069],[.183,-.069],[.208,-.098],[.239,-.106],[.278,-.103],
    [.306,-.091],[.319,-.064],[.321,-.050],[.313,-.043],[.313,-.036],
    [.322,-.031],[.322,-.010],[.314,-.005],[.314,.005],[.322,.010],
    [.322,.030],[.314,.035],[.314,.043],[.320,.051],[.317,.068],
    [.301,.092],[.276,.106],[.230,.112],[.201,.108],[.186,.082],[0,.082],
  ]);
  const hardware: T.BufferGeometry[] = [
    wheelProfile([[.185,.087],[.184,.112],[.168,.119],[.157,.116],[.157,.100],[.185,.087]]),
    wheelProfile([[0,.092],[.081,.092],[.080,.112],[.061,.120],[.051,.123],[0,.123]]),
  ];
  for (let i = 0; i < 7; i++) {
    const angle = i * Math.PI * 2 / 7;
    const spoke = new T.BoxGeometry(.021,.096,.023);
    spoke.translate(.102,.119,.012);
    spoke.rotateX(angle);
    hardware.push(spoke);
  }
  const rim = mergeGeometries(hardware);
  hardware.forEach(part => part.dispose());
  const tires = new T.InstancedMesh(tire, rubber, count);
  const rims = new T.InstancedMesh(rim, aluminum, count);
  tires.frustumCulled = rims.frustumCulled = false;
  tires.receiveShadow = rims.receiveShadow = true;
  return { tires, rims };
}
