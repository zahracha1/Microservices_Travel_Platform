const sqlite3 = require('sqlite3').verbose();
const path    = require('path');

const db = new sqlite3.Database(
  path.join(__dirname, 'data','flights.db'),
  sqlite3.OPEN_READWRITE | sqlite3.OPEN_CREATE,
  (err) => {
    if (err) { console.error(err.message); return; }
    console.log('[FlightService] Connected to SQLite3');
    db.run(`
      CREATE TABLE IF NOT EXISTS flights (
        id               TEXT PRIMARY KEY,
        flight_number    TEXT NOT NULL UNIQUE,
        origin           TEXT NOT NULL,
        destination      TEXT NOT NULL,
        departure_time   TEXT NOT NULL,
        arrival_time     TEXT NOT NULL,
        price            REAL NOT NULL,
        seats_available  INTEGER NOT NULL DEFAULT 0
      )
    `, err => {
      if (err) console.error(err.message);
      else {
        // Seed data
        db.run(`INSERT OR IGNORE INTO flights VALUES
          ('f1','TU101','Tunis','Paris','2025-08-01 08:00','2025-08-01 11:30',350.00,150),
          ('f2','TU205','Tunis','Dubai','2025-08-05 14:00','2025-08-05 22:00',520.00,200),
          ('f3','TU310','Tunis','London','2025-08-10 07:00','2025-08-10 10:00',410.00,120)
        `);
      }
    });
  }
);

module.exports = db;