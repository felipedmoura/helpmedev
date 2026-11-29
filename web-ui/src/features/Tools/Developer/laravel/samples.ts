export const DDL_SAMPLE = `CREATE TABLE orders (
  id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT PRIMARY KEY,
  customer_id BIGINT UNSIGNED NOT NULL,
  code CHAR(26) NOT NULL UNIQUE,
  status ENUM('pending', 'paid', 'shipped') NOT NULL DEFAULT 'pending',
  email VARCHAR(191) NOT NULL,
  total DECIMAL(10, 2) NOT NULL DEFAULT 0,
  is_gift TINYINT(1) NOT NULL DEFAULT 0,
  notes TEXT NULL,
  meta JSON NULL,
  paid_at TIMESTAMP NULL,
  created_at TIMESTAMP NULL,
  updated_at TIMESTAMP NULL,
  deleted_at TIMESTAMP NULL,
  CONSTRAINT orders_customer_fk FOREIGN KEY (customer_id) REFERENCES customers (id) ON DELETE CASCADE,
  KEY orders_status_index (status)
);`;

export const JSON_SAMPLE = `[
  {
    "id": 1,
    "author_id": 7,
    "title": "Hello",
    "slug": "hello",
    "body": "First post",
    "published": true,
    "rating": 4.5,
    "tags": ["intro"],
    "published_at": "2026-11-29T10:00:00Z",
    "created_at": "2026-11-29T09:00:00Z",
    "updated_at": "2026-11-29T09:30:00Z"
  },
  { "id": 2, "author_id": 7, "title": "Second", "slug": "second", "body": "More", "published": false, "rating": 3, "tags": [], "published_at": null, "created_at": "2026-11-29T09:00:00Z", "updated_at": "2026-11-29T09:30:00Z" }
]`;
