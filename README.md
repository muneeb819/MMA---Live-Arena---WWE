# MMA Live Arena WWE

## Run locally in production mode

1. Install dependencies with `npm ci`.
2. Copy `.env.example` to `.env` and set `DATABASE_URL` to a PostgreSQL database you control.
3. Set `ENCRYPTION_SECRET` to a stable, random secret of at least 16 characters. For example, generate one with `openssl rand -base64 32`. Keep the same value after deployment; changing it makes saved ViciDial credentials unreadable.
4. Apply the database schema with `npm run db:migrate`.
5. Build and start the production server with `npm run build` followed by `npm start`.

The app listens on `http://localhost:3000` by default. Localhost is only reachable from this machine; public production access requires hosting and a public domain or reverse proxy.
