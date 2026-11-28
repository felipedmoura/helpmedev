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
