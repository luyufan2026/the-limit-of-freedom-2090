import * as T from 'three';
import type { Mode, PerceptionMix } from './perception';

const weather = {
  physical: { fog: '#455471', glow: '#a88389', density: .0025, height: 54, start: 52, softness: .20 },
  rainforest: { fog: '#4a634f', glow: '#cea86b', density: .0065, height: 28, start: 6, softness: .25 },
  cyberpunk: { fog: '#43285e', glow: '#b1469d', density: .0049, height: 37, start: 7, softness: .57 },
  french: { fog: '#6b6474', glow: '#d8ba9a', density: .0024, height: 44, start: 21, softness: .17 },
};

/** Uses the scene's depth to add mist and soften bright highlights in a screen-space pass. */
export function createCinematicRenderer(renderer: T.WebGLRenderer) {
  const buffer = new T.WebGLRenderTarget(1, 1, {
    type: T.HalfFloatType,
    depthTexture: new T.DepthTexture(1, 1, T.UnsignedIntType),
    samples: Math.min(2, renderer.capabilities.maxSamples),
  });
  const post = new T.Scene();
  const screenCamera = new T.Camera();
  const physical = weather.physical;
  const uniforms = {
    sceneColor: { value: buffer.texture },
    sceneDepth: { value: buffer.depthTexture },
    texel: { value: new T.Vector2(1, 1) },
    viewToWorld: { value: new T.Matrix4() },
    inverseProjection: { value: new T.Matrix4() },
    viewpoint: { value: new T.Vector3() },
    mistColor: { value: new T.Color(physical.fog) },
    mistGlow: { value: new T.Color(physical.glow) },
    density: { value: physical.density },
    height: { value: physical.height },
    start: { value: physical.start },
    softness: { value: physical.softness },
  };
  const geometry = new T.PlaneGeometry(2, 2);
  const material = new T.ShaderMaterial({
    uniforms,
    depthTest: false,
    depthWrite: false,
    vertexShader: `
      varying vec2 screenUV;
      void main(){ screenUV = uv; gl_Position = vec4(position.xy,0.,1.); }
    `,
    fragmentShader: `
      varying vec2 screenUV;
      uniform sampler2D sceneColor,sceneDepth;
      uniform vec2 texel;
      uniform mat4 inverseProjection,viewToWorld;
      uniform vec3 viewpoint,mistColor,mistGlow;
      uniform float density,height,start,softness;
      const vec3 luminous=vec3(.2126,.7152,.0722);

      vec3 highlight(vec2 sampleUV) {
        vec3 p=texture2D(sceneColor,sampleUV).rgb;
        return p*smoothstep(.56,1.7,dot(p,luminous));
      }
      void main() {
        vec2 uv=screenUV;
        vec3 color=texture2D(sceneColor,uv).rgb;
        float depth=texture2D(sceneDepth,uv).x;
        if (depth<.9999999) {
          vec4 view=inverseProjection*vec4(uv*2.-1.,depth*2.-1.,1.);
          vec3 endpoint=(viewToWorld*vec4(view.xyz/view.w,1.)).xyz;
          vec3 path=endpoint-viewpoint;
          float distanceToPoint=length(path);
          vec3 ray=path/max(distanceToPoint,.01);
          float y0=max(0.,viewpoint.y)/height;
          float y1=max(0.,endpoint.y)/height;
          float spread=y1-y0;
          float average=abs(spread)>.015 ? (exp(-y0)-exp(-y1))/spread : exp(-(y0+y1)*.5);
          float layer=(1.-exp(-max(0.,distanceToPoint-start)*density*average))*(1.-smoothstep(620.,900.,distanceToPoint));
          float sun=pow(max(0.,dot(ray,normalize(vec3(.67,.12,-.73)))),4.);
          float daylight=.56+.46*sun;
          color=mix(color,mix(mistColor,mistGlow,sun*.63)*daylight,min(layer,.88));
        }
        vec3 halo=highlight(uv+texel*vec2(4.,1.)) + highlight(uv+texel*vec2(-4.,-1.)) +
          highlight(uv+texel*vec2(-1.,5.)) + highlight(uv+texel*vec2(1.,-5.));
        color+=halo*.25*softness;
        float luma=dot(color,luminous);
        color=mix(color,vec3(luma),.075);
        float rolloff=1.-.105*smoothstep(.38,.78,length((uv-.5)*vec2(1.05,.92)));
        gl_FragColor=vec4(color*rolloff,1.);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }
    `,
  });
  const quad = new T.Mesh(geometry, material);
  quad.frustumCulled = false;
  post.add(quad);
  const colors = Object.fromEntries(Object.entries(weather).map(([mode, profile]) => [mode, {
    fog: new T.Color(profile.fog), glow: new T.Color(profile.glow),
  }])) as Record<Mode, { fog: T.Color; glow: T.Color }>;
  const size = new T.Vector2();
  return {
    calls: 0,
    triangles: 0,
    resize() {
      renderer.getDrawingBufferSize(size);
      const factor = Math.min(1, 1920 / Math.max(size.x, size.y));
      const width = Math.max(1, Math.floor(size.x * factor));
      const height = Math.max(1, Math.floor(size.y * factor));
      buffer.setSize(width, height);
      uniforms.texel.value.set(1 / width, 1 / height);
    },
    render(scene: T.Scene, camera: T.PerspectiveCamera, mix: PerceptionMix, overhead = false) {
      mix.color(uniforms.mistColor.value, colors, item => item.fog);
      mix.color(uniforms.mistGlow.value, colors, item => item.glow);
      for (const property of ['density', 'height', 'start', 'softness'] as const) {
        const value = mix.profile(weather, item => item[property]);
        uniforms[property].value = overhead && property === 'density' ? value * .28 : value;
      }
      renderer.setRenderTarget(buffer);
      renderer.render(scene, camera);
      this.calls = renderer.info.render.calls + 1;
      this.triangles = renderer.info.render.triangles + 2;
      uniforms.inverseProjection.value.copy(camera.projectionMatrixInverse);
      uniforms.viewToWorld.value.copy(camera.matrixWorld);
      uniforms.viewpoint.value.setFromMatrixPosition(camera.matrixWorld);
      renderer.setRenderTarget(null);
      renderer.render(post, screenCamera);
    },
    dispose() {
      buffer.dispose();
      material.dispose();
      geometry.dispose();
    },
  };
}
