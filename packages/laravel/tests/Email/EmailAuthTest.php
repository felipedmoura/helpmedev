<?php

declare(strict_types=1);

use HelpMeDev\Laravel\Analysis\Level;
use HelpMeDev\Laravel\Email\EmailAnalysis;
use HelpMeDev\Laravel\Email\EmailAuth;

// Expected values are the ones the web UI's emailAuth.test.ts asserts.

function codesOf(EmailAnalysis $analysis): array
{
    return array_map(fn ($finding) => $finding->code, $analysis->findings);
}

it('flags a missing or duplicated SPF record', function () {
    expect(codesOf(EmailAuth::analyzeSpf(['google-site-verification=abc'])))->toBe(['spf_missing'])
        ->and(codesOf(EmailAuth::analyzeSpf(['v=spf1 -all', 'v=spf1 +all'])))->toBe(['spf_multiple'])
        ->and(EmailAuth::analyzeSpf(['v=spf1 -all', 'v=spf1 +all'])->findings[0]->params)->toBe(['n' => 2]);
});

it('grades the final SPF qualifier', function () {
    expect(codesOf(EmailAuth::analyzeSpf(['v=spf1 include:_spf.google.com -all'])))->toContain('spf_strict')
        ->and(codesOf(EmailAuth::analyzeSpf(['"v=spf1 mx ~all"'])))->toContain('spf_softfail')
        ->and(codesOf(EmailAuth::analyzeSpf(['v=spf1 +all'])))->toContain('spf_permissive')
        ->and(codesOf(EmailAuth::analyzeSpf(['v=spf1 ?all'])))->toContain('spf_permissive')
        ->and(codesOf(EmailAuth::analyzeSpf(['v=spf1 a'])))->toContain('spf_no_all')
        ->and(codesOf(EmailAuth::analyzeSpf(['v=spf1 redirect=_spf.example.org'])))->not->toContain('spf_no_all');
});

it('counts DNS-lookup mechanisms and warns about ptr', function () {
    $includes = implode(' ', array_map(fn ($i) => "include:s{$i}.example.org", range(0, 10)));
    $many = EmailAuth::analyzeSpf(["v=spf1 {$includes} -all"]);
    $lookups = array_values(array_filter($many->findings, fn ($f) => $f->code === 'spf_lookups'))[0];

    expect($lookups->params)->toBe(['n' => 11])
        ->and($lookups->level)->toBe(Level::Fail)
        ->and(codesOf(EmailAuth::analyzeSpf(['v=spf1 ip4:1.2.3.4 ptr -all'])))->toBe(['spf_strict', 'spf_lookups_ok', 'spf_ptr'])
        ->and(EmailAuth::analyzeSpf(['v=spf1 ip4:1.2.3.4 ip6:::1 -all'])->findings[1]->params)->toBe(['n' => 0]);
});

it('joins a TXT record that DNS split into quoted pieces', function () {
    $analysis = EmailAuth::analyzeSpf(['"v=spf1 include:a.example " "include:b.example -all"']);

    expect($analysis->record)->toBe('v=spf1 include:a.example include:b.example -all')
        ->and($analysis->has('spf_strict'))->toBeTrue();
});

it('grades the DMARC policy and reports missing reporting or partial rollout', function () {
    expect(codesOf(EmailAuth::analyzeDmarc([])))->toBe(['dmarc_missing'])
        ->and(codesOf(EmailAuth::analyzeDmarc(['v=DMARC1; p=reject; rua=mailto:a@b.c'])))->toBe(['dmarc_reject'])
        ->and(codesOf(EmailAuth::analyzeDmarc(['v=DMARC1; p=quarantine; pct=25; rua=mailto:a@b.c'])))->toBe(['dmarc_quarantine', 'dmarc_pct'])
        ->and(codesOf(EmailAuth::analyzeDmarc(['v=DMARC1; p=none'])))->toBe(['dmarc_none', 'dmarc_no_rua'])
        ->and(codesOf(EmailAuth::analyzeDmarc(['v=DMARC1; rua=mailto:a@b.c'])))->toBe(['dmarc_invalid'])
        ->and(EmailAuth::analyzeDmarc(['v=DMARC1; p=reject; pct=25; rua=x'])->findings[1]->params)->toBe(['pct' => 25]);
});

it('detects missing, revoked, weak and strong DKIM keys', function () {
    expect(codesOf(EmailAuth::analyzeDkim([])))->toBe(['dkim_none'])
        ->and(codesOf(EmailAuth::analyzeDkim(['v=DKIM1; k=rsa; p='])))->toBe(['dkim_revoked'])
        ->and(codesOf(EmailAuth::analyzeDkim(['v=DKIM1; p='.str_repeat('A', 216)])))->toBe(['dkim_weak'])
        ->and(codesOf(EmailAuth::analyzeDkim(['v=DKIM1; p='.str_repeat('A', 392).'; t=y'])))->toBe(['dkim_strong', 'dkim_testing'])
        ->and(codesOf(EmailAuth::analyzeDkim(['v=DKIM1; k=ed25519; p=abcd'])))->toBe(['dkim_ed25519']);
});

it('normalizes domains and validates selectors', function () {
    expect(EmailAuth::normalizeDomain(' Ana@Example.COM '))->toBe('example.com')
        ->and(EmailAuth::normalizeDomain('https://mail.example.org/path'))->toBe('mail.example.org')
        ->and(EmailAuth::normalizeDomain('example.com.'))->toBe('example.com')
        ->and(EmailAuth::isSelector('selector1'))->toBeTrue()
        ->and(EmailAuth::isSelector('a.b-c'))->toBeTrue()
        ->and(EmailAuth::isSelector('-bad'))->toBeFalse()
        ->and(EmailAuth::COMMON_SELECTORS)->toContain('google');
});

it('reads the DMARC pct tag like JavaScript does, including prefixed numbers', function () {
    // The web UI uses Number(): "0x10" is 16, an empty value is 0 and text is ignored.
    expect(EmailAuth::analyzeDmarc(['v=DMARC1; p=reject; pct=0x10; rua=x'])->findings[1]->params)->toBe(['pct' => 16])
        ->and(EmailAuth::analyzeDmarc(['v=DMARC1; p=reject; pct=; rua=x'])->findings[1]->params)->toBe(['pct' => 0])
        ->and(codesOf(EmailAuth::analyzeDmarc(['v=DMARC1; p=reject; pct=abc; rua=x'])))->toBe(['dmarc_reject']);
});
