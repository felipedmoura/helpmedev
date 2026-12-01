import { modelCacheName, modelDownloads, type ModelFile } from './model';

/**
 * Downloads the model files from this site (never from another origin), checks size and SHA-256, and keeps them in
 * Cache Storage so the next visits read them locally. Works in a worker and on the main thread.
 */
export class DownloadError extends Error {
  readonly reason: 'unavailable' | 'network' | 'integrity';

  constructor(reason: 'unavailable' | 'network' | 'integrity', message: string) {
    super(message);
    this.name = 'DownloadError';
    this.reason = reason;
  }
}

export type Progress = (loaded: number, total: number) => void;

async function sha256(buffer: ArrayBuffer): Promise<string> {
  const digest = new Uint8Array(await crypto.subtle.digest('SHA-256', buffer));

  return Array.from(digest, (byte) => byte.toString(16).padStart(2, '0')).join('');
}

async function download(url: string, file: ModelFile, onBytes: (bytes: number) => void): Promise<ArrayBuffer> {
  let response: Response;

  try {
    response = await fetch(url, { credentials: 'omit', cache: 'no-store' });
  } catch {
    throw new DownloadError('network', `Could not reach ${url}`);
  }

  if (response.status === 404) {
    throw new DownloadError('unavailable', 'This site was deployed without the search model.');
  }

  if (!response.ok || !response.body) {
    throw new DownloadError('network', `Unexpected status ${String(response.status)} for ${url}`);
  }

  const buffer = new Uint8Array(file.size);
  const reader = response.body.getReader();
  let received = 0;

  try {
    for (;;) {
      const { done, value } = await reader.read();

      if (done) {
        break;
      }

      if (received + value.length > file.size) {
        throw new DownloadError('integrity', `${file.path} is larger than expected.`);
      }

      buffer.set(value, received);
      received += value.length;
      onBytes(value.length);
    }
  } catch (error) {
    if (error instanceof DownloadError) {
      throw error;
    }

    throw new DownloadError('network', `The download of ${file.path} was interrupted.`);
  }

  if (received !== file.size || (await sha256(buffer.buffer)) !== file.sha256) {
    throw new DownloadError('integrity', `${file.path} does not match the expected file.`);
  }

  return buffer.buffer;
}

/** Every model file as bytes, by URL. Cached files skip the network and the hash (their size is still checked). */
export async function loadModelFiles(onProgress: Progress): Promise<Map<string, ArrayBuffer>> {
  const cache = await caches.open(modelCacheName);
  const total = modelDownloads.reduce((sum, { file }) => sum + file.size, 0);
  const files = new Map<string, ArrayBuffer>();
  let loaded = 0;

  for (const { url, file } of modelDownloads) {
    const cached = await cache.match(url);
    const stored = cached ? await cached.arrayBuffer() : null;

    if (stored && stored.byteLength === file.size) {
      files.set(url, stored);
      loaded += file.size;
      onProgress(loaded, total);
      continue;
    }

    const bytes = await download(url, file, (chunk) => {
      loaded += chunk;
      onProgress(loaded, total);
    });

    // Stored only after the hash matched: a partial or tampered file is never reused.
    await cache.put(url, new Response(bytes.slice(0), { headers: { 'content-type': 'application/octet-stream' } }));
    files.set(url, bytes);
  }

  return files;
}

/** True when every file is already in Cache Storage (the model can start without downloading). */
export async function isModelCached(): Promise<boolean> {
  if (typeof caches === 'undefined') {
    return false;
  }

  const cache = await caches.open(modelCacheName);

  for (const { url } of modelDownloads) {
    if (!(await cache.match(url))) {
      return false;
    }
  }

  return true;
}

export async function removeModel(): Promise<void> {
  if (typeof caches !== 'undefined') {
    await caches.delete(modelCacheName);
  }
}
