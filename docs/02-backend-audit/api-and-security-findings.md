# Backend audit: APIs and findings

Baseline from 2026-12-29, before any backend fixes. **Tested** means reproduced against a local throwaway database. **Code** means found by reading, not yet reproduced. No payment route was called.

## Fix status

The tables below stay as the original baseline. This table tracks what has changed.

| Step | Fixed | Partly fixed |
| --- | --- | --- |
| 1. Foundation | C2, C3, C4, C5, F4, F5, H5, H6, H7 | C1: moved to the environment; the owner replaces the old values |
| 2. Login and user | H2, H4 | |
| 3. Addresses | H3, and the 500 error on a first order with a new address | |
| 4. Products and categories | Broken search and filters, and product data that was saved without checks | |
| 5. Cart | C6 | |
| 6. Checkout and orders | H1, F3, F6 | C7, F1, F2: the unsafe payment code is switched off until step 7 rebuilds it |
| 9. Reviews and ratings | Wrong methods, missing checks, and anyone being able to review any product | |

Step 1 also repaired the broken product update, bulk create, order cancel, order delete, order list, review and rating responses. The other findings are still open.

## API routes

"Login" means a JWT is required. No route checks for the ADMIN role.

| Method | Path | Auth | Baseline result |
| --- | --- | --- | --- |
| POST | `/auth/signup` | None | Works; accepts a 1-character password |
| POST | `/auth/login` | None | Works; unknown email returns 500 |
| GET | `/user/profile` | Login | Works |
| GET | `/user/allusers` | **None** | Exposes all users |
| GET | `/api/products` | None | Works; `color=(` returns 500 |
| GET | `/api/products/id/:id` | None | Works |
| GET | `/api/products/search` | None | Broken: always 500 |
| POST | `/api/admin/products` | Login | Works; invalid data crashes the server |
| POST | `/api/admin/products/creates` | Login | Saves the products but never responds |
| PUT | `/api/admin/products/:id` | Login | Broken: `updateProduct is not defined` |
| DELETE | `/api/admin/products/:id` | Login | Works for any user |
| GET | `/api/cart` | Login | Works |
| PUT | `/api/cart/add` | Login | Works |
| PATCH | `/api/cart_items/:id` | Login | Works; accepts negative quantity |
| DELETE | `/api/cart_items/:id` | Login | Works |
| POST | `/api/orders` | Login | An order with a new address returns 500 if the user has no saved address |
| GET | `/api/orders/user` | Login | Works, but lists only `PLACED` orders |
| GET | `/api/orders/:id` | Login | Returns any user's order |
| POST | `/api/payments/:id` | Login | Not tested |
| GET | `/api/payments` | Login | Not tested |
| POST | `/api/reviews/create` | Login | Responds with an empty review; a bad id crashes the server |
| GET | `/api/reviews/product/:productId` | Login | Always returns an empty object |
| GET | `/api/ratings/create` | Login | Wrong method (should be POST); crashes without a body |
| PUT | `/api/ratings/product/:productId` | Login | Wrong method (should be GET); returns an empty object |
| GET | `/api/admin/orders` | Login | Crashes the server on every call |
| PUT | `/api/admin/orders/:orderId/confirmed` | Login | Works for any user |
| PUT | `/api/admin/orders/:orderId/ship` | Login | Works for any user; a bad id crashes the server |
| PUT | `/api/admin/orders/:orderId/deliver` | Login | Works for any user |
| PUT | `/api/admin/orders/:orderId/cancel` | Login | Broken: `cancelOrder is not defined` |
| DELETE | `/api/admin/orders/:orderId/delete` | Login | Broken: `deleteOrder is not defined` |

## Critical

| ID | Finding | Evidence |
| --- | --- | --- |
| C1 | Credentials were hardcoded in the source instead of being loaded from the environment. | Tested |
| C2 | The JWT signing secret is hardcoded in `jwtProvider.js`, so anyone with the code can forge a login for any known user id. | Code |
| C3 | Admin routes check only for a login, so any customer can create or delete products and change orders. | Tested |
| C4 | `/user/allusers` lists every user's name, email and role without a login. | Tested |
| C5 | One request can stop the whole API. Causes: missing `await`, and errors thrown outside `try`. | Tested |
| C6 | Negative quantities are accepted, which produced an order total of -7495. | Tested |
| C7 | The payment update does not check that the payment belongs to the order or matches its amount, so one paid payment id could mark other orders as paid. | Code |

## High

| ID | Finding | Evidence |
| --- | --- | --- |
| H1 | Any user can read another user's order, including their email (IDOR). | Tested |
| H2 | Login accepts a MongoDB operator such as `{"$ne": null}` as the email (NoSQL injection). A matching password is still needed. | Tested |
| H3 | An order can reuse another user's address by sending its `_id`. | Code |
| H4 | The password length rule never works, because it checks the hash instead of the password. | Tested |
| H5 | `npm audit` on the server reports 28 vulnerable packages: 6 critical and 11 high. Mongoose is one of the critical ones and Express one of the high ones. | Tested |
| H6 | No rate limiting on login, no security headers, and CORS allows every origin. | Code |
| H7 | Login logs the user record, including the password hash. | Code |

## Functional bugs

| ID | Finding | Evidence |
| --- | --- | --- |
| F1 | Payment charges `totalPrice`, not the discounted price. | Code |
| F2 | Payment status is written to `status`, but the schema field is `paymentStatus`, so it is never saved. | Code |
| F3 | The cart is not emptied after an order, and stock is never reduced. | Cart tested, stock from code |
| F4 | `npm start` fails because Razorpay loads before `.env`. | Tested |
| F5 | Errors use the wrong status: 500 for a bad token, 200 for a failed order lookup. | Tested |
| F6 | `orderDate` defaults to the server start time, because `Date.now()` runs only once. | Code |
