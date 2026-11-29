import QRCode from 'qrcode';

export type QrLevel = 'L' | 'M' | 'Q' | 'H';

export interface QrOptions {
  level: QrLevel;
  margin: number;
  size: number;
  dark: string;
  light: string;
}

const COLOR = /^#([0-9a-f]{3}|[0-9a-f]{6})$/i;

export const isHexColor = (value: string): boolean => COLOR.test(value.trim());

const qrOptions = (options: QrOptions) => ({
  errorCorrectionLevel: options.level,
  margin: options.margin,
  width: options.size,
  color: { dark: options.dark.trim(), light: options.light.trim() },
});

/** Standalone SVG markup of the code. Throws when the text does not fit in a QR code at this level. */
export function qrSvg(text: string, options: QrOptions): Promise<string> {
  return QRCode.toString(text, { ...qrOptions(options), type: 'svg' });
}

export function qrPngDataUrl(text: string, options: QrOptions): Promise<string> {
  return QRCode.toDataURL(text, { ...qrOptions(options), type: 'image/png' });
}

export function svgDataUrl(svg: string): string {
  return `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`;
}

/** Decodes a base64 data URL without `fetch` (the CSP's connect-src does not allow `data:`). */
export function dataUrlToBlob(dataUrl: string): Blob {
  const [header = '', payload = ''] = dataUrl.split(',');
  const type = /data:([^;]+)/.exec(header)?.[1] ?? 'application/octet-stream';
  const binary = atob(payload);

  return new Blob([Uint8Array.from(binary, (char) => char.charCodeAt(0))], { type });
}
