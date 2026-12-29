# Interview prep 7: checkout and orders

Try answering aloud before opening each answer.

### Q1. What happens when a customer places an order?

<details><summary>Answer</summary>

In one transaction, the server:

1. reads the cart with current prices and stock
2. compares the total with the one the customer saw
3. checks that the address belongs to the customer
4. reduces the stock
5. saves the order
6. empties the cart

If any step fails, nothing is saved. A test makes the last step fail on purpose and checks that the stock and orders are unchanged.

**In the code:** `createOrder` in `src/services/orderService.js`

</details>

### Q2. Two customers buy the last piece at the same moment. How do you prevent overselling?

<details><summary>Answer</summary>

I do not read the stock and then write it back, because both could read 1. The update itself contains the condition: reduce the stock only where the quantity is still enough. The first order succeeds. For the second, the condition no longer matches, so the order is refused.

A test sends five customers after two pieces and expects exactly two orders.

</details>

### Q3. The customer double-clicks "Place order". Do they get two orders?

<details><summary>Answer</summary>

No. The first request empties the cart in the same transaction that creates the order. The second conflicts with it, runs again, finds an empty cart and is refused.

**Follow-up: what if the response is lost and the customer tries again?** They see "Your cart is empty", and the order is in their history. A payment API usually goes further with an idempotency key: the client sends a unique id, and a repeat returns the original result.

</details>

### Q4. Why does the client send the expected total? Is that not dangerous?

<details><summary>Answer</summary>

It is only compared, never used as the price. The server calculates the real total from the database. If the two differ, the price changed after the customer opened the page, so I refuse the order and ask them to check. Without it, a customer could agree to ₹1200 and be charged ₹1400.

</details>

### Q5. Why does the order copy product details instead of pointing to the product?

<details><summary>Answer</summary>

An order records what was agreed at that moment. If it only pointed to the product, a later price change would rewrite the history, and invoices would be wrong. So the order copies the title, price, size and address. It also keeps the product id, for links and reviews.

**Follow-up: is duplicated data not bad?** It is when both copies should always be equal. Here they are different facts: the price today, and the price that was paid.

</details>

### Q6. How do you stop an order from going backwards, for example from Delivered to Shipped?

<details><summary>Answer</summary>

Order status is a state machine: each status can only be reached from certain others. The update includes the allowed current status in its condition, so checking and changing happen together. If an admin ships an order at the moment the customer cancels it, only one of them succeeds.

**In the code:** `moveOrder` in `src/services/orderService.js`

</details>

### Q7. What does cancelling an order involve?

<details><summary>Answer</summary>

It changes the status and returns the stock, in one transaction. The status change comes first and works only once, so clicking twice cannot return the stock twice. Customers can cancel until the order is shipped.

</details>

### Q8. Any customer could read any order by changing the id. How did you fix it?

<details><summary>Answer</summary>

The query now includes the owner, so another customer's order is simply not found. Admins are the exception. The answer is 404 and not 403, so it does not confirm that the order exists.

**Follow-up: would random ids be enough?** No. Ids leak through links, screenshots and logs. A hard-to-guess id is not an access check.

</details>

### Q9. What is the downside of transactions?

<details><summary>Answer</summary>

They are slower, need a replica set, and conflict when many requests change the same document. On a very popular product, orders would keep retrying. I keep transactions short, and never call an outside service such as a payment provider inside one, because it could hold the transaction open for seconds.

**Follow-up: what would you do for a flash sale?** Put orders in a queue and process them in turn, or split the stock across several documents.

</details>

### Q10. An order's date was always the time the server started. Why?

<details><summary>Answer</summary>

The model said `default: Date.now()`. The brackets call the function once, when the file loads, so every order got the same time. It should be `default: Date.now`, which passes the function so that it runs for each order. I removed the field, because Mongoose's `createdAt` already does this.

</details>
