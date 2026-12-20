import * as T from 'three';
import type { PersonalMode } from '../perception';

/** Original, deliberately provisional 3D sets. The room footprint and furniture remain fixed during blending. */
export function createRoom(host: HTMLElement, owner: PersonalMode | null, year: number) {
  const scene = new T.Scene();
  const camera = new T.PerspectiveCamera(45, 1, .1, 100);
  const renderer = new T.WebGLRenderer({ antialias: true, powerPreference: 'low-power' });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio,1.35));
  renderer.toneMapping = T.ACESFilmicToneMapping;
  renderer.shadowMap.enabled = true;
  host.appendChild(renderer.domElement);
  const mode = owner ?? (year === 2085 ? 'rainforest' : 'cyberpunk');
  scene.background = new T.Color('#b9c2cd');
  scene.add(new T.HemisphereLight('#f0e8db','#454b58',2.2));
  const light = new T.DirectionalLight('#fbd6aa', 3.8);
  light.position.set(-4,8,4); light.castShadow = true;
  light.shadow.mapSize.set(1024,1024); scene.add(light);
  const materials = new Set<T.MeshStandardMaterial>();
  const geometries = new Set<T.BufferGeometry>();
  const physical = new T.Group(), overlays = new T.Group();
  scene.add(physical,overlays);
  const paint = (color: string, metalness = 0) => { const m = new T.MeshStandardMaterial({color,roughness:.66,metalness}); materials.add(m); return m; };
  const wall = paint('#b4b1aa'), wood = paint(mode === 'cyberpunk' ? '#5e676d' : '#6b4e36'), glass = paint('#435866', .38), dark = paint('#272f34');
  const accent = paint(mode === 'rainforest' ? '#496d3d' : mode === 'cyberpunk' ? '#4566b8' : '#af926b', .15);
  function mesh(group: T.Group, geometry: T.BufferGeometry, material: T.MeshStandardMaterial, x: number,y: number,z: number) {
    geometries.add(geometry); const object = new T.Mesh(geometry,material);
    object.position.set(x,y,z); object.castShadow = object.receiveShadow = true; group.add(object); return object;
  }
  const box = (group:T.Group, m:T.MeshStandardMaterial,w:number,h:number,d:number,x:number,y:number,z:number) => mesh(group,new T.BoxGeometry(w,h,d),m,x,y,z);
  const cylinder = (group:T.Group,m:T.MeshStandardMaterial,r:number,h:number,x:number,y:number,z:number) => mesh(group,new T.CylinderGeometry(r,r*.85,h,24),m,x,y,z);
  const orb = (group:T.Group,m:T.MeshStandardMaterial,r:number,x:number,y:number,z:number) => mesh(group,new T.SphereGeometry(r,16,12),m,x,y,z);
  box(physical,wood,12,.2,10,0,-.1,0);
  box(physical,wall,.25,5,10,-6,2.5,0);
  box(physical,wall,.25,5,10,6,2.5,0);
  box(physical,wall,12,1.15,.22,0,.575,-5);
  box(physical,wall,12,.6,.22,0,4.7,-5);
  for(let i=-5;i<=5;i+=2.5) box(physical,dark,.07,3.5,.15,i,2.9,-5);
  // Distant skyline outside the glass aperture, using simple original geometry.
  for(let i=0;i<42;i++) {
    const x = ((i*47)%53)-26, z = -10-Math.floor(i/8)*4, h = 1.3 + (i*19%11)*.65;
    box(physical,glass,1.45,h,1.8,x,h*.5-1,z);
    box(physical,wall,1.49,.08,1.84,x,h-1,z);
  }
  box(physical,wood,3.8,.14,1.5,0,1.07,-1.9);
  for(const x of [-1.7,1.7]) for(const z of [-2.5,-1.3]) box(physical,wood,.12,1,.12,x,.5,z);
  box(physical,dark,1.25,.12,.85,0,.5,.05);
  box(physical,wood,1.25,1.05,.13,0,1,.47);
  box(physical,wood,4,.15,.8,-3.7,1.8,-3.7);
  for(let j=0;j<12;j++) box(physical,j%3===0?accent:dark,.09+(j%3)*.06,.42+(j%4)*.06,.45,-5.3+j*.22,2.12,-3.7);
  for(let j=0;j<3;j++) {
    const x = -1.6+j*.43;
    box(physical,dark,.32,.025,.49,x,1.17,-2.18);
    box(physical,wall,.26,.028,.38,x,1.191,-2.18);
  }
  // External charging case or a neural control terminal rests on the same table.
  const device = box(physical,paint('#e2dfd7',.42),.62,.14,.43,.65,1.22,-1.55);
  const lens = paint('#a0d6df',.45);
  if(mode === 'cyberpunk') {
    box(physical,dark,.42,.02,.26,.65,1.306,-1.55);
    box(physical,lens,.32,.015,.17,.65,1.32,-1.55);
    box(physical,dark,1.7,1,.08,-.4,1.74,-2.4);
  } else {
    for(const x of [.51,.79]) { const ring = mesh(physical,new T.TorusGeometry(.09,.016,10,28),lens,x,1.32,-1.55); ring.rotation.x=-Math.PI/2; }
  }
  const plant = (group:T.Group,x:number,z:number,size:number) => {
    cylinder(group,wood,.14*size,.3*size,x,.15*size,z);
    for(let i=0;i<7;i++){const a=i*2.4;const leaf=orb(group,accent,.23*size,x+Math.cos(a)*.23*size,.48*size+i*.095*size,z+Math.sin(a)*.23*size);leaf.scale.set(.6,1.7,.38);leaf.rotation.z=Math.sin(a)*.8;}
  };
  if(mode==='rainforest') {
    plant(physical,-3.5,-2.8,1.7); plant(physical,3.9,-3.7,1.4);
    for(let i=0;i<18;i++) plant(overlays,-5+(i%7)*1.6,-6-Math.floor(i/7)*2,2.8+(i%4)*.7);
  } else if(mode==='cyberpunk') {
    for(let i=0;i<12;i++){const panel=box(overlays,accent,1.15,.04,.06,-5+(i%5)*2,1.8+Math.floor(i/5)*.7,-4.7);panel.material.emissive.set('#536dff');panel.material.emissiveIntensity=1.1;}
  } else {
    for(let i=0;i<4;i++){box(physical,wood,.9,.68,.07,-2.5+i*1.25,2.65,-4.85);box(physical,wall,.75,.54,.08,-2.5+i*1.25,2.65,-4.79);}
    for(let i=0;i<5;i++){cylinder(overlays,accent,.15,3.4,-5+i*2.5,2.5,-4.65);box(overlays,accent,.45,.16,.46,-5+i*2.5,4.2,-4.65);}
  }
  // Historical scenes are explicitly marked as animatic sets with original geometry.
  if (!owner) {
    if (year===2035) {
      const lab=paint('#e6e7e5',.28);
      box(physical,lab,1.2,.24,.8,-.6,1.26,-1.55);
      cylinder(physical,dark,.075,.68,-.6,1.65,-1.65);
      const optic=mesh(physical,new T.CylinderGeometry(.11,.11,.48,24),glass,-.6,1.97,-1.6);optic.rotation.x=.85;
      for(let i=0;i<5;i++)box(physical,lab,.08,.22,.08,1.0+i*.12,1.28,-2.17);
    } else if (year===2048) {
      for(const x of [-.48,.48]){const display=mesh(physical,new T.TorusGeometry(.26,.028,14,48),lens,x,1.45,-1.65);display.rotation.x=.45;}
      box(physical,paint('#ecebe3',.2),1.7,.18,.8,0,1.2,-1.65);
    } else if (year===2062) {
      for(let i=0;i<5;i++)box(physical,lens,.35,.31,.025,-1.4+i*.55,1.52+(i%2)*.38,-2.4);
    } else if (year===2075||year===2090) {
      const skyline=paint('#8d9ba0',.65);
      const tower=createTower();
      function createTower() {
        const item=mesh(physical,new T.CylinderGeometry(.05,2.5,11,40),skyline,0,4.7,-14);
        return item;
      }
      tower.rotation.y=.25;
      for(let i=0;i<13;i++) {
        const node=orb(physical,lens,.075,-5+i*.83,2.3+Math.sin(i)*.55,-6.4);
        node.material.emissiveIntensity=.2;
      }
    } else if(year===2081) {
      const law=paint('#e9dfc5');
      box(physical,law,.88,.035,.61,.0,1.18,-1.52);
      for(let i=0;i<6;i++)box(physical,dark,.56,.004,.015,0,1.205,-1.73+i*.077);
    }
  }
  // Copy the overlay materials so changing opacity cannot affect the physical props.
  overlays.traverse(object=>{if(object instanceof T.Mesh){const material=object.material.clone();materials.add(material);material.transparent=true;material.depthWrite=false;object.material=material;}});
  const color = new T.Color(), base = wall.color.clone(), target = new T.Color(mode==='rainforest'?'#b3c29d':mode==='cyberpunk'?'#6d7fa9':'#e6d4b4');
  let blend=0, targetBlend=0, frame=0, start=performance.now(), paused=false;
  const resize = () => { const w=host.clientWidth,h=host.clientHeight; if(w&&h){camera.aspect=w/h;camera.updateProjectionMatrix();renderer.setSize(w,h);} };
  const observer=new ResizeObserver(resize);observer.observe(host);resize();
  function animate(now:number) {
    frame=requestAnimationFrame(animate);
    if(paused)return;
    const seconds=(now-start)/1000;
    blend += (targetBlend-blend)*.06;
    color.copy(base).lerp(target,blend);wall.color.copy(color);
    overlays.visible=blend>.005;
    overlays.traverse(object=>{if(object instanceof T.Mesh)object.material.opacity=blend*.91;});
    const close = Math.min(1,seconds/5);
    if(!owner&&(year===2075||year===2090)){
      camera.position.set(7.4-close*.8,8.5-close*.5,16.5);
      camera.lookAt(0,3,-14);
    }else if(!owner&&(year===2035||year===2048||year===2081)){
      camera.position.set(1.4-close*.65,2.65-close*.12,.9-close*.2);
      camera.lookAt(0,1.26,-1.65);
    }else{
      camera.position.set(4.7-close*.8,2.8-close*.25,6.6-close*.5);
      camera.lookAt(device.position.x*.3,1.55,-2.4);
    }
    renderer.render(scene,camera);
  }
  frame=requestAnimationFrame(animate);
  return { blend(value:number){targetBlend=value/100;}, pause(value:boolean){paused=value;}, dispose(){cancelAnimationFrame(frame);observer.disconnect();geometries.forEach(g=>g.dispose());materials.forEach(m=>m.dispose());renderer.dispose();renderer.forceContextLoss();renderer.domElement.remove();} };
}
