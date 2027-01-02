# Postman collection

270 requests that cover all 96 API routes. Each request checks its own result, so a run shows what works and what does not.

| File | Purpose |
| --- | --- |
| `ecommerce-api.postman_collection.json` | The requests, one folder per section |
| `local.postman_environment.json` | The API address and the local admin login |

## Set up

1. Start the database and API, and run the seed script. See [local setup](../01-setup/local-setup.md).
2. In Postman, click **Import** and choose both files.
3. Select the **E-commerce local** environment at the top right.

## Test section by section

1. Run the **00 Setup** folder. It creates two new customers, an address and a test product, and logs in the admin.
2. Open any section and send its requests from top to bottom, or right-click the folder and choose **Run**.
3. Run **13 Clean up** at the end. It hides the test product from the shop. Run Setup again before the next test.

You never need to copy a token or an id. Each request saves what the next one needs, and expired logins are renewed automatically.

| Folder | What it checks |
| --- | --- |
| 01 Login and user | Sign up, log in, refresh, profile, password, emails with links, customer search |
| 02 Addresses | Saved addresses and the default one |
| 03 Products and categories | List, filters and their counts, search, similar products, menu, admin changes, stock conflicts, hiding |
| 04 Cart | Quantities, sizes, stock, totals, and the bag of a visitor |
| 05 Checkout and orders | Preview, order, history, cancel |
| 06 Admin orders and delivery | Every delivery step, and refused parcels |
| 07 Reviews and ratings | Buyers only, average, privacy, the shop's list |
| 08 Payment | Preparing an online payment, refusing false ones, and cancelling. Needs Razorpay test keys, or most of it is skipped. Paying itself is done on the website |
| 09 Wishlist | Saving, removing, doing either twice, and that nobody else sees it |
| 10 Coupons | Creating, offers, using one in the bag and in an order, limits, pausing and deleting |
| 11 Returns | A refund and a replacement from the request to the end, cancelling, and limits |
| 12 Full journey | One customer from signing up to writing a review |

The **Should be refused** folders send requests that must fail, such as reading another customer's order. A 400, 401, 403, 404 or 409 there is the correct result.

## Run everything from the terminal

```powershell
npx newman run docs/05-postman/ecommerce-api.postman_collection.json -e docs/05-postman/local.postman_environment.json
```

## Common problems

| Symptom | Cause |
| --- | --- |
| Many 401 or 404 results | Setup was not run, or Clean up already ran |
| "Log in as admin" gives 401 | The seed script was not run |
| 429 Too many requests | The limits in `server/.env` are missing or too low. Copy the two lines from `server/.env.example`, remove the `# ` in front, and restart the server |
| `ECONNREFUSED` | The API is not running |

Runs leave test customers and orders in the local database. Only use this collection with a local database.
