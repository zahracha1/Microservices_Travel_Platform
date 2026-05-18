const sqlite3 = require('sqlite3').verbose();
const path = require('path');

const db = new sqlite3.Database(
  path.join(__dirname, 'data', 'users.db'),
  sqlite3.OPEN_READWRITE | sqlite3.OPEN_CREATE,
  (err) => {
    if (err) { console.error('DB Error:', err.message); return; }
    console.log('[UserService] Connected to SQLite3');
    db.run(`
      CREATE TABLE IF NOT EXISTS users (
        id         INTEGER PRIMARY KEY AUTOINCREMENT,
        name       TEXT    NOT NULL,
        email      TEXT    NOT NULL UNIQUE,
        password   TEXT    NOT NULL,
        phone      TEXT,
        created_at TEXT    DEFAULT (datetime('now'))
      )
    `, (err) => {
      if (err) console.error('Table error:', err.message);
      else console.log('[UserService] Table users ready');
    });
  }
);

module.exports = db;