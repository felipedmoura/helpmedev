import { redact, type RedactGroup } from './redact';

const kinds = (text: string, groups?: RedactGroup[]) =>
  redact(text, groups ? new Set(groups) : undefined).findings.map((finding) => finding.kind);

describe('redact', () => {
  it('masks secrets with stable placeholders and keeps key names readable', () => {
    const input = [
      'AWS_ACCESS_KEY_ID=AKIAIOSFODNN7EXAMPLE',
      'aws_secret_access_key = wJalrXUtnFEMI/K7MDENG/bPxRfiCYEXAMPLEKEY',
      'Authorization: Bearer abcdefghijklmnop1234567890',
      'DB_PASSWORD="s3cr3t!"',
      'redis://default:hunter2@cache:6379',
      'token=ghp_0123456789abcdefghijklmnopqrstuvwxyzAB',
      'again AKIAIOSFODNN7EXAMPLE',
    ].join('\n');
    const result = redact(input);

    expect(result.text).toBe(
      [
        'AWS_ACCESS_KEY_ID=[AWS_KEY_1]',
        'aws_secret_access_key = [AWS_SECRET_1]',
        'Authorization: Bearer [BEARER_1]',
        'DB_PASSWORD="[PASSWORD_1]"',
        'redis://default:[URL_PASSWORD_1]@cache:6379',
        'token=[GITHUB_TOKEN_1]',
        'again [AWS_KEY_1]',
      ].join('\n'),
    );
    expect(result.mapping).toContainEqual(['[AWS_KEY_1]', 'AKIAIOSFODNN7EXAMPLE']);
  });

  it('masks private keys, JWTs and provider tokens', () => {
    expect(kinds('-----BEGIN RSA PRIVATE KEY-----\nMIIE\n-----END RSA PRIVATE KEY-----')).toEqual(['PRIVATE_KEY']);
    expect(
      kinds('eyJhbGciOiJIUzI1NiJ9.eyJzdWIiOiIxMjM0NTY3ODkwIn0.dozjgNryP4J3jVmNHl0w5N_XgL0n3I9PlFUP0THsR8U'),
    ).toEqual(['JWT']);
    expect(
      kinds(
        `xoxb-1234567890-abcdefghij ${['sk', 'live', '4eC39HqLyjWDarjtT1zdp7dc'].join('_')} AIzaSyA1234567890abcdefghijklmnopqrstuv`,
      ),
    ).toEqual(['SLACK_TOKEN', 'STRIPE_KEY', 'GOOGLE_KEY']);
  });

  it('masks personal data only when it validates', () => {
    expect(kinds('ana@example.com 192.168.0.10 2001:db8::1 version 1.2.3')).toEqual(['EMAIL', 'IP', 'IP']);
    expect(kinds('card 4111 1111 1111 1111 not 4111 1111 1111 1112')).toEqual(['CARD']);
    expect(kinds('CPF 529.982.247-25, CNPJ 11.222.333/0001-81, not 123.456.789-00')).toEqual(['CPF', 'CNPJ']);
    expect(kinds('+55 11 91234-5678 and (21) 3456-7890')).toEqual(['PHONE', 'PHONE']);
    expect(kinds('timestamps 12:30:45 and 2026-11-29 stay')).toEqual([]);
  });

  it('only applies the chosen groups', () => {
    expect(kinds('ana@example.com 192.168.0.10 AKIAIOSFODNN7EXAMPLE', ['email'])).toEqual(['EMAIL']);
    expect(redact('nothing here').findings).toEqual([]);
  });
});
