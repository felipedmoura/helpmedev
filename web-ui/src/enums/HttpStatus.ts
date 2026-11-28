/** HTTP statuses the UI reacts to. A const object so it compares with `Response.status`. */
export const HttpStatus = {
  UnprocessableEntity: 422,
  TooManyRequests: 429,
  ServiceUnavailable: 503,
} as const;
