<?php

declare(strict_types=1);

use HelpMeDev\Laravel\Security\Csp;

// Expected values are the ones the web UI's developer.test.ts asserts.

it('flags unsafe sources and missing hardening directives', function () {
    $analysis = Csp::analyze("Content-Security-Policy: default-src 'self'; script-src 'self' 'unsafe-inline' https:");
    $codes = array_map(fn ($finding) => $finding->code, $analysis->findings);

    foreach (['unsafe_inline', 'wildcard_source', 'object_src', 'no_base_uri', 'no_frame_ancestors'] as $code) {
        expect($codes)->toContain($code);
    }

    expect($analysis->directives[1]->name)->toBe('script-src')
        ->and($analysis->directives[1]->values)->toBe(["'self'", "'unsafe-inline'", 'https:'])
        ->and($analysis->findings[0]->params)->toBe(['directive' => 'script-src']);
});

it('accepts a hardened policy and ignores unsafe-inline when a nonce is present', function () {
    $hardened = Csp::analyze("default-src 'self'; script-src 'nonce-abc' 'unsafe-inline' 'strict-dynamic'; object-src 'none'; base-uri 'none'; frame-ancestors 'none'; form-action 'self'; report-to csp");

    expect(array_map(fn ($finding) => $finding->code, $hardened->findings))->toBe(['solid', 'strict_dynamic'])
        ->and(Csp::analyze('  '))->toBeNull();
});

it('accepts the Report-Only header name and treats an empty object-src as none', function () {
    $analysis = Csp::analyze("Content-Security-Policy-Report-Only: default-src 'self'; object-src; base-uri 'self'; frame-ancestors 'self'; form-action 'self'; report-uri /r");

    expect($analysis->has('object_src'))->toBeFalse()
        ->and($analysis->has('solid'))->toBeTrue();
});

it('flags a policy without default-src and with unsafe-eval', function () {
    $analysis = Csp::analyze("script-src 'unsafe-eval' *");

    expect($analysis->has('no_default_src'))->toBeTrue()
        ->and($analysis->has('unsafe_eval'))->toBeTrue()
        ->and($analysis->has('wildcard_source'))->toBeTrue()
        ->and($analysis->has('solid'))->toBeFalse();
});
