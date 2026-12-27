-- Owner-attested exclusions from the supplier ledger, without changing historical orders or claiming a payment.
-- Migration creates only the audit table and concurrency guards. No rows are auto-excluded.
CREATE TABLE IF NOT EXISTS vendor_ledger_exclusions(
 order_id TEXT NOT NULL,
 line_id TEXT NOT NULL,
 vendor_id TEXT NOT NULL REFERENCES vendors(id),
 actor TEXT NOT NULL REFERENCES users(id),
 at TEXT NOT NULL,
 reason TEXT NOT NULL CHECK(length(trim(reason))>0),
 PRIMARY KEY(order_id,line_id,vendor_id),
 FOREIGN KEY(order_id,line_id) REFERENCES order_lines(order_id,line_id)
);
-- An exclusion is only for an unsettled delivered line of that exact vendor and an active owner.
CREATE TRIGGER IF NOT EXISTS vendor_ledger_exclusion_valid BEFORE INSERT ON vendor_ledger_exclusions
WHEN NOT EXISTS(
 SELECT 1 FROM order_lines l JOIN orders o ON o.id=l.order_id
 JOIN users u ON u.id=NEW.actor AND u.owner=1 AND u.active=1
 WHERE l.order_id=NEW.order_id AND l.line_id=NEW.line_id AND l.vendor_id=NEW.vendor_id
 AND o.status='COMPLETED' AND l.reserved>0
 AND EXISTS(SELECT 1 FROM events e WHERE e.order_id=l.order_id AND e.event IN('DELIVER','HANDOVER'))
 AND NOT EXISTS(SELECT 1 FROM vendor_statement_lines s WHERE s.order_id=l.order_id AND s.line_id=l.line_id)
)
BEGIN
 SELECT RAISE(ABORT,'INVALID_LEDGER_EXCLUSION');
END;
-- A statement assembled just before a concurrent exclusion cannot reintroduce that line.
-- The statement + lines are inserted in one D1 batch, so the whole stale statement rolls back.
CREATE TRIGGER IF NOT EXISTS vendor_ledger_exclusion_no_statement BEFORE INSERT ON vendor_statement_lines
WHEN EXISTS(
 SELECT 1 FROM vendor_ledger_exclusions x JOIN vendor_statements s ON s.id=NEW.statement_id AND s.vendor_id=x.vendor_id
 WHERE x.order_id=NEW.order_id AND x.line_id=NEW.line_id
)
BEGIN
 SELECT RAISE(ABORT,'LEDGER_LINE_ALREADY_CLOSED');
END;
