'use strict';
const path   = require('path');
const grpc   = require('@grpc/grpc-js');
const loader = require('@grpc/proto-loader');
const db     = require('./database');
const { Kafka } = require('kafkajs');

// ── gRPC setup
const PROTO_PATH = path.join(__dirname, 'proto/user.proto');
const pkgDef     = loader.loadSync(PROTO_PATH, {
  keepCase: true, longs: String, enums: String, defaults: true, oneofs: true
});
const userProto = grpc.loadPackageDefinition(pkgDef).user;

// ── Kafka producer 
const kafka = new Kafka({ clientId: 'user-service', brokers: [(process.env.KAFKA_BROKER || 'localhost:9092')] });
const producer = kafka.producer();
producer.connect().then(() => console.log('[UserService] Kafka producer connected'))
                  .catch(e  => console.warn('[UserService] Kafka unavailable:', e.message));

async function publishEvent(topic, event) {
  try {
    await producer.send({
      topic,
      messages: [{ key: event.id?.toString(), value: JSON.stringify(event) }]
    });
  } catch (e) { console.warn('Kafka publish error:', e.message); }
}

// ── Helpers 
const dbRun = (sql, params) => new Promise((res, rej) =>
  db.run(sql, params, function(err) { err ? rej(err) : res(this); })
);
const dbGet = (sql, params) => new Promise((res, rej) =>
  db.get(sql, params, (err, row) => err ? rej(err) : res(row))
);
const dbAll = (sql, params) => new Promise((res, rej) =>
  db.all(sql, params, (err, rows) => err ? rej(err) : res(rows))
);

// ── Service implementation
const userService = {
  createUser: async (call, callback) => {
    const { name, email, password, phone } = call.request;
    try {
      const result = await dbRun(
        'INSERT INTO users (name, email, password, phone) VALUES (?,?,?,?)',
        [name, email, password, phone]
      );
      const user = await dbGet('SELECT * FROM users WHERE id = ?', [result.lastID]);
      await publishEvent('user-events', { type: 'USER_CREATED', ...user });
      callback(null, user);
    } catch (err) {
      callback({ code: grpc.status.ALREADY_EXISTS, message: err.message });
    }
  },

  getUser: async (call, callback) => {
    try {
      const user = await dbGet('SELECT * FROM users WHERE id = ?', [call.request.id]);
      if (!user) return callback({ code: grpc.status.NOT_FOUND, message: 'User not found' });
      callback(null, user);
    } catch (err) {
      callback({ code: grpc.status.INTERNAL, message: err.message });
    }
  },

  getAllUsers: async (call, callback) => {
    try {
      const users = await dbAll('SELECT * FROM users', []);
      callback(null, { users });
    } catch (err) {
      callback({ code: grpc.status.INTERNAL, message: err.message });
    }
  },

  updateUser: async (call, callback) => {
    const { id, name, email, phone } = call.request;
    try {
      await dbRun(
        'UPDATE users SET name=?, email=?, phone=? WHERE id=?',
        [name, email, phone, id]
      );
      const user = await dbGet('SELECT * FROM users WHERE id=?', [id]);
      if (!user) return callback({ code: grpc.status.NOT_FOUND, message: 'User not found' });
      await publishEvent('user-events', { type: 'USER_UPDATED', ...user });
      callback(null, user);
    } catch (err) {
      callback({ code: grpc.status.INTERNAL, message: err.message });
    }
  },

  deleteUser: async (call, callback) => {
    try {
      const user = await dbGet('SELECT * FROM users WHERE id=?', [call.request.id]);
      if (!user) return callback({ code: grpc.status.NOT_FOUND, message: 'User not found' });
      await dbRun('DELETE FROM users WHERE id=?', [call.request.id]);
      await publishEvent('user-events', { type: 'USER_DELETED', id: call.request.id });
      callback(null, { success: true, message: 'User deleted' });
    } catch (err) {
      callback({ code: grpc.status.INTERNAL, message: err.message });
    }
  }
};

// ── Start server 
const server = new grpc.Server();
server.addService(userProto.UserService.service, userService);
server.bindAsync('0.0.0.0:50051', grpc.ServerCredentials.createInsecure(), (err, port) => {
  if (err) { console.error(err); return; }
  console.log(`[UserService] gRPC running on port ${port}`);
});