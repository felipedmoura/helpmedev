import model from './model.json';

/** Describes the pinned model and where the app serves it from (see scripts/prepare-models.mjs). */
export interface ModelFile {
  path: string;
  size: number;
  sha256: string;
}

export const semanticModel = model as {
  name: string;
  revision: string;
  dimensions: number;
  totalBytes: number;
  files: ModelFile[];
  /** The WebAssembly binary (downloaded and verified) and the small script that loads it (imported by URL). */
  runtime: { package: string; files: ModelFile[]; glue: ModelFile };
};

/**
 * Name of the Cache Storage entry holding the downloaded model. It must NOT start with "helpmedev-": the service
 * worker deletes every cache with that prefix on each deploy, which would throw the download away.
 */
export const modelCacheName = 'semantic-search-model';

export const modelBase = '/models/';

export const modelFileUrl = (file: ModelFile): string => `${modelBase}${semanticModel.name}/${file.path}`;
export const runtimeFileUrl = (file: ModelFile): string => `${modelBase}ort/${file.path}`;
/** The runtime's loader script. It is imported from this URL (a module cannot come from memory under our CSP). */
export const glueUrl = runtimeFileUrl(semanticModel.runtime.glue);

/** Every file the feature needs, with the URL it is served from. */
export const modelDownloads: { url: string; file: ModelFile }[] = [
  ...semanticModel.files.map((file) => ({ url: modelFileUrl(file), file })),
  ...semanticModel.runtime.files.map((file) => ({ url: runtimeFileUrl(file), file })),
];

export const downloadMegabytes = (): number => Math.round(semanticModel.totalBytes / 1e6);
