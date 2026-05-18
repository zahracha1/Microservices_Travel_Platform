const path   = require('path');
const grpc   = require('@grpc/grpc-js');
const loader = require('@grpc/proto-loader');

const opts = { keepCase: true, longs: String, enums: String, defaults: true, oneofs: true };

const userPkg    = grpc.loadPackageDefinition(loader.loadSync(path.join(__dirname,'proto/user.proto'), opts)).user;
const flightPkg  = grpc.loadPackageDefinition(loader.loadSync(path.join(__dirname,'proto/flight.proto'), opts)).flight;
const bookingPkg = grpc.loadPackageDefinition(loader.loadSync(path.join(__dirname,'proto/booking.proto'), opts)).booking;

const insecure = grpc.credentials.createInsecure();

const userClient    = new userPkg.UserService(
  (process.env.USER_SERVICE_URL    || 'localhost:50051'), insecure);
const flightClient  = new flightPkg.FlightService(
  (process.env.FLIGHT_SERVICE_URL  || 'localhost:50052'), insecure);
const bookingClient = new bookingPkg.BookingService(
  (process.env.BOOKING_SERVICE_URL || 'localhost:50053'), insecure);

// Promisify helper
function call(client, method, request) {
  return new Promise((resolve, reject) => {
    client[method](request, (err, res) => err ? reject(err) : resolve(res));
  });
}

module.exports = { userClient, flightClient, bookingClient, call };