CREATE TABLE doll_requests (
  id TEXT PRIMARY KEY, command TEXT NOT NULL UNIQUE, fingerprint TEXT NOT NULL,
  network_key TEXT NOT NULL, kind TEXT NOT NULL, sample TEXT NOT NULL,
  doll_name TEXT NOT NULL, size TEXT NOT NULL, wishes TEXT NOT NULL,
  wrap INTEGER NOT NULL CHECK(wrap IN (0,1)), card TEXT NOT NULL, name TEXT NOT NULL,
  phone TEXT NOT NULL, lang TEXT NOT NULL, status TEXT NOT NULL DEFAULT 'NEW'
    CHECK(status IN ('NEW','REVIEWED','CONFIRMED','DONE','CANCELLED')),
  created_at TEXT NOT NULL, updated_at TEXT NOT NULL
);
CREATE INDEX doll_requests_created ON doll_requests(created_at DESC, id DESC);
CREATE INDEX doll_requests_network ON doll_requests(network_key, created_at);
CREATE INDEX doll_requests_phone ON doll_requests(phone, created_at);
CREATE TABLE doll_request_photos (
  id TEXT PRIMARY KEY, request_id TEXT NOT NULL REFERENCES doll_requests(id) ON DELETE CASCADE,
  position INTEGER NOT NULL CHECK(position BETWEEN 0 AND 2),
  jpeg TEXT NOT NULL, UNIQUE(request_id, position)
);
