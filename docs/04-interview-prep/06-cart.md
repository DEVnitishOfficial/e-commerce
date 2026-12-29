# Interview prep 6: cart

Try answering aloud before opening each answer.

### Q1. A customer adds an item at ₹500 and the price later rises to ₹700. What does the cart show?

<details><summary>Answer</summary>

₹700. The cart stores only the product, size and quantity. Prices are read from the product each time the cart is opened. The old design copied the price into the cart, so it could go out of date.

**Follow-up: and after the order is placed?** The order keeps its own copy of the price, because it records what the customer agreed to pay. A cart is a plan; an order is a record.

</details>

### Q2. Someone could set a quantity of -5. Why was that serious?

<details><summary>Answer</summary>

The server multiplied price by quantity without checking it, so I was able to create an order with a total of -7495. In a real shop, a negative item could also cancel out the price of other items. Now the quantity must be a whole number of at least 1, and the server alone calculates prices.

**Follow-up: is checking it in the frontend enough?** No. Anyone can call the API directly. Frontend checks are only for convenience.

</details>

### Q3. Why did you move the items inside the cart document?

<details><summary>Answer</summary>

Before, each item was a separate document and the cart also kept a list of their ids. The two could disagree, and removing an item never updated the list. Cart items always belong to one cart, are read with it and are few in number, so embedding them fits. One read gets the whole list, and one write updates it.

**Follow-up: do documents have a size limit?** Yes, 16 MB. I limit the cart to 50 different items, which is far below that.

</details>

### Q4. A customer clicks "Add to cart" five times quickly. What could go wrong?

<details><summary>Answer</summary>

It is a race condition called a lost update. All five requests could read quantity 0 and each save 1, so four clicks disappear. Each change runs in a transaction: if two change the same cart, MongoDB rejects one, and it runs again with fresh data. A test sends five at once and expects a quantity of 5.

**In the code:** `changeCart` in `src/services/cart.service.js`

</details>

### Q5. Does adding to the cart reserve the stock?

<details><summary>Answer</summary>

No. Many carts are abandoned, so reserving would block stock for customers who are ready to buy. The cart checks stock to give early feedback, but the check that counts happens when the order is placed.

**Follow-up: when would you reserve earlier?** For concert tickets or flash sales, with a short time limit on the reservation.

</details>

### Q6. A product in the cart sells out. What happens?

<details><summary>Answer</summary>

It stays in the cart, marked with the reason, and is left out of the total. Checkout is blocked until the customer changes or removes it. Removing it silently would confuse the customer, and keeping it in the total would show a price they cannot actually pay.

</details>

### Q7. How do you avoid one database query per cart item?

<details><summary>Answer</summary>

That is the N+1 problem: one query for the cart, then one for each of its N products. I collect all product ids and load them in a single `$in` query, then match them up in memory. The number of queries stays the same for 1 item or 50.

**In the code:** `priceCart` in `src/services/cart.service.js`

</details>

### Q8. Why does every cart change return the whole cart?

<details><summary>Answer</summary>

After any change, the website must show the new items and totals. Returning them saves a second request, and the frontend never has to calculate totals itself, so there is only one place where prices are worked out.

</details>
