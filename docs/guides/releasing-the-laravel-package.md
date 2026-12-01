# Releasing `helpmedev/laravel`

The package lives in this monorepo (`packages/laravel`, [ADR 0029](../adr/0029-native-laravel-package.md)), but Composer
and Packagist read a repository whose root is the package. A split repository, updated from here, is that repository.
It is read-only: never commit to it directly.

## One-time setup

1. Create an empty GitHub repository for the split, for example `your-org/helpmedev-laravel`, and give your account
   push rights. Its name does not have to match the Composer name.
2. Submit that repository on [packagist.org](https://packagist.org/packages/submit). The package name comes from
   `composer.json` (`helpmedev/laravel`); if you publish under another vendor, change `name` there first.
3. In the split repository, enable the Packagist webhook (Packagist shows how) so new tags are picked up.

## Each release

1. Update `packages/laravel/CHANGELOG.md`: move the entries to a dated heading, such as `## [0.2.0] - 2026-12-15`.
2. Run the checks from `packages/laravel`: `composer install && composer test` (CI also runs PHP 8.2 to 8.5 against
   Laravel 11, 12 and 13).
3. Commit to `main` of this repository and wait for CI.
4. Publish the split with its tag:

   ```bash
   scripts/split-laravel-package.sh git@github.com:your-org/helpmedev-laravel.git v0.2.0
   ```

   The script refuses uncommitted changes in `packages/laravel`, splits its history, fast-forwards `main` of the target
   and pushes the tag. Without a tag it only updates `main`.
5. Check that Packagist lists the new version and try it in a clean app: `composer require helpmedev/laravel`.

## Versioning

[Semantic Versioning](https://semver.org). While the version is `0.x`, minor releases may still break callers. From
`1.0.0`:

- **Major**: a changed return type or signature, a removed class, or a changed finding `code` (callers map codes to
  their own messages).
- **Minor**: new rules, classes, findings, banks or card brands.
- **Patch**: fixes. A validation that was wrong and is now right is a patch, even though some values change
  verdict.

Every algorithm also exists in `web-ui` and `@helpmedev/core` (ADR 0029). When you fix one, fix the other in the same
change, and check them against each other: the numbers asserted by `web-ui` tests are the ones the Pest tests use.

## What a download contains

`packages/laravel/.gitattributes` leaves tests and tooling out of `composer require` archives. Check with
`git archive <tag> | tar -t`: only `src`, `config`, `lang`, `README.md`, `CHANGELOG.md`, `LICENSE` and `composer.json`
should appear.
