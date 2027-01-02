# Going live

The shop has three parts, and each needs a home on the internet:

| Part | What it needs | Examples |
| --- | --- | --- |
| Database | MongoDB 7 or newer as a replica set, with daily backups | MongoDB Atlas (always a replica set) |
| API, `server/` | Node.js, running all the time | Render, Railway, Fly.io, or your own server |
| Website, `web/` | Node.js with Next.js | Vercel, or the same place as the API |

The API must not sleep when nobody visits. All the time it sends emails and refunds, and ends unpaid orders. So plans that stop the program when it is idle, and "serverless functions", do not fit it.

## 1. Choose the addresses

The website and the API must share the same main domain, for example `www.example.com` and `api.example.com`. The login cookie is only sent between addresses of one domain. With two unrelated free addresses, every customer would be logged out when they reload the page.

Both need `https`. All the hosting companies above set it up for you.

## 2. Database

1. Create the database in a region near your customers, such as Mumbai.
2. Create a database user with a new, long password. Never use one that was in this repository before.
3. Allow only the API's addresses to connect, if your hosting has fixed ones.
4. Turn on daily backups, and restore one once to see that it works.

## 3. API

Deploy the `server/` folder. Install with `npm ci --omit=dev`, start with `npm start`, and use `/health` as the health check. It answers 503 while the database cannot be reached.

| Setting | Value |
| --- | --- |
| `NODE_ENV` | `production` |
| `MONGO_URI` | From the database, with the name of the database in it |
| `JWT_SECRET` | New and random, made as in [local setup](local-setup.md). Not the one from your computer |
| `CLIENT_URLS` | `https://www.example.com` |
| `TRUST_PROXY` | How many proxies stand in front of the API. Usually `1`; ask your hosting company |
| `WEBSITE_KEY` | Another random secret. The website gets the same one |
| `RAZORPAY_KEY_ID`, `RAZORPAY_SECRET` | Live keys, once Razorpay has approved your business |
| `RAZORPAY_WEBHOOK_SECRET` | See the webhook part of [local setup](local-setup.md) |
| `SMTP_HOST`, `SMTP_PORT`, `SMTP_USER`, `SMTP_PASSWORD`, `EMAIL_FROM` | See [emails](emails.md). The API does not start without an email service |
| `SHOP_NAME`, `SHOP_ADDRESS`, `SHOP_EMAIL` | Printed on every invoice and below every email. Answers to our emails go to `SHOP_EMAIL`. The API does not start without the address |

`PORT` usually comes from the hosting company.

**Check `TRUST_PROXY`.** If it is too low, all customers share one request limit, and the shop answers "Too many requests" on a busy day. If it is too high, an attacker can pretend to have a new address each time and guess passwords without a limit.

Do not run the sample data (`npm run seed`) here. The script refuses, because its passwords are public.

## 4. Website

Deploy the `web/` folder **after** the API runs, because building it asks the API for categories and products.

| Setting | Value |
| --- | --- |
| `NEXT_PUBLIC_API_URL` | `https://api.example.com` |
| `NEXT_PUBLIC_SITE_URL` | `https://www.example.com` |
| `WEBSITE_KEY` | The same as for the API. Never add `NEXT_PUBLIC_` to its name, or everybody can read it |

The first two are written into the website while it is built. After changing one, build again.

## 5. The first admin

Nobody can become an admin through the website, on purpose. Sign up as a normal customer, then change your account once in the database (in Atlas: "Browse collections"):

```js
db.users.updateOne({ email: "you@example.com" }, { $set: { role: "ADMIN" } })
```

Log in again. "Shop admin" is now in your account menu, and you can add products.

## 6. Before you tell anybody

- [ ] Sign up, order with cash on delivery, and cancel it
- [ ] See that the emails about it arrive, and not in the spam folder. Try Gmail and one other service
- [ ] Use "Forgot your password?" once
- [ ] Pay a small amount for real, cancel, and see the refund in the Razorpay dashboard
- [ ] Return one item of an online order, and see that only this part is refunded
- [ ] Close the payment page right after paying. The order must appear by itself
- [ ] Deliver one order as admin and write a review as the customer
- [ ] Open `/sitemap.xml` and `/robots.txt`, and add the sitemap in Google Search Console
- [ ] Send a product link in WhatsApp and see its photo
- [ ] Add pages for privacy, terms, refunds and contact. Razorpay asks for them, and we have not written them yet
- [ ] Check that 7 days for returns with free pickup is what you want to offer. Customers read it on the home page and on every product
- [ ] Ask an accountant whether you need GST. Our invoice shows no GST number, no product codes (HSN) and no tax amounts, so it is not a GST tax invoice yet
- [ ] Download an invoice and check the name and address of the shop
- [ ] Replace the sample photos with your own

## 7. Afterwards

- **Errors.** The API writes errors, including those in customers' browsers (`Error in a browser`), to its log. Your hosting company shows it. A service such as Sentry can be added later to group them and send emails.
- **Is it running?** Let a free service such as UptimeRobot open `https://api.example.com/health` every few minutes.
- **More than one copy of the API.** The request limits are counted in each copy. With several copies, move them to a shared store such as Redis first.
