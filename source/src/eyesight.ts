import * as T from 'three';

const blinkTimes = [.42,1.32,2.05,3.92,5.62,7.24,8.82,10.4,12.3,14.8,16.2];
const envelope = (time: number,start: number,end: number,edge: number) =>
  T.MathUtils.smoothstep(time,start,start+edge)*(1-T.MathUtils.smoothstep(time,end-edge,end));

export function waterfrontEyesight(elapsed: number, reduced: boolean) {
  const blink = blinkTimes.reduce((amount,start)=>Math.max(amount,envelope(elapsed,start,start+.23,.105)),0);
  const rubbing = Math.max(envelope(elapsed,2.34,4.25,.46),.66*envelope(elapsed,6.85,8.2,.34));
  const tears = .92 - .52*T.MathUtils.smootherstep(elapsed,3.25,9.4)
    - .32*T.MathUtils.smootherstep(elapsed,9.3,15.9);
  const scan = Math.sin(elapsed*.91)*.22 + Math.sin(elapsed*1.71)*.049;
  const settle = 1-.6*T.MathUtils.smoothstep(elapsed,9.5,16.9);
  return {
    blink: blink*(reduced?.33:.97), rubbing: rubbing*(reduced?.39:1),
    tears, scan: reduced ? 0 : scan*settle,
  };
}

export function createEyesightPass(renderer: T.WebGLRenderer) {
  const frame = new T.WebGLRenderTarget(1,1,{type:T.HalfFloatType});
  const scene = new T.Scene();
  const camera = new T.Camera();
  const geometry = new T.PlaneGeometry(2,2);
  const uniforms = {
    image: {value:frame.texture}, wet:{value:0}, closing:{value:0},
    rubbing:{value:0}, elapsed:{value:0}, aspect:{value:1},
  };
  const material = new T.ShaderMaterial({
    uniforms, depthWrite:false, depthTest:false,
    vertexShader: `
      varying vec2 panel;
      void main(){ panel=uv; gl_Position=vec4(position.xy,0.,1.); }
    `,
    fragmentShader: `
      varying vec2 panel;
      uniform sampler2D image;
      uniform float wet,closing,rubbing,elapsed,aspect;
      float waterDrop(vec2 uv,vec2 center,float radius){
        return exp(-dot((uv-center)*vec2(aspect,1.4),(uv-center)*vec2(aspect,1.4))/(radius*radius));
      }
      vec3 sampleView(vec2 uv){ return texture2D(image,clamp(uv,.001,.999)).rgb; }
      void main(){
        vec2 uv=panel;
        float descent=smoothstep(.5,5.8,elapsed);
        float second=smoothstep(5.3,10.2,elapsed);
        vec2 dropA=vec2(.72+.023*sin(elapsed*.85),.78-.92*descent);
        vec2 dropB=vec2(.29+.036*sin(elapsed*.54),.82-.94*second);
        float bead=waterDrop(uv,dropA,.052)+.68*waterDrop(uv,dropB,.035);
        float meniscus=exp(-pow((uv.y-.17-.036*sin(uv.x*7.1))/.21,2.));
        float wave=sin(uv.y*26.+uv.x*12.+elapsed*.95);
        uv+=wet*(vec2(wave*.015,sin(uv.x*14.-elapsed*.68)*.015)*(.44+.52*meniscus)
          +(uv-dropA)*bead*.24);
        vec2 blur=vec2(.013,.014)*(wet*(.67+meniscus*.82+bead*.53)+rubbing*1.15);
        vec3 raw=sampleView(uv);
        vec3 soft=raw*.39;
        soft+=sampleView(uv+blur*vec2(1.,.55))*.16;
        soft+=sampleView(uv+blur*vec2(-1.15,.28))*.15;
        soft+=sampleView(uv+blur*vec2(.09,-1.1))*.15;
        soft+=sampleView(uv+blur*vec2(.22,1.21))*.15;
        vec3 color=mix(raw,soft,clamp(wet*.9+rubbing*.57,0.,1.));
        color+=vec3(.038,.050,.076)*wet*(meniscus*.68+bead*.7);
        float rim = waterDrop(panel,dropA+vec2(.016,.014),.045)-waterDrop(panel,dropA+vec2(.026,.019),.039);
        color+=vec3(.18,.21,.25)*max(0.,rim)*wet;
        float lidWidth=max(.012,.64*(1.-closing));
        float opening=abs(panel.y-.475 + (panel.x-.5)*.03);
        float lid=1.-smoothstep(lidWidth-.03,lidWidth+.045,opening);
        float rubAngle=.19+sin(elapsed*5.)*.08;
        float handEdge=abs(panel.y-(.44+rubAngle*(panel.x-.5)+.068*sin(elapsed*5.3)));
        float hand=(1.-smoothstep(.09,.36,handEdge))*smoothstep(.0,.85,panel.x)*rubbing;
        color=mix(color,vec3(.036,.016,.011),hand*.92);
        gl_FragColor=vec4(color*mix(.013,1.,lid),1.);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }
    `,
  });
  const quad = new T.Mesh(geometry,material);
  quad.frustumCulled = false;
  scene.add(quad);

  return {
    capture(width: number,height: number) {
      frame.setSize(width,height);
      renderer.setRenderTarget(frame);
      renderer.setScissorTest(false);
    },
    draw(x: number,y: number,w: number,h: number,elapsed: number,wet: number,closing: number,rubbing: number) {
      uniforms.elapsed.value = elapsed;
      uniforms.wet.value = wet;
      uniforms.closing.value = closing;
      uniforms.rubbing.value = rubbing;
      uniforms.aspect.value = w/h;
      renderer.setRenderTarget(null);
      renderer.setScissorTest(true);
      renderer.setViewport(x,y,w,h);
      renderer.setScissor(x,y,w,h);
      renderer.render(scene,camera);
    },
    dispose() { frame.dispose(); geometry.dispose(); material.dispose(); },
  };
}
