/** Synthetic JSON lines in the shape of Go slog / pino / Monolog output. */
export const LOGS_SAMPLE = [
  '{"time":"2026-11-29T10:42:00.120Z","level":"INFO","msg":"server started","addr":":8080","version":"1.8.2"}',
  '{"time":"2026-11-29T10:42:01.004Z","level":"INFO","msg":"request","request_id":"a1f3","method":"GET","path":"/api/v1/products","status":200,"duration_ms":38}',
  '{"time":"2026-11-29T10:42:01.210Z","level":"DEBUG","msg":"cache hit","request_id":"a1f3","key":"products:page:1"}',
  '{"time":"2026-11-29T10:42:02.551Z","level":"WARN","msg":"slow query","request_id":"b7c2","duration_ms":1240,"sql":"select * from orders where status = $1"}',
  '{"time":"2026-11-29T10:42:02.560Z","level":"INFO","msg":"request","request_id":"b7c2","method":"GET","path":"/api/v1/orders","status":200,"duration_ms":1263}',
  '{"time":"2026-11-29T10:42:03.018Z","level":"ERROR","msg":"payment failed","request_id":"c9d4","user":{"id":42,"plan":"pro"},"error":{"type":"GatewayTimeout","stack":"GatewayTimeout: upstream took too long\\n    at charge (payments.js:88:11)\\n    at async checkout (checkout.js:41:5)"}}',
  '{"time":"2026-11-29T10:42:03.020Z","level":"INFO","msg":"request","request_id":"c9d4","method":"POST","path":"/api/v1/checkout","status":502,"duration_ms":5004}',
  '{"time":"2026-11-29T10:42:04.300Z","level":"INFO","msg":"request","request_id":"d2e8","method":"GET","path":"/api/v1/products","status":200,"duration_ms":22}',
  '{"time":"2026-11-29T10:42:05.877Z","level":"WARN","msg":"rate limit close","client_ip":"203.0.113.7","remaining":3}',
  '{"time":"2026-11-29T10:42:06.104Z","level":"ERROR","msg":"payment failed","request_id":"e4f1","user":{"id":77,"plan":"free"},"error":{"type":"CardDeclined"}}',
  '{"time":"2026-11-29T10:42:06.110Z","level":"INFO","msg":"request","request_id":"e4f1","method":"POST","path":"/api/v1/checkout","status":402,"duration_ms":310}',
  '{"time":"2026-11-29T10:42:09.000Z","level":"INFO","msg":"shutting down","signal":"SIGTERM"}',
].join('\n');
