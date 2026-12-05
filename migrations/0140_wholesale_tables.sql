-- Owner 05.12: the wholesale section «ОПТ». Reference tables only; the goods themselves live in `products` (profile.ws marks them), so the cart, quotes, orders,
-- reserves and Telegram work for them unchanged. A manufacturer, a brand and a supplier (`vendors`) are three separate things.
CREATE TABLE IF NOT EXISTS ws_categories(id TEXT PRIMARY KEY,names TEXT NOT NULL,sort INTEGER NOT NULL DEFAULT 0,active INTEGER NOT NULL DEFAULT 1,image TEXT,version INTEGER NOT NULL DEFAULT 0);
CREATE TABLE IF NOT EXISTS ws_manufacturers(id TEXT PRIMARY KEY,names TEXT NOT NULL,country TEXT,logo TEXT,sort INTEGER NOT NULL DEFAULT 0,active INTEGER NOT NULL DEFAULT 1,version INTEGER NOT NULL DEFAULT 0);
CREATE TABLE IF NOT EXISTS ws_brands(id TEXT PRIMARY KEY,manufacturer_id TEXT REFERENCES ws_manufacturers(id),names TEXT NOT NULL,logo TEXT,sort INTEGER NOT NULL DEFAULT 0,active INTEGER NOT NULL DEFAULT 1,version INTEGER NOT NULL DEFAULT 0);
-- Admin-only data of a wholesale product: its own markup (NULL = the general one) and whether the stock has ever been entered (0 = unknown, does not limit an order).
CREATE TABLE IF NOT EXISTS ws_products(product_id TEXT PRIMARY KEY REFERENCES products(id),markup_bps INTEGER CHECK(markup_bps IS NULL OR (markup_bps>=0 AND markup_bps<=10000)),stock_known INTEGER NOT NULL DEFAULT 0);
-- Photos and logos uploaded in the admin panel (compressed JPEG/PNG/WebP, base64), served by /api/ws/image.
CREATE TABLE IF NOT EXISTS ws_images(id TEXT PRIMARY KEY,mime TEXT NOT NULL,data TEXT NOT NULL,at TEXT NOT NULL);
