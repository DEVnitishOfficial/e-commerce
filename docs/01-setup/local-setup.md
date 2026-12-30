# Local setup

Requires Node.js (tested on v26) and Docker Desktop. Run commands from the repo root in PowerShell.

## First time

```powershell
docker compose up -d --wait
Copy-Item server/.env.example server/.env
npm --prefix server ci
Copy-Item web/.env.example web/.env.local
npm --prefix web ci
```

Generate a login secret and paste it after `JWT_SECRET=` in `server/.env`:

```powershell
node -e "console.log(require('crypto').randomBytes(48).toString('hex'))"
```

Then add sample products and two local accounts:

```powershell
npm --prefix server run seed
```

| Role | Email | Password |
| --- | --- | --- |
| Customer | `demo@example.com` | `password123` |
| Admin | `admin@example.com` | `password123` |

To replace all products with the sample catalogue, run `npm --prefix server run seed -- --fresh`. This also deletes every category, order and review in the local database, and empties the bags. Accounts are kept.

`server/.env` is ignored by git. Razorpay keys are optional; without them, payment routes answer 503.

## Every day

Use two terminals:

```powershell
# Terminal 1: API on http://localhost:5000
docker compose up -d
npm --prefix server run dev
```

```powershell
# Terminal 2: website on http://localhost:3001
npm --prefix web run dev
```

The old website in `client/` no longer works with the API and will be removed in step 19.

Port 3001 avoids a clash with other projects on 3000. To use another port, change it in `web/package.json`, and `CLIENT_URLS` in `server/.env` too.

## Tests

```powershell
npm --prefix server test
npm --prefix web test
npm --prefix web run typecheck
npm --prefix web run lint
```

The database must be running for the server tests. They use their own temporary database, so development data is safe.

## Common problems

| Symptom | Cause |
| --- | --- |
| `Invalid settings` | `server/.env` is missing or has a wrong value; the message names it |
| `ECONNREFUSED 127.0.0.1:27017` | The database is not running: `docker compose up -d --wait` |
| `Too many requests` | A request limit was reached; restart the server to reset it |

To stop the database, run `docker compose down`. Adding `-v` also deletes its data.
