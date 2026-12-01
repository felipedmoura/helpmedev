// Puts the optional semantic search model where the app serves it: public/models/ (ADR 0026).
//   node scripts/prepare-models.mjs
// Downloads the pinned revision of the model from Hugging Face, checks every file against the SHA-256 in
// src/features/Search/semantic/model.json, and copies the onnxruntime-web WebAssembly binary from node_modules.
// The docker build runs it; run it by hand to try smart search with `npm run dev`. Nothing is fetched at runtime
// from any other site.
import { createHash } from 'node:crypto';
import { copyFile, mkdir, readFile, rename, stat, writeFile } from 'node:fs/promises';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const model = JSON.parse(await readFile(join(root, 'src/features/Search/semantic/model.json'), 'utf8'));
const target = join(root, 'public/models');
const sha256 = (bytes) => createHash('sha256').update(bytes).digest('hex');

async function isValid(path, file) {
  try {
    return (await stat(path)).size === file.size && sha256(await readFile(path)) === file.sha256;
  } catch {
    return false;
  }
}

for (const file of model.files) {
  const path = join(target, model.name, file.path);

  if (await isValid(path, file)) {
    console.log(`ok       ${file.path}`);
    continue;
  }

  const url = `https://huggingface.co/${model.repository}/resolve/${model.revision}/${file.path}`;
  const response = await fetch(url, { redirect: 'follow' });

  if (!response.ok) {
    throw new Error(`${url}: HTTP ${response.status}`);
  }

  const bytes = Buffer.from(await response.arrayBuffer());

  if (bytes.length !== file.size || sha256(bytes) !== file.sha256) {
    throw new Error(
      `${file.path} does not match model.json (size ${bytes.length}, sha256 ${sha256(bytes)}). Refusing to use it.`,
    );
  }

  await mkdir(dirname(path), { recursive: true });
  await writeFile(`${path}.part`, bytes);
  await rename(`${path}.part`, path);
  console.log(`fetched  ${file.path} (${(bytes.length / 1e6).toFixed(1)} MB)`);
}

for (const file of [...model.runtime.files, model.runtime.glue]) {
  const path = join(target, 'ort', file.path);
  const source = join(root, 'node_modules/onnxruntime-web/dist', file.path);

  if (!(await isValid(source, file))) {
    throw new Error(`${file.path} in node_modules does not match ${model.runtime.package}; run npm ci.`);
  }

  await mkdir(dirname(path), { recursive: true });
  await copyFile(source, path);
  console.log(`copied   ort/${file.path}`);
}

await writeFile(
  join(target, 'NOTICE.txt'),
  `${model.name}: ${model.description}\nSource: ${model.source} (revision ${model.revision})\nLicense: ${model.license} (intfloat/multilingual-e5-small, Wang et al., "Multilingual E5 Text Embeddings").\nRuntime: ${model.runtime.package} (MIT).\n`,
);
console.log(`done: ${(model.totalBytes / 1e6).toFixed(1)} MB in public/models/`);
