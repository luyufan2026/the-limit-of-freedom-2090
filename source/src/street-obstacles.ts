type Footprint = {
  x: number; z: number; extentX: number; extentZ: number;
  blocks: (x: number,z: number,margin: number) => boolean;
};

export function createStreetObstacles() {
  const cellWidth = 8;
  const cells = new Map<number,Footprint[]>();
  const key = (x: number,z: number) => x + z*512;
  function register(footprint: Footprint) {
    const {x,z,extentX,extentZ} = footprint;
    for(let i=Math.floor((x-extentX-1)/cellWidth);i<=Math.floor((x+extentX+1)/cellWidth);i++) {
      for(let j=Math.floor((z-extentZ-1)/cellWidth);j<=Math.floor((z+extentZ+1)/cellWidth);j++) {
        const id=key(i,j);
        const near=cells.get(id) ?? [];
        near.push(footprint);
        cells.set(id,near);
      }
    }
  }
  return {
    circle(x: number,z: number,radius: number) {
      register({x,z,extentX:radius,extentZ:radius,blocks: (px,pz,margin)=>
        (px-x)**2+(pz-z)**2 < (radius+margin)**2});
    },
    rectangle(x: number,z: number,width: number,depth: number,turn=0) {
      const c=Math.cos(turn), s=Math.sin(turn), halfW=width/2, halfD=depth/2;
      register({x,z,extentX:Math.abs(c)*halfW+Math.abs(s)*halfD,extentZ:Math.abs(s)*halfW+Math.abs(c)*halfD,
        blocks(px,pz,margin) {
          const dx=px-x, dz=pz-z;
          const across=Math.max(0,Math.abs(dx*c-dz*s)-halfW);
          const along=Math.max(0,Math.abs(dx*s+dz*c)-halfD);
          return across*across+along*along < margin*margin;
        }});
    },
    clear(x: number,z: number,margin: number) {
      const near=cells.get(key(Math.floor(x/cellWidth),Math.floor(z/cellWidth)));
      return !near?.some(obstacle=>obstacle.blocks(x,z,margin));
    },
  };
}
