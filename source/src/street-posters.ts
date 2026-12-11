import * as T from 'three';

const posters = [
  { title: 'FIELD\nNOTES', caption: 'THE CITY IN BLOOM', ink: '#f5eedc', paper: '#314d38', accent: '#cddd6d', style: 'botanical' },
  { title: 'NIGHT\nSERVICE', caption: 'ALL HOURS / ALL BOROUGHS', ink: '#eff3dd', paper: '#243041', accent: '#e6a452', style: 'transit' },
  { title: 'SOFT\nFOCUS', caption: 'OPTICS FOR EVERY DAY', ink: '#342624', paper: '#dd946f', accent: '#f6e3bd', style: 'optics' },
];

export function createStreetPoster(index: number, width: number) {
  const design = posters[index];
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 384;
  const context = canvas.getContext('2d')!;
  context.fillStyle = design.paper;
  context.fillRect(0, 0, 256, 384);
  context.strokeStyle = design.accent;
  context.lineWidth = 2;
  if (design.style === 'botanical') {
    for (let i = 0; i < 9; i++) {
      const x = 22 + i * 26;
      context.beginPath();
      context.moveTo(x, 281);
      context.quadraticCurveTo(x + 27, 187, 99 + i * 7, 134 + Math.abs(i - 4) * 8);
      context.stroke();
      context.beginPath();
      context.ellipse(x + 11, 204 + (i % 3) * 14, 6, 20, .6 + i * .22, 0, Math.PI * 2);
      context.fillStyle = design.accent;
      context.fill();
    }
  } else if (design.style === 'transit') {
    for (let i = 0; i < 6; i++) {
      context.beginPath();
      context.moveTo(18 + i * 36, 284);
      context.lineTo(67 + i * 24, 206 - i * 7);
      context.lineTo(244, 164 - i * 7);
      context.stroke();
    }
  } else {
    for (const x of [72, 184]) for (let i = 0; i < 5; i++) {
      context.beginPath();
      context.ellipse(x, 223, 48 - i * 7, 36 - i * 5, -.2, 0, Math.PI * 2);
      context.stroke();
    }
  }
  context.fillStyle = design.ink;
  context.font = '800 53px sans-serif';
  design.title.split('\n').forEach((line, i) => context.fillText(line, 18, 68 + i * 53, 220));
  context.font = '700 12px sans-serif';
  context.fillText(design.caption, 18, 346, 220);
  const texture = new T.CanvasTexture(canvas);
  texture.colorSpace = T.SRGBColorSpace;
  const material = new T.MeshStandardMaterial({ map: texture, emissiveMap: texture, emissive: '#f8edda', emissiveIntensity: .35, roughness: .72 });
  return new T.Mesh(new T.PlaneGeometry(width, width * 1.5), material);
}
