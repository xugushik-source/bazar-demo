// Audit 07.12 (D1 free limit): every read below was a full table scan that grows with the order history or the journal.
export const perfIndexSql=()=>[
 "CREATE INDEX IF NOT EXISTS orders_day ON orders(day,status);",
 "CREATE INDEX IF NOT EXISTS orders_open ON orders(day,updated_at) WHERE status NOT IN('COMPLETED','CANCELLED');",
 "CREATE INDEX IF NOT EXISTS orders_city_updated ON orders(city_id,updated_at);",
 "CREATE INDEX IF NOT EXISTS price_journal_vendor_day ON price_journal(day,kind,vendor_id);",
 "CREATE INDEX IF NOT EXISTS sessions_user ON sessions(user_id);",
 "CREATE INDEX IF NOT EXISTS tg_jobs_pending ON tg_jobs(order_id) WHERE done_revision<revision;",
 "CREATE INDEX IF NOT EXISTS vendor_payments_vendor ON vendor_payments(vendor_id,at);"];
