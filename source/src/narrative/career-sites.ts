import * as T from 'three';
import type { PerceptionMix } from '../perception';

/** Site-specific V2 additions fitted to the existing core blocks. No duplicate building geometry. */
export function addCareerSites(scene:T.Scene,clear:(x:number,z:number,r:number)=>boolean,block:(x:number,z:number,r:number)=>void) {
  const root=new T.Group();root.name='V2 career sites';scene.add(root);
  function sign(text:string,sub:string,x:number,y:number,z:number,rotation:number,color:string){
    const canvas=document.createElement('canvas');canvas.width=512;canvas.height=192;const context=canvas.getContext('2d')!;
    context.fillStyle='#17252c';context.fillRect(0,0,512,192);context.fillStyle=color;context.fillRect(28,28,9,136);
    context.font='bold 38px monospace';context.fillText(text,57,81);context.font='21px monospace';context.fillText(sub,57,130);
    const texture=new T.CanvasTexture(canvas);texture.colorSpace=T.SRGBColorSpace;
    const material=new T.MeshStandardMaterial({map:texture,emissiveMap:texture,emissive:0xffffff,emissiveIntensity:.34});
    const mesh=new T.Mesh(new T.PlaneGeometry(3.45,1.3),material);mesh.position.set(x,y,z);mesh.rotation.y=rotation;root.add(mesh);
    return material;
  }
  const signs=[
    sign('TERRA INSTITUTE','DIGITAL ECOLOGY SERVICE',-11.2,3.85,9.06,Math.PI,'#a7d08b'),
    sign('AXIOM SYSTEMS','PERCEPTION / 2090',7.52,4.5,-15.9,-Math.PI/2,'#a1eaff'),
    sign('CONTINUUM ARCHIVE','FORMER THEATRE SITE',11.2,3.85,9.06,Math.PI,'#f0d4a8'),
  ];
  const garden=new T.Group();root.add(garden);
  const stone=new T.MeshStandardMaterial({color:'#b5b2a8',roughness:.84});
  const green=new T.MeshStandardMaterial({color:'#435e36',roughness:.85,transparent:true,opacity:0,depthWrite:false});
  for(const [x,z] of [[-9.4,32],[-11.5,34],[-10.8,37]]){
    if(!clear(x,z,.65))continue;block(x,z,.7);
    const base=new T.Mesh(new T.BoxGeometry(1.3,.55,1.3),stone);base.position.set(x,.5,z);root.add(base);
    for(let j=0;j<7;j++){const leaf=new T.Mesh(new T.SphereGeometry(.27,12,10),green);leaf.position.set(x+Math.sin(j*2.4)*.32,.8+j*.16,z+Math.cos(j*2.4)*.32);leaf.scale.set(.8,1.6,.45);garden.add(leaf);}
  }
  const theatre=new T.Group();root.add(theatre);
  const cream=new T.MeshStandardMaterial({color:'#ead9bd',roughness:.7,transparent:true,opacity:0,depthWrite:false});
  for(const x of [8.8,10.4,12,13.6]){
    const column=new T.Mesh(new T.CylinderGeometry(.10,.15,3.4,20),cream);column.position.set(x,2.0,9.02);theatre.add(column);
    const capital=new T.Mesh(new T.BoxGeometry(.32,.22,.28),cream);capital.position.set(x,3.7,9.02);theatre.add(capital);
  }
  return {update(mix:PerceptionMix,power:number,time:number){
    green.opacity=mix.weights.rainforest*.93;garden.visible=green.opacity>.005;
    cream.opacity=mix.weights.french*.96;theatre.visible=cream.opacity>.005;
    signs[0].emissiveIntensity=.35*power;signs[2].emissiveIntensity=.35*power;
    signs[1].emissiveIntensity=(.3+mix.weights.cyberpunk*(.7+.15*Math.sin(time*2.1)))*power;
  }};
}
