-- Intentionally risky migration for demos
ALTER TABLE orders ALTER COLUMN amount TYPE numeric(12, 2);

CREATE INDEX orders_customer_id_idx ON orders (customer_id);

ALTER TABLE orders ADD CONSTRAINT orders_customer_fk
  FOREIGN KEY (customer_id) REFERENCES customers (id);

ALTER TABLE users DROP COLUMN legacy_flag;

DROP TABLE sessions_old;
