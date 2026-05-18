'use strict';
const path   = require('path');
const grpc   = require('@grpc/grpc-js');
const loader = require('@grpc/proto-loader');
const { v4: uuidv4 } = require('uuid');
const db     = require('./database');
const { Kafka } = require('kafkajs');

const PROTO_PATH = path.join(__dirname, 'proto/flight.proto');
const pkgDef     = loader.loadSync(PROTO_PATH, {
  keepCase: true, longs: String, enums: String, defaults: true, oneofs: true
});
const flightProto = grpc.loadPackageDefinition(pkgDef).flight;

// Kafka
const kafka    = new Kafka({ clientId: 'flight-service', brokers: [(process.env.KAFKA_BROKER || 'localhost:9092')]});
const producer = kafka.producer();
producer.connect().catch(e => console.warn('[FlightService] Kafka:', e.message));

async function publishEvent(topic, event) {
  try { await producer.send({ topic, messages: [{ value: JSON.stringify(event) }] }); }
  catch (e) { console.warn('Kafka error:', e.message); }
}

// Helpers
const dbRun = (sql, p) => new Promise((r, j) => db.run(sql, p, function(e) { e ? j(e) : r(this); }));
const dbGet = (sql, p) => new Promise((r, j) => db.get(sql, p, (e, row) => e ? j(e) : r(row)));
const dbAll = (sql, p) => new Promise((r, j) => db.all(sql, p, (e, rows) => e ? j(e) : r(rows)));

const toFloat = (row) => row ? { ...row, price: parseFloat(row.price) } : null;

const flightService = {
  createFlight: async (call, callback) => {
    const { flight_number, origin, destination, departure_time, arrival_time, price, seats_available } = call.request;
    const id = uuidv4();
    try {
      await dbRun(
        'INSERT INTO flights VALUES (?,?,?,?,?,?,?,?)',
        [id, flight_number, origin, destination, departure_time, arrival_time, price, seats_available]
      );
      const flight = toFloat(await dbGet('SELECT * FROM flights WHERE id=?', [id]));
      await publishEvent('flight-events', { type: 'FLIGHT_CREATED', ...flight });
      callback(null, flight);
    } catch (err) {
      callback({ code: grpc.status.ALREADY_EXISTS, message: err.message });
    }
  },

  getFlight: async (call, callback) => {
    try {
      const flight = toFloat(await dbGet('SELECT * FROM flights WHERE id=?', [call.request.id]));
      if (!flight) return callback({ code: grpc.status.NOT_FOUND, message: 'Flight not found' });
      callback(null, flight);
    } catch (err) {
      callback({ code: grpc.status.INTERNAL, message: err.message });
    }
  },

  searchFlights: async (call, callback) => {
    const { origin, destination } = call.request;
    try {
      let sql = 'SELECT * FROM flights WHERE 1=1';
      const params = [];
      if (origin)      { sql += ' AND LOWER(origin)      LIKE ?'; params.push(`%${origin.toLowerCase()}%`); }
      if (destination) { sql += ' AND LOWER(destination) LIKE ?'; params.push(`%${destination.toLowerCase()}%`); }
      const rows = await dbAll(sql, params);
      callback(null, { flights: rows.map(toFloat) });
    } catch (err) {
      callback({ code: grpc.status.INTERNAL, message: err.message });
    }
  },

  updateFlight: async (call, callback) => {
    const { id, flight_number, origin, destination, departure_time, arrival_time, price, seats_available } = call.request;
    try {
      await dbRun(
        'UPDATE flights SET flight_number=?,origin=?,destination=?,departure_time=?,arrival_time=?,price=?,seats_available=? WHERE id=?',
        [flight_number, origin, destination, departure_time, arrival_time, price, seats_available, id]
      );
      const flight = toFloat(await dbGet('SELECT * FROM flights WHERE id=?', [id]));
      if (!flight) return callback({ code: grpc.status.NOT_FOUND, message: 'Flight not found' });
      await publishEvent('flight-events', { type: 'FLIGHT_UPDATED', ...flight });
      callback(null, flight);
    } catch (err) {
      callback({ code: grpc.status.INTERNAL, message: err.message });
    }
  },

  deleteFlight: async (call, callback) => {
    try {
      const flight = await dbGet('SELECT * FROM flights WHERE id=?', [call.request.id]);
      if (!flight) return callback({ code: grpc.status.NOT_FOUND, message: 'Flight not found' });
      await dbRun('DELETE FROM flights WHERE id=?', [call.request.id]);
      await publishEvent('flight-events', { type: 'FLIGHT_DELETED', id: call.request.id });
      callback(null, { success: true, message: 'Flight deleted' });
    } catch (err) {
      callback({ code: grpc.status.INTERNAL, message: err.message });
    }
  }
};

const server = new grpc.Server();
server.addService(flightProto.FlightService.service, flightService);
server.bindAsync('0.0.0.0:50052', grpc.ServerCredentials.createInsecure(), (err, port) => {
  if (err) { console.error(err); return; }
  console.log(`[FlightService] gRPC running on port ${port}`);
});