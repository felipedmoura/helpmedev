import { cleanNumber, evaluate, ExpressionError } from './expression';
import {
  divisorsOf,
  euclidSteps,
  fromRoman,
  gcd,
  lcm,
  parseIntegers,
  parseNumber,
  primeFactors,
  toRoman,
} from './numbers';
import { shapes, type ShapeId } from './shapes';

describe('expression evaluator', () => {
  it.each([
    ['1 + 2 * 3', 7],
    ['(1 + 2) * 3', 9],
    ['2^3^2', 512],
    ['-2^2', -4],
    ['2^-1', 0.5],
    ['10 % 4', 2],
    ['5!', 120],
    ['sqrt(16) + abs(-3)', 7],
    ['max(1, 5, 3)', 5],
    ['2 × 3 ÷ 6', 1],
    ['sin(90)', 1],
  ])('%s = %s', (source, expected) => {
    expect(cleanNumber(evaluate(source))).toBeCloseTo(expected, 10);
  });

  it('honours the angle mode and constants', () => {
    expect(cleanNumber(evaluate('sin(pi / 2)', 'rad'))).toBe(1);
    expect(cleanNumber(evaluate('cos(0)', 'deg'))).toBe(1);
    expect(evaluate('pi')).toBeCloseTo(Math.PI);
  });

  it('rejects invalid input instead of evaluating it', () => {
    expect(() => evaluate('1 +')).toThrow(ExpressionError);
    expect(() => evaluate('1 / 0')).toThrow(ExpressionError);
    expect(() => evaluate('alert(1)')).toThrow(ExpressionError);
    expect(() => evaluate('1; 2')).toThrow(ExpressionError);
    expect(() => evaluate('')).toThrow(ExpressionError);
    expect(() => evaluate('(1')).toThrow(ExpressionError);
  });

  it('removes floating point noise', () => {
    expect(cleanNumber(evaluate('0.1 + 0.2'))).toBe(0.3);
  });
});

describe('number helpers', () => {
  it('converts Roman numerals both ways, strictly', () => {
    expect(toRoman(1994)).toBe('MCMXCIV');
    expect(toRoman(0)).toBeNull();
    expect(toRoman(4000)).toBeNull();
    expect(fromRoman('mcmxciv')).toBe(1994);
    expect(fromRoman('IIII')).toBeNull();
    expect(fromRoman('VX')).toBeNull();
    expect(fromRoman('ABC')).toBeNull();
  });

  it('factorizes and lists divisors', () => {
    expect([...primeFactors(360)]).toEqual([
      [2, 3],
      [3, 2],
      [5, 1],
    ]);
    expect([...primeFactors(97)]).toEqual([[97, 1]]);
    expect(divisorsOf(36)).toEqual([1, 2, 3, 4, 6, 9, 12, 18, 36]);
  });

  it('computes gcd, lcm and Euclid steps', () => {
    expect(gcd(48, 18)).toBe(6);
    expect(lcm(4, 6)).toBe(12);
    expect(euclidSteps(48, 18)).toEqual([
      { dividend: 48, divisor: 18, quotient: 2, remainder: 12 },
      { dividend: 18, divisor: 12, quotient: 1, remainder: 6 },
      { dividend: 12, divisor: 6, quotient: 2, remainder: 0 },
    ]);
  });

  it('parses numbers and lists', () => {
    expect(parseNumber('1,5')).toBe(1.5);
    expect(parseNumber('1,234.5')).toBe(1234.5);
    expect(parseNumber('abc')).toBeNaN();
    expect(parseIntegers('12, 18;24')).toEqual([12, 18, 24]);
    expect(parseIntegers('1.5 2')).toBeNull();
  });
});

describe('shapes', () => {
  const area = (id: ShapeId, values: Record<string, number>) => shapes[id].compute(values)?.area;

  it('computes known areas', () => {
    expect(area('circle', { radius: 1 })).toBeCloseTo(Math.PI);
    expect(area('square', { side: 3 })).toBe(9);
    expect(area('rectangle', { base: 3, height: 4 })).toBe(12);
    expect(area('triangle', { sideA: 3, sideB: 4, sideC: 5 })).toBeCloseTo(6);
    expect(area('hexagon', { side: 2 })).toBeCloseTo(6 * Math.sqrt(3));
    expect(area('regular-polygon', { sides: 6, side: 2 })).toBeCloseTo(6 * Math.sqrt(3));
    expect(area('pentagon', { side: 1 })).toBeCloseTo(1.7204774, 6);
    expect(area('rhombus', { diagonalLong: 6, diagonalShort: 4 })).toBe(12);
    expect(area('trapezoid', { baseLong: 6, baseShort: 4, height: 2 })).toBe(10);
    expect(area('parallelogram', { base: 5, height: 2 })).toBe(10);
    expect(area('ellipse', { semiMajor: 3, semiMinor: 2 })).toBeCloseTo(6 * Math.PI);
    expect(area('annulus', { outerRadius: 2, innerRadius: 1 })).toBeCloseTo(3 * Math.PI);
    expect(area('circular-sector', { radius: 2, angle: 90 })).toBeCloseTo(Math.PI);
  });

  it('rejects impossible shapes', () => {
    expect(area('triangle', { sideA: 1, sideB: 2, sideC: 10 })).toBeUndefined();
    expect(area('annulus', { outerRadius: 1, innerRadius: 2 })).toBeUndefined();
    expect(area('circle', { radius: -1 })).toBeUndefined();
    expect(area('regular-polygon', { sides: 2, side: 1 })).toBeUndefined();
    expect(area('circular-sector', { radius: 1, angle: 400 })).toBeUndefined();
  });
});
