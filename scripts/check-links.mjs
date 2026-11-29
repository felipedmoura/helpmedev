#!/usr/bin/env node
// Verifies that every URL in the curated catalog (api/database/data/resources.json) still answers.
// Usage: node scripts/check-links.mjs [--offline]   (--offline only validates the URLs' shape)
import { readFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';

const file = fileURLToPath(new URL('../api/database/data/resources.json', import.meta.url));
const offline = process.argv.includes('--offline');
const resources = JSON.parse(await readFile(file, 'utf8'));
const problems = [];

const urls = resources.flatMap((resource) =>
  [
    ['url', resource.url],
    ['repository_url', resource.repository_url],
  ]
    .filter(([, value]) => value)
    .map(([field, value]) => ({ slug: resource.slug, field, url: value })),
);

for (const { slug, field, url } of urls) {
  let parsed;

  try {
    parsed = new URL(url);
  } catch {
    problems.push(`${slug}.${field}: not a URL (${url})`);
    continue;
  }

  if (parsed.protocol !== 'https:') {
    problems.push(`${slug}.${field}: not https (${url})`);
  }
}

async function check({ slug, field, url }) {
  const options = { redirect: 'follow', signal: AbortSignal.timeout(15_000), headers: { 'user-agent': 'HelpMeDev-link-check' } };

  try {
    let response = await fetch(url, { ...options, method: 'HEAD' });

    // Some sites reject HEAD; retry with GET before reporting.
    if (response.status === 405 || response.status === 403 || response.status === 501) {
      response = await fetch(url, { ...options, method: 'GET' });
    }
    if (!response.ok && response.status !== 429) {
      problems.push(`${slug}.${field}: HTTP ${response.status} (${url})`);
    }
  } catch (error) {
    problems.push(`${slug}.${field}: ${error instanceof Error ? error.message : String(error)} (${url})`);
  }
}

if (!offline) {
  const queue = [...urls];
  const workers = Array.from({ length: 8 }, async () => {
    for (let item = queue.shift(); item; item = queue.shift()) {
      await check(item);
    }
  });

  await Promise.all(workers);
}

console.log(`${urls.length} URLs checked${offline ? ' (offline: shape only)' : ''}.`);

if (problems.length > 0) {
  console.error(problems.join('\n'));
  process.exit(1);
}
