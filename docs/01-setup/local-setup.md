# Local setup

Requires Node.js 22.18, or 23.6 or newer (tested on v26) and Docker Desktop. Run commands from the repo root in PowerShell.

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

To replace all products with the sample catalogue, run `npm --prefix server run seed -- --fresh`. This also deletes every category, order, review, wishlist and coupon in the local database, and empties the bags. Accounts are kept.

`server/.env` is ignored by git.

`SHOP_NAME`, `SHOP_ADDRESS` and `SHOP_EMAIL` are printed on every new invoice. On your computer they may stay empty. The name is then Taana. An invoice keeps what was set when it was made.

## Emails

Emails are not sent from your computer. Each one is saved in `server/emails`: open the `.html` file in a browser. That is also where you find the link for a new password. Git ignores the folder, and you can empty it at any time.

To send real ones, see [emails](emails.md).

## Online payment (optional)

Without keys, the shop offers only cash on delivery. To pay online:

1. In the Razorpay dashboard, switch on **Test mode** and create an API key.
2. Put it in `server/.env` as `RAZORPAY_KEY_ID` (starts with `rzp_test_`) and `RAZORPAY_SECRET`, and restart the API.

No real money moves in test mode. These work in the payment window:

| Method | What to use |
| --- | --- |
| UPI | `success@razorpay` or `failure@razorpay` |
| Net banking | Any bank. A demo page asks for success or failure |
| Card | `4100 2800 0000 1007`, any future date, any CVV. A code with 4 to 10 digits is accepted |

A refund is paid from the money in the Razorpay account, and each payment is reduced by a fee. So the first refund can wait until there is a second payment. The server tries again every 5 minutes.

### The webhook, only for a server on the internet

With it, the shop learns about a payment at once, even when the customer closes the page. Without it, this takes up to 17 minutes. Razorpay cannot reach `localhost`, so it is not needed on your computer.

1. In the Razorpay dashboard, add a webhook with the address `https://<your API>/api/payments/webhook`.
2. Choose the events `payment.authorized`, `payment.captured`, `refund.processed` and `refund.failed`.
3. Invent a long secret, enter it there, and put the same one in `RAZORPAY_WEBHOOK_SECRET`.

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

Port 3001 avoids a clash with other projects on 3000. To use another port, change it in `web/package.json`, and `CLIENT_URLS` in `server/.env` too.

## Tests

```powershell
npm --prefix server test
npm --prefix server run typecheck
npm --prefix web test
npm --prefix web run typecheck
npm --prefix web run lint
```

After a change to what the API answers, write the website's types again with `npm --prefix server run api-types`. The server's type check says when this was forgotten.

The database must be running for the server tests. They use their own temporary database, so development data is safe.

### Browser tests

```powershell
npm --prefix web run test:e2e
```

These open Chrome and do what customers and the shop do: find a product, sign up, order, cancel, deliver and review. They start their own API on port 5055 and website on port 3055, with their own database and build folder. You can keep working in the meantime. Only the database and an installed Chrome are needed. A run takes 2 to 4 minutes.

When a test fails, `web/test-results` contains a picture and a recording. The last lines of the output say how to open it.

GitHub runs all of these for every pull request. The steps are in `.github/workflows/ci.yml`.

## Common problems

| Symptom | Cause |
| --- | --- |
| `Invalid settings` | `server/.env` is missing or has a wrong value; the message names it |
| `ECONNREFUSED 127.0.0.1:27017` | The database is not running: `docker compose up -d --wait` |
| The website cannot be built | The API is not running. Building asks it for categories and products |
| `Too many requests` | A request limit was reached; restart the server to reset it |

To stop the database, run `docker compose down`. Adding `-v` also deletes its data.
