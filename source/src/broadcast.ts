import * as T from 'three';
import { STORY_RATE } from './story';
import { copy, newsScript, type Language } from './locale';

/** Draws the tower's news ribbon and countdown, using the recording clock for news captions. */
export function createBroadcast(scene: T.Scene, summit: T.Vector3, renderer: T.WebGLRenderer, preview = false) {
  const root = new T.Group();
  root.position.copy(summit).y -= 24;
  scene.add(root);
  const presenter = new T.Group();
  const studio = new T.Scene();
  studio.add(presenter);
  const portraitCamera = new T.PerspectiveCamera(35, 1, .1, 100);
  portraitCamera.position.set(3, .65, 45);
  portraitCamera.lookAt(0, -.25, 0);
  const portraitTarget = new T.WebGLRenderTarget(320, 320, { depthBuffer: true, stencilBuffer: false });
  const clear = new T.Color();
  let lastPortrait = -Infinity;

  function renderPortrait(time: number) {
    if (time >= lastPortrait && time-lastPortrait < 1/24) return;
    lastPortrait = time;
    const target = renderer.getRenderTarget();
    const alpha = renderer.getClearAlpha();
    renderer.getClearColor(clear);
    const shadows = renderer.shadowMap.enabled;
    renderer.shadowMap.enabled = false;
    renderer.setClearColor(0,0);
    renderer.setRenderTarget(portraitTarget);
    renderer.clear(true,true,false);
    renderer.render(studio,portraitCamera);
    renderer.setRenderTarget(target);
    renderer.setClearColor(clear,alpha);
    renderer.shadowMap.enabled = shadows;
  }
  const scan = { value: 0 };
  const opacity = { value: 1 };
  const hologram = new T.ShaderMaterial({
    uniforms: { scan, opacity, tint: { value: new T.Color('#ffe9bb') } },
    vertexShader: /* glsl */ `
      varying vec3 vNormal; varying vec3 vEye; varying float vHeight;
      void main() {
        vec4 eye = modelViewMatrix * vec4(position,1.);
        vEye = -eye.xyz; vNormal = normalize(normalMatrix * normal);
        vHeight = (modelMatrix * vec4(position,1.)).y;
        gl_Position = projectionMatrix * eye;
      }`,
    fragmentShader: /* glsl */ `
      uniform float scan; uniform float opacity; uniform vec3 tint;
      varying vec3 vNormal; varying vec3 vEye; varying float vHeight;
      void main() {
        vec3 normal = normalize(vNormal);
        float facing = max(0.,dot(normal,normalize(vEye)));
        float light = max(0.,dot(normal,normalize(vec3(-.45,.75,.85))));
        float stripes = .67 + .33 * smoothstep(-.2,.79,sin(vHeight*16.4-scan*4.2));
        float sweep = pow(.5+.5*sin(vHeight*.48-scan*2.),13.);
        vec3 color = tint * (.26+light*.82+(1.-facing)*.6+sweep*.50);
        gl_FragColor = vec4(color, opacity*(.62+light*.18)*stripes);
        #include <colorspace_fragment>
      }`,
    transparent: true, depthWrite: true,
  });
  const line = new T.MeshBasicMaterial({ color: '#f6d28b', transparent: true, opacity: .7, depthWrite: false, toneMapped: false });
  const accent = new T.MeshBasicMaterial({ color: '#fff3dd', transparent: true, opacity: .9, depthWrite: false, toneMapped: false });
  function shape(x: number, y: number, z: number, sx: number, sy: number, sz: number, material: T.Material = hologram) {
    const mesh = new T.Mesh(new T.SphereGeometry(1, 30, 20), material);
    mesh.position.set(x, y, z); mesh.scale.set(sx, sy, sz); presenter.add(mesh);
    return mesh;
  }
  const jacket = new T.Mesh(new T.LatheGeometry(
    [[.1,-15.2],[10.1,-14.8],[12.4,-12.1],[12.6,-9.7],[10.4,-7.4],[5.7,-5.9],[3,-4.3],[.1,-4.2]]
      .map(([x,y])=>new T.Vector2(x,y)),48),hologram);
  jacket.scale.z = .58;
  presenter.add(jacket);
  shape(0, -3.9, 0, 2.85, 4.4, 2.4);
  shape(0, 4.2, 0, 5.05, 7.15, 4.65);
  shape(.10, 8.06, -.59, 5.17, 3.45, 4.52);
  shape(0, 3.4, 4.36, .64, 1.20, .74);
  for (const side of [-1, 1]) {
    shape(side*4.88, 3.28, -.1, .7, 1.4, 1.0);
    const eye = shape(side*1.68, 4.42, 4.32, .92, .24, .20, accent);
    eye.rotation.z = side*.08;
    const lapel = shape(side*3.8, -7.4, 5.4, .21, 4.6, .28, line);
    lapel.rotation.z = side*.40;
  }
  const mouth = shape(0, 1.27, 4.38, 1.25, .20, .12, accent);
  const planet = new T.Group();
  planet.rotation.set(.15,0,.18);
  root.add(planet);
  const radius = 60;
  const ringCanvas = document.createElement('canvas');
  ringCanvas.width = 768; ringCanvas.height = 224;
  const ribbon = ringCanvas.getContext('2d')!;
  const ribbonTexture = new T.CanvasTexture(ringCanvas);
  ribbonTexture.colorSpace = T.SRGBColorSpace;
  const isLive = { value: 1 };
  const ribbonMaterial = new T.ShaderMaterial({
    uniforms: { scan, opacity, isLive, strip:{value:ribbonTexture}, portrait:{value:portraitTarget.texture} },
    vertexShader: `
      varying vec2 tape;
      void main() {
        tape = uv;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.);
      }`,
    fragmentShader: `
      uniform sampler2D strip, portrait;
      uniform float scan, opacity, isLive;
      varying vec2 tape;
      void main() {
        float direction = gl_FrontFacing ? tape.x : 1.-tape.x;
        vec2 tile = vec2(fract(direction*4. + .31 - scan*.014),tape.y);
        vec4 pixel = texture2D(strip,tile);
        if (isLive > .5 && tile.x > .018 && tile.x < .292 && tile.y > .055 && tile.y < .945) {
          vec2 p = (tile-vec2(.018,.055))/vec2(.274,.89);
          vec4 head = texture2D(portrait,p);
          float scanlines = .86 + .14*sin((p.y+scan*.04)*365.);
          pixel.rgb = mix(pixel.rgb,head.rgb*.86,pow(head.a,.5)*scanlines);
          pixel.a = max(pixel.a, head.a*.92);
        }
        float flare = pow(.5+.5*cos(direction*25.1327-scan*.55),20.);
        pixel.rgb += vec3(.16,.075,.018)*flare;
        gl_FragColor = vec4(pixel.rgb,pixel.a*opacity);
        #include <colorspace_fragment>
      }`,
    transparent:true, depthWrite:false, side:T.DoubleSide, toneMapped:false, forceSinglePass:true,
  });
  const ribbonScreen = new T.Mesh(new T.CylinderGeometry(radius,radius,16,160,1,true),ribbonMaterial);
  ribbonScreen.position.y = 4;
  planet.add(ribbonScreen);
  const discMaterial = new T.ShaderMaterial({
    uniforms: { scan, opacity },
    vertexShader: `
      varying vec2 disc;
      void main(){ disc=position.xy; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }`,
    fragmentShader: `
      uniform float scan, opacity;
      varying vec2 disc;
      void main(){
        float a=atan(disc.y,disc.x);
        float r=length(disc);
        float edge=pow(smoothstep(61.,67.,r),4.)+.44*(1.-smoothstep(49.,52.,r));
        float pulse=pow(.5+.5*cos(a*4.-scan*.96),6.);
        float ribs=step(.86,fract(a*37.+.5));
        float watermark=pow(.5+.5*sin(r*14.),3.);
        vec3 color=mix(vec3(.026,.27,.15),vec3(.93,.63,.28),edge+pulse*.2);
        gl_FragColor=vec4(color,opacity*(.10+.31*edge+.19*pulse+.08*ribs+.05*watermark));
        #include <colorspace_fragment>
      }`,
    transparent:true, depthWrite:false, side:T.DoubleSide,
  });
  const disc = new T.Mesh(new T.RingGeometry(49,67,160,1),discMaterial);
  disc.rotation.x = -Math.PI/2;
  planet.add(disc);
  for (const [r,thickness,y] of [[49,.13,0],[51.5,.055,.15],[radius,.13,12],[radius,.13,-4],[67,.13,.03],[71,.046,.24]]) {
    const rail = new T.Mesh(new T.TorusGeometry(r,thickness,5,160),line);
    rail.rotation.x = -Math.PI/2;
    rail.position.y = y;
    planet.add(rail);
  }

  const ornament = new T.MeshBasicMaterial({ color: '#ffffff', transparent: true, depthWrite: false, toneMapped: false });
  const bulbs = new T.InstancedMesh(new T.IcosahedronGeometry(1, 1), ornament, 128);
  const bulb = new T.Object3D();
  const holidayColors = ['#fff0c2','#da4a59','#6ed6ae'].map(color => new T.Color(color));
  for (let i=0; i<bulbs.count; i++) {
    const angle = i * Math.PI / 32;
    const upper = i < bulbs.count / 2;
    bulb.position.set(60.25*Math.sin(angle),upper ? 11.62 : -3.62,60.25*Math.cos(angle));
    bulb.scale.setScalar(i % 4 === 0 ? .48 : .29);
    bulb.updateMatrix();
    bulbs.setMatrixAt(i, bulb.matrix);
    bulbs.setColorAt(i,holidayColors[i % 4 === 0 ? 1 : i % 2 ? 0 : 2]);
  }
  planet.add(bulbs);

  let lastRibbon = '', seconds: number | null = null;
  let language: Language = 'en';
  const narration = new Audio();
  narration.preload = 'none';
  narration.volume = .87;
  // Keep the recorded presenter at her natural cadence, independent of the slower camera clock.
  const speechRate = preview ? 1 : STORY_RATE;
  narration.defaultPlaybackRate = speechRate;
  let closeup = false, muted = true;

  function drawRibbon(count: number | null) {
    const tag = language + (count ?? 'live');
    if (lastRibbon === tag) return;
    lastRibbon = tag;
    const {width,height}=ringCanvas;
    const live = count === null;
    ribbon.clearRect(0,0,width,height);
    const wash = ribbon.createLinearGradient(0,0,0,height);
    wash.addColorStop(0,'#287e69f2'); wash.addColorStop(.13,'#154b3ad8');
    wash.addColorStop(.77,'#112e29df'); wash.addColorStop(1,'#8e3142ee');
    ribbon.fillStyle=wash;
    ribbon.fillRect(0,0,width,height);
    ribbon.strokeStyle='#ffe0a0dc';
    ribbon.lineWidth=1.6;
    ribbon.beginPath();
    ribbon.moveTo(0,15); ribbon.lineTo(width,15);
    ribbon.moveTo(0,196); ribbon.lineTo(width,196);
    ribbon.stroke();
    ribbon.strokeStyle='#e8c28a8a';
    for (let x=0;x<width;x+=20) {
      ribbon.beginPath();
      ribbon.moveTo(x,204); ribbon.lineTo(x,x%100===0 ? 216 : 210); ribbon.stroke();
    }
    ribbon.strokeStyle='#fff0cd9c';
    ribbon.lineWidth=1.45;
    for (const [x,y,r] of [[735,49,13],[704,85,8],[742,153,10],[30,52,9],[55,169,6]]) {
      if (live && x < 220) continue;
      ribbon.beginPath();
      for (let spoke=0;spoke<6;spoke++) {
        const angle = spoke * Math.PI / 3, c = Math.cos(angle), s = Math.sin(angle);
        ribbon.moveTo(x,y); ribbon.lineTo(x+c*r,y+s*r);
        const branchX=x+c*r*.65, branchY=y+s*r*.65;
        ribbon.moveTo(branchX,branchY); ribbon.lineTo(branchX-c*r*.18-s*r*.22,branchY-s*r*.18+c*r*.22);
        ribbon.moveTo(branchX,branchY); ribbon.lineTo(branchX-c*r*.18+s*r*.22,branchY-s*r*.18-c*r*.22);
      }
      ribbon.stroke();
    }
    ribbon.textBaseline='middle';
    ribbon.fillStyle='#fff5df';
    if (live) {
      ribbon.strokeRect(13,21,211,177);
      ribbon.font='bold 55px "Courier Prime", monospace';
      ribbon.fillText(copy[language].live.toUpperCase(),253,100);
      ribbon.font='26px "Courier Prime", monospace';
      ribbon.fillText('2090  /  LIVE',258,151);
    } else {
      ribbon.textAlign='center';
      ribbon.font='bold 103px "Courier Prime", monospace';
      const clock = `${String(Math.floor(count/60)).padStart(2,'0')}:${String(count%60).padStart(2,'0')}`;
      ribbon.fillText(clock,378,96);
      ribbon.font='23px "Courier Prime", monospace';
      ribbon.fillText(language === 'en' ? 'HARBOR FINALE' : '海岸煙火',378,157);
      ribbon.strokeStyle='#e5c79275';
      ribbon.strokeRect(28,70,145,82);
      ribbon.strokeRect(593,70,145,82);
      ribbon.fillStyle='#ead5a5';
      ribbon.font='17px "Courier Prime", monospace';
      ribbon.fillText(language === 'en' ? 'NIGHT SERVICE' : '通宵專線',100,101);
      ribbon.fillText(language === 'en' ? 'WINTER MARKET' : '冬夜市集',665,101);
      ribbon.font='13px "Courier Prime", monospace';
      ribbon.fillText(language === 'en' ? 'COASTAL TRANSIT' : '海岸交通',100,124);
      ribbon.fillText(language === 'en' ? 'PIER 06' : '六號碼頭',665,124);
      ribbon.textAlign='start';
    }
    ribbonTexture.needsUpdate=true;
  }
  drawRibbon(null);
  void document.fonts.ready.then(()=>{lastRibbon='';});
  function setLanguage(value: Language) {
    language = value;
    drawRibbon(null);
    narration.src = import.meta.env.BASE_URL + 'audio/' + newsScript[value].file;
    narration.preload = 'auto';
  }
  function visibility() {
    if (document.hidden) narration.pause();
    else if (closeup && !narration.ended) void narration.play().catch(() => {});
  }
  function end() { closeup = false; narration.pause(); }
  document.addEventListener('visibilitychange', visibility);
  root.visible = false;
  return {
    setLanguage,
    begin() {
      closeup = true;
      narration.playbackRate = speechRate;
      narration.currentTime = 0;
      narration.muted = muted;
      void narration.play().catch(() => {});
    },
    end,
    done: (time: number) => {
      const duration = newsScript[language].duration * STORY_RATE / speechRate;
      return time > duration + .65 && (narration.paused || narration.ended || time > duration + 3);
    },
    caption(time: number) {
      const clock = narration.currentTime || time * speechRate / STORY_RATE;
      let line = '';
      for (const [begin, text] of newsScript[language].captions) if (begin <= clock) line = text;
      return line;
    },
    update(time: number, active: boolean, count: number | null, signal: number) {
      seconds = signal > .06 ? count : null;
      root.visible = signal > .06 && (active || count !== null);
      if (!root.visible) return;
      const live = count === null;
      planet.rotation.x = live ? .15 : .14 + Math.sin(time*.33)*.061;
      planet.rotation.z = live ? .18 : .18 + Math.sin(time*.44)*.041;
      const clock = narration.currentTime || time * speechRate / STORY_RATE;
      scan.value = time;
      opacity.value = signal;
      isLive.value = Number(live);
      line.opacity = .78 * signal;
      accent.opacity = .82 * signal;
      ornament.opacity = (.80+.11*Math.sin(time*4.1)**2)*signal;
      presenter.rotation.y = -.15 + .22*Math.sin(time*.34);
      presenter.position.y = Math.sin(time*1.75)*.17;
      mouth.scale.y = .095 + (closeup && !narration.ended ? .52*Math.abs(Math.sin(clock*19)*Math.sin(clock*8.1)) : .02);
      drawRibbon(count);
      if (live) renderPortrait(time);
    },
    setPaused(value:boolean) {if(value)narration.pause();else if(closeup&&!narration.ended)void narration.play().catch(()=>{});},
    setMuted(value: boolean) { muted = value; narration.muted = value; },
    countdown: () => seconds,
    orbitRingVisible: () => root.visible && planet.visible,
    dispose() {
      end();
      narration.removeAttribute('src');
      document.removeEventListener('visibilitychange',visibility);
      portraitTarget.dispose();
      studio.traverse(item => {
        if (item instanceof T.Mesh) item.geometry.dispose();
      });
      hologram.dispose();
      accent.dispose();
      ribbonTexture.dispose();
    },
  };
}
