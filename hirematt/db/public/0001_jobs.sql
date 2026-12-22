CREATE TABLE jobs (id TEXT PRIMARY KEY, content TEXT NOT NULL CHECK(json_valid(content)));
