'use strict';
const path   = require('path');
const grpc   = require('@grpc/grpc-js');
const loader = require('@grpc/proto-loader');
const { randomUUID } = require('crypto');
const { Kafka } = require('kafkajs');

const PROTO_PATH = path.join(__dirname, 'proto/booking.proto');
const pkgDef     = loader.loadSync(PROTO_PATH, {
  keepCase: true, longs: String, enums: String, defaults: true, oneofs: true
});
const bookingProto = grpc.loadPackageDefinition(pkgDef).booking;
const dbPromise    = require('./db');

// ── Kafka ─────────────────────────────────────────────────────────────────────
const kafka    = new Kafka({ clientId: 'booking-service',brokers: [(process.env.KAFKA_BROKER || 'localhost:9092')]});
const producer = kafka.producer();
const consumer = kafka.consumer({ groupId: 'booking-group' });

async function setupKafka() {
  try {
    await producer.connect();
    await consumer.connect();
    await consumer.subscribe({ topics: ['flight-events', 'user-events'], fromBeginning: false });
    await consumer.run({
      eachMessage: async ({ topic, message }) => {
        const event = JSON.parse(message.value.toString());
        console.log(`[BookingService] Kafka event [${topic}]:`, event.type);
        // Ex: si un vol est supprimé, annuler ses réservations
        if (event.type === 'FLIGHT_DELETED') {
          const { bookings, persist } = await dbPromise;
          const docs = await bookings.find({ selector: { flight_id: event.id } }).exec();
          for (const doc of docs) {
            await doc.incrementalPatch({ status: 'CANCELLED' });
          }
          await persist(bookings);
        }
      }
    });
    console.log('[BookingService] Kafka ready');
  } catch (e) {
    console.warn('[BookingService] Kafka unavailable:', e.message);
  }
}
setupKafka();

async function publishEvent(event) {
  try {
    await producer.send({
      topic: 'booking-events',
      messages: [{ key: event.id, value: JSON.stringify(event) }]
    });
  } catch (e) { console.warn('Kafka publish error:', e.message); }
}

// ── gRPC service ──────────────────────────────────────────────────────────────
const bookingService = {
  createBooking: async (call, callback) => {
    const { user_id, flight_id, passengers } = call.request;
    try {
      const { bookings, persist } = await dbPromise;
      const booking = {
        id:          randomUUID(),
        user_id,
        flight_id,
        passengers:  Number(passengers),
        status:      'CONFIRMED',
        total_price: 0,          // la gateway calculera selon le vol
        created_at:  new Date().toISOString()
      };
      await bookings.insert(booking);
      await persist(bookings);
      await publishEvent({ type: 'BOOKING_CREATED', ...booking });
      callback(null, booking);
    } catch (err) {
      callback({ code: grpc.status.INTERNAL, message: err.message });
    }
  },

  getBooking: async (call, callback) => {
    try {
      const { bookings } = await dbPromise;
      const doc = await bookings.findOne(call.request.id).exec();
      if (!doc) return callback({ code: grpc.status.NOT_FOUND, message: 'Booking not found' });
      callback(null, doc.toJSON());
    } catch (err) {
      callback({ code: grpc.status.INTERNAL, message: err.message });
    }
  },

  getUserBookings: async (call, callback) => {
    try {
      const { bookings } = await dbPromise;
      const docs = await bookings.find({ selector: { user_id: call.request.user_id } }).exec();
      callback(null, { bookings: docs.map(d => d.toJSON()) });
    } catch (err) {
      callback({ code: grpc.status.INTERNAL, message: err.message });
    }
  },

  cancelBooking: async (call, callback) => {
    try {
      const { bookings, persist } = await dbPromise;
      const doc = await bookings.findOne(call.request.id).exec();
      if (!doc) return callback({ code: grpc.status.NOT_FOUND, message: 'Booking not found' });
      const updated = await doc.incrementalPatch({ status: 'CANCELLED' });
      await persist(bookings);
      await publishEvent({ type: 'BOOKING_CANCELLED', id: call.request.id });
      callback(null, updated.toJSON());
    } catch (err) {
      callback({ code: grpc.status.INTERNAL, message: err.message });
    }
  }
};

const server = new grpc.Server();
server.addService(bookingProto.BookingService.service, bookingService);
server.bindAsync('0.0.0.0:50053', grpc.ServerCredentials.createInsecure(), (err, port) => {
  if (err) { console.error(err); return; }
  console.log(`[BookingService] gRPC running on port ${port}`);
});