import { ParsedLut3D } from '../types/editor';

/**
 * Parses an Adobe .cube 3D LUT file into a Float32Array for fast trilinear sampling.
 */
export function parseCubeLut(raw: string, fallbackTitle = 'Custom LUT'): ParsedLut3D {
  const lines = raw.split(/\r?\n/);
  let title = fallbackTitle;
  let size = 0;
  let domainMin: [number, number, number] = [0, 0, 0];
  let domainMax: [number, number, number] = [1, 1, 1];
  const values: number[] = [];

  for (const rawLine of lines) {
    const line = rawLine.trim();
    if (!line || line.startsWith('#')) continue;

    if (line.toUpperCase().startsWith('TITLE')) {
      const match = line.match(/"([^"]+)"/);
      title = match ? match[1] : line.slice(5).trim();
      continue;
    }

    if (line.toUpperCase().startsWith('LUT_3D_SIZE')) {
      const n = parseInt(line.split(/\s+/)[1], 10);
      if (Number.isFinite(n) && n >= 2 && n <= 128) size = n;
      continue;
    }

    if (line.toUpperCase().startsWith('DOMAIN_MIN')) {
      const parts = line.split(/\s+/).slice(1).map(Number);
      if (parts.length === 3 && parts.every(Number.isFinite)) {
        domainMin = [parts[0], parts[1], parts[2]];
      }
      continue;
    }

    if (line.toUpperCase().startsWith('DOMAIN_MAX')) {
      const parts = line.split(/\s+/).slice(1).map(Number);
      if (parts.length === 3 && parts.every(Number.isFinite)) {
        domainMax = [parts[0], parts[1], parts[2]];
      }
      continue;
    }

    // Ignore 1D metadata lines gracefully
    if (/^[A-Z_]/i.test(line)) continue;

    const parts = line.split(/\s+/);
    if (parts.length >= 3) {
      const r = parseFloat(parts[0]);
      const g = parseFloat(parts[1]);
      const b = parseFloat(parts[2]);
      if (Number.isFinite(r) && Number.isFinite(g) && Number.isFinite(b)) {
        values.push(r, g, b);
      }
    }
  }

  if (!size) {
    const inferred = Math.round(Math.cbrt(values.length / 3));
    if (inferred >= 2 && inferred * inferred * inferred * 3 === values.length) {
      size = inferred;
    } else {
      throw new Error('Could not find valid LUT_3D_SIZE data in .cube file.');
    }
  }

  const expected = size * size * size * 3;
  if (values.length < expected) {
    throw new Error(`Incomplete .cube LUT: expected ${expected / 3} entries, found ${Math.floor(values.length / 3)}.`);
  }

  return {
    title,
    size,
    data: new Float32Array(values.slice(0, expected)),
    domainMin,
    domainMax,
  };
}

/**
 * Fast trilinear interpolation lookup in a parsed 3D LUT.
 * Input r, g, b are normalized [0, 1]. Output is written into `out` [0, 1].
 */
export function sampleLut3D(
  lut: ParsedLut3D,
  r: number,
  g: number,
  b: number,
  out: [number, number, number]
): void {
  const { size, data, domainMin, domainMax } = lut;
  const maxIdx = size - 1;

  const nr = Math.max(0, Math.min(1, (r - domainMin[0]) / (domainMax[0] - domainMin[0] || 1)));
  const ng = Math.max(0, Math.min(1, (g - domainMin[1]) / (domainMax[1] - domainMin[1] || 1)));
  const nb = Math.max(0, Math.min(1, (b - domainMin[2]) / (domainMax[2] - domainMin[2] || 1)));

  const rPos = nr * maxIdx;
  const gPos = ng * maxIdx;
  const bPos = nb * maxIdx;

  const r0 = Math.floor(rPos);
  const g0 = Math.floor(gPos);
  const b0 = Math.floor(bPos);

  const r1 = Math.min(maxIdx, r0 + 1);
  const g1 = Math.min(maxIdx, g0 + 1);
  const b1 = Math.min(maxIdx, b0 + 1);

  const dr = rPos - r0;
  const dg = gPos - g0;
  const db = bPos - b0;

  const idx = (ri: number, gi: number, bi: number) => (bi * size * size + gi * size + ri) * 3;

  const i000 = idx(r0, g0, b0);
  const i100 = idx(r1, g0, b0);
  const i010 = idx(r0, g1, b0);
  const i110 = idx(r1, g1, b0);
  const i001 = idx(r0, g0, b1);
  const i101 = idx(r1, g0, b1);
  const i011 = idx(r0, g1, b1);
  const i111 = idx(r1, g1, b1);

  for (let c = 0; c < 3; c++) {
    const c00 = data[i000 + c] * (1 - dr) + data[i100 + c] * dr;
    const c10 = data[i010 + c] * (1 - dr) + data[i110 + c] * dr;
    const c01 = data[i001 + c] * (1 - dr) + data[i101 + c] * dr;
    const c11 = data[i011 + c] * (1 - dr) + data[i111 + c] * dr;
    const c0 = c00 * (1 - dg) + c10 * dg;
    const c1 = c01 * (1 - dg) + c11 * dg;
    out[c] = c0 * (1 - db) + c1 * db;
  }
}

/**
 * Generates a downloadable sample .cube 3D LUT file (17x17x17) so creators can test/customize in DaVinci or RemixLab.
 */
export function generateSampleCubeFile(title = 'RemixLab Sunset Teal'): string {
  const size = 17;
  const lines: string[] = [
    `TITLE "${title}"`,
    `LUT_3D_SIZE ${size}`,
    'DOMAIN_MIN 0.0 0.0 0.0',
    'DOMAIN_MAX 1.0 1.0 1.0',
    '',
  ];

  for (let b = 0; b < size; b++) {
    for (let g = 0; g < size; g++) {
      for (let r = 0; r < size; r++) {
        let nr = r / (size - 1);
        let ng = g / (size - 1);
        let nb = b / (size - 1);

        const luma = 0.2126 * nr + 0.7152 * ng + 0.0722 * nb;
        // S-curve contrast
        nr = Math.pow(nr, 1.08);
        ng = Math.pow(ng, 1.04);
        nb = Math.pow(nb, 1.06);

        // Teal shadows, warm amber highlights
        const shadowWeight = 1 - luma;
        const hiWeight = luma;

        nr = Math.min(1, Math.max(0, nr - 0.05 * shadowWeight + 0.09 * hiWeight));
        ng = Math.min(1, Math.max(0, ng + 0.02 * shadowWeight + 0.02 * hiWeight));
        nb = Math.min(1, Math.max(0, nb + 0.08 * shadowWeight - 0.07 * hiWeight));

        lines.push(`${nr.toFixed(6)} ${ng.toFixed(6)} ${nb.toFixed(6)}`);
      }
    }
  }
  return lines.join('\n');
}
