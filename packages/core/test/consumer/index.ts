import { buildPix, cidr, generateCpf, isValidCpf, parseCron, type PixInput } from '@helpmedev/core';

const input: PixInput = { key: 'a@b.c', name: 'Ana', city: 'Recife' };
const pix = buildPix(input);
const valid: boolean = isValidCpf(generateCpf({ formatted: true }));
const network: string | undefined = cidr('10.0.0.0/8')?.network;
const parsed = parseCron('* * * * *');

if (pix.ok && valid && network && parsed.ok) {
  console.log(pix.code, parsed.schedule.minute.values.length);
}

// @ts-expect-error the argument must be a string
isValidCpf(123);
