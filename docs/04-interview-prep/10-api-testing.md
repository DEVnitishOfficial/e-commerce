# Interview prep 10: API testing

Try answering aloud before opening each answer.

### Q1. How did you test your APIs?

<details><summary>Answer</summary>

In two ways. Automated tests run in seconds against a temporary database and cover details such as two customers buying the last piece. A Postman collection calls the running server like a real client, covers every route, and is easy for someone else to try. It also includes one full journey, from signing up to reviewing a delivered product.

</details>

### Q2. If you have automated tests, why also Postman?

<details><summary>Answer</summary>

They serve different people. The tests protect the code whenever it changes. The collection lets a frontend developer or tester explore the API, see real requests and responses, and check a server without reading the code. It also works as living documentation.

</details>

### Q3. What do you check besides the successful case?

<details><summary>Answer</summary>

For each section I check four things: normal use, invalid input, no login, and the wrong user. The last one matters most for security, because an API can work perfectly and still let one customer read another's order. Those requests are in folders called "Should be refused", where an error is the correct result.

</details>

### Q4. How do your Postman requests share data such as tokens and ids?

<details><summary>Answer</summary>

A test script saves values from one response into collection variables, and later requests use them, for example `{{orderId}}`. Settings that depend on the server, such as its address, are in an environment, so the same collection can be pointed at another server.

</details>

### Q5. Access tokens expire after 15 minutes. How does your collection cope?

<details><summary>Answer</summary>

A script runs before every request. If the token it needs is more than 12 minutes old, it logs in again first. I tested this by giving it broken, old tokens and checking that the requests still passed.

</details>

### Q6. How do you make sure tests can be repeated?

<details><summary>Answer</summary>

They must not depend on what an earlier run left behind. Setup creates customers with a unique email each time and its own test product. Each section starts from a known state, for example by emptying the cart, so it can run alone or after any other section.

</details>

### Q7. How do you know that the collection covers every route?

<details><summary>Answer</summary>

I compared it with the routes registered in the server, using a small script, instead of trusting a manual list. All 45 were covered. This shows that every route is called, not that every situation is tested.

</details>

### Q8. What is the difference between 400, 401, 403, 404, 409 and 429?

<details><summary>Answer</summary>

| Code | Meaning | Example from our API |
| --- | --- | --- |
| 400 | The request is invalid | A quantity of -5 |
| 401 | Not logged in | A missing or expired token |
| 403 | Logged in, but not allowed | A customer calling an admin route |
| 404 | Not found, or hidden | Another customer's order |
| 409 | Valid, but conflicts with the current state | Cancelling a shipped order |
| 429 | Too many requests | Repeated failed logins |

</details>
