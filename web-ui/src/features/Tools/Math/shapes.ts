/** Planar shapes whose area (and perimeter, when it exists) the geometry tools compute. */
export type ShapeId =
  | 'circle'
  | 'square'
  | 'rectangle'
  | 'triangle'
  | 'pentagon'
  | 'hexagon'
  | 'regular-polygon'
  | 'rhombus'
  | 'trapezoid'
  | 'parallelogram'
  | 'ellipse'
  | 'annulus'
  | 'circular-sector';

export interface ShapeInput {
  key: string;
  /** Unit exponent: length = 1, angle = 'deg', count = 'n'. */
  kind: 'length' | 'angle' | 'count';
  /** Pre-filled value; defaults to 10 (90 for angles, 5 for counts). */
  initial?: string;
}

export interface ShapeResult {
  area: number;
  perimeter?: number;
}

export interface ShapeSpec {
  inputs: readonly ShapeInput[];
  /** Returns null when the inputs do not describe a real shape. */
  compute: (values: Record<string, number>) => ShapeResult | null;
  formula: string;
}

const len = (key: string, initial?: string): ShapeInput => ({ key, kind: 'length', initial });
const positive = (...values: number[]): boolean => values.every((value) => Number.isFinite(value) && value > 0);

export const shapes: Record<ShapeId, ShapeSpec> = {
  circle: {
    inputs: [len('radius')],
    formula: 'A = π · r²',
    compute: ({ radius = 0 }) =>
      positive(radius) ? { area: Math.PI * radius ** 2, perimeter: 2 * Math.PI * radius } : null,
  },
  square: {
    inputs: [len('side')],
    formula: 'A = l²',
    compute: ({ side = 0 }) => (positive(side) ? { area: side ** 2, perimeter: 4 * side } : null),
  },
  rectangle: {
    inputs: [len('base'), len('height')],
    formula: 'A = b · h',
    compute: ({ base = 0, height = 0 }) =>
      positive(base, height) ? { area: base * height, perimeter: 2 * (base + height) } : null,
  },
  triangle: {
    inputs: [len('sideA'), len('sideB'), len('sideC')],
    formula: 'A = √(s(s−a)(s−b)(s−c))',
    compute: ({ sideA = 0, sideB = 0, sideC = 0 }) => {
      const s = (sideA + sideB + sideC) / 2;
      const product = s * (s - sideA) * (s - sideB) * (s - sideC);

      return positive(sideA, sideB, sideC) && product > 0 ? { area: Math.sqrt(product), perimeter: 2 * s } : null;
    },
  },
  pentagon: {
    inputs: [len('side')],
    formula: 'A = ¼ · √(5(5+2√5)) · l²',
    compute: ({ side = 0 }) =>
      positive(side) ? { area: (Math.sqrt(5 * (5 + 2 * Math.sqrt(5))) / 4) * side ** 2, perimeter: 5 * side } : null,
  },
  hexagon: {
    inputs: [len('side')],
    formula: 'A = (3√3 / 2) · l²',
    compute: ({ side = 0 }) =>
      positive(side) ? { area: ((3 * Math.sqrt(3)) / 2) * side ** 2, perimeter: 6 * side } : null,
  },
  'regular-polygon': {
    inputs: [{ key: 'sides', kind: 'count' }, len('side')],
    formula: 'A = n · l² / (4 · tan(π/n))',
    compute: ({ sides = 0, side = 0 }) =>
      positive(side) && Number.isInteger(sides) && sides >= 3
        ? { area: (sides * side ** 2) / (4 * Math.tan(Math.PI / sides)), perimeter: sides * side }
        : null,
  },
  rhombus: {
    inputs: [len('diagonalLong'), len('diagonalShort', '6')],
    formula: 'A = (D · d) / 2',
    compute: ({ diagonalLong = 0, diagonalShort = 0 }) =>
      positive(diagonalLong, diagonalShort)
        ? { area: (diagonalLong * diagonalShort) / 2, perimeter: 2 * Math.sqrt(diagonalLong ** 2 + diagonalShort ** 2) }
        : null,
  },
  trapezoid: {
    inputs: [len('baseLong'), len('baseShort', '6'), len('height')],
    formula: 'A = ((B + b) · h) / 2',
    compute: ({ baseLong = 0, baseShort = 0, height = 0 }) =>
      positive(baseLong, baseShort, height) ? { area: ((baseLong + baseShort) * height) / 2 } : null,
  },
  parallelogram: {
    inputs: [len('base'), len('height')],
    formula: 'A = b · h',
    compute: ({ base = 0, height = 0 }) => (positive(base, height) ? { area: base * height } : null),
  },
  ellipse: {
    inputs: [len('semiMajor'), len('semiMinor', '6')],
    formula: 'A = π · a · b',
    compute: ({ semiMajor = 0, semiMinor = 0 }) => {
      if (!positive(semiMajor, semiMinor)) {
        return null;
      }

      // Ramanujan's approximation for the perimeter.
      const h = ((semiMajor - semiMinor) / (semiMajor + semiMinor)) ** 2;

      return {
        area: Math.PI * semiMajor * semiMinor,
        perimeter: Math.PI * (semiMajor + semiMinor) * (1 + (3 * h) / (10 + Math.sqrt(4 - 3 * h))),
      };
    },
  },
  annulus: {
    inputs: [len('outerRadius'), len('innerRadius', '5')],
    formula: 'A = π · (R² − r²)',
    compute: ({ outerRadius = 0, innerRadius = 0 }) =>
      positive(outerRadius, innerRadius) && outerRadius > innerRadius
        ? {
            area: Math.PI * (outerRadius ** 2 - innerRadius ** 2),
            perimeter: 2 * Math.PI * (outerRadius + innerRadius),
          }
        : null,
  },
  'circular-sector': {
    inputs: [len('radius'), { key: 'angle', kind: 'angle' }],
    formula: 'A = (θ / 360) · π · r²',
    compute: ({ radius = 0, angle = 0 }) =>
      positive(radius, angle) && angle <= 360
        ? { area: (angle / 360) * Math.PI * radius ** 2, perimeter: 2 * radius + (angle / 360) * 2 * Math.PI * radius }
        : null,
  },
};

export const shapeIds = Object.keys(shapes) as ShapeId[];
