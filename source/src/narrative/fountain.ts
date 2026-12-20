import * as T from 'three';
import type { PerceptionMix } from '../perception';

/** One permanent basin and a set of non-colliding visual overlays. */
export function addFountain(scene:T.Scene,clear:(x:number,z:number,r:number)=>boolean,block:(x:number,z:number,r:number)=>void) {
  const candidates = [[13,44],[-13,44],[15,36],[-15,36],[10,49],[-10,49]];
  const point = candidates.find(([x,z])=>clear(x,z,3));
  if(!point)return null;
  const [x,z]=point;
  const group=new T.Group();group.position.set(x,.27,z);scene.add(group);
  block(x,z,2.1);
  const material=(color:string,opacity=1)=>new T.MeshStandardMaterial({color,roughness:.48,transparent:opacity<1,opacity,depthWrite:opacity===1});
  const stone=material('#a9aaa6'),water=material('#5a8495',.77);
  const create=(geometry:T.BufferGeometry,mat:T.MeshStandardMaterial,y:number,root=group)=>{const mesh=new T.Mesh(geometry,mat);mesh.position.y=y;root.add(mesh);return mesh;};
  create(new T.CylinderGeometry(2.05,2.05,.36,48),stone,.18);
  create(new T.CylinderGeometry(1.86,1.86,.07,48),water,.39);
  const rim=create(new T.TorusGeometry(1.96,.11,10,48),stone,.43);rim.rotation.x=Math.PI/2;
  const physical=create(new T.CylinderGeometry(.12,.23,1,20),stone,.92);
  const layers = ['rainforest','cyberpunk','french'].map(mode=>{
    const root=new T.Group();group.add(root);
    const mat=material(mode==='rainforest'?'#54754b':mode==='cyberpunk'?'#7edfff':'#e6d4bc',.9);
    if(mode==='cyberpunk'){mat.emissive.set('#238be0');mat.emissiveIntensity=.9;}
    if(mode==='rainforest'){
      for(let i=0;i<8;i++){const o=create(new T.SphereGeometry(.36,12,10),mat,.5+i*.17,root);o.position.x=Math.sin(i*2.4)*.75;o.position.z=Math.cos(i*2.4)*.75;o.scale.set(1.2,.65,.8);}
    }else if(mode==='cyberpunk'){
      for(let i=0;i<6;i++){const ring=create(new T.TorusGeometry(.24+i*.17,.025,8,48),mat,.5+i*.26,root);ring.rotation.x=Math.PI/2;}
    }else{
      create(new T.CylinderGeometry(.32,.47,1.35,24),mat,1,root);
      create(new T.CylinderGeometry(.69,.21,.15,32),mat,1.71,root);
      create(new T.SphereGeometry(.25,20,16),mat,2,root);
    }
    return {mode:mode as 'rainforest'|'cyberpunk'|'french',root,mat};
  });
  const spray = new T.BufferGeometry();const positions=new Float32Array(180*3);spray.setAttribute('position',new T.BufferAttribute(positions,3));
  const drops=new T.Points(spray,new T.PointsMaterial({color:'#d0e5ea',size:.028,transparent:true,opacity:.78}));group.add(drops);
  return {position:group.position,
    update(mix:PerceptionMix,time:number){
      physical.visible=mix.weights.physical>.02;
      for(const {mode,root,mat} of layers){const weight=mix.weights[mode];root.visible=weight>.005;mat.opacity=weight*.93; if(mode==='cyberpunk')root.rotation.y=time*.24;}
      for(let i=0;i<180;i++){const angle=i*2.39996,phase=(time*.67+i*.037)%1;positions[i*3]=Math.cos(angle)*phase*1.38;positions[i*3+1]=.43+Math.sin(phase*Math.PI)*(1+mix.weights.rainforest*.4);positions[i*3+2]=Math.sin(angle)*phase*1.38;}
      spray.attributes.position.needsUpdate=true;
    },
  };
}
