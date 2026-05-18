const { userClient, flightClient, bookingClient, call } = require('./grpcClients');

module.exports = {
  Query: {
    user:         (_, { id })     => call(userClient,    'getUser',       { id }),
    users:        ()              => call(userClient,    'getAllUsers',    {}).then(r => r.users),

    flight:       (_, { id })     => call(flightClient,  'getFlight',     { id }),
    searchFlights:(_, args)       => call(flightClient,  'searchFlights', args).then(r => r.flights),

    booking:      (_, { id })     => call(bookingClient, 'getBooking',    { id }),
    userBookings: (_, { userId }) => call(bookingClient, 'getUserBookings',{ user_id: userId }).then(r => r.bookings),
  },
  Mutation: {

    createUser: (_, args) => call(userClient, 'createUser', args),
    updateUser: (_, args) => call(userClient, 'updateUser', args),
    deleteUser: (_, args) => call(userClient, 'deleteUser', args),

    createFlight: (_, args) => call(flightClient, 'createFlight', args),
    updateFlight: (_, args) => call(flightClient, 'updateFlight', args),
    deleteFlight: (_, args) => call(flightClient, 'deleteFlight', args),
  
    createBooking: (_, args) => call(bookingClient, 'createBooking', args),
    cancelBooking: (_, { id }) => call(bookingClient, 'cancelBooking', { id }),
  }
};