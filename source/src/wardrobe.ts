import * as T from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import type { PerceptionMix } from './perception';

const worlds = ['rainforest', 'cyberpunk', 'french'] as const;
type Wardrobe = (typeof worlds)[number];

export function createWardrobe() {
  const mixUniform = { value: new T.Vector3() };
  const anatomy = new T.MeshBasicMaterial({ vertexColors: true, toneMapped: false, fog: false });
  anatomy.onBeforeCompile = shader => {
    shader.uniforms.wardrobeMix = mixUniform;
    shader.vertexShader = 'attribute vec2 garment; varying vec2 clothing;\n' + shader.vertexShader;
    shader.vertexShader = shader.vertexShader.replace('#include <color_vertex>', '#include <color_vertex>\nclothing = garment;');
    shader.fragmentShader = 'uniform vec3 wardrobeMix; varying vec2 clothing;\n' + shader.fragmentShader;
    shader.fragmentShader = shader.fragmentShader.replace('#include <color_fragment>', `
      #include <color_fragment>
      // Only coat and trouser vertices participate. Every facial vertex uses zero.
      float zone = step(1.5, clothing.x);
      vec3 tropical = mix(vec3(.18,.26,.083), vec3(.21,.124,.069), zone);
      vec3 cyber = mix(vec3(.042,.072,.18), vec3(.026,.036,.077), zone);
      vec3 classical = mix(vec3(.29,.055,.081), vec3(.093,.082,.087), zone);
      float saturation = clamp(dot(wardrobeMix, vec3(1.)), 0., 1.) * step(.5, clothing.x);
      vec3 alternate = (tropical * wardrobeMix.x + cyber * wardrobeMix.y + classical * wardrobeMix.z) * clothing.y;
      diffuseColor.rgb = diffuseColor.rgb * (1. - saturation) + alternate * step(.5, clothing.x);
    `);
  };

  function outfit(style: Wardrobe) {
    const parts: T.BufferGeometry[] = [];
    function block(w: number, h: number, d: number, x: number, y: number, z: number, tone: string, angle = 0, lit = 1) {
      const shape = new RoundedBoxGeometry(w, h, d, 2, Math.min(.018, w/3, h/3, d/3));
      shape.rotateZ(angle).translate(x, y, z);
      const tint = new T.Color(tone).multiplyScalar(lit);
      const colors = [];
      const normals = shape.getAttribute('normal');
      for (let i = 0; i < normals.count; i++) {
        const light = .67 + .33 * Math.max(0, normals.getY(i)*.7 + normals.getZ(i)*.38 - normals.getX(i)*.26);
        colors.push(tint.r*light,tint.g*light,tint.b*light);
      }
      shape.setAttribute('color', new T.Float32BufferAttribute(colors, 3));
      parts.push(shape);
    }
    if (style === 'rainforest') {
      block(.30,.31,.053,0,1.143,.094,'#7d8955');
      block(.24,.075,.055,0,1.347,.105,'#cbb183',-.12);
      for (const side of [-1,1]) {
        block(.079,.100,.037,side*.088,1.098,.134,'#a8a16d');
        block(.031,.224,.028,side*.131,1.234,.105,'#62553c',side*.09);
      }
      block(.29,.052,.045,0,.953,.099,'#4f4531');
    } else if (style === 'cyberpunk') {
      block(.31,.24,.065,0,1.175,.085,'#252b49');
      for (const side of [-1,1]) {
        block(.15,.087,.234,side*.17,1.307,.008,'#474779',side*.13);
        block(.077,.018,.024,side*.099,1.236,.131,side < 0 ? '#59dfff' : '#ef5fdb',side*.16,1.8);
        block(.043,.226,.025,side*.105,1.09,.137,'#4f7189',side*.11);
      }
      block(.016,.21,.017,0,1.12,.141,'#d181f5',.03,1.7);
    } else {
      block(.29,.30,.063,0,1.11,.088,'#6d3246');
      block(.105,.195,.039,0,1.263,.131,'#ede1cd');
      block(.11,.061,.055,0,1.34,.15,'#e0ccb0');
      for (const side of [-1,1]) {
        block(.058,.233,.035,side*.075,1.208,.135,'#783e50',side*.36);
        block(.133,.26,.045,side*.082,.808,-.07,'#653347',side*.10);
        for (let i=0;i<3;i++) block(.021,.023,.021,side*.049,.987+i*.06,.126,'#d2a862');
      }
    }
    const geometry = mergeGeometries(parts);
    parts.forEach(part => part.dispose());
    const material = new T.MeshBasicMaterial({ vertexColors: true, alphaHash: true, toneMapped: false, fog: false });
    return { geometry, material };
  }
  const outfits = worlds.map(outfit);
  return {
    anatomy,
    attach(body: T.Group) {
      const meshes = outfits.map(({ geometry, material }) => {
        const mesh = new T.Mesh(geometry, material);
        mesh.visible = false;
        body.add(mesh);
        return mesh;
      });
      return meshes;
    },
    set(mix: PerceptionMix) {
      mixUniform.value.set(...worlds.map(mode => mix.weights[mode]) as [number, number, number]);
      outfits.forEach((outfit, i) => { outfit.material.opacity = mix.weights[worlds[i]]; });
    },
    show(meshes: T.Mesh[], mix: PerceptionMix, self: boolean) {
      meshes.forEach((mesh, i) => { mesh.visible = !self && mix.weights[worlds[i]] > 0; });
    },
  };
}
