# Interview prep 20: online payment

Try answering aloud before opening each answer. Checkout itself is in [part 7](07-checkout-and-orders.md) and [part 15](15-checkout-in-the-browser.md).

### Q1. Walk me through one online payment, from the button to the parcel.

<details><summary>Answer</summary>

1. The website asks our API to create the order. It is `PENDING`, and its stock is reserved for 15 minutes.
2. The API creates an order at Razorpay with the amount from our database.
3. The customer pays in Razorpay's own window. Razorpay holds the money. This is called "authorized".
4. The website sends the payment id and a signature to our API.
5. The API checks the signature, asks Razorpay about the payment, takes the money ("capture") and marks the order `PLACED` and `PAID`.

Only then does the shop see an order to pack.

</details>

### Q2. The browser says "the payment worked". Why not believe it?

<details><summary>Answer</summary>

Anybody can send that request with a tool like Postman. Our first version had exactly this problem: one paid payment id could mark other orders as paid.

Now four things must be true, and none of them comes from the browser:

- The signature is right. It is an HMAC of the order id and the payment id, made with a secret that only Razorpay and our server know. The order id comes from our database.
- Razorpay itself says that the payment belongs to this order.
- The amount and the currency are right.
- The order is still waiting for payment.

A test pays for a cheap order and tries to use that payment for an expensive one.

</details>

### Q3. What is the difference between authorizing and capturing, and why does this shop capture by itself?

<details><summary>Answer</summary>

Authorized means the bank holds the money for us. Captured means we take it. If nobody captures, the money goes back by itself.

With automatic capture, a late payment for an order that already ended is taken, and we must refund it. We only capture while the order is still waiting. So money for a dead order is normally never taken, even when our server is down at that moment.

One gap stays: the customer cancels while our capture request is on its way. Then the money was taken for a cancelled order. Saving the payment notices this, because the order is no longer `PENDING`, and writes `REFUND_PENDING` instead.

**Follow-up: what does it cost?** Our server has to do one more call, and a server that is down for longer than the holding time loses the sale. The customer never loses money.

</details>

### Q4. The customer pays and then closes the browser. What happens?

<details><summary>Answer</summary>

There are three ways to learn about a payment, and all of them run the same function:

- The website tells us, in the normal case.
- Razorpay tells us through a webhook, a request from their server to ours.
- A check on our server runs every minute and asks Razorpay about every order whose time is over, before giving it up.

If the customer comes back and presses "Pay" again, the API first looks for a payment that already exists. So nobody pays twice.

</details>

### Q5. All three can arrive at the same moment. How do you prevent a double result?

<details><summary>Answer</summary>

The update has a condition: change this order to `PLACED` only if it is still `PENDING`. MongoDB runs it as one operation, so only one request wins. The others find nothing to change and return the order as it is.

This makes the function idempotent: running it once or five times has the same result. Webhooks need this, because the sender repeats them when an answer gets lost.

</details>

### Q6. How do you know that a webhook is really from Razorpay?

<details><summary>Answer</summary>

Its address is public, so everybody can call it. Razorpay signs the body with a secret that we chose. We calculate the same signature and compare them in constant time, so the time of the answer reveals nothing.

**Follow-up: what is the classic mistake?** Checking the signature after the JSON was parsed. The signature belongs to the exact bytes, and writing the JSON again can change a space or the order of fields. So this route gets the raw body, before the JSON parser.

Even with a right signature, we use the message only as a hint and ask Razorpay for the current state. Webhooks can arrive late or in the wrong order.

</details>

### Q7. Why reserve the stock before the payment, and how does it come back?

<details><summary>Answer</summary>

If two people pay for the last shirt, one of them has paid for nothing. So the stock is taken first.

But people also close the page and never return. After 15 minutes, and 2 more for payments on their way, the order ends. In one transaction the items go back into stock and into the customer's bag.

**Follow-up: what if Razorpay cannot be reached at that moment?** Then we do not know whether it was paid, so the order stays and is checked again 5 minutes later. Not knowing is not the same as not paid.

</details>

### Q8. A paid order is cancelled. How do you make sure that the refund happens, and only once?

<details><summary>Answer</summary>

Cancelling only writes `REFUND_PENDING`. The check that runs every minute sends the refund. If that fails, the order still says `REFUND_PENDING`, so it is tried again. A crash cannot lose it, because the work to do is saved in the database and not in the server's memory.

Before each try, the server asks how much was already refunded and sends back only the rest. Razorpay also refuses to refund more than was paid. It becomes `REFUNDED` only when Razorpay says that it is processed.

</details>

### Q9. Tell me about something that only the real service showed you.

<details><summary>Answer</summary>

In the tests, a small imitation of Razorpay answers. There, every refund worked. With the real test account, the first one failed with only "invalid request sent".

Refunding 1 rupee worked, and refunding the whole amount did not. The reason was the balance: Razorpay keeps its fee from every payment, so after one payment of ₹600 the account held only ₹585. The refund was tried again automatically and worked as soon as more money had come in. A new shop meets this on its first day, so the admin page tells the shop to look at its balance.

The lesson: imitations test our logic, not our picture of the other service. A payment needs both.

</details>

### Q10. The money is gone, but the connection breaks before the shop answers. What does the customer see?

<details><summary>Answer</summary>

The worst text would be "Payment failed", because they would pay again. The website tries three times. If it still does not know, it says "We are confirming your payment. Please do not pay again", and the button becomes "Check my payment".

In a payment there are three results, not two: it worked, it did not work, and we do not know yet.

</details>

### Q11. Do you store card numbers?

<details><summary>Answer</summary>

No, and they never touch our website. The card is entered in Razorpay's window, which is their page inside ours. The browser keeps the two apart. This keeps most of the card industry's security rules (PCI DSS) on their side.

We store only the payment id, the method, such as "upi", and the times.

</details>

### Q12. Why did you remove the official Razorpay package?

<details><summary>Answer</summary>

It has no time limit for a request, and it crashes with an unclear error when there is no connection. We need six simple calls, and `fetch` with a time limit of 8 seconds does them in about 40 lines. That is also one package less to keep safe.

**Follow-up: when would you keep it?** When it does something difficult for us, such as many kinds of requests or a complicated login.

</details>
