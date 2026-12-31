# Interview prep 16: orders and tracking

Try answering aloud before opening each answer.

### Q1. Why does an order need a second number when it already has an id?

<details><summary>Answer</summary>

The id has 24 letters and digits. Nobody can read it out on the phone. `TA-10245` is for people: on the page, on the parcel and in a support call. The id stays for links and API calls, so nothing that worked before had to change.

**In the code:** `newOrderNumber` in `server/src/services/orderService.js`

</details>

### Q2. How do you make sure that two orders never get the same number?

<details><summary>Answer</summary>

A counter in the database goes up with one atomic operation (`$inc`), so two requests always get different values. Counting the existing orders and adding one would fail: two requests can count at the same moment, and deleting an order would give its number out again. A unique index is the last protection.

**In the code:** `nextNumber` in `server/src/models/counter.model.js`

</details>

### Q3. The order is saved in a transaction. Why is the counter outside it?

<details><summary>Answer</summary>

Inside the transaction, every order would change the same counter document, and MongoDB would make simultaneous orders collide and start again. Outside, taking a number needs no waiting. The price is a gap in the numbers when an order fails afterwards. Gaps harm nobody here. Invoice numbers can be different, because tax rules may not allow gaps.

</details>

### Q4. What is the disadvantage of numbers that count up?

<details><summary>Answer</summary>

They can be guessed, and a competitor who orders twice can estimate how much we sell in between. Guessing gives no access: the API finds an order only for its owner or an admin. If the shop wants to hide its sales, random numbers are the answer. We chose short numbers that are easy to say.

</details>

### Q5. How does the order list remember its filter?

<details><summary>Answer</summary>

In the page's address, such as `?show=open&page=2`. So Back, reload and bookmarks work without any extra code. Text in an address can be changed by anyone, so an unknown group shows all orders instead of breaking the page.

</details>

### Q6. The API has six statuses. Why does the page have only four groups?

<details><summary>Answer</summary>

Customers ask "Where are my parcels?", not "Which orders are CONFIRMED?". "On the way" covers four statuses. The page sends them as a list, so the API does not need to know how the page groups them. A unit test checks that every status belongs to a group, so a new one cannot be forgotten.

</details>

### Q7. The customer presses "Cancel order" while the shop is sending it. What happens?

<details><summary>Answer</summary>

The API changes the status only if the order still has a status that allows it, in one database operation. So exactly one side wins. If the shop was first, the API answers 409 with a sentence for customers, the page loads the order again, and it shows both: why it did not work, and the new status.

A lost connection is different. There, trying again makes sense, so the question stays open with the error in it.

</details>

### Q8. An admin also shops here. Why was that a problem?

<details><summary>Answer</summary>

Admins may cancel orders that were already sent, for example when a parcel is refused. On their own order page, that rule showed a button that the customer route then refused. Now the API decides by the relation to the order: your own order follows the rules for customers, whoever you are.

</details>

### Q9. What do screen reader users get from the timeline?

<details><summary>Answer</summary>

An ordered list with a time for each finished step. The current step is marked with `aria-current="step"`, and steps ahead say "Not yet". The squares and the thread are hidden from screen readers, because they only repeat this. Colour never says anything alone.

</details>

### Q10. Is it safe to show the courier's tracking link?

<details><summary>Answer</summary>

An admin enters it, and the API accepts only `https` links. A `javascript:` link could run code in the customer's page. The link opens in a new tab with `noopener noreferrer`, so the other site cannot control our page and does not learn which order it came from.

</details>

### Q11. The old list stays on the screen while the next one loads. What can go wrong with that?

<details><summary>Answer</summary>

It avoids a flashing page, but for a moment the list and the address do not belong together. Two mistakes came from that in review:

- **Another group:** after switching from "On the way" to "Delivered", the page links still used the old list's page number, so "Next" skipped a page. Now the page number comes from the address, and the links wait until the new group's number of pages is known.
- **Another customer:** if someone else logs in from a second tab, the first customer's orders could stay visible until the new ones arrive. Now an old list is only kept when it belongs to the same customer.

</details>

### Q12. The shop sends the order while the customer is reading "Cancel this order?". What do they see?

<details><summary>Answer</summary>

The page can learn about it in two ways: the customer confirms and the API refuses, or the order reloads by itself, for example after a lost connection. In both cases the question closes, a sentence explains that the order is already on its way, and the new status is shown. The status is a polite live region, so a screen reader reads it out too.

</details>
