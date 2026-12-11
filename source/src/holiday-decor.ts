import * as T from 'three';
import type { DistrictStreet } from './city-plan';
import { bankAt } from './waterfront';

export function addHolidayDecor(scene: T.Scene, streets: DistrictStreet[], block: (x:number,z:number,radius:number)=>void) {
  const group = new T.Group();
  group.name = 'Christmas lights and evergreens';
  scene.add(group);

  const needles = new T.MeshStandardMaterial({ color: '#274037', roughness: .93 });
  const metal = new T.MeshStandardMaterial({ color: '#41463d', metalness: .48, roughness: .59 });
  const gold = new T.MeshStandardMaterial({ color: '#f5ce86', emissive: '#ffc276', emissiveIntensity: 1.3, roughness: .32 });
  const red = new T.MeshStandardMaterial({ color: '#8d353b', metalness: .23, roughness: .55 });
  const foliage: T.Matrix4[] = [], bulbs: T.Matrix4[] = [], ribbons: T.Matrix4[] = [], trim: T.Matrix4[] = [], wire: number[] = [];
  const blue = new T.Color('#ffd79a'), pearl = new T.Color('#fff2d8');
  const pose = new T.Object3D();

  function instance(target: T.Matrix4[], x: number, y: number, z: number, w: number, h: number, d = w, turn = 0) {
    pose.position.set(x, y, z);
    pose.scale.set(w, h, d);
    pose.rotation.set(0, turn, 0);
    pose.updateMatrix();
    target.push(pose.matrix.clone());
  }

  const trees = [
    [7, 0, -115, 14.5], [38, 0, -115, 12.7], [11, 0, -146, 7.1], [43, 0, -146, 6.1],
    [-7.0, .19, 31, 4.55], [7.35, .19, 31, 4.55], [-6.85, .19, -19.7, 3.25], [6.95, .19, -20.2, 3.27],
  ];
  for (const street of streets) {
    if ((street.belt + street.spoke) % 3 || street.length < 21) continue;
    const inset = street.width/2 + .73;
    trees.push([street.x + street.dz*inset, .10, street.z - street.dx*inset, 3.8 + street.belt*.27]);
  }
  for (const x of [-174,-126,-91,-56,53,82,116,146,191]) {
    trees.push([x, .06, bankAt(x)-6.1, 4.7 + Math.abs(x%8)*.19]);
  }
  for (const [x, ground, z, height] of trees) {
    block(x,z,height*.275);
    instance(trim, x, ground + .25, z, height*.091, .50, height*.091);
    instance(trim, x, ground + height*.23, z, height*.022, height*.38, height*.022);
    for (let i = 0; i < 8; i++) {
      const width = height * (.275 - .0255*i), level = ground + height*(.18 + i*.091);
      instance(foliage, x, level + height*.11, z, width, height*.36, width*.99, i*.946);
      for (let j = 0; j < 13; j++) {
        const angle = j*Math.PI*2/13 + i*.594;
        const diameter = height*(i % 2 ? .0085 : .013);
        instance(bulbs, x + Math.sin(angle)*width*.89, level + height*(.017 + .024*Math.sin(j*1.43)), z + Math.cos(angle)*width*.89, diameter, diameter);
        if ((j+i) % 5 === 0) instance(ribbons, x + Math.sin(angle+.18)*width*.92, level + height*.015, z + Math.cos(angle+.18)*width*.92, diameter*1.9, diameter*2.5);
      }
    }
    for (let spike = 0; spike < 5; spike++) {
      const angle = Math.PI/2 + spike * Math.PI*2/5;
      pose.position.set(x + Math.cos(angle)*height*.027, ground + height*.993 + Math.sin(angle)*height*.027, z);
      pose.scale.set(height*.012, height*.045, height*.017);
      pose.rotation.set(0, 0, angle-Math.PI/2);
      pose.updateMatrix();
      bulbs.push(pose.matrix.clone());
    }
  }

  function strand(x1: number, z1: number, x2: number, z2: number, y: number, sag: number, scale = 1) {
    const point = (t: number): [number, number, number] => [T.MathUtils.lerp(x1,x2,t), y - Math.sin(t*Math.PI)*sag, T.MathUtils.lerp(z1,z2,t)];
    for (let i = 0; i <= 18; i++) {
      const p = point(i/18);
      if (i) wire.push(...point((i-1)/18), ...p);
      instance(bulbs, p[0], p[1] - .042, p[2], (i % 3 ? .069 : .11)*scale, .095*scale);
    }
  }
  const districts = new Set<number>();
  for (const section of streets) {
    const reach = section.width/2 + 1.0;
    const height = 5.5 + section.belt*.33;
    const number = section.belt <= 2 && section.length > 28 ? 2 : 1;
    districts.add(section.spoke);
    for (let i = 0; i < number; i++) {
      const along = number === 1 ? 0 : (i - .5)*Math.min(section.length*.48,16);
      const x = section.x + section.dx*along, z = section.z + section.dz*along;
      const leftX = x - section.dz*reach, leftZ = z + section.dx*reach;
      const rightX = x + section.dz*reach, rightZ = z - section.dx*reach;
      strand(leftX, leftZ, rightX, rightZ, height, .75, 1.55);
      block(leftX,leftZ,.08);
      block(rightX,rightZ,.08);
      instance(trim, leftX, height*.5, leftZ, .065, height);
      instance(trim, rightX, height*.5, rightZ, .065, height);
      instance(bulbs, x, height-.95, z, .21, .3);
    }
  }
  for (let x = -232; x < 249; x += 14) {
    const z = bankAt(x)-3.34, end = x+14;
    strand(x, z, end, bankAt(end)-3.34, 4.15, .68, 1.45);
    block(x,z,.10);
    instance(trim, x, 2.07, z, .086, 4.14);
  }
  for (const z of [-20.6, 9.9, 26.2, 42.7]) {
    strand(-8.5, z, 8.5, z, 6.5, 1.05);
    for (const x of [-8.5, 8.5]) instance(trim, x, 3.29, z, .043, 6.51);
  }
  for (const x of [-24, 24]) {
    strand(x, -8.65, x, 8.65, 6.3, 1);
    for (const z of [-8.65, 8.65]) instance(trim, x, 3.2, z, .045, 6.32);
  }
  for (const [x, z, turn] of [[-7.55, 17.1, Math.PI/2], [7.55, 17.1, -Math.PI/2], [-14.4, 9.03, 0], [16.2, 9.03, 0]]) {
    const y = 4.25;
    const wreath = new T.Mesh(new T.TorusGeometry(.59, .12, 7, 28), needles);
    wreath.position.set(x,y,z);
    wreath.rotation.y = turn;
    group.add(wreath);
    for (let i = 0; i < 11; i++) {
      const angle = i / 11 * Math.PI * 2;
      instance(bulbs, x + Math.cos(angle)*.60*Math.cos(turn), y + Math.sin(angle)*.60, z + Math.cos(angle)*.60*Math.sin(turn), .042, .042);
    }
    for (const side of [-1, 1]) {
      pose.position.set(x + .16*side*Math.cos(turn), y - .6, z + .16*side*Math.sin(turn));
      pose.scale.set(.32, .14, .082);
      pose.rotation.set(0, -turn, side*.36);
      pose.updateMatrix();
      ribbons.push(pose.matrix.clone());
    }
  }

  function build(geometry: T.BufferGeometry, material: T.Material, matrices: T.Matrix4[]) {
    const mesh = new T.InstancedMesh(geometry, material, matrices.length);
    matrices.forEach((matrix, i) => mesh.setMatrixAt(i, matrix));
    group.add(mesh);
    return mesh;
  }
  const snowForms: T.Matrix4[] = [], coal: T.Matrix4[] = [], felt: T.Matrix4[] = [], wool: T.Matrix4[] = [], carrot: T.Matrix4[] = [];
  const snowmen = [
    [-7.13, .245, 13.15, .91, 1.33], [7.12, .245, 16.8, .84, -1.22],
    [-10.4, .245, -6.05, .74, -.23], [13.06, .245, 6.75, .82, 2.78],
    [-22.3, .245, 6.15, .74, 2.93], [-6.86, .21, 27.1, .71, 1.12],
    [5.73, .24, -17.2, .65, -.87], [8.2, .04, -111, 1.20, .55],
    [34.2, .04, -115.5, .90, -.14], [-68, .08, bankAt(-68)-4.5, .88, 2.19],
    [65, .08, bankAt(65)-5.1, .87, -1.96], [136, .08, bankAt(136)-5, .98, -1.41],
  ];
  for (const [x, base, z, size, turn] of snowmen) {
    block(x,z,.53*size);
    const fx = Math.sin(turn), fz = Math.cos(turn), rx = Math.cos(turn), rz = -Math.sin(turn);
    const detail = (target: T.Matrix4[], side: number, y: number, face: number, w: number, h: number, d = w) =>
      instance(target, x + (side*rx+face*fx)*size, base+y*size, z + (side*rz+face*fz)*size, w*size, h*size, d*size, turn);
    detail(snowForms, 0, .48, 0, .53, .53, .52);
    detail(snowForms, 0, 1.15, 0, .375, .42, .366);
    detail(snowForms, 0, 1.708, 0, .265, .279, .268);
    detail(wool, 0, 1.453, 0, .30, .065, .306);
    detail(wool, -.176, 1.27, .318, .066, .180, .029);
    detail(felt, 0, 1.948, 0, .295, .044, .29);
    detail(felt, 0, 2.04, 0, .201, .205, .20);
    for (const side of [-1,1]) detail(coal, side*.078, 1.76, .253, .031, .032);
    for (let i = 0; i < 3; i++) detail(coal, -.04+i*.041, 1.605+.015*Math.abs(i-1), .255, .015, .018);
    for (const y of [.94, 1.14, 1.31]) detail(coal, 0, y, .357, .033, .038);
    detail(carrot, 0, 1.685, .35, .048, .048, .20);
    detail(snowForms, .16, .042, -.13, .78, .062, .72);
  }
  for (const edge of [-1, 1]) {
    for (const along of [-27.2,-24.7,-18.3,-12.2,12.65,14.98,18.65,22.9,25.7]) {
      const radius = .27 + Math.abs(along%3)*.11;
      const thickness = .09 + Math.abs(along%1)*.07;
      instance(snowForms, edge*5.08, .14, along, radius, thickness, 1.16+radius*.63, .10);
      instance(snowForms, along, .14, edge*5.08, 1.27+radius*.46, thickness, radius, .03);
    }
  }

  const canopy = build(new T.ConeGeometry(1, 1, 15, 2), needles, foliage);
  foliage.forEach((_, i) => canopy.setColorAt(i, new T.Color().setScalar(.72 + (i*11 % 9)*.043)));
  build(new T.CylinderGeometry(1, 1, 1, 10), metal, trim);
  build(new T.SphereGeometry(1, 9, 6), red, ribbons);
  const lights = build(new T.SphereGeometry(1, 8, 5), gold, bulbs);
  bulbs.forEach((_, i) => lights.setColorAt(i, i % 5 ? pearl : blue));
  const snow = new T.MeshStandardMaterial({ color: '#e5efff', roughness: .94 });
  const pebble = new T.MeshStandardMaterial({ color: '#2f3139', roughness: .87 });
  const cloth = new T.MeshStandardMaterial({ color: '#9e3548', roughness: .89 });
  build(new T.SphereGeometry(1, 14, 10), snow, snowForms).name = 'Roadside snow drifts and snow figures';
  build(new T.SphereGeometry(1, 8, 6), pebble, coal);
  build(new T.CylinderGeometry(1, 1.13, 1, 12), pebble, felt);
  build(new T.SphereGeometry(1, 12, 6), cloth, wool);
  build(new T.ConeGeometry(1, 1, 9).rotateX(Math.PI/2), new T.MeshStandardMaterial({ color: '#e99956', roughness: .80 }), carrot);
  const cables = new T.BufferGeometry().setAttribute('position', new T.Float32BufferAttribute(wire, 3));
  group.add(new T.LineSegments(cables, new T.LineBasicMaterial({ color: '#464635' })));

  return {
    districtCount: districts.size,
    snowmanCount: snowmen.length,
    update(supply: number) {
      gold.emissiveIntensity = supply * 2.65;
      gold.color.setRGB(.31 + supply*.60, .23 + supply*.47, .14 + supply*.30);
    },
  };
}
