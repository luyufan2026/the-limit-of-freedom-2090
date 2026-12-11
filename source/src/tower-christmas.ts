import * as T from 'three';

export function createTowerChristmas(scene: T.Scene, summit: T.Vector3) {
  const group = new T.Group();
  group.name = 'Christmas projection on the central tower';
  const base = 19;
  const height = summit.y - base + 5;
  group.position.set(summit.x-3.5,base,summit.z);
  scene.add(group);
  group.visible = false;

  const reveal = {value:0}, power = {value:0}, phase = {value:0};
  const green = new T.Color('#57e3a0'), pine = new T.Color('#138273');
  const gold = new T.Color('#ffe3a3'), red = new T.Color('#ff6276'), white = new T.Color('#d5ffef');
  const line: number[] = [], lineColors: number[] = [];
  const dots: number[] = [], dotColors: number[] = [];
  const fullTurn = 2*Math.PI;
  function branchPoint(t: number, a: number, flair=0) {
    const baseRadius = 3.2+68*(1-t);
    const radius=baseRadius*(1+flair);
    return new T.Vector3(Math.sin(a)*radius,t*height,Math.cos(a)*radius*.86);
  }
  function lineSegment(a:T.Vector3,b:T.Vector3,color:T.Color) {
    line.push(...a.toArray(),...b.toArray());
    lineColors.push(...color.toArray(),...color.toArray());
  }
  function dot(point:T.Vector3,color:T.Color) {
    dots.push(...point.toArray());
    dotColors.push(...color.toArray());
  }

  for(let tier=0;tier<12;tier++) {
    const t=.044+tier*.076;
    const segments=96;
    const center = (index:number) => {
      const angle=fullTurn*index/segments;
      return branchPoint(t+.014*Math.cos(angle*8),angle,.07*Math.cos(angle*8));
    };
    for(let i=0;i<segments;i++) {
      const theta=fullTurn*i/segments;
      lineSegment(center(i),center(i+1),i%4 ? pine : green);
      if (i%4===0) {
        lineSegment(center(i),branchPoint(t+.076,theta+.13,-.13),green);
        dot(center(i), i%12 ? (i%8 ? white : gold) : red);
      }
    }
  }
  for(let i=0;i<480;i++) {
    const point=(step:number,rail:number)=> {
      const t=.025+.958*step/480;
      return branchPoint(t+rail*.010,fullTurn*6.2*t,.11);
    };
    lineSegment(point(i,0),point(i+1,0),gold);
    lineSegment(point(i,1),point(i+1,1),gold);
    if(i%8===0) dot(point(i,.5),i%3 ? gold : red);
  }
  const vertex = (points:boolean) => `
    attribute vec3 tint;
    uniform float height;
    varying vec3 glow;
    varying float level, flicker;
    void main() {
      glow=tint;
      level=position.y/height;
      flicker=position.y*.79+position.x*.61+position.z*.40;
      vec4 eye=modelViewMatrix*vec4(position,1.);
      ${points ? 'gl_PointSize=clamp(1710./max(10.,-eye.z),2.5,12.);' : ''}
      gl_Position=projectionMatrix*eye;
    }
  `;
  function material(points:boolean) {
    return new T.ShaderMaterial({
      uniforms:{reveal,power,phase,height:{value:height}}, vertexShader:vertex(points),
      fragmentShader:`
        uniform float reveal,power,phase;
        varying float level,flicker;
        varying vec3 glow;
        void main(){
          float built=smoothstep(1.-reveal-.018,1.-reveal+.065,level);
          float pulse=.73+.27*sin(flicker+phase*2.0);
          float scan=.58+.42*pow(.5+.5*sin(level*59.-phase*2.4),3.);
          float strength=power*built*pulse*(.74+scan*.26);
          ${points ? 'float d=length(gl_PointCoord-.5); strength*=1.-smoothstep(.07,.50,d);' : ''}
          gl_FragColor=vec4(glow,strength*${points ? '.88' : '.76'});
          #include <colorspace_fragment>
        }`,
      transparent:true, depthWrite:false, blending:T.AdditiveBlending, toneMapped:false,
    });
  }
  function geometry(points:number[],colors:number[]) {
    return new T.BufferGeometry()
      .setAttribute('position',new T.Float32BufferAttribute(points,3))
      .setAttribute('tint',new T.Float32BufferAttribute(colors,3));
  }
  group.add(new T.LineSegments(geometry(line,lineColors),material(false)));
  group.add(new T.Points(geometry(dots,dotColors),material(true)));

  const starShape=new T.Shape();
  for(let i=0;i<10;i++) {
    const theta=Math.PI/2+i*Math.PI/5;
    const r=i%2 ? 2.26 : 5.8;
    const x=Math.cos(theta)*r,y=Math.sin(theta)*r;
    if(i) starShape.lineTo(x,y); else starShape.moveTo(x,y);
  }
  starShape.closePath();
  const starMaterial=new T.MeshBasicMaterial({color:gold,transparent:true,opacity:0,
    depthWrite:false,side:T.DoubleSide,blending:T.AdditiveBlending,toneMapped:false});
  const star=new T.Mesh(new T.ShapeGeometry(starShape),starMaterial);
  const cross=new T.Mesh(star.geometry,starMaterial);
  cross.rotation.y=Math.PI/2;
  const crown=new T.Group();
  crown.add(star,cross);
  crown.position.y=height+2.4;
  group.add(crown);

  return {
    update(seconds:number|null,signal:number,reduced:boolean) {
      group.visible=seconds!==null && signal>.02;
      if(seconds===null) return;
      reveal.value=T.MathUtils.smoothstep(seconds,0,22.8);
      power.value=signal;
      phase.value=reduced ? 0 : seconds;
      crown.rotation.y=reduced ? 0 : seconds*.22;
      starMaterial.opacity=signal*T.MathUtils.smoothstep(seconds,.34,1.8)*(.76+.24*Math.sin(phase.value*2)**2);
    },
    visible:()=>group.visible,
  };
}
