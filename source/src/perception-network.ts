import * as T from 'three';

const palettes = [
  ['#a9e898', '#223d32'],
  ['#e8aeff', '#38234d'],
  ['#ffdfaa', '#554032'],
];

function miniature(channel: number) {
  const canvas = document.createElement('canvas');
  canvas.width = 176; canvas.height = 110;
  const g = canvas.getContext('2d')!;
  const [tint, back] = palettes[channel];
  const glow = g.createLinearGradient(0, 0, 0, 110);
  glow.addColorStop(0, '#0a1428e0');
  glow.addColorStop(1, back + 'ed');
  g.fillStyle = glow; g.fillRect(7, 7, 162, 96);
  g.strokeStyle = tint; g.lineWidth = 2; g.strokeRect(7, 7, 162, 96);
  g.strokeStyle = tint + '60'; g.lineWidth = 1;
  g.beginPath(); g.moveTo(9, 75); g.lineTo(166, 75); g.moveTo(28, 102); g.lineTo(86, 69); g.lineTo(150, 102); g.stroke();
  g.strokeStyle = tint + 'ac';
  if (channel === 0) {
    for (let i = 0; i < 11; i++) {
      const x = 14 + i * 15, y = 15 + i * 13 % 33;
      g.beginPath(); g.moveTo(x, 91); g.quadraticCurveTo(x + 8, 65, x, y + 14); g.stroke();
      for (let j = 0; j < 3; j++) {
        g.fillStyle = tint + (j % 2 ? '75' : '40');
        g.beginPath(); g.ellipse(x + (j - 1) * 7, y + j * 9, 13, 5, (j - 1) * .77, 0, Math.PI * 2); g.fill();
      }
    }
  } else if (channel === 1) {
    for (let i = 0; i < 7; i++) {
      const x = 15 + i * 22, h = 17 + i * 17 % 46;
      g.strokeRect(x, 75 - h, 16, h);
      g.fillStyle = i % 2 ? '#97dfff' : tint;
      for (let j = 0; j < h - 5; j += 6) g.fillRect(x + 3, 79 - h + j, 9, 1);
    }
  } else {
    for (let i = 0; i < 5; i++) {
      const x = 17 + i * 30;
      g.beginPath(); g.moveTo(x, 75); g.lineTo(x, 54); g.quadraticCurveTo(x, 40, x + 12, 36);
      g.quadraticCurveTo(x + 24, 40, x + 24, 54); g.lineTo(x + 24, 75); g.stroke();
      g.strokeRect(x + 3, 76, 18, 3);
    }
  }
  g.fillStyle = tint;
  for (let i = 0; i < 7; i++) g.fillRect(64 + i * 7, 25 + (i * 7) % 10, 2, 2);
  const texture = new T.CanvasTexture(canvas);
  texture.colorSpace = T.SRGBColorSpace;
  return texture;
}

export function createPerceptionNetwork(scene: T.Scene, tower: T.Vector3, central: T.Vector3[], districts: readonly T.Vector3[]) {
  const group = new T.Group();
  group.name = 'Perception network';
  const textures = palettes.map((_, i) => miniature(i));
  const nodes = [...central, ...districts].map((origin, i) => {
    const downtown = i < central.length;
    const featured = i < 3;
    const color = palettes[i % 3][0];
    const sector = Math.floor(((Math.atan2(origin.x-tower.x, origin.z-tower.z) + Math.PI) / (2*Math.PI)) * 12) % 12;
    const sprite = downtown && i < 24
      ? new T.Sprite(new T.SpriteMaterial({ map: textures[i % 3], depthWrite: false, transparent: true, opacity: 0, toneMapped: false, fog: false }))
      : undefined;
    if (sprite) {
      const size = featured ? 12 : 8;
      sprite.scale.set(size, size * .625, 1);
      group.add(sprite);
    }
    return { origin, sprite, downtown, featured, sector, point: new T.Vector3(), tint: new T.Color(color) };
  });
  const segments = 22;
  const lineGeo = new T.BufferGeometry();
  const positions = new Float32Array(nodes.length * segments * 6);
  const colors = new Float32Array(positions.length);
  lineGeo.setAttribute('position', new T.BufferAttribute(positions, 3).setUsage(T.DynamicDrawUsage));
  lineGeo.setAttribute('color', new T.BufferAttribute(colors, 3).setUsage(T.DynamicDrawUsage));
  const lines = new T.LineSegments(lineGeo, new T.LineBasicMaterial({ vertexColors: true, transparent: true, depthWrite: false, blending: T.AdditiveBlending, opacity: .62, toneMapped: false, fog: false }));
  const particleGeo = new T.BufferGeometry();
  const particles = new Float32Array(nodes.length * 3);
  const particleColors = new Float32Array(particles.length);
  particleGeo.setAttribute('position', new T.BufferAttribute(particles, 3).setUsage(T.DynamicDrawUsage));
  particleGeo.setAttribute('color', new T.BufferAttribute(particleColors, 3).setUsage(T.DynamicDrawUsage));
  const pulses = new T.Points(particleGeo, new T.PointsMaterial({ vertexColors: true, size: 2.25, transparent: true, depthWrite: false, blending: T.AdditiveBlending, opacity: .9, toneMapped: false, fog: false }));
  lines.frustumCulled = pulses.frustumCulled = false;
  group.add(lines, pulses); group.visible = false; scene.add(group);

  const endpointGeo = new T.BufferGeometry();
  const endpoints = new Float32Array(nodes.length * 3), endpointColors = new Float32Array(endpoints.length);
  endpointGeo.setAttribute('position', new T.BufferAttribute(endpoints, 3).setUsage(T.DynamicDrawUsage));
  endpointGeo.setAttribute('color', new T.BufferAttribute(endpointColors, 3).setUsage(T.DynamicDrawUsage));
  const endpointsView = new T.Points(endpointGeo, new T.PointsMaterial({
    vertexColors: true, size: 2.2, transparent: true, depthWrite: false,
    blending: T.AdditiveBlending, opacity: .8, toneMapped: false, fog: false,
  }));
  endpointsView.frustumCulled = false;
  group.add(endpointsView);

  const beacon = new T.Mesh(new T.SphereGeometry(2.3, 12, 8), new T.MeshBasicMaterial({ color: '#81b9eb', transparent: true, depthWrite: false, blending: T.AdditiveBlending, toneMapped: false }));
  beacon.position.copy(tower).add(new T.Vector3(0, .9, .35));
  group.add(beacon);
  const base = tower.clone().add(new T.Vector3(0, -1.5, .4));
  let shown = 0, connected = 0, visibleSectorMask = 0;
  const point = new T.Vector3();
  const mark = new T.Color();
  function movingPoint(from: T.Vector3, along: number, lift: number) {
    point.lerpVectors(from, base, along);
    point.y += Math.sin(along * Math.PI) * lift;
    return point;
  }

  return {
    update(reveal: number, elapsed: number, load: number, drop: number, reduced: boolean, camera: T.Camera) {
      group.visible = reveal > .015 && drop < .998;
      shown = connected = visibleSectorMask = 0;
      if (!group.visible) return;
      const tick = reduced ? 0 : elapsed;
      for (const [i, { origin, sprite, downtown, featured, point: node, sector, tint }] of nodes.entries()) {
        const distance = origin.distanceTo(camera.position);
        const prominence = featured ? 1 : downtown
          ? 1 - T.MathUtils.smoothstep(distance, 270, 485)
          : .52 * (1 - .76*T.MathUtils.smoothstep(distance, 470, 1120));
        const delay = downtown ? Math.min(i*.019, .36) : .21 + (i%11)*.031;
        const intensity = prominence * T.MathUtils.smoothstep(reveal, delay, delay+.36)
          * (1 - drop * (.72 + .27 * (i * .13 % 1)));
        node.copy(origin).y += downtown ? 8.4 + (featured ? 3.5 : 0) + (i*3.17 % 9.5) : 5.8 + (i*1.77 % 7.4);
        if (sprite) {
          sprite.visible = intensity > .035;
          if (sprite.visible) shown++;
          sprite.material.opacity = intensity*.78;
          sprite.position.copy(node);
          sprite.position.x += Math.sin(i*2.4)*2.1;
        }
        if (intensity > .025) {
          connected++;
          visibleSectorMask |= 1 << sector;
        }
        node.toArray(endpoints, i*3);
        mark.copy(tint).multiplyScalar(intensity * (sprite?.visible ? 0 : 1.1)).toArray(endpointColors, i*3);
        const lift = downtown ? 9 + i%9 : 13 + i%18 + Math.min(36, origin.distanceTo(base)*.07);
        const lineLight = intensity * (.48 + load*.54);
        for (let j = 0; j < segments; j++) {
          const at = (i * segments + j) * 6;
          movingPoint(node, j/segments, lift).toArray(positions, at);
          movingPoint(node, (j+.61)/segments, lift).toArray(positions, at+3);
          for (let end = at; end <= at+3; end += 3) {
            colors[end] = tint.r*lineLight; colors[end+1] = tint.g*lineLight; colors[end+2] = tint.b*lineLight;
          }
        }
        const along = (tick*(.56+load*.28) + i*.173) % 1;
        movingPoint(node, drop > .56 ? .49+(i%19)*.024 : along, lift).toArray(particles, i*3);
        particleColors[i*3] = tint.r*intensity;
        particleColors[i*3+1] = tint.g*intensity;
        particleColors[i*3+2] = tint.b*intensity;
      }
      endpointGeo.attributes.position.needsUpdate = endpointGeo.attributes.color.needsUpdate = true;
      lineGeo.attributes.position.needsUpdate = lineGeo.attributes.color.needsUpdate = true;
      particleGeo.attributes.position.needsUpdate = particleGeo.attributes.color.needsUpdate = true;
      beacon.material.color.setRGB(.32 + load * 3, .68 + load * .15, 1.35 - load * .63);
      beacon.material.opacity = reveal * (1 - drop) * (.48 + load * .48);
      beacon.scale.setScalar(1 + load * 1.8);
    },
    count: () => shown,
    links: () => connected,
    sectors: () => visibleSectorMask.toString(2).replaceAll('0', '').length,
    dispose() {
      for (const texture of textures) texture.dispose();
      for (const node of nodes) node.sprite?.material.dispose();
    },
  };
}
