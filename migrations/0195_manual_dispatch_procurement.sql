-- Isolated/reversible schema only. Does not enable manual-dispatch-v2 or alter existing orders.
CREATE TABLE IF NOT EXISTS procurement_offers (
 product_id TEXT NOT NULL REFERENCES products(id),vendor_id TEXT NOT NULL REFERENCES vendors(id),cost INTEGER NOT NULL CHECK(cost>=0),quantity INTEGER NOT NULL CHECK(quantity>=0),available INTEGER NOT NULL CHECK(available IN(0,1)),version INTEGER NOT NULL DEFAULT 1,entered_by TEXT NOT NULL,entered_at TEXT NOT NULL,confirmed_by TEXT,confirmed_day TEXT,
 PRIMARY KEY(product_id,vendor_id)
);
CREATE INDEX IF NOT EXISTS procurement_offers_vendor ON procurement_offers(vendor_id);
CREATE TABLE IF NOT EXISTS procurement_tariffs(city_id TEXT PRIMARY KEY REFERENCES cities(id),base INTEGER NOT NULL CHECK(base>=0),extra INTEGER NOT NULL CHECK(extra>=0),base_minutes INTEGER NOT NULL CHECK(base_minutes>=0),stop_minutes INTEGER NOT NULL CHECK(stop_minutes>=0),minute_value INTEGER NOT NULL DEFAULT 0 CHECK(minute_value>=0),version INTEGER NOT NULL DEFAULT 1);
CREATE TABLE IF NOT EXISTS procurement_routes(city_id TEXT NOT NULL REFERENCES cities(id),route_key TEXT NOT NULL,route_order TEXT NOT NULL,cost INTEGER NOT NULL CHECK(cost>=0),minutes INTEGER NOT NULL CHECK(minutes>=0),PRIMARY KEY(city_id,route_key));
CREATE TABLE IF NOT EXISTS procurement_selections(order_id TEXT PRIMARY KEY REFERENCES orders(id),plan TEXT NOT NULL,selected_by TEXT NOT NULL,selected_at TEXT NOT NULL);
