import * as T from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import type { PersonalMode } from './perception';

const up = new T.Vector3(0,1,0);
const tint = (color: string, roughness = .55, metalness = .19) => new T.MeshStandardMaterial({color,roughness,metalness});
const light = (color: string) => new T.MeshBasicMaterial({color,toneMapped:false});

function ball(group: T.Group, material: T.Material, x: number,y: number,z: number, sx: number,sy: number,sz: number) {
  const mesh = new T.Mesh(new T.SphereGeometry(1,20,14),material);
  mesh.position.set(x,y,z); mesh.scale.set(sx,sy,sz); group.add(mesh);
  return mesh;
}
function block(group: T.Group, material: T.Material, x: number,y: number,z: number, width: number,height: number,depth: number, bevel = .055) {
  const mesh = new T.Mesh(new RoundedBoxGeometry(width,height,depth,2,bevel),material);
  mesh.position.set(x,y,z); group.add(mesh);
  return mesh;
}
function limb(group: T.Group, material: T.Material, start: T.Vector3Tuple, end: T.Vector3Tuple, base: number, tip: number) {
  const a = new T.Vector3(...start), b = new T.Vector3(...end), axis = b.clone().sub(a);
  const mesh = new T.Mesh(new T.CylinderGeometry(tip,base,axis.length(),9),material);
  mesh.position.copy(a).lerp(b,.5);
  mesh.quaternion.setFromUnitVectors(up,axis.normalize());
  group.add(mesh);
}

function mora() {
  const root = new T.Group(), crown = new T.Group(), bark = tint('#633f28',.9), sap = tint('#bb8543',.72);
  const leaves = [tint('#287a3e',.70),tint('#49994b',.68),tint('#acc260',.58)];
  const eye = light('#eaffba'), hollow = tint('#212e12',.95);
  const trunk = new T.Mesh(new T.LatheGeometry(
    [[.09,-.76],[.32,-.64],[.29,-.44],[.235,-.14],[.22,.25],[.14,.57],[0,.69]].map(([x,y])=>new T.Vector2(x,y)),19),bark);
  root.add(trunk,crown);
  crown.position.y=.64;
  for (const dir of [-1,1]) {
    limb(root,bark,[dir*.12,-.48,0],[dir*.48,-.73,.20],.15,.05);
    limb(root,bark,[dir*.14,-.57,-.02],[dir*.37,-.76,-.29],.125,.035);
    limb(root,bark,[dir*.13,-.29,0],[dir*.49,.04,.12],.095,.045);
    limb(root,sap,[dir*.49,.04,.12],[dir*.58,.21,.16],.046,.021);
    limb(crown,bark,[dir*.08,-.46,0],[dir*.36,.02,-.12],.09,.045);
    ball(root,sap,dir*.095,-.04,.175,.084,.108,.066);
    ball(root,hollow,dir*.093,-.024,.22,.046,.066,.028);
    ball(root,eye,dir*.090,-.016,.247,.026,.042,.009);
  }
  for(let i=0;i<9;i++){
    const angle=i*Math.PI*2/9;
    const size=.25+(i%3)*.039;
    ball(crown,leaves[i%3],Math.cos(angle)*.31,.06+(i%3)*.12,Math.sin(angle)*.24,size,size*.82,size*.87);
  }
  ball(crown,leaves[2],-.095,.38,.018,.30,.22,.255);
  for(const [x,y,z] of [[.41,.59,.22],[-.47,.66,.13],[.27,.89,.26]]) ball(root,light('#d2f18f'),x,y,z,.029,.041,.022);
  return { root, animate(time: number) { crown.rotation.z = Math.sin(time*2.1)*.10; } };
}

function pulse() {
  const root = new T.Group(), head = new T.Group();
  const body = tint('#9dbace',.22,.72), black = tint('#182936',.29,.50), edge = tint('#527588',.31,.68), cyan = light('#90eaff');
  const optic = new T.Group();
  root.add(head); head.add(optic); head.position.y=.46;
  block(head,body,0,.05,0,.80,.56,.49,.08);
  block(head,black,0,.02,.236,.68,.30,.075,.04);
  for(const side of [-1,1]){
    block(head,edge,side*.409,.05,0,.12,.34,.30,.04);
    block(optic,cyan,side*.164,.016,.279,.16,.055,.016,.012);
    block(root,body,side*.39,-.17,.0,.21,.25,.30);
    block(root,edge,side*.43,-.36,.015,.17,.31,.21);
    block(root,cyan,side*.37,-.195,.162,.07,.019,.021,.005);
    block(root,black,side*.144,-.62,0,.15,.29,.19);
    block(root,body,side*.145,-.755,.075,.22,.13,.31,.035);
  }
  block(root,black,0,.22,0,.27,.23,.25);
  block(root,body,0,-.19,0,.60,.51,.37);
  block(root,black,0,-.15,.184,.36,.23,.035,.028);
  block(root,cyan,0,-.15,.214,.145,.045,.02,.012);
  limb(head,edge,[.26,.27,-.11],[.37,.56,-.14],.023,.012);
  ball(head,cyan,.37,.56,-.14,.031,.035,.03);
  return { root, animate(time: number) {
    head.rotation.y = Math.sin(time*1.4)*.21;
    optic.scale.y = 1-.93*Math.max(0,Math.sin(time*1.38))**56;
  }};
}

function lumi() {
  const root = new T.Group(), head = new T.Group();
  const ivory = tint('#dcc1a0',.56), tux = tint('#202833',.36), satin = tint('#5d645d',.34), gold = tint('#d7b065',.3,.58);
  const hair=tint('#aab7ad',.56), dark=tint('#412c24',.65), pin=light('#fff0bc');
  root.add(head); head.position.y=.55;
  ball(head,ivory,0,.05,0,.286,.378,.26);
  ball(head,ivory,0,-.166,.032,.231,.204,.214);
  ball(head,hair,-.055,.262,-.049,.286,.201,.252).rotation.z=.26;
  ball(head,hair,.188,.132,-.102,.119,.245,.188).rotation.z=-.25;
  ball(head,ivory,0,.006,.238,.055,.092,.075);
  for(const side of [-1,1]){
    ball(head,ivory,side*.272,.005,-.015,.058,.104,.075);
    ball(head,dark,side*.114,.083,.231,.047,.022,.036);
    const frame=new T.Mesh(new T.TorusGeometry(.077,.009,6,22),gold);
    frame.position.set(side*.113,.077,.27); head.add(frame);
    ball(head,hair,side*.062,-.106,.232,.076,.026,.036).rotation.z=side*.2;
  }
  block(head,gold,0,.092,.291,.073,.015,.014,.004);
  ball(head,dark,0,-.164,.238,.065,.015,.018);
  const coat = new T.Mesh(new T.LatheGeometry(
    [[.47,-.76],[.42,-.54],[.48,-.31],[.57,-.08],[.49,.036],[.24,.15],[.08,.18]].map(([x,y])=>new T.Vector2(x,y)),24),tux);
  coat.scale.z=.62;
  root.add(coat);
  ball(root,ivory,0,.18,0,.134,.156,.112);
  block(root,ivory,0,-.067,.276,.22,.41,.12,.024);
  for (const side of [-1,1]) {
    const lapel=block(root,satin,side*.144,-.065,.309,.12,.42,.039,.019);
    lapel.rotation.z=side*.39;
    ball(root,tux,side*.064,.065,.337,.076,.048,.039).rotation.z=side*.24;
  }
  block(root,gold,0,.06,.364,.052,.068,.041,.015);
  const chin=ball(root,pin,.30,-.12,.287,.031,.030,.016);
  limb(root,gold,[.298,-.125,.287],[.181,-.34,.319],.013,.012);
  limb(root,gold,[.181,-.34,.319],[.08,-.35,.331],.013,.012);
  return { root, animate(time: number) {
    head.rotation.y = -.055 + Math.sin(time*1.45)*.13;
    head.rotation.x = .06*Math.sin(time*1.9);
    chin.scale.setScalar(.029 + .002*Math.sin(time*2.5));
  }};
}

const factories = { rainforest:mora,cyberpunk:pulse,french:lumi };

export function createAssistantPortraits(renderer: T.WebGLRenderer, host: HTMLElement) {
  const scene = new T.Scene();
  const camera = new T.OrthographicCamera(-1.16,1.16,1.16,-1.16,.2,20);
  camera.position.set(1.8,.67,5.5);
  camera.lookAt(0,.095,0);
  const ambient = new T.HemisphereLight('#e0f4ff','#49455a',2.12);
  const key = new T.DirectionalLight('#fff0d7',2.45);
  key.position.set(-2.3,3.8,4.5);
  const rim = new T.DirectionalLight('#6bcfff',1.45);
  rim.position.set(1.6,2,-3);
  scene.add(ambient,key,rim);
  const models = new Map<PersonalMode, ReturnType<typeof mora>>();
  const anchors = new Map<PersonalMode, HTMLSpanElement>();
  const size = new T.Vector2();
  return {
    bind(id: PersonalMode, element: HTMLSpanElement | null) { if(element) anchors.set(id,element); else anchors.delete(id); },
    render(mode: PersonalMode, amount: number, time: number, reduced: boolean) {
      const anchor = anchors.get(mode);
      if(!anchor || amount <= 0) return;
      const area = host.getBoundingClientRect(), bounds = anchor.getBoundingClientRect();
      if(bounds.width < 1 || bounds.height < 1 || bounds.top >= area.bottom || bounds.bottom <= area.top || bounds.left >= area.right || bounds.right <= area.left) return;
      const view = { x:bounds.left-area.left, y:area.bottom-bounds.bottom, w:bounds.width, h:bounds.height };
      const clip = { x:Math.max(view.x,0),y:Math.max(view.y,0) };
      let model=models.get(mode);
      if(!model){ model=factories[mode](); models.set(mode,model); }
      const beat = reduced ? 0 : time;
      model.animate(beat);
      model.root.rotation.y = .15*Math.sin(beat*1.16);
      model.root.position.y = .045*Math.sin(beat*2.1);
      key.intensity = 1.45 + amount*1.0;
      const autoClear=renderer.autoClear;
      renderer.autoClear=false;
      renderer.setViewport(view.x,view.y,view.w,view.h);
      renderer.setScissor(clip.x,clip.y,Math.min(view.x+view.w,area.width)-clip.x,Math.min(view.y+view.h,area.height)-clip.y);
      renderer.setScissorTest(true);
      renderer.clearDepth();
      scene.add(model.root);
      renderer.render(scene,camera);
      scene.remove(model.root);
      renderer.setScissorTest(false);
      renderer.getSize(size);
      renderer.setViewport(0,0,size.x,size.y);
      renderer.autoClear=autoClear;
    },
    dispose() {
      const geometry=new Set<T.BufferGeometry>(), material=new Set<T.Material>();
      for(const {root} of models.values()) root.traverse(node=>{
        if(node instanceof T.Mesh){geometry.add(node.geometry); material.add(node.material as T.Material);}
      });
      geometry.forEach(item=>item.dispose()); material.forEach(item=>item.dispose());
    },
  };
}
