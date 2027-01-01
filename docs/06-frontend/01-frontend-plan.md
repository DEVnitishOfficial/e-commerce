# Frontend plan

Goal: a shop that a client in India or abroad can open and think, "I want this for my business." It has the range and speed of use of large marketplaces such as Amazon and Flipkart. It must look consistent, load fast, work on any phone, and handle errors as carefully as the normal case.

The website lives in `web/`. The old one was deleted in step 19.

## Technology

| Need | Choice | Why |
| --- | --- | --- |
| Framework | Next.js 16, App Router | Pages arrive ready to read, which helps speed, search engines and shared links |
| Language | TypeScript, strict | Mistakes show while writing code, not in front of a customer |
| Styling | Tailwind CSS 4 with our own tokens | One list of colours and sizes for the whole site |
| Menus, dialogs, choices | Radix UI | Keyboard and screen reader behaviour is already correct; the look is ours |
| Customer data in the browser | TanStack Query (from step 12) | Loading, retry and refresh for the bag and orders, without Redux |
| Forms | React Hook Form and Zod (from step 12) | The same validation library as the backend |
| Tests | Node's test runner, and Playwright from step 19 | Fast unit tests, plus full journeys in a real browser |

## How the code is organised

```text
web/src/
  app/          One folder per page. Pages only put sections together.
  features/     One folder per part of the business: home, catalog, later cart, orders
  components/
    ui/         Buttons, fields, labels. They know nothing about the shop.
    layout/     Header, menus, footer
  lib/          API client, routes, prices, shop name
```

Rules:

1. `app` uses `features`, and `features` use `components` and `lib`. Never the other way round.
2. Components run on the server unless they need clicks or typing.
3. Every API call goes through `lib/api/client.ts`, so errors always look the same.
4. Links come from `lib/routes.ts`, and prices from `lib/format.ts`.
5. The shop's name is only in `lib/site.ts`.

## Where data is loaded

| Data | Loaded by | Kept for |
| --- | --- | --- |
| Products, categories, reviews | The Next.js server | About a minute, shared by all visitors |
| Bag, orders, addresses, profile | The browser, with the customer's token | Never shared |

The access token stays in memory and the refresh token in an HttpOnly cookie, so a script on the page cannot steal a long-lived login.

The live website and API must share a main domain, such as `shop.com` and `api.shop.com`. The refresh cookie is not sent between unrelated domains.

## Steps

One branch and one pull request per step.

| Step | Contents | Status |
| --- | --- | --- |
| 10 | Design system, layout, home page, demo catalogue | Done |
| 11 | Product list, filters, search, product page | Done |
| 12 | Sign up, log in, profile, password | Done |
| 13 | Shopping bag | Done |
| 14 | Addresses and checkout, cash on delivery | Done |
| 15 | Order history, tracking, cancelling | Done |
| 16 | Reviews and ratings | Done |
| 17 | Online payment, with backend step 7 | Done |
| 18 | Admin, in two parts: orders and delivery, then products, customers and reviews | Done. Built before step 17, because it needs no keys |
| 19 | Full browser tests, speed, search engines, going live | |

### Step 11. Product list and product page

- Filters for category, size, colour, price, discount and stock. They are kept in the address, so a filtered list can be shared and the Back button works.
- Sorting, page numbers, number of results, and removable filter labels. On phones, filters open in a panel.
- Search with a clear result when nothing matches.
- Product page: photo gallery, sizes, stock, price, delivery facts, description and similar products. On phones, "Add to bag" stays in reach.
- Title, description and photo for search engines and shared links.
- **Backend change:** an `images` list for the gallery, and `GET /api/products/filters` for the values and counts in each filter.

### Step 12. Account

- Sign up, log in and log out. After logging in, the customer returns to where they were.
- The login is renewed without the customer noticing, and only once when several requests need it at the same time.
- Messages from the API appear beside the right field.
- Profile and password pages. Changing the password logs out every other device.
- Logging in or out in one tab also changes the other tabs.
- **Backend change:** `mobileNo: null` in `PATCH /user/profile` removes the phone number.
- Resetting a forgotten password needs email, so it comes later with the add-ons.

### Step 13. Shopping bag

- A panel opens after adding a product, plus a full bag page. The number in the header is always right.
- Changes show at once and are undone if the API refuses them.
- Clear messages when stock or price changed after the product was added.
- A removed item can be put back with "Undo".
- **Decided:** visitors who add something are asked to log in, and then it is added for them. This works once, on the same product page, for half an hour. A bag for visitors without an account can come later as an add-on.
- **Backend change:** the cart saves the price when a customer adds or changes an item, not when they look at it, and returns it as `previousPrice` when it is different now.

### Step 14. Checkout

- Address, review, then place order. Totals come from the API preview, never from the browser.
- The button cannot place the same order twice.
- A confirmation page with the order number and next steps.
- Customers keep their addresses in "My addresses", and can add or change one during checkout.
- **Backend change:** `requestKey` when placing an order, so trying again after a lost connection gives the same order. Until the result is known, the page keeps the order exactly as it was sent.

### Step 15. Orders

- "My orders" with four groups: all, on the way, delivered and cancelled. The group and page are in the address.
- An order page with the delivery timeline, courier, tracking number, address, items and payment.
- Cancelling, with an optional reason, until the order is sent.
- The confirmation page leads to the order.
- **Backend change:** short order numbers such as `TA-10245`, and clear reasons when an order can no longer be cancelled.

### Step 16. Reviews

- Average, the number for each star, and the reviews, newest first. Pressing a row of stars shows only those reviews.
- Only customers who received the product see the form. Others read why not.
- A delivered order leads to the reviews of each item.
- After saving, the average and the list are up to date at once, for everyone.
- **Backend change:** one route that saves stars and text together, one that says whether the customer may review, and a filter by stars.

### Step 17. Online payment

- At checkout, the customer chooses between paying online and cash on delivery. Without Razorpay keys, only cash is offered.
- Paying happens in Razorpay's window, so card details never touch the website.
- When the window is closed, the order waits: a page says until when the items are reserved, with a button to pay and a way to cancel. If it is not paid in time, the page says so by itself and the items are back in the bag.
- When the answer about a payment gets lost, the page asks the customer not to pay again and offers "Check my payment".
- Orders show how they were paid, and what happens with a refund. The shop sees the same, with the payment's id for the Razorpay dashboard.
- **Backend change:** see step 7 of the [execution plan](../03-roadmap/execution-plan.md).

### Step 18. Admin

Part 1, orders and delivery (done):

- Admins find "Shop admin" in their account menu. The pages are at `/admin`. Customers read that they are for staff, and the API refuses them.
- All orders by status, with the number waiting in each, and a search by order number or email.
- An order page that offers only the next allowed step: confirm, send with the courier's details, out for delivery, delivered.
- Cancelling with a reason, which the customer sees.
- **Backend change:** one order as the shop sees it, and the number of orders in each status.

Part 2, products, customers and reviews (done):

- All products by group: on sale, low stock, sold out and hidden, with a search. "Low stock" means 2 or fewer left in at least one size.
- Adding and editing on one page: texts, category, price, sizes with stock, and photos as links. New categories appear in the shop's menu.
- If something is sold while the page is open, saving is refused and the new stock is shown. No sale is ever undone.
- Hiding a product and putting it back on sale. Changes show in the shop at once.
- Customers with their number of orders, and a search by name, email or mobile number.
- Written reviews of all products or of one, and removing a text. The stars stay.
- Uploading photos from the computer needs a storage service, so it is an add-on.
- **Backend change:** the shop's product and review lists, putting a product back on sale, the stock check, and the customer search.

### Step 19. Ready to show

- Tests in a real browser: the customer's journey, the shop's delivery journey, and accessibility on a computer and a small phone. GitHub runs every check for each pull request.
- For search engines: a sitemap with every category and up to 40,000 products, a robots file, and a picture for shared links.
- A security policy: pages load code only from the shop and Razorpay, and call only the API and Razorpay. Photos may come from any `https` address.
- Errors in customers' browsers arrive in the API's log.
- A guide for [going live](../01-setup/going-live.md). The old website is deleted.
- **Backend change:** `/health`, `/api/client-errors`, a setting for the proxy in front, and a separate request limit for the website's own server.

## A step is finished when

- [ ] It works at 320, 390, 820 and 1440 pixels wide, with no sideways scrolling
- [ ] Loading, empty, error and success are all designed
- [ ] Everything works with only the keyboard, and the automatic accessibility check finds no real problem
- [ ] Only design system colours, type and components are used
- [ ] Types, lint, tests and the production build pass
- [ ] The production build was opened and looked at in a browser

## Speed

Measured in step 19 with Lighthouse, which imitates a slow 4G connection, and with real taps in Chrome:

| | Target | Home | Product list | Product page |
| --- | --- | --- | --- | --- |
| Main content visible | 2.5 s | 2.9 s | 2.6 s | 2.6 s |
| Layout shift | under 0.1 | 0 | 0 | 0 |
| Accessibility score | 100 | 100 | 100 | 100 |

The slowest tap, opening the menu, was answered in 128 ms. The target is 200 ms.

The first line narrowly misses its target. These numbers come from a slow computer that ran the database, the API and the website at the same time, so they are only good for comparing. Measure again on the real hosting before changing more.

## Still to decide

| Question | Until you decide |
| --- | --- |
| The shop's name | "Taana", which means the long threads of a woven cloth |
| Currency for clients abroad | Rupees, because orders and Razorpay use them |
