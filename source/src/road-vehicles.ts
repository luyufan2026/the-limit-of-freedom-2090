import * as T from 'three';
import { batchRigPart, groundShadow } from './street-life';
import { trimLine, vehicleShell, type ShellSection } from './vehicle-form';

export type CarKind = 'capsule' | 'shuttle' | 'sculpted';

const capsule: readonly ShellSection[] = [
  [-2.40,.035,.42,.47],[-2.34,.46,.32,.60],[-2.15,.80,.25,.73],
  [-1.79,.96,.22,.80],[-.95,1.01,.215,.81],[.78,1.01,.215,.81],
  [1.64,.94,.22,.76],[2.12,.70,.27,.63],[2.38,.25,.36,.53],[2.42,.025,.43,.46],
];
const capsuleGlass: readonly ShellSection[] = [
  [-1.91,.05,.706,.73],[-1.78,.43,.706,.81],[-1.43,.68,.705,1.015],
  [-.78,.80,.707,1.232],[.18,.83,.708,1.279],[.88,.75,.707,1.17],
  [1.45,.57,.706,.95],[1.82,.30,.705,.80],[1.97,.035,.706,.73],
];
const shuttleBody: readonly ShellSection[] = [
  [-2.63,.025,.50,.64],[-2.57,.66,.29,.97],[-2.38,1.02,.24,1.11],[-1.99,1.04,.22,1.11],
  [1.92,1.04,.22,1.11],[2.35,1.03,.23,1.09],[2.58,.65,.33,.92],[2.65,.025,.53,.66],
];
const shuttleGlass: readonly ShellSection[] = [
  [-2.55,.035,1.00,1.07],[-2.49,.69,.98,1.49],[-2.23,.99,.96,1.74],[-1.81,1.015,.95,1.82],
  [1.80,1.015,.95,1.82],[2.22,.97,.96,1.73],[2.50,.64,.99,1.47],[2.57,.035,1.025,1.10],
];
const shuttleRoof: readonly ShellSection[] = [
  [-2.43,.025,1.48,1.53],[-2.32,.57,1.47,1.71],[-2.04,.92,1.48,1.85],[-1.64,.97,1.49,1.89],
  [1.63,.97,1.49,1.89],[2.02,.90,1.48,1.85],[2.32,.55,1.47,1.70],[2.42,.025,1.48,1.53],
];
const bladeBody: readonly ShellSection[] = [
  [-2.28,.035,.31,.40],[-2.14,.65,.21,.57],[-1.63,.89,.20,.72],[-.70,.88,.185,.77],
  [.60,.80,.185,.77],[1.36,.80,.21,.67],[1.95,.65,.26,.55],[2.35,.025,.36,.39],
];
const bladeGlass: readonly ShellSection[] = [
  [-1.77,.03,.62,.67],[-1.61,.46,.64,.83],[-1.10,.69,.71,1.085],[-.46,.73,.715,1.18],
  [.39,.68,.71,1.12],[1.06,.59,.67,.95],[1.62,.35,.56,.73],[1.84,.025,.54,.57],
];

// Body seams follow the form of the shell at a loft station.
function shellSeam([z, halfWidth, bottom, top]: ShellSection, corners: number, from: number, to: number, radius: number) {
  const arch = (value: number) => Math.sign(value) * Math.abs(value) ** corners;
  const points = Array.from({ length: 10 }, (_, i): [number, number, number] => {
    const theta = T.MathUtils.lerp(from, to, i / 9);
    return [
      (halfWidth + .004) * arch(Math.cos(theta)),
      (top + bottom) / 2 + ((top - bottom) / 2 + .004) * arch(Math.sin(theta)),
      z + .046 * Math.sin(theta),
    ];
  });
  return trimLine(points, radius, 18);
}

export function buildRoadVehicle(kind: CarKind, paint: string, daylight: T.Texture) {
  const group = new T.Group();
  group.name = kind;
  group.position.y = .16;
  const shuttle = kind === 'shuttle';
  const sculpted = kind === 'sculpted';
  const shadow = groundShadow(shuttle ? 1.08 : .99, shuttle ? 2.55 : 2.29, .32);
  shadow.position.y = -.091;
  group.add(shadow);

  const pearl = new T.MeshPhysicalMaterial({
    color: paint, envMap: daylight, envMapIntensity: .74,
    roughness: .28, metalness: .47, clearcoat: .65, clearcoatRoughness: .22,
  });
  const visor = new T.MeshPhysicalMaterial({
    color: '#20292f', envMap: daylight, envMapIntensity: 1.28,
    roughness: .19, metalness: .47, clearcoat: .84, clearcoatRoughness: .13,
  });
  const accent = new T.MeshStandardMaterial({
    color: '#adaca0', envMap: daylight, envMapIntensity: .64,
    metalness: .52, roughness: .34,
  });
  const amber = new T.MeshBasicMaterial({ color: '#ffdfae' });
  const red = new T.MeshBasicMaterial({ color: '#ec4e32' });

  const add = (geometry: T.BufferGeometry, material: T.Material) => {
    const mesh = new T.Mesh(geometry, material);
    mesh.receiveShadow = true;
    group.add(mesh);
    return mesh;
  };

  const lightStrip = (points: [number, number, number][], size: number, lamp: T.Material) => {
    add(trimLine(points, size * 1.42), visor);
    const lens = points.map(([x, y, z]): [number, number, number] => [x, y, z + Math.sign(z) * size * .84]);
    add(trimLine(lens, size), lamp);
  };

  if (shuttle) {
    add(vehicleShell(shuttleBody, .55), pearl);
    add(vehicleShell(shuttleGlass, .50), visor);
    add(vehicleShell(shuttleRoof, .52), pearl);
    lightStrip([[-.76,.70,2.49],[-.32,.65,2.62],[.32,.65,2.62],[.76,.70,2.49]], .017, amber);
    lightStrip([[-.79,.69,-2.46],[-.33,.63,-2.60],[.33,.63,-2.60],[.79,.69,-2.46]], .016, red);
    for (const side of [0,Math.PI]) {
      for (const station of [shuttleBody[3], shuttleBody[4]]) {
        add(shellSeam(station, .55, side - .72, side + .72, .005), visor);
      }
    }
  } else if (sculpted) {
    add(vehicleShell(bladeBody,.79), pearl);
    add(vehicleShell(bladeGlass,.78), visor);
    for (const side of [-1,1]) {
      const flare = vehicleShell([
        [-2.24,.018,.29,.32],[-2.06,.24,.25,.57],[-1.66,.37,.24,.81],[-1.16,.40,.37,.89],
        [-.65,.28,.31,.65],[-.12,.15,.24,.48],[.53,.27,.30,.63],[1.12,.36,.40,.78],
        [1.64,.31,.25,.72],[2.01,.18,.23,.53],[2.24,.02,.30,.34],
      ],.83);
      flare.translate(side*.67,0,0);
      add(flare,pearl);
      add(trimLine([
        [side*.91,.48,-1.72],[side*1.065,.58,-1.25],[side*.89,.41,-.63],
        [side*.76,.32,-.09],[side*.99,.51,.76],[side*1.00,.55,1.35],
      ],.014), accent);
      lightStrip([[side*.81,.51,1.83],[side*.72,.49,2.08],[side*.54,.46,2.26]], .016, amber);
    }
    lightStrip([[-.40,.53,-2.17],[0,.49,-2.25],[.40,.53,-2.17]], .014, red);
  } else {
    add(vehicleShell(capsule,.68), pearl);
    add(vehicleShell(capsuleGlass,.76), visor);
    for (const side of [-1,1]) {
      add(trimLine([
        [side*.55,.59,-2.25],[side*.83,.61,-2.02],[side*.99,.63,-1.40],
        [side*1.01,.63,.40],[side*.93,.59,1.68],[side*.53,.54,2.26],
      ],.012), accent);
    }
    for (const side of [0,Math.PI]) {
      for (const station of [capsule[4], capsule[5]]) {
        add(shellSeam(station, .68, side - .82, side + .82, .005), visor);
      }
    }
    lightStrip([[-.56,.54,2.25],[-.29,.49,2.37],[.29,.49,2.37],[.56,.54,2.25]], .015, amber);
    lightStrip([[-.57,.55,-2.28],[-.29,.51,-2.38],[.29,.51,-2.38],[.57,.55,-2.28]], .015, red);
  }

  batchRigPart(group);
  const wheels: T.Vector3[] = [];
  const wheelbase = shuttle ? 1.57 : sculpted ? 1.37 : 1.35;
  for (const side of [-1,1]) for (const axle of [-1,1]) {
    wheels.push(new T.Vector3(side*(shuttle ? .86 : .83),.22,axle*wheelbase));
  }
  const headlight = amber.color.clone(), taillight = red.color.clone();
  return { group, wheels, paint: pearl, light(power: number) {
    amber.color.copy(headlight).multiplyScalar(.04+power*.96);
    red.color.copy(taillight).multiplyScalar(.04+power*.96);
  } };
}
