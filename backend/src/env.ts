/** Runtime settings read from environment variables, with safe local-development defaults. */
export const env = {
  port: Number(process.env.PORT ?? 4000),
  dbPath: process.env.DB_PATH ?? 'data/events.db',
  jwtSecret: process.env.JWT_SECRET ?? 'dev-only-secret-change-me',
  adminEmails: (process.env.ADMIN_EMAILS ?? 'admin@example.com')
    .split(',')
    .map((e) => e.trim().toLowerCase())
    .filter(Boolean),
  corsOrigin: process.env.CORS_ORIGIN,
};
