export interface CidrInfo {
  version: 4 | 6;
  network: string;
  broadcast?: string;
  mask: string;
  wildcard?: string;
  firstHost: string;
  lastHost: string;
  total: bigint;
  usable: bigint;
  prefix: number;
}

export function parseIpv4(text: string): bigint | null {
  const parts = text.split('.');

  if (parts.length !== 4 || parts.some((part) => !/^\d{1,3}$/.test(part) || Number(part) > 255)) {
    return null;
  }

  return parts.reduce((value, part) => (value << 8n) | BigInt(part), 0n);
}

export function formatIpv4(value: bigint): string {
  return [24n, 16n, 8n, 0n].map((shift) => String((value >> shift) & 255n)).join('.');
}

export function parseIpv6(text: string): bigint | null {
  const trimmed = text.replace(/^\[|\]$/g, '').split('%')[0] ?? '';
  const halves = trimmed.split('::');

  if (halves.length > 2) {
    return null;
  }

  const expand = (part: string): string[] | null => {
    if (part === '') {
      return [];
    }

    const groups = part.split(':');
    const last = groups[groups.length - 1] ?? '';

    if (last.includes('.')) {
      const v4 = parseIpv4(last);

      if (v4 === null) {
        return null;
      }
      groups.splice(groups.length - 1, 1, ((v4 >> 16n) & 0xffffn).toString(16), (v4 & 0xffffn).toString(16));
    }

    return groups.every((group) => /^[0-9a-f]{1,4}$/i.test(group)) ? groups : null;
  };

  const head = expand(halves[0] ?? '');
  const tail = halves.length === 2 ? expand(halves[1] ?? '') : [];

  if (!head || !tail) {
    return null;
  }

  const missing = 8 - head.length - tail.length;

  if (halves.length === 1 ? missing !== 0 : missing < 1) {
    return null;
  }

  return [...head, ...Array<string>(halves.length === 2 ? missing : 0).fill('0'), ...tail].reduce(
    (value, group) => (value << 16n) | BigInt(parseInt(group, 16)),
    0n,
  );
}

/** RFC 5952 style: lowercase, leading zeros dropped, longest run of zero groups compressed. */
export function formatIpv6(value: bigint): string {
  const groups = Array.from({ length: 8 }, (_, index) => Number((value >> BigInt((7 - index) * 16)) & 0xffffn));
  let bestStart = -1;
  let bestLength = 0;

  for (let start = 0; start < 8;) {
    if (groups[start] !== 0) {
      start += 1;
      continue;
    }

    let end = start;

    while (end < 8 && groups[end] === 0) {
      end += 1;
    }
    if (end - start > bestLength) {
      bestStart = start;
      bestLength = end - start;
    }
    start = end;
  }

  const hex = groups.map((group) => group.toString(16));

  if (bestLength < 2) {
    return hex.join(':');
  }

  return `${hex.slice(0, bestStart).join(':')}::${hex.slice(bestStart + bestLength).join(':')}`;
}

/** Calculates the network details for `address/prefix` (IPv4 or IPv6). */
export function cidr(text: string): CidrInfo | null {
  const [address = '', prefixText = ''] = text.trim().split('/');
  const isV6 = address.includes(':');
  const bits = isV6 ? 128 : 32;
  const value = isV6 ? parseIpv6(address) : parseIpv4(address);
  const prefix = prefixText === '' ? bits : /^\d{1,3}$/.test(prefixText) ? Number(prefixText) : Number.NaN;

  if (value === null || Number.isNaN(prefix) || prefix > bits) {
    return null;
  }

  const hostBits = BigInt(bits - prefix);
  const full = (1n << BigInt(bits)) - 1n;
  const mask = (full >> hostBits) << hostBits;
  const network = value & mask;
  const last = network | (full ^ mask);
  const total = 1n << hostBits;
  const fmt = isV6 ? formatIpv6 : formatIpv4;
  const pointToPoint = !isV6 && prefix >= 31;

  return {
    version: isV6 ? 6 : 4,
    prefix,
    network: fmt(network),
    broadcast: isV6 ? undefined : fmt(last),
    mask: fmt(mask),
    wildcard: isV6 ? undefined : fmt(full ^ mask),
    firstHost: fmt(isV6 || pointToPoint || prefix === bits ? network : network + 1n),
    lastHost: fmt(isV6 || pointToPoint || prefix === bits ? last : last - 1n),
    total,
    usable: isV6 || pointToPoint ? total : total > 2n ? total - 2n : total,
  };
}

/** `0o755` style: derives octal, symbolic notation and the `chmod` command from permission flags. */
export interface Permissions {
  owner: [boolean, boolean, boolean];
  group: [boolean, boolean, boolean];
  other: [boolean, boolean, boolean];
  setuid: boolean;
  setgid: boolean;
  sticky: boolean;
}

export function permissionsToOctal(p: Permissions): string {
  const digit = ([r, w, x]: [boolean, boolean, boolean]) => (r ? 4 : 0) + (w ? 2 : 0) + (x ? 1 : 0);
  const special = (p.setuid ? 4 : 0) + (p.setgid ? 2 : 0) + (p.sticky ? 1 : 0);

  return `${special > 0 ? String(special) : ''}${String(digit(p.owner))}${String(digit(p.group))}${String(digit(p.other))}`;
}

export function permissionsToSymbolic(p: Permissions): string {
  const triple = ([r, w, x]: [boolean, boolean, boolean], special: boolean, specialChar: string) => {
    const exec = special ? (x ? specialChar : specialChar.toUpperCase()) : x ? 'x' : '-';

    return `${r ? 'r' : '-'}${w ? 'w' : '-'}${exec}`;
  };

  return triple(p.owner, p.setuid, 's') + triple(p.group, p.setgid, 's') + triple(p.other, p.sticky, 't');
}
