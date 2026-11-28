import type { QueryFunction, QueryKey } from '@tanstack/react-query';

/** Query function whose URL is derived from the query key (a route tuple). */
export type Finder<Data, Key extends QueryKey = readonly string[]> = QueryFunction<Data, Key>;

/** Mutation function receiving its route tuple and payload. */
export type Mutator<Data, Payload> = (key: readonly string[], payload: Readonly<Payload>) => Promise<Data>;
