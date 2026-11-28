/** Laravel JsonResource envelope. */
export interface Res<T> {
  data: T;
}

/** Error envelope produced by App\Exceptions\ApiExceptionRenderer. */
export interface ErrorRes {
  message: string;
  code: string;
  request_id: string | null;
  errors?: Record<string, string[]>;
}

/** Laravel LengthAwarePaginator rendered through a resource collection. */
export interface Paginator<T> {
  data: T[];
  meta: {
    current_page: number;
    last_page: number;
    per_page: number;
    total: number;
  };
}
