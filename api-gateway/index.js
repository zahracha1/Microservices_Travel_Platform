'use strict';
const express        = require('express');
const cors           = require('cors');
const { ApolloServer }    = require('@apollo/server');
const { expressMiddleware } = require('@as-integrations/express5');
//const { buildSchema } = require('graphql');
const { makeExecutableSchema } = require('@graphql-tools/schema');
const fs = require('fs');
const path = require('path');
const { userClient, flightClient, bookingClient, call } = require('./grpcClients');
const resolvers = require('./resolvers');

const app = express();
app.use(cors());
app.use(express.json());

// ════════════════════════════════════════════════════════
//  REST ROUTES
// ════════════════════════════════════════════════════════

// ── Health check
app.get('/', (req, res) => res.json({ status: 'Travel Platform API Gateway', version: '1.0' }));

// ── Users REST
app.get   ('/api/users',     async (req, res) => {
  try { const r = await call(userClient, 'getAllUsers', {}); res.json(r.users); }
  catch (e) { res.status(500).json({ error: e.message }); }
});
app.get   ('/api/users/:id', async (req, res) => {
  try { res.json(await call(userClient, 'getUser', { id: +req.params.id })); }
  catch (e) { res.status(404).json({ error: e.message }); }
});
app.post  ('/api/users',     async (req, res) => {
  try { res.status(201).json(await call(userClient, 'createUser', req.body)); }
  catch (e) { res.status(400).json({ error: e.message }); }
});
app.put   ('/api/users/:id', async (req, res) => {
  try { res.json(await call(userClient, 'updateUser', { id: +req.params.id, ...req.body })); }
  catch (e) { res.status(400).json({ error: e.message }); }
});
app.delete('/api/users/:id', async (req, res) => {
  try { res.json(await call(userClient, 'deleteUser', { id: +req.params.id })); }
  catch (e) { res.status(404).json({ error: e.message }); }
});

// ── Flights REST
app.get   ('/api/flights',        async (req, res) => {
  try {
    const r = await call(flightClient, 'searchFlights', {
      origin: req.query.origin || '',
      destination: req.query.destination || ''
    });
    res.json(r.flights);
  } catch (e) { res.status(500).json({ error: e.message }); }
});
app.get   ('/api/flights/:id',    async (req, res) => {
  try { res.json(await call(flightClient, 'getFlight', { id: req.params.id })); }
  catch (e) { res.status(404).json({ error: e.message }); }
});
app.post  ('/api/flights',        async (req, res) => {
  try { res.status(201).json(await call(flightClient, 'createFlight', req.body)); }
  catch (e) { res.status(400).json({ error: e.message }); }
});
app.put   ('/api/flights/:id',    async (req, res) => {
  try { res.json(await call(flightClient, 'updateFlight', { id: req.params.id, ...req.body })); }
  catch (e) { res.status(400).json({ error: e.message }); }
});
app.delete('/api/flights/:id',    async (req, res) => {
  try { res.json(await call(flightClient, 'deleteFlight', { id: req.params.id })); }
  catch (e) { res.status(404).json({ error: e.message }); }
});

// ── Bookings REST
app.get   ('/api/bookings/:id',         async (req, res) => {
  try { res.json(await call(bookingClient, 'getBooking', { id: req.params.id })); }
  catch (e) { res.status(404).json({ error: e.message }); }
});
app.get   ('/api/users/:id/bookings',   async (req, res) => {
  try {
    const r = await call(bookingClient, 'getUserBookings', { user_id: req.params.id });
    res.json(r.bookings);
  } catch (e) { res.status(500).json({ error: e.message }); }
});
app.post  ('/api/bookings',             async (req, res) => {
  try { res.status(201).json(await call(bookingClient, 'createBooking', req.body)); }
  catch (e) { res.status(400).json({ error: e.message }); }
});
app.patch ('/api/bookings/:id/cancel',  async (req, res) => {
  try { res.json(await call(bookingClient, 'cancelBooking', { id: req.params.id })); }
  catch (e) { res.status(404).json({ error: e.message }); }
});

// ════════════════════════════════════════════════════════
//  GRAPHQL
// ════════════════════════════════════════════════════════
async function startServer() {
  const typeDefs = fs.readFileSync(path.join(__dirname, 'schema.gql'), 'utf8');
  const schema   = makeExecutableSchema({ typeDefs, resolvers });
  const apollo   = new ApolloServer({ schema });
  await apollo.start();

  app.use('/graphql', expressMiddleware(apollo));

  app.listen(3000, () => {
    console.log('  API Gateway running on http://localhost:3000');
    console.log('  GraphQL : http://localhost:3000/graphql');
  });
}

startServer().catch(console.error);