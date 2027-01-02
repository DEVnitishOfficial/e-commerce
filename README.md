# Taana, an online clothing shop

A complete shop for clothing and accessories: customers search, order, pay and follow their parcel, and the shop's staff handle orders, products and reviews on their own pages.

![The home page](docs/images/home.jpg)

| Product list | Product page |
| --- | --- |
| ![Women's clothing with filters](docs/images/product-list.jpg) | ![A silk saree with photos, sizes and price](docs/images/product.jpg) |

<p>
  <img src="docs/images/phone-home.jpg" alt="The home page on a phone" width="260">
  <img src="docs/images/phone-product.jpg" alt="The product page on a phone" width="260">
</p>

## What it does

**For customers**

- Search, categories and filters by size, colour, price and discount
- A shopping bag that works without an account and joins the customer's own bag after login
- Accounts, a wishlist that shows price drops, saved addresses, coupons and checkout
- Online payment with Razorpay (UPI, cards, net banking) or cash on delivery
- Order tracking, an invoice as a PDF, cancelling, returns with a refund or another size, and reviews by people who received the product

**For the shop**

- A dashboard with what is waiting, sales, best sellers and products running low
- Orders from confirmation to delivery, with only the allowed next step offered
- Returns from the request to the refund or the replacement
- Products with stock per size, coupons with limits, customers, and reviews

## How it is built

| Part | Folder | Technology |
| --- | --- | --- |
| Website | `web/` | Next.js 16, React 19, TypeScript, Tailwind CSS 4 |
| API | `server/` | Node.js, Express, MongoDB with Mongoose, Zod |

Some decisions worth a look:

- **The server decides every price.** Stock and orders change together in one database transaction, so two customers cannot buy the last item.
- **Payments are taken only after the server has asked Razorpay itself.** Late, lost and repeated payments end in an order or a refund.
- **Logins** use short-lived tokens in memory and a cookie that scripts cannot read. When a cookie that was already replaced is used again after a few seconds, somebody may have copied it, and the login ends.
- **Pages arrive ready to read**, work with only a keyboard, and fit screens from 320 pixels.

Every pull request runs the API tests, the website's checks, and tests in a real browser.

## Run it on your computer

You need Node.js and Docker. Follow [local setup](docs/01-setup/local-setup.md).

## Documentation

Everything is in [docs](docs/README.md): going live, the API routes with a Postman collection, the design system, and what we learned, written as interview questions with answers.
