import * as T from 'three';

export function materialAsset(name: string) {
  return `${import.meta.env.BASE_URL}materials/${name}`;
}

export function applyScannedSurface(material: T.MeshStandardMaterial, kind: 'road' | 'slab') {
  const loader = new T.TextureLoader();
  function scan(channel: string, colorSpace: T.ColorSpace = T.NoColorSpace) {
    const texture = loader.load(materialAsset(`${kind}-${channel}.webp`));
    texture.wrapS = texture.wrapT = T.RepeatWrapping;
    texture.colorSpace = colorSpace;
    texture.anisotropy = 4;
    return texture;
  }
  material.map = scan('color', T.SRGBColorSpace);
  material.normalMap = scan('normal');
  material.roughnessMap = scan('surface');
  material.normalScale.setScalar(kind === 'road' ? .62 : .48);

  const compileBase = material.onBeforeCompile;
  const baseProgram = material.customProgramCacheKey();
  material.customProgramCacheKey = () => `${baseProgram}:scan-${kind}`;
  material.onBeforeCompile = (shader, renderer) => {
    compileBase.call(material, shader, renderer);
    const worldScale = kind === 'road' ? .69 : .8;
    shader.vertexShader = shader.vertexShader.replace('#include <project_vertex>', `
      vec4 scanObject = vec4(transformed, 1.);
      #ifdef USE_INSTANCING
        scanObject = instanceMatrix * scanObject;
      #endif
      vec3 scanWorld = (modelMatrix * scanObject).xyz;
      // Mostly horizontal surfaces, with separate projection for exposed curb edges.
      vec2 scanUV = (abs(normal.y) > .5
        ? vec2(scanWorld.x, -scanWorld.z)
        : vec2(abs(normal.x) > .5 ? scanWorld.z : scanWorld.x, scanWorld.y)) * ${worldScale};
      vMapUv = scanUV;
      vNormalMapUv = scanUV;
      vRoughnessMapUv = scanUV;
      #include <project_vertex>
    `);
    const gain = kind === 'road' ? '2.20' : '1.65';
    const weight = kind === 'road' ? '.53' : '.48';
    shader.fragmentShader = shader.fragmentShader.replace('#include <map_fragment>',
      T.ShaderChunk.map_fragment.replace('diffuseColor *= sampledDiffuseColor;',
        `diffuseColor.rgb *= mix(vec3(1.), sampledDiffuseColor.rgb * ${gain}, ${weight});`));
  };
}
