/** Mirrors App\Enums\Content\ContentSort on the API. The feed offers the first two; relevance is for searches. */
export enum ContentSort {
  Recent = 'recent',
  Top = 'top',
  Relevance = 'relevance',
}

export function parseContentSort(value: string | null | undefined): ContentSort | undefined {
  return Object.values(ContentSort).find((sort) => sort === value);
}
