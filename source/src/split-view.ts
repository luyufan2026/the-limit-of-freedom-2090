import * as T from 'three';
import { PerceptionMix, type PersonalMode } from './perception';
import { createEyesightPass, waterfrontEyesight } from './eyesight';

// The caption overlay shares this order with the three camera bands.
export const SPLIT_ORDER = ['rainforest', 'french', 'cyberpunk'] as const;
const framing = {
  rainforest: { portraitX: -.24, shellX: -6, shellY: 0 },
  french: { portraitX: .24, shellX: 6, shellY: 4 },
  cyberpunk: { portraitX: -.25, shellX: 0, shellY: 2 },
};
type Lead = { person: { id: PersonalMode }; group: T.Group; faceFocus: T.Object3D };
/** Renders three views of the existing scene into separate regions of one canvas. */
export function createSplitView(renderer: T.WebGLRenderer, scene: T.Scene, people: Lead[]) {
  const panels = SPLIT_ORDER.map(mode => ({ mode, lead: people.find(person => person.person.id === mode)! }));
  const camera = new T.PerspectiveCamera(48,1,.055,940);
  const mix = new PerceptionMix();
  const fill = new T.PointLight('#c9d9f4', 2.65, 3.5, 2);
  fill.visible = false;
  scene.add(fill);
  const size = new T.Vector2(), target = new T.Vector3(), offset = new T.Vector3();
  camera.layers.enable(1);
  const eyesight = createEyesightPass(renderer);
  function render(strengths: Record<PersonalMode, number>, drop: number, composition: 'faces' | 'harbor', elapsed: number, reduced: boolean,
    apply?: (mix: PerceptionMix, mode: PersonalMode) => void) {
    renderer.getSize(size);
    renderer.setRenderTarget(null);
    renderer.setScissorTest(true);
    const effects = waterfrontEyesight(elapsed,reduced);
    const ratio = renderer.getPixelRatio();
    const captureW = Math.max(1,Math.round(ratio*size.x));
    const captureH = Math.max(1,Math.round(ratio*size.y/panels.length));
    const firstPerson = composition === 'harbor';

    for (const [index, { mode, lead }] of panels.entries()) {
      const { portraitX, shellX, shellY } = framing[mode];
      const top = Math.floor(size.y*index/panels.length);
      const bottom = Math.floor(size.y*(index+1)/panels.length);
      // WebGL measures each viewport from the bottom edge of the canvas.
      const width = size.x, height = bottom-top, y = size.y-bottom;
      renderer.setViewport(0,y,width,height);
      renderer.setScissor(0,y,width,height);
      camera.aspect = width/height;
      if (firstPerson) {
        camera.fov = 44;
        camera.position.copy(lead.group.position).add(offset.set(0,1.64,.34));
        // Every eye is looking toward the same shell. The differences belong to the material pass.
        target.set(20 + shellX*(1-drop), 46 + shellY*(1-drop), 160);
        target.y += Math.sin(Math.min(elapsed,1.5)/1.5*Math.PI*.5)*4;
      } else {
        camera.fov = 26;
        lead.faceFocus.getWorldPosition(target);
        camera.position.copy(target).add(offset.set(portraitX, .062, 1.52));
        camera.position.z += .13 * (1-T.MathUtils.smoothstep(elapsed,0,3.8));
      }
      camera.updateProjectionMatrix();
      camera.lookAt(target);
      if (firstPerson && mode === 'rainforest') {
        camera.rotateY(effects.scan);
        camera.rotateZ(effects.scan*.12);
      }
      if (firstPerson && mode === 'cyberpunk') camera.rotateZ((reduced ? 0 : effects.rubbing)*Math.sin(elapsed*5.3)*.036);
      if (apply) {
        mix.update(mode,strengths[mode]*(1-drop),1);
        apply(mix,mode);
      }
      fill.visible = !firstPerson;
      if (fill.visible) fill.position.copy(camera.position).add(offset.set(-.42,.28,-.24));
      // Hide the viewer's own model for their first-person shot and restore it before the next panel.
      const ownBody = lead.group.visible;
      if (firstPerson) lead.group.visible = false;
      try {
        const wet = firstPerson && mode === 'french' ? effects.tears : 0;
        const blinking = firstPerson && mode === 'cyberpunk' ? effects.blink : 0;
        const rubbing = firstPerson && mode === 'cyberpunk' ? effects.rubbing : 0;
        if (wet > .005 || blinking > .005 || rubbing > .005) {
          eyesight.capture(captureW,captureH);
          renderer.render(scene,camera);
          eyesight.draw(0,y,width,height,elapsed,wet,blinking,rubbing);
        } else renderer.render(scene,camera);
      } finally { lead.group.visible = ownBody; }
    }
    fill.visible = false;
    renderer.setScissorTest(false);
    renderer.setViewport(0,0,size.x,size.y);
  }
  return { render, dispose: eyesight.dispose };
}
