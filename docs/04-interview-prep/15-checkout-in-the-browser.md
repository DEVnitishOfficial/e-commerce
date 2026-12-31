# Interview prep 15: checkout in the browser

Try answering aloud before opening each answer.

### Q1. How do you stop a customer from ordering twice?

<details><summary>Answer</summary>

There are three different cases:

1. **Double click:** the button is disabled after the first click, and the second request would find an empty cart.
2. **Two requests at the same moment:** both run in transactions that change the same cart. MongoDB lets one win, and the other starts again and sees the result.
3. **A lost answer:** the order was saved, but the connection dropped before the answer arrived. The customer presses the button again. This needs an idempotency key.

</details>

### Q2. What is an idempotency key?

<details><summary>Answer</summary>

A random text that the website makes for each purchase and sends with every try. The API saves it with the order. When the same key comes again, it returns the order it already made. Razorpay and Stripe do the same for payments.

A unique index on customer and key is the last protection. The customer is part of it, so nobody can read another customer's order by guessing a key.

**In the code:** `requestKey` in `server/src/services/orderService.js`

</details>

### Q3. What did customers see before you had the key?

<details><summary>Answer</summary>

First "We could not reach the shop", and after pressing again "Your bag is empty". The order existed, but nothing said so. Many people would fill the bag again and order twice. So this is not only about correct data. It decides what we can honestly tell the customer: "Press the button again. You will never get two orders."

</details>

### Q4. The answer was lost. What may the customer still change?

<details><summary>Answer</summary>

Nothing, until we know what happened. The order may already exist with the first address. If the customer could now choose another one, the page would show an address that the order does not have.

So the page keeps the order exactly as it was sent: address, items, total and key. Trying again sends the same request. After a clear answer, such as "the price has changed", everything can be edited again.

"Too many requests" is not a clear answer here. It says nothing about the first try.

**In the code:** `sent` in `web/src/features/checkout/checkout-page.tsx`

</details>

### Q5. The chosen address disappears from the list. Which one do you use?

<details><summary>Answer</summary>

None. My first version used the first address in the list. That is right when the page opens, but wrong after the customer has chosen: the parcel could go to the wrong place without any error. Now the page asks them to choose again.

The same review found a second way into this problem: the new address was saved, but loading the list again failed. Now the saved address is put into the list directly from the API's answer.

</details>

### Q6. An admin deletes a cancelled order. What happens to its idempotency key?

<details><summary>Answer</summary>

It must stay. Otherwise a late retry finds no order and creates a new one, although the customer cancelled. The order and its key have different lifetimes, so deleting the order moves the key to a small collection of its own, in the same transaction.

**In the code:** `deleteOrder` in `server/src/services/orderService.js`

</details>

### Q7. The browser sends a total. Can a customer change it and pay less?

<details><summary>Answer</summary>

No. The API calculates the total from its own prices. The number from the browser is only compared with it. When they differ, the order is refused and the page shows the new total. So nobody pays a price they have not seen.

The total alone is not enough. Changing size M to L in another tab leaves it the same, and so does editing the street. So the page also sends the items and the address it showed, and the API compares them too.

</details>

### Q8. Why does the page ask the API for a preview when the bag is already in memory?

<details><summary>Answer</summary>

The bag can be minutes old, and it can contain changes that are still being saved. The preview waits for those changes, and then the API says what can be ordered and for how much. Every visit asks again.

</details>

### Q9. Which errors do you tell apart when ordering fails?

<details><summary>Answer</summary>

- **We know that it failed**, for example because the price changed or an item sold out. We say why and load the new state.
- **We do not know**, for example after a timeout. Saying "Your order failed" could be wrong. We say that we could not confirm it, and that trying again is safe.

</details>

### Q10. Why does the page not show the empty bag for a moment after ordering?

<details><summary>Answer</summary>

It did in my first version. After ordering, the bag is empty, and a page that always shows the newest data would jump to "₹0" before the confirmation opens. So the preview does not load again after a successful order, and the button keeps loading until the next page is there. A browser test records every total that appears and fails when it sees "₹0".

</details>

### Q11. Why does the browser's Back button not lead back to the finished checkout?

<details><summary>Answer</summary>

The confirmation page replaces the checkout page in the history. Going back leads to the bag. Going back to a finished form would only make people wonder whether their order went through.

</details>

### Q12. Does the confirmation page trust its address?

<details><summary>Answer</summary>

No. The address contains only the order's id, and the page loads the order from the API. So it survives a reload. For an order of another customer, the API answers 404, the same as for an order that does not exist.

</details>

### Q13. The customer deletes an address they have ordered to. What happens to the order?

<details><summary>Answer</summary>

Nothing. An order keeps its own copy of the address, the product names and the prices. An order is a record of what was agreed, so later changes must not reach it.

</details>

### Q14. When do you ask "Are you sure?", and when do you offer "Undo"?

<details><summary>Answer</summary>

"Undo" is better when it is possible, because it does not slow down the many people who meant it. Removing something from the bag has "Undo". Deleting an address has a question, because it cannot be brought back. The question's button says "Delete address" and not "OK", so it is clear without reading the text.

</details>
