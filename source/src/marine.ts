import * as T from 'three';
import { batchRigPart } from './street-life';
import { trimLine, vehicleShell, type ShellSection } from './vehicle-form';

type BoatKind = 'manta' | 'foil';
const waterline = -1.15;

const mantaHull: readonly ShellSection[] = [
  [-.51,.005,.010,.014],[-.46,.27,-.004,.025],[-.36,.46,-.011,.043],[-.14,.53,-.016,.062],
  [.12,.51,-.017,.054],[.31,.40,-.012,.043],[.44,.21,-.005,.029],[.52,.008,.013,.016],
];
const foilHull: readonly ShellSection[] = [
  [-.50,.010,.015,.019],[-.46,.28,-.002,.032],[-.35,.48,-.012,.048],[-.13,.53,-.018,.065],
  [.13,.46,-.016,.045],[.34,.27,-.008,.033],[.49,.12,.002,.021],[.55,.008,.011,.015],
];

function makeVessel(kind: BoatKind, finish: string, length: number, daylight: T.Texture) {
  const model = new T.Group();
  model.name = kind;
  const foil = kind === 'foil';
  const width = length * (foil ? .26 : .30);
  const ceramic = new T.MeshPhysicalMaterial({
    color: finish, roughness: .235, metalness: .46, envMap: daylight, envMapIntensity: .95,
    clearcoat: .72, clearcoatRoughness: .21,
  });
  const silver = new T.MeshPhysicalMaterial({
    color: '#b1c7cc', roughness: .27, metalness: .56, envMap: daylight, envMapIntensity: .92,
    clearcoat: .49,
  });
  const dark = new T.MeshPhysicalMaterial({
    color: '#173742', roughness: .17, metalness: .40, envMap: daylight, envMapIntensity: 1.15,
    clearcoat: .87, clearcoatRoughness: .17, emissive: '#2b677b', emissiveIntensity: foil ? .16 : .048,
  });
  const cutout = new T.MeshPhysicalMaterial({
    color: '#2a5c6a', roughness: .25, metalness: .29, envMap: daylight, envMapIntensity: .72,
    clearcoat: .69, emissive: '#48a6c2', emissiveIntensity: foil ? .45 : .20,
  });
  const glow = new T.MeshBasicMaterial({ color: foil ? '#7dd9f1' : '#b7d4dc' });

  function add(geometry: T.BufferGeometry, material: T.Material) {
    const mesh = new T.Mesh(geometry,material);
    mesh.receiveShadow=true;
    model.add(mesh);
    return mesh;
  }
  function shell(profile: readonly ShellSection[], material: T.Material, offset = 0) {
    const stations: ShellSection[] = profile.map(([z,breadth,bottom,top]) => [z*length,breadth*width,bottom*length,top*length]);
    const geometry = vehicleShell(stations,.86,26);
    geometry.translate(offset*width,0,0);
    return add(geometry,material);
  }
  function line(points: readonly (readonly [number,number,number])[], radius: number, material: T.Material) {
    const worldPoints = points.map(([x,y,z]) => [x*width,y*length,z*length] as const);
    return add(trimLine(worldPoints,radius*length),material);
  }
  function oval(side: number, x: number, y: number, z: number, long: number, tall: number, sweep: number) {
    const outline = new T.SphereGeometry(1,20,12);
    outline.scale(width*.072,length*tall*1.13,length*long*1.06);
    outline.rotateX(sweep);
    outline.translate(side*width*x,length*y,length*z);
    add(outline,silver);
    const glazing = new T.SphereGeometry(1,22,12);
    glazing.scale(width*.060,length*tall,length*long);
    glazing.rotateX(sweep);
    glazing.translate(side*width*(x+.02),length*y,length*z);
    add(glazing,cutout);
  }

  shell(foil ? foilHull : mantaHull, ceramic);
  shell([
    [-.43,.010,.029,.031],[-.34,.19,.031,.051],[-.22,.35,.048,.080],[-.07,.36,.053,.105],
    [.09,.32,.048,.097],[.22,.25,.040,.072],[.38,.10,.025,.037],[.44,.006,.025,.027],
  ],ceramic);
  shell([
    [-.33,.005,.049,.051],[-.27,.15,.051,.071],[-.16,.25,.058,.091],[-.058,.29,.058,.108],
    [.07,.26,.049,.103],[.19,.21,.041,.078],[.30,.12,.032,.049],[.38,.005,.028,.031],
  ],dark);

  for (const side of [-1,1]) {
    shell([
      [-.49,.012,.006,.012],[-.41,.10,.014,.034],[-.28,.19,.027,.054],[-.08,.21,.028,.060],
      [.11,.18,.025,.050],[.28,.11,.018,.036],[.43,.009,.009,.012],
    ],silver,side*(foil ? .285 : .322));
    oval(side,foil ? .43 : .472,.044,foil ? .11 : -.051,foil ? .158 : .126,foil ? .012 : .015,foil ? -.068 : .085);
    if (foil) oval(side,.37,.065,-.19,.108,.022,.16);
    line([
      [side*.20,.016,-.475],[side*.365,.025,-.31],[side*.477,.034,-.12],[side*.435,.028,.095],[side*.29,.022,.33],[side*.085,.016,.49],
    ],.00095, dark);
    line([
      [side*.45,.026,-.165],[side*.485,.026,-.06],[side*.474,.024,.055],[side*.415,.021,.172],
    ],foil ? .00115 : .00069,glow);
  }
  batchRigPart(model);
  const bulb = glow.color.clone();
  return { model, length, width, light(power: number) {
    glow.color.copy(bulb).multiplyScalar(.06+power*.94);
    dark.emissiveIntensity = power*(foil ? .16 : .048);
    cutout.emissiveIntensity = power*(foil ? .45 : .20);
  } };
}

function waterLight() {
  const geometry = new T.PlaneGeometry(1,1);
  const material = new T.ShaderMaterial({
    transparent:true,
    depthWrite:false,
    vertexShader:`
      varying vec2 lampPoint;
      void main(){ lampPoint=uv*2.-1.;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }
    `,
    fragmentShader:`
      varying vec2 lampPoint;
      void main(){
        vec2 p=lampPoint;
        float halo=exp(-dot(p,p)*4.1);
        float ripples=.60+.40*sin(p.y*39.+sin(p.x*12.)*1.4);
        gl_FragColor=vec4(.14,.53,.71,halo*ripples*.3*(1.-smoothstep(.72,1.,length(p))));
        #include <colorspace_fragment>
      }
    `,
  });
  return new T.Mesh(geometry,material);
}

function wakeMaterial(time: { value: number }, thrust: { value: number }) {
  return new T.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    uniforms: { time, thrust },
    vertexShader: `
      varying vec2 wakeUV;
      void main() { wakeUV = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }
    `,
    fragmentShader: `
      varying vec2 wakeUV;
      uniform float time, thrust;
      float hash(vec2 p) {return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}
      float noise(vec2 p) {
        vec2 i=floor(p), f=fract(p), w=f*f*(3.-2.*f);
        return mix(mix(hash(i),hash(i+vec2(1,0)),w.x),mix(hash(i+vec2(0,1)),hash(i+vec2(1,1)),w.x),w.y);
      }
      void main() {
        vec2 uv = wakeUV;
        float cross = abs(uv.x-.5);
        float phase = noise(vec2(uv.x*31.-time*.33, uv.y*56.+time*1.32));
        float edge = abs(cross - (.024+uv.y*.43) + (phase-.5)*(.011+uv.y*.031));
        float tail = exp(-edge*(78.-uv.y*40.))*.59;
        float churn = exp(-cross*(19.5-uv.y*11.))*exp(-uv.y*4.5)*.76;
        float fade = (1.-smoothstep(.28,1.,uv.y))*smoothstep(0.,.047,uv.y);
        float texture = smoothstep(.12,.92,phase);
        gl_FragColor = vec4(.61,.67,.67,(tail+churn)*fade*texture*.53*thrust);
        #include <colorspace_fragment>
      }
    `,
  });
}

export function addMarineTraffic(scene: T.Scene, daylight: T.Texture) {
  const fleet = new T.Group();
  fleet.name = 'Harbor traffic';
  scene.add(fleet);
  const time = { value: 0 };
  const thrust = { value: 1 };
  const foam = wakeMaterial(time, thrust);
  const lanes = [
    { kind: 'foil', color: '#bcd4db', length: 24, x: 20, z: 84, span: 194, width: 3, phase: 1.10, rate: .019 },
    { kind: 'manta', color: '#d4d9d5', length: 23, x: -43, z: 95, span: 174, width: 3, phase: 1.74, rate: -.016 },
    { kind: 'manta', color: '#ced8df', length: 19, x: -6, z: 106, span: 158, width: 3, phase: 1.77, rate: .037 },
    { kind: 'foil', color: '#d0d3d1', length: 17, x: 33, z: 114, span: 176, width: 3, phase: 1.41, rate: -.030 },
    { kind: 'manta', color: '#bacfd2', length: 13, x: -82, z: 122, span: 69, width: 2, phase: 1.21, rate: .049 },
    { kind: 'foil', color: '#d5dde0', length: 12, x: 67, z: 130, span: 111, width: 2, phase: 1.63, rate: -.045 },
  ] as const;
  const vessels = lanes.map(lane => {
    const { model, width, length, light: cabin } = makeVessel(lane.kind, lane.color, lane.length, daylight);
    const ship = new T.Group();
    fleet.add(ship);
    ship.add(model);
    const wakeLength = length * (lane.kind === 'foil' ? 3.18 : 2.65);
    const wake = new T.Mesh(new T.PlaneGeometry(width * 5.0, wakeLength), foam);
    wake.rotation.x = -Math.PI / 2;
    wake.position.set(0, .034, -length*.49-wakeLength*.49);
    wake.layers.set(1);
    ship.add(wake);
    const light = lane.kind === 'foil' ? waterLight() : undefined;
    if (light) {
      light.scale.set(width*2.35,length*1.04,1);
      light.rotation.x = -Math.PI/2;
      light.position.set(0,.038,-length*.04);
      light.layers.set(1);
      ship.add(light);
    }
    return { ...lane, model, ship, wake, light, cabin };
  });

  function update(travel: number, elapsed = travel, speed = 1) {
    time.value = elapsed;
    thrust.value = speed;
    for (const vessel of vessels) {
      const t = vessel.phase + travel*vessel.rate;
      vessel.ship.position.set(vessel.x+Math.cos(t)*vessel.span, waterline, vessel.z+Math.sin(t)*vessel.width);
      const dx = -Math.sin(t)*vessel.span*vessel.rate;
      const dz = Math.cos(t)*vessel.width*vessel.rate;
      vessel.ship.rotation.y = Math.atan2(dx,dz);
      vessel.model.position.y = Math.sin(t*3+elapsed*1.03)*.038;
      vessel.model.rotation.z = Math.sin(t*4+elapsed*.76)*.025;
      vessel.wake.visible = speed > 0;
      if (vessel.light) vessel.light.visible = speed > .15;
      vessel.cabin(speed);

    }
  }
  update(0);
  return { fleet, update };
}
