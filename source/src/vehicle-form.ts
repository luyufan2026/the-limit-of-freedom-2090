import * as T from 'three';

export type ShellSection = readonly [z: number, halfWidth: number, bottom: number, top: number];

/** A closed, smoothly lofted shell with station profiles along its longitudinal axis. */
export function vehicleShell(stations: readonly ShellSection[], corners = .81, radial = 28) {
  const samplesPerSection = 5;
  const lengthSteps = (stations.length - 1) * samplesPerSection;
  const stride = radial + 1;
  const vertices = new Float32Array((lengthSteps + 1) * stride * 3);
  const uvs = new Float32Array((lengthSteps + 1) * stride * 2);
  const indices: number[] = [];

  function sectionValue(key: number, section: number, t: number) {
    const x0 = stations[Math.max(0, section - 1)][key];
    const x1 = stations[section][key];
    const x2 = stations[section + 1][key];
    const x3 = stations[Math.min(stations.length - 1, section + 2)][key];
    if (key === 0) return T.MathUtils.lerp(x1, x2, t);
    const t2 = t * t;
    const t3 = t2 * t;
    const value = .5 * ((2 * x1) + (-x0 + x2) * t + (2*x0 - 5*x1 + 4*x2 - x3) * t2 + (-x0 + 3*x1 - 3*x2 + x3) * t3);
    return T.MathUtils.clamp(value, Math.min(x1, x2), Math.max(x1, x2));
  }

  for (let row = 0; row <= lengthSteps; row++) {
    const section = Math.min(stations.length - 2, Math.floor(row / samplesPerSection));
    const t = row / samplesPerSection - section;
    const z = sectionValue(0, section, t);
    const w = sectionValue(1, section, t);
    const bottom = sectionValue(2, section, t);
    const top = sectionValue(3, section, t);
    for (let column = 0; column <= radial; column++) {
      const theta = column / radial * 2 * Math.PI;
      const cosine = Math.cos(theta);
      const sine = Math.sin(theta);
      const index = row * stride + column;
      vertices[index * 3] = w * Math.sign(cosine) * Math.abs(cosine) ** corners;
      vertices[index * 3 + 1] = (top + bottom) / 2 + (top - bottom) / 2 * Math.sign(sine) * Math.abs(sine) ** corners;
      vertices[index * 3 + 2] = z;
      uvs[index * 2] = column / radial;
      uvs[index * 2 + 1] = row / lengthSteps;
      if (row > 0 && column > 0) {
        const a = index - stride - 1;
        indices.push(a, a + 1, index - 1, a + 1, index, index - 1);
      }
    }
  }

  // The final rings are small but closed, so they never reveal the hollow interior.
  const end = lengthSteps * stride;
  for (let i = 1; i < radial - 1; i++) indices.push(0, i + 1, i, end, end + i, end + i + 1);
  const geometry = new T.BufferGeometry();
  geometry.setAttribute('position', new T.BufferAttribute(vertices, 3));
  geometry.setAttribute('uv', new T.BufferAttribute(uvs, 2));
  geometry.setIndex(indices);
  geometry.computeVertexNormals();
  const normals = geometry.getAttribute('normal');
  const average = new T.Vector3();
  const other = new T.Vector3();
  for (let row = 0; row <= lengthSteps; row++) {
    const start = row * stride;
    const last = start + radial;
    average.fromBufferAttribute(normals, start).add(other.fromBufferAttribute(normals, last)).normalize();
    normals.setXYZ(start, average.x, average.y, average.z);
    normals.setXYZ(last, average.x, average.y, average.z);
  }
  return geometry;
}

export function trimLine(points: readonly (readonly [number, number, number])[], radius: number, segments = 22) {
  const path = new T.CatmullRomCurve3(points.map(point => new T.Vector3(...point)));
  return new T.TubeGeometry(path, segments, radius, 7, false);
}
