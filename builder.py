def write_file(path, content):
    import os
    full = os.path.join(os.getcwd(), path)
    os.makedirs(os.path.dirname(full), exist_ok=True)
    with open(full, "w", newline="\n", encoding="utf-8") as f:
        f.write(content.lstrip("\n"))
    print(f"Written: {path}")

import json
write_file("package.json", json.dumps({
    "name": "vintage-todo", "version": "1.0.0",
    "description": "Vintage CRT terminal-themed local to-do app",
    "main": "server.js", "scripts": {"start": "node server.js"},
    "dependencies": {"better-sqlite3": "^11.6.0", "express": "^4.21.0"}
}, indent=2))
write_file("database.js", """const Database = require('better-sqlite3');
const path = require('path');

const DB_PATH = path.join(__dirname, 'tasks.db');

function getDb() {
  const db = new Database(DB_PATH);
  db.pragma('journal_mode = WAL');
  db.exec(`
    CREATE TABLE IF NOT EXISTS tasks (
      id          INTEGER PRIMARY KEY AUTOINCREMENT,
      title       TEXT    NOT NULL,
      description TEXT    DEFAULT '"'"'""'"'",
      due_date    TEXT    DEFAULT NULL,
      priority    TEXT    DEFAULT '"'"'medium'"'"' CHECK(priority IN ('"'"'low'"'"','"'"'medium'"'"','"'"'high'"'"')),
      status      TEXT    DEFAULT '"'"'pending'"'"' CHECK(status IN ('"'"'pending'"'"','"'"'in_progress'"'"','"'"'completed'"'"')),
      created_at  TEXT    DEFAULT (datetime('"'"'now'"'"')),
      updated_at  TEXT    DEFAULT (datetime('"'"'now'"'"'))
    );
    CREATE TABLE IF NOT EXISTS tags (
      id   INTEGER PRIMARY KEY AUTOINCREMENT,
      name TEXT    NOT NULL UNIQUE
    );
    CREATE TABLE IF NOT EXISTS task_tags (
      task_id INTEGER NOT NULL,
      tag_id  INTEGER NOT NULL,
      PRIMARY KEY (task_id, tag_id),
      FOREIGN KEY (task_id) REFERENCES tasks(id) ON DELETE CASCADE,
      FOREIGN KEY (tag_id)  REFERENCES tags(id)  ON DELETE CASCADE
    );
  `);
  return db;
}

module.exports = { getDb };
""")
