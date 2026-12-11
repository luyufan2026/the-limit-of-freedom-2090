import { Vector3 } from 'three';

type Allowed = (x:number,z:number)=>boolean;

export function sidewalkSegmentClear(from: Vector3,to: Vector3,allowed: Allowed) {
  const steps = Math.max(1,Math.ceil(Math.hypot(to.x-from.x,to.z-from.z)/.15));
  for (let step=1; step<=steps; step++) {
    const t=step/steps;
    if (!allowed(from.x+(to.x-from.x)*t,from.z+(to.z-from.z)*t)) return false;
  }
  return true;
}

/** Routes a lead to the waterfront using the same walkable space as the street simulation. */
export function findSidewalkPath(start: Vector3,end: Vector3,allowed: Allowed): Vector3[] {
  if (sidewalkSegmentClear(start,end,allowed)) return [end.clone()];
  const gap=.35, offset=1.9;
  const minX=Math.min(start.x,end.x)-offset, minZ=Math.min(start.z,end.z)-offset;
  const width=Math.ceil((Math.abs(start.x-end.x)+offset*2)/gap)+1;
  const length=Math.ceil((Math.abs(start.z-end.z)+offset*2)/gap)+1;
  const nodes=new Map<number,{point:Vector3; cost:number; weight:number; parent:number|null}>();
  const open=new Set<number>();
  const closed=new Set<number>();
  const offsets=[[-1,0],[1,0],[0,-1],[0,1],[-1,-1],[-1,1],[1,-1],[1,1]];
  function pointAt(col:number,row:number) {
    return new Vector3(minX+col*gap,start.y,minZ+row*gap);
  }
  function add(col:number,row:number,from:Vector3,cost:number,parent:number|null) {
    if(col<0||col>=width||row<0||row>=length) return;
    const index=row*width+col;
    if(closed.has(index)) return;
    const point=pointAt(col,row);
    const total=cost+from.distanceTo(point);
    if((nodes.get(index)?.cost??Infinity)<=total || !sidewalkSegmentClear(from,point,allowed)) return;
    nodes.set(index,{point,cost:total,weight:total+point.distanceTo(end),parent});
    open.add(index);
  }
  const col=Math.round((start.x-minX)/gap),row=Math.round((start.z-minZ)/gap);
  for(let a=-1;a<2;a++) for(let b=-1;b<2;b++) add(col+a,row+b,start,0,null);
  while(open.size) {
    let index=-1, best=Infinity;
    for(const candidate of open) {
      const weight=nodes.get(candidate)!.weight;
      if(weight<best) {best=weight;index=candidate;}
    }
    const node=nodes.get(index)!;
    if(node.point.distanceTo(end)<.82 && sidewalkSegmentClear(node.point,end,allowed)) {
      const raw=[end.clone()];
      for(let key:number|null=index;key!==null;key=nodes.get(key)!.parent) raw.push(nodes.get(key)!.point);
      raw.reverse();
      const route:Vector3[]=[];
      let from=start,cursor=0;
      while(cursor<raw.length) {
        let next=raw.length-1;
        while(next>cursor && !sidewalkSegmentClear(from,raw[next],allowed)) next--;
        route.push(raw[next]);
        from=raw[next];
        cursor=next+1;
      }
      return route;
    }
    open.delete(index);
    closed.add(index);
    for(const [dx,dz] of offsets) add(index%width+dx,Math.floor(index/width)+dz,node.point,node.cost,index);
  }
  return [];
}
