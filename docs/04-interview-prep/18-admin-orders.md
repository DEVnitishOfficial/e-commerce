# Interview prep 18: the shop's order pages

Try answering aloud before opening each answer. The rules behind delivery are in [part 8](08-delivery.md).

### Q1. The website hides the admin pages from customers. Is that enough?

<details><summary>Answer</summary>

No, and it is not meant to be. Anyone can change what runs in their own browser. The real lock is the API: every admin route checks the login and then reads the role from the database. A customer who opens the page by force sees an empty frame, because the API answers 403.

**Follow-up: why read the role from the database and not from the token?** A token stays valid for 15 minutes. If someone stops working for the shop, their rights must end at once.

</details>

### Q2. How does the page know which button to show?

<details><summary>Answer</summary>

The API sends `nextStatus` with each order, and the page shows only that step. The rule "confirmed comes after placed" is written once, on the server. If the page had its own copy, the two could disagree after a change.

</details>

### Q3. A customer cancels while the admin presses "Mark as sent". What happens?

<details><summary>Answer</summary>

Only one of them can win. The API changes the status only if the order still has the expected one, in a single database operation. The loser gets a 409. The page then loads the order again and says "This order was changed in the meantime", because trying again cannot help.

"Confirm order" is different: customers may still cancel a confirmed order. If the confirmation arrives first, both work, and the order ends up cancelled. That is correct, because nothing was sent yet.

**Follow-up: how is a lost connection different?** There, trying again can help. So the button stays and the message stands beside it.

</details>

### Q4. Why does only the last step ask "Was it delivered?"

<details><summary>Answer</summary>

A question before every click teaches people to press "Yes" without reading. "Delivered" also marks the money as received and closes the order, so a mistake there costs the most. Cancelling asks too, and needs a reason.

</details>

### Q5. Why is there a separate route for one order as the shop sees it?

<details><summary>Answer</summary>

Admins also shop. On the customer route, their own order follows the customer's rules, for example no cancelling after it was sent. On the admin page the same order must show the shop's options. With `GET /api/admin/orders/:orderId`, the address says which view is meant and the API does not have to guess.

</details>

### Q6. How are the numbers beside "To confirm" and "To send" counted?

<details><summary>Answer</summary>

With one query that groups all orders by status, and not with one query for each status. Statuses without orders are filled in with 0, so the page never has to handle a missing number.

**Follow-up: is that fine with a million orders?** It reads every entry, so it gets slower as orders grow. Then I would count only the open ones, which use the index on status, or keep the totals in a small document.

</details>

### Q7. The route `/counts` had to be registered before `/:orderId`. Why?

<details><summary>Answer</summary>

Express takes the first route that fits. `/:orderId` fits everything, so "counts" would be read as an order's id and answered with 400.

</details>

### Q8. One search box takes order numbers and emails. How?

<details><summary>Answer</summary>

A small function looks at the text: "10245", "ta10245" and "TA-10245" become the same order number, and a text with an @ becomes an email. Anything else is explained on the page without asking the API. The function has no connection to the page, so it is easy to test.

</details>

### Q9. A colleague logs in as someone else in another tab while a review is being written. What can go wrong?

<details><summary>Answer</summary>

All tabs share one login. The form still holds the first person's text, but the request would go out as the second person, and publish the text under the wrong name. So the form remembers the login it was opened with, and nothing is sent when it has changed. If it was the same person logging in again, pressing the button once more works and the text is kept.

A code review found this. The test for it opens two tabs and slows down one answer, because the mistake only shows in a short moment.

</details>
