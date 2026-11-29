export interface Rgba {
  r: number;
  g: number;
  b: number;
  a: number;
}

const clamp = (value: number, min: number, max: number): number => Math.min(Math.max(value, min), max);

/** Parses `#rgb`, `#rgba`, `#rrggbb`, `#rrggbbaa`, `rgb()/rgba()` and `hsl()/hsla()`. */
export function parseColor(input: string): Rgba | null {
  const text = input.trim().toLowerCase();
  const hex = /^#?([0-9a-f]{3,4}|[0-9a-f]{6}|[0-9a-f]{8})$/.exec(text)?.[1];

  if (hex) {
    const full = hex.length <= 4 ? hex.replace(/./g, (c) => c + c) : hex;
    const channel = (index: number) => parseInt(full.slice(index * 2, index * 2 + 2), 16);

    return { r: channel(0), g: channel(1), b: channel(2), a: full.length === 8 ? channel(3) / 255 : 1 };
  }

  const functional = /^(rgb|hsl)a?\(\s*([^)]+)\)$/.exec(text);

  if (!functional) {
    return null;
  }

  const parts = (functional[2] ?? '').split(/[\s,/]+/).filter(Boolean);
  const numbers = parts.map((part) =>
    part.endsWith('%') ? Number(part.slice(0, -1)) / 100 : Number(part.replace('deg', '')),
  );

  if (parts.length < 3 || parts.length > 4 || numbers.some(Number.isNaN)) {
    return null;
  }

  const alpha = numbers[3] === undefined ? 1 : clamp(numbers[3], 0, 1);

  if (functional[1] === 'rgb') {
    const scale = (index: number) =>
      parts[index]?.endsWith('%') ? (numbers[index] ?? 0) * 255 : (numbers[index] ?? 0);

    return {
      r: clamp(Math.round(scale(0)), 0, 255),
      g: clamp(Math.round(scale(1)), 0, 255),
      b: clamp(Math.round(scale(2)), 0, 255),
      a: alpha,
    };
  }

  const [h = 0, s = 0, l = 0] = numbers;
  const sat = parts[1]?.endsWith('%') ? s : s / 100;
  const light = parts[2]?.endsWith('%') ? l : l / 100;

  return { ...hslToRgb(((h % 360) + 360) % 360, clamp(sat, 0, 1), clamp(light, 0, 1)), a: alpha };
}

function hslToRgb(h: number, s: number, l: number): Pick<Rgba, 'r' | 'g' | 'b'> {
  const k = (n: number) => (n + h / 30) % 12;
  const a = s * Math.min(l, 1 - l);
  const f = (n: number) => l - a * Math.max(-1, Math.min(k(n) - 3, Math.min(9 - k(n), 1)));

  return { r: Math.round(f(0) * 255), g: Math.round(f(8) * 255), b: Math.round(f(4) * 255) };
}

export function rgbToHsl({ r, g, b }: Rgba): { h: number; s: number; l: number } {
  const [rn, gn, bn] = [r / 255, g / 255, b / 255] as const;
  const max = Math.max(rn, gn, bn);
  const min = Math.min(rn, gn, bn);
  const l = (max + min) / 2;
  const d = max - min;

  if (d === 0) {
    return { h: 0, s: 0, l: l * 100 };
  }

  const s = d / (1 - Math.abs(2 * l - 1));
  const h = max === rn ? ((gn - bn) / d) % 6 : max === gn ? (bn - rn) / d + 2 : (rn - gn) / d + 4;

  return { h: (h * 60 + 360) % 360, s: s * 100, l: l * 100 };
}

const toLinear = (value: number): number => {
  const v = value / 255;

  return v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4;
};

export function rgbToOklch({ r, g, b }: Rgba): { l: number; c: number; h: number } {
  const [lr, lg, lb] = [toLinear(r), toLinear(g), toLinear(b)] as const;
  const l = Math.cbrt(0.4122214708 * lr + 0.5363325363 * lg + 0.0514459929 * lb);
  const m = Math.cbrt(0.2119034982 * lr + 0.6806995451 * lg + 0.1073969566 * lb);
  const s = Math.cbrt(0.0883024619 * lr + 0.2817188376 * lg + 0.6299787005 * lb);
  const L = 0.2104542553 * l + 0.793617785 * m - 0.0040720468 * s;
  const A = 1.9779984951 * l - 2.428592205 * m + 0.4505937099 * s;
  const B = 0.0259040371 * l + 0.7827717662 * m - 0.808675766 * s;
  const chroma = Math.hypot(A, B);

  return { l: L * 100, c: chroma, h: chroma < 1e-4 ? 0 : ((Math.atan2(B, A) * 180) / Math.PI + 360) % 360 };
}

const trim = (value: number, digits: number): string => String(Number(value.toFixed(digits)));
const hex2 = (value: number): string => value.toString(16).padStart(2, '0');

export function formatColors(color: Rgba): { hex: string; rgb: string; hsl: string; oklch: string } {
  const hsl = rgbToHsl(color);
  const oklch = rgbToOklch(color);
  const alpha = color.a < 1;
  const hex = `#${hex2(color.r)}${hex2(color.g)}${hex2(color.b)}${alpha ? hex2(Math.round(color.a * 255)) : ''}`;

  return {
    hex,
    rgb: `rgb(${String(color.r)} ${String(color.g)} ${String(color.b)}${alpha ? ` / ${trim(color.a, 2)}` : ''})`,
    hsl: `hsl(${trim(hsl.h, 0)} ${trim(hsl.s, 0)}% ${trim(hsl.l, 0)}%${alpha ? ` / ${trim(color.a, 2)}` : ''})`,
    oklch: `oklch(${trim(oklch.l, 1)}% ${trim(oklch.c, 3)} ${trim(oklch.h, 0)}${alpha ? ` / ${trim(color.a, 2)}` : ''})`,
  };
}

export function relativeLuminance({ r, g, b }: Rgba): number {
  return 0.2126 * toLinear(r) + 0.7152 * toLinear(g) + 0.0722 * toLinear(b);
}

/** WCAG 2.x contrast ratio between two opaque colors (1 to 21). */
export function contrastRatio(a: Rgba, b: Rgba): number {
  const [light, dark] = [relativeLuminance(a), relativeLuminance(b)].sort((x, y) => y - x) as [number, number];

  return (light + 0.05) / (dark + 0.05);
}

export function wcagLevels(ratio: number): {
  aaNormal: boolean;
  aaLarge: boolean;
  aaaNormal: boolean;
  aaaLarge: boolean;
} {
  return { aaNormal: ratio >= 4.5, aaLarge: ratio >= 3, aaaNormal: ratio >= 7, aaaLarge: ratio >= 4.5 };
}
