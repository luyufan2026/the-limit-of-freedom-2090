import * as T from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { materialAsset } from './material-scans';

export interface TreeLocation {
  x: number;
  y: number;
  z: number;
  scale: number;
  rotation: number;
}

export function makeTreeGeometry() {
  let seed = 316;
  const random = () => {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    return seed / 4294967296;
  };
  const branches: T.BufferGeometry[] = [];
  const positions: number[] = [], normals: number[] = [], uvs: number[] = [], indices: number[] = [];
  const axis = new T.Vector3(0, 1, 0);
  function branch(start: T.Vector3, end: T.Vector3, base: number, tip: number) {
    const length = start.distanceTo(end);
    const orientation = new T.Quaternion().setFromUnitVectors(axis, end.clone().sub(start).normalize());
    const geometry = new T.CylinderGeometry(tip, base, length, 7);
    geometry.applyQuaternion(orientation);
    geometry.translate((start.x + end.x) * .5, (start.y + end.y) * .5, (start.z + end.z) * .5);
    branches.push(geometry);
  }
  function twigLeaves(origin: T.Vector3, direction: T.Vector3, size: number) {
    const forward = direction.clone().normalize();
    const normal = origin.clone().sub(new T.Vector3(0, 3.32, 0)).normalize();
    const uvsForTwig = [[.012, .448], [.528, .813]];
    for (let i = 0; i < 2; i++) {
      const cross = new T.Vector3(-forward.z, 0, forward.x).normalize();
      cross.applyAxisAngle(forward, i * 1.46 + (random() - .5) * .46);
      const [left, right] = uvsForTwig[(random() > .25) ? 0 : 1];
      const width = size * (right - left) * 1.20;
      const index = positions.length / 3;
      for (const [x, y] of [[-1, -.35], [1, -.35], [1, .65], [-1, .65]]) {
        const point = origin.clone().addScaledVector(cross, x * width).addScaledVector(forward, y * size);
        positions.push(point.x, point.y, point.z);
        normals.push(normal.x, normal.y, normal.z);
        uvs.push(x === -1 ? left : right, y < 0 ? .017 : .985);
      }
      indices.push(index, index + 1, index + 2, index, index + 2, index + 3);
    }
  }
  const trunk = [
    new T.Vector3(0, -.075, 0), new T.Vector3(.033, 1.5, -.028),
    new T.Vector3(-.074, 2.75, .034), new T.Vector3(.104, 3.72, .09),
    new T.Vector3(.03, 4.56, .02),
  ];
  const taper = [.151, .101, .075, .043, .012];
  for (let i = 1; i < trunk.length; i++) branch(trunk[i - 1], trunk[i], taper[i - 1], taper[i]);
  for (let i = 0; i < 11; i++) {
    const angle = i * 2.399 + random() * .37;
    const height = 2.05 + i * .203;
    const side = new T.Vector3(Math.cos(angle), 0, Math.sin(angle));
    const from = new T.Vector3(.01, height, .02);
    const radius = (.72 + random() * .47) * (1 - i * .036);
    const elbow = from.clone().addScaledVector(side, radius * .58).addScaledVector(axis, .53);
    const tip = elbow.clone().addScaledVector(side, radius * .61).addScaledVector(axis, .66);
    const gauge = .064 - i * .0032;
    branch(from, elbow, gauge, gauge * .63);
    branch(elbow, tip, gauge * .65, .008);
    for (let j = 0; j < 5; j++) {
      const theta = angle + (j - 2) * .54;
      const shoot = new T.Vector3(Math.cos(theta), .4 + random() * .60, Math.sin(theta)).normalize();
      const fork = elbow.clone().lerp(tip, .14 + j * .18);
      const end = fork.clone().addScaledVector(shoot, .37 + random() * .32);
      branch(fork, end, .015, .004);
      twigLeaves(end, shoot, .79 + random() * .46);
      if (j % 2 === 0) twigLeaves(fork.clone().lerp(end, .57), shoot.clone().lerp(axis, .48), .68 + random() * .35);
    }
  }
  const leaves = new T.BufferGeometry();
  leaves.setAttribute('position', new T.Float32BufferAttribute(positions, 3));
  leaves.setAttribute('normal', new T.Float32BufferAttribute(normals, 3));
  leaves.setAttribute('uv', new T.Float32BufferAttribute(uvs, 2));
  leaves.setIndex(indices);
  const wood = mergeGeometries(branches);
  branches.forEach(piece => piece.dispose());
  return { wood, leaves };
}

export function addTreeInstances(parent: T.Object3D, geometry: ReturnType<typeof makeTreeGeometry>, places: TreeLocation[],
  leafMap: T.Texture, forest = false) {
  const bark = new T.MeshStandardMaterial({ color: '#574c3e', roughness: .94, alphaHash: forest });
  const leaves = new T.MeshStandardMaterial({
    color: '#b0baa7', roughness: .86, side: T.DoubleSide, map: leafMap, alphaTest: forest ? 0 : .40, alphaHash: forest,
    emissive: '#3d5030', emissiveIntensity: .13,
  });
  const trunks = new T.InstancedMesh(geometry.wood, bark, places.length);
  const crowns = new T.InstancedMesh(geometry.leaves, leaves, places.length);
  const transform = new T.Object3D();
  const tint = new T.Color();
  for (const [i, { x, y, z, scale, rotation }] of places.entries()) {
    transform.position.set(x, y, z);
    transform.scale.set(scale * (1 + .18 * Math.sin(rotation)), scale, scale * (1 + .17 * Math.cos(rotation)));
    transform.rotation.set(0, rotation, 0);
    transform.updateMatrix();
    trunks.setMatrixAt(i, transform.matrix);
    crowns.setMatrixAt(i, transform.matrix);
    tint.setRGB(1, 1, 1).multiplyScalar(.76 + .24 * (.5 + .5 * Math.sin(i * 3.9)));
    crowns.setColorAt(i, tint);
  }
  trunks.castShadow = !forest;
  crowns.castShadow = !forest;
  trunks.receiveShadow = crowns.receiveShadow = true;
  parent.add(trunks, crowns);
  return { trunks, crowns, bark, leaves };
}

export function loadLeaves(ready: () => void) {
  const texture = new T.TextureLoader().load(materialAsset('tree-leaves.webp'), ready);
  texture.colorSpace = T.SRGBColorSpace;
  texture.anisotropy = 4;
  return texture;
}
