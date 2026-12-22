CREATE TABLE mentions(source TEXT PRIMARY KEY, target TEXT NOT NULL, updated INTEGER NOT NULL);
CREATE INDEX mentions_updated ON mentions(updated);
