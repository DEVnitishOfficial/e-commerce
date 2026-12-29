# Local setup

Requires Node.js (tested on v26) and Docker Desktop. Run commands from the repo root in PowerShell.

## First time

```powershell
docker compose up -d --wait
Copy-Item server/.env.example server/.env
npm --prefix server ci
npm --prefix client ci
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
$env:PORT = 3001; npm --prefix client start
```

Port 3001 avoids a clash with other projects on 3000. To use another port, change `CLIENT_URLS` in `server/.env` too.

## Tests

```powershell
npm --prefix server test
```

The database must be running. Tests use their own temporary database, so development data is safe.

## Common problems

| Symptom | Cause |
| --- | --- |
| `Invalid settings` | `server/.env` is missing or has a wrong value; the message names it |
| `ECONNREFUSED 127.0.0.1:27017` | The database is not running: `docker compose up -d --wait` |
| `Too many requests` | A request limit was reached; restart the server to reset it |

To stop the database, run `docker compose down`. Adding `-v` also deletes its data.
