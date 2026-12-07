-- Owner 07.12: a courier's private card is re-sent (with a sound) when the order moves to the next step, not silently edited; step = the order status the card was last sent for.
ALTER TABLE tg_jobs ADD COLUMN step TEXT;
