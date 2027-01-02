# Interview prep 14: shopping bag in the browser

Try answering aloud before opening each answer.

### Q1. What is an optimistic update, and why use it here?

<details><summary>Answer</summary>

The page shows the result before the server has answered. Changing a quantity almost always works, so waiting for the network on every change only makes the shop feel slow. When the server refuses, the page must go back and say why.

</details>

### Q2. How do you go back when a change is refused?

<details><summary>Answer</summary>

I never change the saved copy. The page shows "the server's last answer plus the changes that are still waiting". A small function calculates that. When a change fails it is no longer waiting, so it disappears from the page by itself.

The usual way is to save a snapshot before each change and restore it on an error. With several changes at once, that can restore a snapshot that already contains another change that failed, or lose one that worked.

**Follow-up: does that solve everything?** No. An "Undo" that is pressed while the removal is still on its way must wait for the result. If the removal fails, the item never left, and adding it would double the quantity.

**In the code:** `applyChanges` in `web/src/features/bag/bag.ts` and `useBag` in `use-bag.ts`

</details>

### Q3. A customer changes the quantity three times quickly. What can go wrong?

<details><summary>Answer</summary>

The requests can arrive in a different order, and then an old quantity wins. So they are sent one after another. The answers are a problem too: the answer to the first change would show the old quantity for a moment. Because the waiting changes are put on top of every answer, the number never jumps back. A browser test watches the total during such changes and expects to see only one value.

</details>

### Q4. The browser calculates totals. Is that safe?

<details><summary>Answer</summary>

It is only for display, for the short time until the answer arrives. The API never accepts a price or a total from the browser. It calculates both from the database, for the bag and again for the order.

</details>

### Q5. What happens when a visitor without an account presses "Add to bag"?

<details><summary>Answer</summary>

Since step 28 it goes into a bag that the browser keeps. See [A bag for visitors](28-visitor-bag.md). This was the first solution:

The product and size are kept in `sessionStorage`, and the login page opens and says why. After logging in or signing up, the customer returns to the product, and it is added.

It is given out only once, only on that product's page, and only for half an hour. Otherwise something could land in the bag days later, as a surprise. `sessionStorage` belongs to one tab and is gone when the tab is closed.

</details>

### Q6. Many shops let visitors fill a bag without an account. Why not from the start?

<details><summary>Answer</summary>

It is better for sales, but it is a feature of its own: where to keep that bag, how long, and how to join it with the customer's bag after login, including limits and stock. I chose the small, complete solution first, wrote the other one down as an add-on, and built it in [step 28](28-visitor-bag.md).

</details>

### Q7. The price changes while a product is in the bag. Which one counts?

<details><summary>Answer</summary>

Always the current one. The cart also stores the price at the moment the customer added or last changed the item, but only to be able to say "The price went up from ₹600 to ₹750". Silently charging more would be bad, and promising every old price forever would cost the shop money.

</details>

### Q8. Does the bag reserve stock?

<details><summary>Answer</summary>

No. Many bags are never bought, and reserved stock would look sold out to everyone else. So the bag shows problems when it is opened, such as "Only 1 left", and blocks the checkout until they are solved. The real check happens in the transaction that places the order.

</details>

### Q9. How do you stop one customer from seeing another customer's bag on the same computer?

<details><summary>Answer</summary>

The customer's id is part of the key in the cache, so another customer looks in another place. Logging out also removes everything. And the API reads the customer from the token, never from the request.

**Follow-up: what about changes that are still waiting?** This was a real gap that the review found. Changes wait behind each other, and a waiting one was sent with whatever login was active when its turn came. So a customer could press "Undo", log out, and add the item to the next customer's bag. Now each change carries the login it was made with, and is dropped when the login has changed.

</details>

### Q10. What happens to the keyboard focus when an item is removed?

<details><summary>Answer</summary>

The button that was pressed no longer exists, so the browser would forget the place, and a keyboard user would start again at the top of the page. We move the focus to the line "... was removed", which also has the "Undo" button. After closing the panel, the focus returns to "Add to bag".

</details>

### Q11. A request is sent without a connection. What should the customer see?

<details><summary>Answer</summary>

A clear message and the old value. TanStack Query waits silently by default until the connection is back, and then sends the change, perhaps minutes later. That is good for some apps, but here the customer would look at a number that was never saved. We switched it off with `networkMode: "always"`.

</details>
