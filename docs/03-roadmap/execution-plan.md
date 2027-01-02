# Execution plan

Goal: complete every API from login to delivery, test them section by section, then connect them to a new UI.

| Stage | What happens | Status |
| --- | --- | --- |
| 0 | Run locally and audit the backend | Done |
| A | Complete the APIs (steps 1 to 9) | Done |
| B | Test every section in Postman | Collection ready |
| C | Build the new frontend in Next.js and TypeScript | Steps 10 to 18 done. See the [frontend plan](../06-frontend/01-frontend-plan.md) |
| D | Move the backend to TypeScript | Steps 20 to 22 done |
| E | Add-ons, one at a time | After D |

## How each step works

1. Build one step only, including the security fixes for that section.
2. Check it against the local database: normal use, bad input, no login, wrong user.
3. Add its interview questions to `docs/04-interview-prep`.
4. Open one pull request for the step. The owner reviews and merges it, and the next step starts on a new branch.

IDs such as C3 refer to the [audit](../02-backend-audit/api-and-security-findings.md).

## Stage A: complete the APIs

The result was 45 routes: the 30 that existed at the start and 15 new ones. Later steps added more, and they are marked in the tables. Existing paths stay the same unless noted.

### Step 1. Foundation (done)

Everything else depends on this, so it comes first. No new routes.

- Load and check all settings at startup, including a new JWT secret (C2, F4)
- One error handler, so a bad request can never crash the server (C5, F5)
- One response format: `{ success, message, data }`
- Request validation and an admin check that every section can reuse
- Security headers, allowed origins, request limits, no sensitive logs (H6, H7)
- Upgrade vulnerable packages (H5)
- Run local MongoDB as a replica set, which order transactions need
- A seed script for sample products, one customer and one admin

### Step 2. Login and user (done)

| Method | Path | Access | Work |
| --- | --- | --- | --- |
| POST | `/auth/signup` | Public | Fix password rule (H4) |
| POST | `/auth/login` | Public | Block injection, fix errors, limit attempts (H2) |
| POST | `/auth/refresh` | Refresh cookie | New |
| POST | `/auth/logout` | Refresh cookie | New |
| GET | `/user/profile` | Customer | Tidy |
| PATCH | `/user/profile` | Customer | New |
| PUT | `/user/password` | Customer | New |
| GET | `/user/allusers` | Admin | Lock down, add pages (C4). Since step 18 with `search` and each customer's `orderCount` |

How login works: the response contains a `jwt`, valid for 15 minutes, to send as `Authorization: Bearer <jwt>`. The server also sets a `refreshToken` cookie, valid for 7 days after its last use. When the `jwt` expires, call `/auth/refresh` to get a new one. The browser only sends the cookie if the request uses `credentials: "include"` (`withCredentials` in axios).

Before going live: the cookie needs HTTPS, and the website and API must share a parent domain, such as `shop.com` and `api.shop.com`.

### Step 3. Addresses (done)

| Method | Path | Access | Work |
| --- | --- | --- | --- |
| GET | `/api/addresses` | Customer | New |
| POST | `/api/addresses` | Customer | New |
| PATCH | `/api/addresses/:id` | Owner | New |
| DELETE | `/api/addresses/:id` | Owner | New |

Rules: up to 20 addresses per customer, Indian 6-digit PIN codes only, and one default. The first address becomes the default. If the default is deleted, the newest remaining address takes over.

### Step 4. Products and categories (done)

| Method | Path | Access | Work |
| --- | --- | --- | --- |
| GET | `/api/products` | Public | Fix filters, sorting and pages |
| GET | `/api/products/id/:id` | Public | Return 404 when missing |
| GET | `/api/products/search` | Public | Rebuild |
| GET | `/api/products/filters` | Public | Added in step 11. What can still be chosen in each filter, with counts |
| GET | `/api/categories` | Public | New, for the menu |
| POST | `/api/admin/products` | Admin | Validate (C3, C5) |
| POST | `/api/admin/products/creates` | Admin | Make it respond |
| PATCH | `/api/admin/products/:id` | Admin | Rebuild; was PUT |
| DELETE | `/api/admin/products/:id` | Admin | Hide the product, so old orders still show it |
| GET | `/api/admin/products` | Admin | Added in step 18: all products, also hidden ones. Filter with `group` (`ON_SALE`, `LOW_STOCK`, `SOLD_OUT`, `HIDDEN`) and `query` |
| GET | `/api/admin/products/counts` | Admin | Added in step 18: how many products are in each group |
| GET | `/api/admin/products/:id` | Admin | Added in step 18: one product, also when it is hidden |
| PUT | `/api/admin/products/:id/restore` | Admin | Added in step 18: put a hidden product back on sale |

Filters for the list and for search, all optional:

| Filter | Example |
| --- | --- |
| `category` | `men`, `men/clothing` or `men/clothing/kurtas` |
| `color`, `size` | `red,blue` |
| `minPrice`, `maxPrice`, `minDiscount` | `500` |
| `stock` | `in_stock` or `out_of_stock` |
| `sort` | `newest`, `price_low`, `price_high` or `discount` |
| `pageNumber`, `pageSize` | `1`, `10` (at most 100) |

A product has one main photo (`imageUrl`) and up to 8 more in `images`, added in step 11 for the product page.

Search also needs `query`.

Field names changed: `discountPersent` is now `discountPercent`, and the three `...LavelCategory` fields are now one list, such as `["Men", "Clothing", "Kurtas"]`. The discount percentage and total stock are calculated, not sent. Prices are whole rupees.

When an admin changes `sizes`, `expectedSizes` can be sent too: the stock they saw. If it is different by now, for example because of an order, nothing is saved and the answer is 409. The website always sends it.

### Step 5. Cart (done)

| Method | Path | Access | Work |
| --- | --- | --- | --- |
| GET | `/api/cart` | Customer | Use current prices |
| PUT | `/api/cart/add` | Customer | Check size and stock; treat each size as its own item |
| PATCH | `/api/cart_items/:id` | Owner | Reject invalid quantities (C6) |
| DELETE | `/api/cart_items/:id` | Owner | Tidy |
| DELETE | `/api/cart` | Customer | New, empties the cart |

Every cart call returns the whole cart. Limits: 10 of each item and 50 different items.

Each item has an `issue`, which is `null` when it can be bought:

| Issue | Meaning |
| --- | --- |
| `UNAVAILABLE` | The product or size is no longer sold |
| `OUT_OF_STOCK` | None left in this size |
| `NOT_ENOUGH_STOCK` | Fewer left than the customer wants; see `maxQuantity` |

Items with an issue are left out of the totals, and `canCheckout` is false until they are changed or removed. `previousPrice` is set when the price of one item changed since the customer last changed it (added in step 13). The current price always counts. The cart does not reserve stock; that happens when the order is placed.

### Step 6. Checkout and orders (done)

| Method | Path | Access | Work |
| --- | --- | --- | --- |
| POST | `/api/checkout/preview` | Customer | New: final price and stock check, saves nothing |
| POST | `/api/orders` | Customer | Rebuild (H3, F3, F6) |
| GET | `/api/orders/user` | Customer | Show every status |
| GET | `/api/orders/:id` | Owner or admin | Ownership check (H1) |
| PUT | `/api/orders/:id/cancel` | Owner | New, allowed until shipped |

Each order keeps its own copy of the address and product details, so later edits or deletions never change an old order.

Creating an order saves it, reduces stock and empties the cart in one transaction: all of it happens or none of it does. Prices always come from the database, never from the request.

To place an order, send `addressId`, `paymentMethod` (`COD` or `ONLINE`) and `expectedTotal`. The last one is the `totalDiscountedPrice` from the preview. If the price has changed since then, the order is refused so the customer can check the new total.

`expectedItems` (`productId`, `size`, `quantity`) and `expectedAddress` are optional and work the same way. They catch changes that leave the total the same, such as another size or a corrected street. The website always sends them.

`requestKey` is optional and was added in step 14: a new random text for each purchase. Sending the same one again gives the same order back and never creates a second one, even after the cart is filled again. When an admin deletes a cancelled order, its key is kept in `closedrequests`, so a late retry is refused instead of ordering again.

Every order has an `orderNumber` such as `TA-10245`, added in step 15 for people to read and say. Links and API calls still use `_id`. The order history accepts several statuses, such as `status=PLACED,CONFIRMED`, and admins can search with `orderNumber`.

Delivery is free for every order for now.

### Step 7. Payment (done)

| Method | Path | Access | Work |
| --- | --- | --- | --- |
| POST | `/api/payments/:id` | Owner | Prepares the payment with the discounted price (F1). If it was already paid, it says so |
| POST | `/api/payments/verify` | Owner | Replaces `GET /api/payments`; check signature, order and amount (C7, F2) |
| POST | `/api/payments/webhook` | Razorpay | New: records payment even if the customer closes the page |

An online order starts as `PENDING` with its stock reserved, and has to be paid within 15 minutes. Razorpay only holds the money. The API takes it after asking Razorpay whether the order, the amount and the currency are right, and only while the order is still `PENDING`. A payment for an order that already ended is not taken, and goes back to the customer by itself. If the order is cancelled in the same moment as the money is taken, the server refunds it.

A check runs every minute on the server. It finds payments that nobody reported, ends unpaid orders, and sends refunds. The items of an unpaid order go back into stock and into the customer's bag.

| `paymentStatus` | Meaning |
| --- | --- |
| `PENDING` | Not paid yet, also for cash on delivery |
| `PAID` | Paid online, or in cash at the door |
| `CANCELLED` | Nothing was paid, and nothing has to be |
| `REFUND_PENDING` | A paid order was cancelled, and the money is on its way back |
| `REFUNDED` | Razorpay has sent the money back |

The server also refuses to start when a unique database index cannot be created. Setting up the keys and the webhook is in [local setup](../01-setup/local-setup.md).

### Step 8. Admin orders and delivery (done)

| Method | Path | Access | Work |
| --- | --- | --- | --- |
| GET | `/api/admin/orders` | Admin | Rebuild, add filters and pages |
| PUT | `/api/admin/orders/:orderId/confirmed` | Admin | Enforce status order |
| PUT | `/api/admin/orders/:orderId/ship` | Admin | Save courier and tracking number |
| PUT | `/api/admin/orders/:orderId/out-for-delivery` | Admin | New |
| PUT | `/api/admin/orders/:orderId/deliver` | Admin | Save delivery date; mark cash as collected |
| PUT | `/api/admin/orders/:orderId/cancel` | Admin | Rebuild; needs a reason, returns stock, and refunds an online payment |
| GET | `/api/admin/orders/counts` | Admin | Added in step 18: how many orders are in each status |
| GET | `/api/admin/orders/:orderId` | Admin | Added in step 18: one order as the shop sees it |
| DELETE | `/api/admin/orders/:orderId/delete` | Admin | Only cancelled, never-paid orders |

An order can only move forward along this path:

```text
PENDING -> PLACED -> CONFIRMED -> SHIPPED -> OUT_FOR_DELIVERY -> DELIVERED
   |          |            |              |
   +----------+------------+--------------+--> CANCELLED
```

Customers can cancel until the order is shipped. The shop can also cancel a shipped order, for example when a customer refuses the parcel. That returns the items to stock, so do it only once the parcel is back. The shop cannot cancel a `PENDING` order, because the customer may be paying at that moment. It ends by itself.

`PENDING` means waiting for online payment. A cash on delivery order starts at `PLACED`, and is marked as paid when it is delivered.

Shipping needs `courier`, `trackingNumber` and `expectedDelivery` (such as `2027-01-31`). `trackingUrl` is optional.

Order list filters: `status`, `paymentStatus`, `orderId`, `email`, `from`, `to`, `pageNumber`, `pageSize`. Dates are Indian calendar days.

### Step 9. Reviews and ratings (done)

| Method | Path | Access | Work |
| --- | --- | --- | --- |
| POST | `/api/reviews/create` | Customer | Fix; only after delivery of that product |
| GET | `/api/reviews/product/:productId` | Public | Fix; hide reviewers' private details |
| POST | `/api/ratings/create` | Customer | Was GET; one rating per customer |
| GET | `/api/ratings/product/:productId` | Public | Was PUT; return average, count and the number for each star |
| GET | `/api/reviews/mine/:productId` | Customer | Added in step 16: whether they may review, and what they wrote |
| PUT | `/api/reviews/mine/:productId` | Customer | Added in step 16: saves `rating` and `review` together; `review: null` removes the text |
| DELETE | `/api/reviews/:id` | Writer or admin | New, so the shop can remove abusive text |
| GET | `/api/admin/reviews` | Admin | Added in step 18: written reviews of all products, or of one with `productId` |

Customers can rate (1 to 5) and review a product only after it has been delivered to them. Sending a second rating or review replaces the first. Deleting a review removes the text but keeps the rating. Reviews show a shortened name, such as "Asha R.".

The list accepts `rating=4` to show only reviews with that many stars.

Products now include `averageRating` and `ratingCount`, so lists can show stars without extra requests.

### Going live (done in step 19)

| Method | Path | Access | Work |
| --- | --- | --- | --- |
| GET | `/health` | Public | For the hosting company: 503 when the database cannot be reached. Not limited |
| POST | `/api/client-errors` | Public | `message` and `page`, and optionally `stack`. Written to the log, at most 30 per address in 15 minutes |

All settings for a server on the internet are in [going live](../01-setup/going-live.md).

## Stage B: test in Postman

The collection and its guide are in [05-postman](../05-postman/README.md). It has one folder per section. Each request checks its own result, and tokens and ids are saved automatically. Every section covers normal use, bad input, no login and wrong user.

It ends with one full run: sign up, find a product, add to cart, add an address, order, pay, ship, deliver, review.

## Stage C: new frontend

Steps 10 to 19 are in the [frontend plan](../06-frontend/01-frontend-plan.md). The colours, type and components are in the [design system](../06-frontend/02-design-system.md).

## Stage D: TypeScript in the backend

One pull request per layer, with all server tests passing after each one. Node.js runs TypeScript files itself by ignoring the types, so there is no build step, and files in both languages work side by side.

| Step | Layer | Status |
| --- | --- | --- |
| 20 | Setup, settings, helpers and validation. The types of requests come from the validation rules, so they are never written twice | Done |
| 21 | Models and services. The types of the data come from the database models | Done |
| 22 | Middleware, controllers, routes and scripts. Then the response types are shared with the website, replacing the ones written by hand | Done |

The website's types are in `web/src/lib/api/types.ts`. A script writes that file from the API's code. After a change to what the API answers, run `npm --prefix server run api-types`. The type check fails when this was forgotten.

Checking is strict from the start. The tests stay in JavaScript, because they also send wrong data on purpose.

Going live comes after the add-ons, as the last step.

## Stage E: add-ons

The basic flow works end to end, so these come now, one pull request each. The order is a suggestion and can change.

| # | Add-on | Depends on |
| --- | --- | --- |
| 1 | Email service: order confirmation and delivery updates. **Done in step 30** | |
| 2 | Password reset and email verification. **Done in step 30** | |
| 3 | Wishlist. **Done in step 23** | |
| 4 | Coupons and offers. **Done in step 24** | |
| 5 | Returns, replacements and refunds after delivery. **Done in step 25** | |
| 6 | Product image upload | An image storage provider |
| 7 | Invoice PDF. **Done in step 26** | |
| 8 | Admin sales dashboard and products running low. **Done in step 27** | |
| 9 | Google login | A Google developer account |
| 10 | Courier integration with live tracking | A courier account |
| 11 | SMS or WhatsApp updates | A messaging provider |
| 12 | Recently viewed and recommended products. **Done in step 29** | |
| 13 | A bag for visitors without an account, joined with their own bag after login. **Done in step 28** | |

### Step 23. Wishlist

| Method | Path | Access | Notes |
| --- | --- | --- | --- |
| GET | `/api/wishlist` | Customer | Saved products in pages, the last one first. `previousPrice` is set when it is cheaper now than when it was saved. `isOnSale` is false when the shop took it out of sale |
| GET | `/api/wishlist/ids` | Customer | Only the ids, to fill the hearts on every page |
| PUT | `/api/wishlist/:productId` | Customer | Saves it, and gives back all ids. Doing it twice changes nothing. At most 200 products |
| DELETE | `/api/wishlist/:productId` | Customer | Removes it, and gives back all ids |

- The heart is on every product card and on the product page. A visitor logs in first, comes back to the same page, and the product is saved.
- "Move to bag" asks for the size when there are several. "Move to wishlist" is in the bag, with "Undo".
- A product that is sold out or no longer sold stays on the list and says so.

### Step 24. Coupons and offers

| Method | Path | Access | Notes |
| --- | --- | --- | --- |
| GET | `/api/coupons` | Public | The offers that everyone may see and that can be used today |
| GET | `/api/cart/offers` | Customer | What this customer can use, the biggest saving first. `missing` says how many rupees the bag is short of |
| PUT | `/api/cart/coupon` | Customer | Puts a `code` in the bag. After 30 refused codes, wait up to 15 minutes |
| DELETE | `/api/cart/coupon` | Customer | Takes it out |
| GET | `/api/admin/coupons` | Admin | All coupons in pages, the newest first |
| GET | `/api/admin/coupons/:id` | Admin | One coupon |
| POST | `/api/admin/coupons` | Admin | Adds one. The code can never be changed |
| PUT | `/api/admin/coupons/:id` | Admin | Changes everything else. `isActive: false` pauses it. Needs the `revision` that was read, and answers 409 when someone else has changed it since |
| DELETE | `/api/admin/coupons/:id` | Admin | Only while no order has used it |

- A coupon is a percentage, with a highest discount if wanted, or a fixed amount. It can need a smallest order, a first order, and days. It can be limited in total and for each customer.
- One coupon for each order. It comes on top of product discounts, and `totalDiscountedPrice` is still what the customer pays.
- The cart, the preview and the order have a `coupon`. In the cart it can have an `issue`: `UNKNOWN`, `EXPIRED`, `USED_UP`, `NOT_FIRST_ORDER`, `ALREADY_USED` or `MIN_TOTAL`. It saves nothing then, and the cart can still be ordered.
- A cancelled or unpaid order gives the use back.
- Not included: coupons for only some products or categories.

### Step 25. Returns, replacements and refunds

| Method | Path | Access | Notes |
| --- | --- | --- | --- |
| GET | `/api/orders/:id/returns/options` | Customer | How a refund would be paid, and the sizes in stock for a replacement |
| POST | `/api/orders/:id/returns/preview` | Customer | How much comes back for these pieces |
| POST | `/api/orders/:id/returns` | Customer | Asks for a `REFUND` or a `REPLACEMENT`. The same `requestKey` never makes a second return |
| GET | `/api/orders/:id/returns` | Customer | The returns of this order, the newest first |
| PUT | `/api/returns/:id/cancel` | Customer | Until the day before the pickup |
| GET | `/api/admin/returns` | Admin | In pages. Filter by `status`, `returnNumber`, `orderNumber`, `orderId` and `email` |
| GET | `/api/admin/returns/counts` | Admin | How many there are in each status |
| GET | `/api/admin/returns/:id` | Admin | One return, with the `nextStep` |
| PUT | `/api/admin/returns/:id/approve` | Admin | Needs `courier` and `pickupOn`. Again to change the day |
| PUT | `/api/admin/returns/:id/reject` | Admin | Needs a `reason`. Until the items are received |
| PUT | `/api/admin/returns/:id/receive` | Admin | `restock` says whether the items can be sold again. An online refund then starts by itself |
| PUT | `/api/admin/returns/:id/refund` | Admin | Only for orders paid in cash: records the `reference` of the transfer |
| PUT | `/api/admin/returns/:id/ship` | Admin | Sends the replacement, with the same details as an order |
| PUT | `/api/admin/returns/:id/deliver` | Admin | The customer has the replacement |

| Status | Meaning |
| --- | --- |
| `REQUESTED` | The shop has to check it |
| `APPROVED` | A courier picks the items up |
| `RECEIVED` | The shop has the items. Next, it sends the money or the replacement |
| `SHIPPED` | The replacement is on its way |
| `COMPLETED` | The customer has the money or the replacement |
| `REJECTED`, `CANCELLED` | Ended by the shop, or by the customer |

- Possible until the end of the seventh day after the delivery, in Indian time. The number of days is `RETURN_DAYS` in `server/src/utils/returnStatus.ts`. When it changes, change the text in `web/src/lib/promises.ts` too.
- Some pieces of an order can be returned, and the rest later. Each piece only once, unless the customer cancels the return.
- After a coupon, every piece gives back the same share less. All pieces together give back exactly what was paid.
- A replacement is the same product, in the same or another size. It is reserved when the customer asks.
- An online payment goes back through Razorpay. For cash, the shop sends the money to the customer's UPI ID.
- Not included: photos of the damage (they need an image storage provider), products that can never be returned, and returning a replacement.

### Step 26. Invoice PDF

| Method | Path | Access | Notes |
| --- | --- | --- | --- |
| GET | `/api/orders/:id/invoice` | Owner or admin | The PDF. 409 until the shop has confirmed the order |

- The invoice is made when the shop confirms the order, so it can be printed and put into the parcel. The order then has an `invoice` with its `number` and `issuedAt`.
- Numbers look like `INV-2627-00001`: the financial year from April to March, and a count without gaps.
- The name and address of the shop come from `SHOP_NAME`, `SHOP_ADDRESS` and `SHOP_EMAIL`, and are copied into each invoice.
- When an order is cancelled later, its invoice stays and says that it is no longer valid. Such an order cannot be deleted.
- Orders that were confirmed before this step get their invoice when the API starts, with the date of that day.
- Not included: GST (the shop's number, HSN codes, and the tax of each product) and credit notes for returns. Both need an accountant's answer first.
- Names and addresses can be in English, other languages with Latin letters, and Hindi. Other scripts, such as Tamil, would show as boxes.

### Step 27. Admin dashboard

| Method | Path | Access | Notes |
| --- | --- | --- | --- |
| GET | `/api/admin/dashboard` | Admin | What was sold in the last `days`: 7, 30 (the default) or 91 |

- It is the first page of the shop admin, at `/admin`.
- **Waiting for you** uses the counts that the order, return and product lists already have, and leads to those lists.
- **Sales** are orders placed in this time, without unpaid and cancelled ones. So a past day gets smaller when one of its orders is cancelled later.
- Each number is compared with the same number of days before, until the same time of the day.
- **Refunds for returns** are shown beside the sales and not taken off them. They count on the day the money went back.
- **Best sellers** count pieces. **Running low** lists products with a size that has 2 pieces or fewer, the ones that sell most first.
- Days begin and end at midnight in India. 91 days are shown as 13 weeks.
- Not included: costs and profit (we do not store what the shop paid), visits, and messages when stock runs low (they need an email provider).

### Step 28. A bag for visitors

| Method | Path | Access | Notes |
| --- | --- | --- | --- |
| POST | `/api/cart/preview` | Everyone | Prices a list of products, sizes and quantities like a bag. Nothing is saved |
| POST | `/api/cart/join` | Customer | Joins such a list with the customer's own bag. Each item has a key and joins only once |

- The browser keeps only what was chosen: product, size, quantity, and the price that was seen. Every price and all stock come from the API.
- Adding, changing, removing and undo work the same with and without an account. Other tabs follow.
- After logging in or signing up, the list joins the customer's own bag. When both have the same product and size, the larger quantity counts.
- Sold-out items join as well and are marked in the bag. Products that do not exist any more are left out.
- One bag holds 50 different items and 10 of each. What does not fit any more is left out.
- When joining fails, the browser keeps the list. The bag page and the checkout offer "Try again" or "Leave them out", and nothing can be ordered before that.
- The login is needed for the checkout, coupons and the wishlist.
- Not included: reminders about a forgotten bag (they need an email provider and the visitor's permission).

### Step 29. Recently viewed and recommended products

| Method | Path | Access | Notes |
| --- | --- | --- | --- |
| GET | `/api/products/by-ids?ids=` | Everyone | Up to 24 products at once, in the order of the ids. What is no longer sold is left out |
| GET | `/api/products/similar?ids=` | Everyone | At most 12 products like the given ones, and none of the given ones. The first five ids count |
| GET | `/api/products/id/:id/also-bought` | Everyone | At most 12 products that different customers ordered together with this one |

- "Recently viewed" is on the home page, the product page and the bag page. The last one comes first, and sold-out products stay with their label.
- The browser keeps the last 13 ids, for everyone with or without an account. Our database does not store who looked at what. Logging out empties the list, and "Clear" does too, with "Undo".
- "Recommended for you" is on the home page after looking at the first product. It is chosen from the last five products.
- Similar means the same kind of product with the closest price first, then the wider category. Only products in stock.
- "Often bought with this" is on the product page. It needs at least two different customers, so it never shows what one person ordered. Cancelled orders and online orders that are not paid yet do not count. In a new shop it is usually not there.
- These rows are an extra. When they have nothing or do not load, the page is complete without them.
- Not included: the same list on all devices of a customer (the shop would have to store what people look at), and recommendations by machine learning (they need far more orders).

### Step 30. Emails and password reset

| Method | Path | Access | Notes |
| --- | --- | --- | --- |
| POST | `/auth/forgot-password` | Everyone | `{ email }`. The same answer for every address, so nobody learns who has an account |
| POST | `/auth/reset-password` | Link from the email | `{ token, newPassword }`. Ends every login of the account |
| POST | `/auth/confirm-email` | Link from the email | `{ token }`. Doing it twice changes nothing |
| POST | `/user/email-confirmation` | Logged in | Sends the confirmation link again. 409 when the address is already confirmed, 429 after 3 emails in an hour |

The profile has a new field, `isEmailConfirmed`.

| About | Emails |
| --- | --- |
| Order | Placed (for online payment: once it is paid), on its way, out for delivery, delivered, cancelled, refunded |
| Return | Request received, pickup day, not accepted, replacement on its way, refunded |
| Account | Confirm your address, choose a new password, your password was changed |

- An email is saved in the same database transaction as the change it is about, and sent a few seconds later. A problem at the email service never stops an order. What fails is tried again for two days, and for one hour for a new password.
- The link for a new password works once, for one hour. The link that confirms an address works for three days. The database keeps only a hash of their secrets.
- At most 3 emails of each kind go to one address in an hour when anybody could ask for them.
- An address that is not confirmed gets at most 10 emails about orders and returns and 3 about a changed password in a day.
- Everything works without a confirmed address. The name and address of the customer are only written to confirmed ones, because anyone can sign up with the address of somebody else.
- Without an email service, emails are saved as files on the computer. See [emails](../01-setup/emails.md).
- Not included: emails to the shop about new orders or low stock, advertising, changing the email address, and a message when the shop confirms an order (the customer has nothing to do then).

## Agreed choices

| Topic | Choice | Why |
| --- | --- | --- |
| Payment | Cash on delivery and Razorpay | The full flow can be tested before Razorpay keys are ready |
| Response format | Change it for all routes | The current website, including its login, stops working until Stage C, but it is being replaced |
| Delivery | Admin updates each status by hand | No courier account is needed; one can be added later |

## Needed from the owner

- Before going live: the shop's address for the invoices, and whether it needs GST.
- Before going live: an [email service](../01-setup/emails.md) and, for it, an own domain.
- Before going live: Razorpay **live** keys, and the webhook with its secret.
