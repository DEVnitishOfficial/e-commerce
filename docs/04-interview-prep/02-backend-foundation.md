# Interview prep 2: backend foundation

Try answering aloud before opening each answer.

### Q1. One bad request could shut down your whole API. How was that possible?

<details><summary>Answer</summary>

Two reasons. Some controllers called async functions without `await`, so `try/catch` could not catch the failure. One controller did its work outside the `try`. Both left a rejected promise that nothing handled, and Node exits by default when that happens. So one invalid product id took the site down for everyone.

**In the code:** `src/utils/asyncHandler.js`

</details>

### Q2. How did you fix it without writing try/catch in every controller?

<details><summary>Answer</summary>

I wrapped every controller in a small `asyncHandler`. It awaits the controller and passes any error to `next()`, which leads to one central error handler. Express 4 does not do this for async functions; Express 5 does.

**Follow-up: does the wrapper fix a missing `await`?** No. A promise that is never awaited or returned is still unhandled, so I also fixed those calls.

</details>

### Q3. What does your central error handler do?

<details><summary>Answer</summary>

It separates expected errors from bugs. Expected errors, such as "Order not found" or invalid data, get a 4xx status and a clear message. Anything else is logged on the server, and the client only sees "Something went wrong", because raw errors can reveal internal details.

**In the code:** `src/middleware/errorHandler.ts`

</details>

### Q4. What is the difference between 401 and 403?

<details><summary>Answer</summary>

401 means we do not know who you are: the token is missing, invalid or expired. 403 means we know who you are, but you are not allowed. A customer calling an admin route gets 403.

**Follow-up: what about another customer's cart item?** I return 404, so the response does not confirm that the item exists.

</details>

### Q5. Your admin routes required login. Why were they still insecure?

<details><summary>Answer</summary>

Login is authentication: who are you? Admin access needs authorization: what may you do? The routes checked only the first, so any customer could delete products. I added a `requireAdmin` middleware to the whole admin router, so a new admin route is protected automatically.

**Follow-up: why not store the role in the token?** A token keeps its old contents until it expires. Reading the role from the database means that removing admin access works immediately.

</details>

### Q6. Why is a hardcoded JWT secret serious?

<details><summary>Answer</summary>

The secret signs every token. Anyone who has it can create a valid token for any user id, including an admin's, without a password. I moved it to an environment variable, required at least 32 characters, and generated a new random one, so tokens signed with the leaked secret are rejected. There is a test for that.

</details>

### Q7. Why check all settings when the server starts?

<details><summary>Answer</summary>

A missing setting should stop the server immediately with a clear message, not fail later during a customer's payment. One file reads and checks everything, and the rest of the code imports from it. This also fixed a bug where Razorpay loaded before the `.env` file.

**In the code:** `src/config/env.js`

</details>

### Q8. How do you protect login from password guessing?

<details><summary>Answer</summary>

I limit failed attempts per IP address: 20 in 15 minutes, with successful logins not counted. A wrong password and an unknown email give the same message, so the text does not reveal which emails are registered.

**Follow-up: what are the limits of this?** The counter is in memory, so several servers would need a shared store such as Redis. Behind a proxy, Express must be told to trust it, or all users share one IP.

</details>

### Q9. Does CORS protect your API from attackers?

<details><summary>Answer</summary>

No. CORS controls which websites' scripts may read responses in a browser. Tools like Postman or curl ignore it. It is useful, but the real protection is authentication and authorization on the server.

</details>

### Q10. Why run a local database as a replica set with only one member?

<details><summary>Answer</summary>

MongoDB transactions need a replica set. Placing an order must save the order, reduce the stock and empty the cart together, or do none of it. One member gives no extra safety against failure, but it lets us develop and test transactions locally.

</details>

### Q11. `npm audit` showed 28 vulnerable packages. How did you handle it?

<details><summary>Answer</summary>

I read the affected version ranges first. Most needed a small update, but Mongoose needed a major upgrade from 7 to 9 and bcrypt from 5 to 6. I did this before writing new code on the old versions, then used automated tests to check the behaviour. The audit now reports zero.

**Follow-up: does zero mean secure?** No. It only covers known problems in packages, not mistakes in our own code.

</details>

### Q12. How do your tests avoid damaging real data?

<details><summary>Answer</summary>

Each run creates its own temporary database and deletes it at the end. The seed script also refuses to run unless the database is local, because its accounts use a public password.

</details>
