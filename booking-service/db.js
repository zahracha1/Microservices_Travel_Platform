const { createRxDatabase }          = require('rxdb');
const { getRxStorageMemory }         = require('rxdb/plugins/storage-memory');
const { wrappedValidateAjvStorage }  = require('rxdb/plugins/validate-ajv');
const { createHash, randomUUID }     = require('crypto');
const fs   = require('fs/promises');
const path = require('path');

const DATA_FILE = path.join(__dirname, 'bookings.snapshot.json');

const bookingSchema = {
  title: 'booking', version: 0, primaryKey: 'id',
  type: 'object',
  properties: {
    id:          { type: 'string', maxLength: 100 },
    user_id:     { type: 'string', maxLength: 100 },
    flight_id:   { type: 'string', maxLength: 100 },
    passengers:  { type: 'number' },
    status:      { type: 'string', maxLength: 50 },
    total_price: { type: 'number' },
    created_at:  { type: 'string', maxLength: 100 }
  },
  required: ['id', 'user_id', 'flight_id', 'passengers', 'status', 'total_price', 'created_at']
};

async function hashFn(input) {
  if (!Buffer.isBuffer(input)) input = Buffer.from(String(input));
  return createHash('sha256').update(input).digest('hex');
}

async function loadSnapshot() {
  try {
    const raw = await fs.readFile(DATA_FILE, 'utf8');
    const arr = JSON.parse(raw);
    return Array.isArray(arr) ? arr : [];
  } catch { return []; }
}

async function persist(col) {
  const docs = await col.find().exec();
  await fs.writeFile(DATA_FILE, JSON.stringify(docs.map(d => d.toJSON()), null, 2), 'utf8');
}

async function init() {
  const db = await createRxDatabase({
    name: 'bookings-db',
    storage: wrappedValidateAjvStorage({ storage: getRxStorageMemory() }),
    multiInstance: false,
    hashFunction: hashFn
  });
  await db.addCollections({ bookings: { schema: bookingSchema } });
  const snap = await loadSnapshot();
  if (snap.length) await db.bookings.bulkInsert(snap);
  return { db, bookings: db.bookings, persist, createId: randomUUID };
}

module.exports = init();