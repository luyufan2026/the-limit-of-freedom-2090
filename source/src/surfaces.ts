import * as T from 'three';

type Surface = 'masonry' | 'stone' | 'asphalt';
export function textureSurface(material: T.MeshStandardMaterial, type: Surface) {
  material.onBeforeCompile = shader => {
    shader.vertexShader = 'varying vec3 surfacePosition;\n' + shader.vertexShader;
    shader.vertexShader = shader.vertexShader.replace('#include <project_vertex>', `
      vec4 surfacePoint = vec4(transformed, 1.0);
      #ifdef USE_INSTANCING
        surfacePoint = instanceMatrix * surfacePoint;
      #endif
      surfacePosition = (modelMatrix * surfacePoint).xyz;
      #include <project_vertex>
    `);
    shader.fragmentShader = `
      varying vec3 surfacePosition;
      float speckle(vec2 p) { return fract(sin(dot(p, vec2(127.1,311.7))) * 43758.5453); }
    ` + shader.fragmentShader;
    const code = type === 'masonry' ? `
      vec2 p = vec2(surfacePosition.x + surfacePosition.z, surfacePosition.y);
      vec2 cell = p * vec2(4.2, 11.6);
      cell.x += .5 * mod(floor(cell.y),2.);
      vec2 edge = min(fract(cell),1.-fract(cell));
      float aa = min(fwidth(cell.y), .35);
      float mortar = (1.-smoothstep(.026,.075+aa,min(edge.x,edge.y))) * (1.-smoothstep(.16,.6,aa));
      float brick = speckle(floor(cell));
      float grit = speckle(floor(p*140.0));
      diffuseColor.rgb *= .82 + brick*.25 + grit*.15;
      diffuseColor.rgb = mix(diffuseColor.rgb, mix(diffuseColor.rgb,vec3(.34,.31,.27),.32), mortar*.66);
    ` : type === 'asphalt' ? `
      vec2 p = surfacePosition.xz;
      float grain = mix(speckle(floor(p*120.)),.5,smoothstep(.15,1.4,length(fwidth(p))*120.));
      float patches = sin(p.x*1.75+sin(p.y*.9))*sin(p.y*1.26);
      diffuseColor.rgb *= .82 + grain*.26 + patches*.08;
      float core = (1.-smoothstep(28.,34.,abs(p.x)))*(1.-smoothstep(25.,31.,abs(p.y)));
      float crossLane = min(abs(p.x), abs(p.y));
      float borderSnow = smoothstep(3.5,4.95,crossLane);
      float compressedTracks = smoothstep(.46,1.14,abs(crossLane-2.62));
      float powder = .52 + .25*sin(p.x*.71 + sin(p.y*.34)*2.) + .19*cos(p.y*.53 + p.x*.40);
      float coreSnow = borderSnow*.80 + compressedTracks*powder*.19;
      float sideStreets = smoothstep(.44,.88,powder)*.38;
      float snow = mix(sideStreets,coreSnow,core)*(.66+.34*smoothstep(.21,.68,powder));
      diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.74,.81,.88), snow);
    ` : `
      vec2 p = vec2(surfacePosition.x + surfacePosition.z, surfacePosition.y);
      float grain = speckle(floor(p*70.));
      diffuseColor.rgb *= .90 + grain*.15 + .085*sin(p.y*1.56);
    `;
    shader.fragmentShader = shader.fragmentShader.replace('#include <color_fragment>', '#include <color_fragment>\n' + code);
  };
  material.customProgramCacheKey = () => type;
}

export function textureFacade(material: T.MeshStandardMaterial, spacing: number, outage: { value: number }, pulse: { value: number }) {
  material.onBeforeCompile = shader => {
    shader.uniforms.facadeSpacing = { value: spacing };
    shader.uniforms.facadeOutage = outage;
    shader.uniforms.facadePulse = pulse;
    shader.vertexShader = 'varying vec3 panelWorld; varying vec3 panelNormal; varying vec3 buildingOrigin;\n' + shader.vertexShader;
    shader.vertexShader = shader.vertexShader.replace('#include <project_vertex>', `
      vec4 panelPosition = vec4(transformed, 1.);
      vec4 panelOrigin = vec4(0.,0.,0.,1.);
      #ifdef USE_INSTANCING
        panelPosition = instanceMatrix * panelPosition;
        panelOrigin = instanceMatrix * panelOrigin;
      #endif
      panelWorld = (modelMatrix * panelPosition).xyz;
      buildingOrigin = (modelMatrix * panelOrigin).xyz;
      panelNormal = normal;
      #include <project_vertex>
    `);
    shader.fragmentShader = `
      uniform float facadeSpacing, facadeOutage, facadePulse;
      varying vec3 panelWorld,panelNormal,buildingOrigin;
      float panelHash(vec2 p) {return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}
    ` + shader.fragmentShader;
    shader.fragmentShader = shader.fragmentShader.replace('#include <color_fragment>', `
      #include <color_fragment>
      float vertical = 1. - smoothstep(.23,.78,abs(panelNormal.y));
      float horizontal = mix(panelWorld.x,panelWorld.z,abs(panelNormal.x));
      float col = horizontal / facadeSpacing;
      float floorY = panelWorld.y / 2.56;
      float width = min(fwidth(col), .44);
      float height = min(fwidth(floorY), .44);
      float rib = (1.-smoothstep(.065,.14+width,abs(fract(col+.5)-.5))) * (1.-smoothstep(.25,.79,fwidth(col)));
      float spandrel = 1.-smoothstep(.113,.165+height,abs(fract(floorY+.5)-.5));
      float lite = panelHash(floor(vec2(col+.5,floorY+.5))+floor(buildingOrigin.xz*.37));
      float pane = 1.-max(rib,spandrel*.79);
      float patina = .90 + panelHash(floor(panelWorld.xz*.95))*.105;
      vec3 silver = diffuseColor.rgb * patina;
      vec3 window = silver * mix(vec3(.105,.150,.205),vec3(.285,.366,.485),lite);
      window += vec3(.026,.017,.008)*step(.963,lite);
      vec3 facade = mix(silver,window,pane);
      facade *= .92 + .079*sin(horizontal*.036+panelWorld.y*.031);
      diffuseColor.rgb = mix(silver,facade,vertical);
    `);
    shader.fragmentShader = shader.fragmentShader.replace('#include <emissivemap_fragment>', `
      #include <emissivemap_fragment>
      float feeder = clamp(length(buildingOrigin.xz - vec2(22.,-169.))/380.,0.,1.);
      float branch = panelHash(floor(buildingOrigin.xz*.029)) * .24;
      float supply = 1. - smoothstep(.30 + feeder*1.02 + branch, .48 + feeder*1.02 + branch, facadeOutage);
      totalEmissiveRadiance += vec3(.76,.47,.23)*supply*facadePulse*vertical*pow(pane,3.)*smoothstep(.71,.82,lite)*(.3 + .3*lite);
    `);
    shader.fragmentShader = shader.fragmentShader.replace('#include <roughnessmap_fragment>', `
      #include <roughnessmap_fragment>
      roughnessFactor = mix(roughnessFactor,mix(.59,.27,pane),vertical);
    `);
  };
  material.customProgramCacheKey = () => 'ribbed-facade';
}

export function texturePaving(material: T.MeshStandardMaterial, size: number) {
  material.onBeforeCompile = shader => {
    shader.uniforms.slabSize = { value: size };
    shader.vertexShader = 'varying vec3 pavingWorld;\n' + shader.vertexShader;
    shader.vertexShader = shader.vertexShader.replace('#include <project_vertex>', `
      vec4 p = vec4(transformed,1.);
      #ifdef USE_INSTANCING
        p = instanceMatrix*p;
      #endif
      pavingWorld = (modelMatrix*p).xyz;
      #include <project_vertex>
    `);
    shader.fragmentShader = `
      varying vec3 pavingWorld;
      uniform float slabSize;
      float slabHash(vec2 p) {return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}
    ` + shader.fragmentShader;
    shader.fragmentShader = shader.fragmentShader.replace('#include <color_fragment>', `
      #include <color_fragment>
      vec2 slab = pavingWorld.xz / vec2(slabSize,slabSize*.72);
      slab.x += mod(floor(slab.y),2.) * .5;
      vec2 edge = min(fract(slab),1.-fract(slab));
      float pixel = min(length(fwidth(slab)),.5);
      float seam = (1.-smoothstep(.008,.016+pixel,min(edge.x,edge.y)))*(1.-smoothstep(.18,.64,pixel));
      float stone = slabHash(floor(slab))*.11+.92;
      float veins = .035*sin(pavingWorld.x*.61+sin(pavingWorld.z*1.13)*1.62);
      float grain = slabHash(floor(pavingWorld.xz*83.))*.075*(1.-smoothstep(.012,.054,length(fwidth(pavingWorld.xz))));
      diffuseColor.rgb *= (stone+veins+grain)*(1.-.23*seam);
      float ice = .5 + .22*sin(pavingWorld.x*.45 + sin(pavingWorld.z*.4)*3.) +
        .19*cos(pavingWorld.z*.79 + pavingWorld.x*.32);
      float drift = smoothstep(.30,.78,ice) * (.43 + .26*smoothstep(.26,1.65,pavingWorld.y));
      diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.75,.81,.89), drift*(1.-.22*seam));
    `);
  };
  material.customProgramCacheKey = () => 'slab-pavement';
}

export function textureBrushedSteel(material: T.MeshStandardMaterial) {
  material.onBeforeCompile = shader => {
    shader.vertexShader = 'varying vec3 fabricationPoint;\n' + shader.vertexShader.replace('#include <project_vertex>', `
      vec4 sheetPoint = vec4(transformed, 1.);
      #ifdef USE_INSTANCING
        sheetPoint = instanceMatrix * sheetPoint;
      #endif
      fabricationPoint = (modelMatrix * sheetPoint).xyz;
      #include <project_vertex>
    `);
    shader.fragmentShader = 'varying vec3 fabricationPoint;\n' + shader.fragmentShader;
    shader.fragmentShader = shader.fragmentShader.replace('#include <color_fragment>', `
      #include <color_fragment>
      vec2 sheet = vec2(fabricationPoint.x + fabricationPoint.z*.81, fabricationPoint.y);
      float streakCell = floor(sheet.x * 135.);
      float strand = fract(sin(streakCell*93.237) * 43758.5453);
      float banding = (strand-.5) * (1.-smoothstep(.17,1.1,fwidth(sheet.x)*135.));
      float sheetTone = .972 + .043*sin(sheet.x*4.3 + sin(sheet.y*.91)*1.45);
      diffuseColor.rgb *= sheetTone + banding*.132;
    `);
    shader.fragmentShader = shader.fragmentShader.replace('#include <roughnessmap_fragment>', `
      #include <roughnessmap_fragment>
      roughnessFactor = clamp(roughnessFactor + banding*.12, .14, .91);
    `);
  };
  material.customProgramCacheKey = () => 'directional-brushed-stainless';
}

export function textureCurtainGlass(material: T.MeshStandardMaterial, street = false) {
  material.onBeforeCompile = shader => {
    shader.vertexShader = 'varying vec3 glazingPoint; varying vec3 glazingNormal;\n' + shader.vertexShader.replace('#include <project_vertex>', `
      vec4 glassPoint = vec4(transformed, 1.);
      #ifdef USE_INSTANCING
        glassPoint = instanceMatrix * glassPoint;
      #endif
      glazingPoint = (modelMatrix * glassPoint).xyz;
      glazingNormal = normal;
      #include <project_vertex>
    `);
    shader.fragmentShader = 'varying vec3 glazingPoint; varying vec3 glazingNormal;\n' + shader.fragmentShader;
    shader.fragmentShader = shader.fragmentShader.replace('#include <color_fragment>', `
      #include <color_fragment>
      float u=abs(glazingNormal.x)>.5 ? glazingPoint.z : glazingPoint.x;
      vec2 cell=vec2(u/.58,glazingPoint.y/2.52);
      float glassValue=fract(sin(dot(floor(cell),vec2(96.73,31.4))) * 43758.5453);
      float bounce = sin(glazingPoint.y*.89 + u*.24) * .5 + .5;
      diffuseColor.rgb *= .77 + (.23*glassValue) + .11*bounce;
      ${street ? `
        float ceiling = smoothstep(2.12,2.60,glazingPoint.y);
        float base = 1. - smoothstep(.49,1.38,glazingPoint.y);
        float shade = smoothstep(.18,.81,abs(sin(u*1.97 + glazingPoint.y*.38)));
        diffuseColor.rgb *= .47 + .26*shade + .23*base;
        diffuseColor.rgb += vec3(.037,.029,.020)*ceiling*(.42+.38*glassValue);
      ` : ''}
    `);
  };
  material.customProgramCacheKey = () => street ? 'storefront-glass' : 'curtain-wall-glass';
}
