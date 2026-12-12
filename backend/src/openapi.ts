export const openApiSpec = {
  openapi: '3.0.3',
  info: { title: 'Boxoffice API', version: '1.0.0', description: 'Event Ticket Booking System' },
  servers: [{ url: '/api' }],
  components: {
    securitySchemes: {
      bearerAuth: { type: 'http', scheme: 'bearer', bearerFormat: 'JWT' },
    },
    schemas: {
      User: {
        type: 'object',
        properties: {
          id: { type: 'integer' }, name: { type: 'string' },
          email: { type: 'string' }, role: { type: 'string', enum: ['user', 'admin'] },
        },
      },
      Event: {
        type: 'object',
        properties: {
          id: { type: 'integer' }, code: { type: 'string' }, name: { type: 'string' },
          venue: { type: 'string' }, category: { type: 'string' }, dateTime: { type: 'string', format: 'date-time' },
          price: { type: 'number' }, seatsAvailable: { type: 'integer' },
        },
      },
      EventPage: {
        type: 'object',
        properties: {
          events: { type: 'array', items: { $ref: '#/components/schemas/Event' } },
          total: { type: 'integer' }, page: { type: 'integer' },
          limit: { type: 'integer' }, totalPages: { type: 'integer' },
        },
      },
      Booking: {
        type: 'object',
        properties: {
          id: { type: 'integer' }, userId: { type: 'integer' }, eventId: { type: 'integer' },
          tickets: { type: 'integer' }, totalPrice: { type: 'number' },
          bookedAt: { type: 'string', format: 'date-time' },
          status: { type: 'string', enum: ['confirmed', 'cancelled', 'waitlisted'] },
        },
      },
      Error: { type: 'object', properties: { error: { type: 'string' } } },
    },
  },
  security: [{ bearerAuth: [] }],
  paths: {
    '/health': {
      get: {
        tags: ['System'], summary: 'Health check', security: [],
        responses: { '200': { description: 'OK', content: { 'application/json': { schema: { type: 'object', properties: { status: { type: 'string' } } } } } } },
      },
    },
    '/auth/register': {
      post: {
        tags: ['Auth'], summary: 'Register a new account', security: [],
        requestBody: { required: true, content: { 'application/json': { schema: { type: 'object', required: ['name', 'email', 'password'], properties: { name: { type: 'string' }, email: { type: 'string' }, password: { type: 'string', minLength: 8 } } } } } },
        responses: { '201': { description: 'Created', content: { 'application/json': { schema: { type: 'object', properties: { user: { $ref: '#/components/schemas/User' } } } } } }, '400': { description: 'Validation error' }, '409': { description: 'Email already exists' } },
      },
    },
    '/auth/login': {
      post: {
        tags: ['Auth'], summary: 'Log in', security: [],
        requestBody: { required: true, content: { 'application/json': { schema: { type: 'object', required: ['email', 'password'], properties: { email: { type: 'string' }, password: { type: 'string' } } } } } },
        responses: { '200': { description: 'JWT token and user', content: { 'application/json': { schema: { type: 'object', properties: { token: { type: 'string' }, user: { $ref: '#/components/schemas/User' } } } } } }, '401': { description: 'Invalid credentials' } },
      },
    },
    '/auth/me': {
      get: {
        tags: ['Auth'], summary: 'Get current user from token',
        responses: { '200': { description: 'Current user', content: { 'application/json': { schema: { type: 'object', properties: { user: { $ref: '#/components/schemas/User' } } } } } }, '401': { description: 'Invalid or expired token' } },
      },
    },
    '/events': {
      get: {
        tags: ['Events'], summary: 'List upcoming events (paginated)',
        parameters: [
          { name: 'page', in: 'query', schema: { type: 'integer', default: 1 } },
          { name: 'limit', in: 'query', schema: { type: 'integer', default: 20 } },
          { name: 'sortBy', in: 'query', schema: { type: 'string', enum: ['dateTime', 'price', 'name'] } },
          { name: 'sortDir', in: 'query', schema: { type: 'string', enum: ['asc', 'desc'] } },
        ],
        responses: { '200': { description: 'Paginated event list', content: { 'application/json': { schema: { $ref: '#/components/schemas/EventPage' } } } } },
      },
      post: {
        tags: ['Events'], summary: 'Create an event (admin)',
        requestBody: { required: true, content: { 'application/json': { schema: { $ref: '#/components/schemas/Event' } } } },
        responses: { '201': { description: 'Created event' }, '403': { description: 'Admin only' }, '409': { description: 'Duplicate code' } },
      },
    },
    '/events/search': {
      get: {
        tags: ['Events'], summary: 'Search and filter events',
        parameters: [
          { name: 'name', in: 'query', schema: { type: 'string' } },
          { name: 'venue', in: 'query', schema: { type: 'string' } },
          { name: 'category', in: 'query', schema: { type: 'string' } },
          { name: 'from', in: 'query', schema: { type: 'string', format: 'date-time' } },
          { name: 'to', in: 'query', schema: { type: 'string', format: 'date-time' } },
          { name: 'minPrice', in: 'query', schema: { type: 'number' } },
          { name: 'maxPrice', in: 'query', schema: { type: 'number' } },
          { name: 'page', in: 'query', schema: { type: 'integer' } },
          { name: 'limit', in: 'query', schema: { type: 'integer' } },
          { name: 'sortBy', in: 'query', schema: { type: 'string', enum: ['dateTime', 'price', 'name'] } },
          { name: 'sortDir', in: 'query', schema: { type: 'string', enum: ['asc', 'desc'] } },
        ],
        responses: { '200': { description: 'Paginated filtered events', content: { 'application/json': { schema: { $ref: '#/components/schemas/EventPage' } } } } },
      },
    },
    '/events/{id}': {
      put: { tags: ['Events'], summary: 'Update an event (admin)', parameters: [{ name: 'id', in: 'path', required: true, schema: { type: 'integer' } }], responses: { '200': { description: 'Updated event' }, '403': { description: 'Admin only' }, '404': { description: 'Not found' } } },
      delete: { tags: ['Events'], summary: 'Delete an event (admin)', parameters: [{ name: 'id', in: 'path', required: true, schema: { type: 'integer' } }], responses: { '204': { description: 'Deleted' }, '409': { description: 'Has confirmed bookings' } } },
    },
    '/events/{id}/book': {
      post: {
        tags: ['Bookings'], summary: 'Book tickets',
        parameters: [{ name: 'id', in: 'path', required: true, schema: { type: 'integer' } }],
        requestBody: { required: true, content: { 'application/json': { schema: { type: 'object', required: ['tickets'], properties: { tickets: { type: 'integer', minimum: 1 } } } } } },
        responses: { '201': { description: 'Booking confirmed', content: { 'application/json': { schema: { $ref: '#/components/schemas/Booking' } } } }, '400': { description: 'Sold out / event started / invalid count' } },
      },
    },
    '/events/{id}/waitlist': {
      post: {
        tags: ['Bookings'], summary: 'Join the waitlist for a sold-out event',
        parameters: [{ name: 'id', in: 'path', required: true, schema: { type: 'integer' } }],
        requestBody: { required: true, content: { 'application/json': { schema: { type: 'object', required: ['tickets'], properties: { tickets: { type: 'integer', minimum: 1 } } } } } },
        responses: { '201': { description: 'Added to waitlist' }, '400': { description: 'Seats still available or event started' } },
      },
    },
    '/events/{id}/add-seats': {
      post: { tags: ['Events'], summary: 'Add seats to an event (admin)', parameters: [{ name: 'id', in: 'path', required: true, schema: { type: 'integer' } }], responses: { '200': { description: 'Updated event' } } },
    },
    '/bookings/me': {
      get: { tags: ['Bookings'], summary: "List the caller's bookings", responses: { '200': { description: 'Booking list with event details and cancellable flag' } } },
    },
    '/bookings/{id}/cancel': {
      post: { tags: ['Bookings'], summary: 'Cancel a booking', parameters: [{ name: 'id', in: 'path', required: true, schema: { type: 'integer' } }], responses: { '200': { description: 'Cancelled booking' }, '403': { description: 'Not your booking' }, '409': { description: 'Already cancelled' } } },
    },
    '/admin/dashboard': {
      get: { tags: ['Admin'], summary: 'Sales dashboard — revenue and occupancy per event (admin)', responses: { '200': { description: 'Per-event stats array' }, '403': { description: 'Admin only' } } },
    },
  },
};
