import { z } from 'zod';

import { DnsRecordType } from '_enums/Dns/DnsRecordType';

/**
 * Client-side pre-check mirroring the API's PublicHostname rule. The API stays
 * authoritative; this only avoids round-trips for obvious mistakes.
 */
const HOSTNAME = /^(?:[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?\.)+(?:[a-z]{2,63}|xn--[a-z0-9-]{1,59})$/;

export function normalizeHostname(value: string): string {
  return value
    .trim()
    .toLowerCase()
    .replace(/^[a-z][a-z0-9+.-]*:\/\//, '') // scheme
    .replace(/[/?#].*$/, '') // path, query, fragment
    .replace(/^[^@]*@/, '') // userinfo
    .replace(/:\d+$/, '') // port
    .replace(/\.$/, '');
}

/** Error messages are translation keys of the tool namespace. */
export const lookupSchema = z.object({
  hostname: z
    .string()
    .transform(normalizeHostname)
    .pipe(z.string().max(253, 'invalidHostname').regex(HOSTNAME, 'invalidHostname')),
  types: z.array(z.enum(DnsRecordType)).min(1, 'typesRequired'),
});

export type LookupFormInput = z.input<typeof lookupSchema>;
export type LookupFormOutput = z.output<typeof lookupSchema>;
