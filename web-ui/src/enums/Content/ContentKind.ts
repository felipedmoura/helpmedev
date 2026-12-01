/** Mirrors App\Enums\Content\ContentKind on the API. */
export enum ContentKind {
  Article = 'article',
  Discussion = 'discussion',
  Repository = 'repository',
  Release = 'release',
  Advisory = 'advisory',
  Paper = 'paper',
  Model = 'model',
  Question = 'question',
  Package = 'package',
}

export const contentKinds = Object.values(ContentKind);

export function parseContentKind(value: string | null | undefined): ContentKind | undefined {
  return contentKinds.find((kind) => kind === value);
}
