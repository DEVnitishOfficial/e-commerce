# Interview prep 19: products, customers and reviews for the shop

Try answering aloud before opening each answer. The rules for products are in [part 5](05-products-and-categories.md), and the shop's order pages in [part 18](18-admin-orders.md).

### Q1. An admin opens a product with 50 in stock. While they type, a customer buys 2. The admin then saves "60". What should happen?

<details><summary>Answer</summary>

If the API simply writes 60, the two sold items come back from nowhere and the shop sells more than it has. This is called a lost update.

So the form also sends the stock the admin saw (`expectedSizes`). The API compares it with the real stock. If it is different, it answers 409 and saves nothing. The form then loads the new numbers, keeps every other change, and asks the admin to check.

**Follow-up: why not lock the product while someone edits it?** Then nobody could buy it during that time, and a closed laptop would lock it for hours. Conflicts are rare, so checking at the end is cheaper. This is optimistic locking.

</details>

### Q2. Between comparing and saving, another order can still arrive. How do you close that gap?

<details><summary>Answer</summary>

Both happen in one database transaction. If an order changes the product in between, MongoDB reports a write conflict and the transaction starts again. It then reads the new stock and refuses. A test makes a sale and an edit at the same moment ten times, and checks that no sale is ever lost.

</details>

### Q3. Why does the form send only the changed fields?

<details><summary>Answer</summary>

Two people can edit the same product: one the price, the other the description. If each form sent everything, the second one would write the old price back. With only the changes, both survive.

</details>

### Q4. Why is a product hidden and not deleted?

<details><summary>Answer</summary>

Old orders, reviews and bags still refer to it. Hiding sets a date (`deletedAt`), and customers cannot find it any more. The shop can still change it and put it back on sale.

**Follow-up: why is there no "Are you sure?"** Because the same button undoes it. Questions are for things that cannot be undone, such as removing a review text.

</details>

### Q5. The shop's pages are cached for a minute. How does a new price appear at once?

<details><summary>Answer</summary>

Every cached answer carries a tag. After saving, a server action renews two of them: the one of this product, and the one shared by lists, filters and menus.

**Follow-up: can a stranger call that action?** Yes, a server action is a public address like any other. Loading the whole shop again is expensive, so the action first asks the API whether the caller is an admin. If that fails, the product is still saved, and the page says that the shop follows in a few minutes.

</details>

### Q6. The admin picks a category from the menu, but the page showed the wrong one. What was the cause?

<details><summary>Answer</summary>

The form opened before the list of categories had arrived. When the options were replaced, the browser lost the selected one and showed another. The saved value was right, but the page was not. Now React controls the select, and sets the choice again whenever the options change.

All automatic checks had passed. Looking at a screenshot found it. Now a test delays the list on purpose.

</details>

### Q7. Typed text sometimes vanished after a login change in another tab. How do you find a mistake that happens once in eight times?

<details><summary>Answer</summary>

Make it happen more often. First I repeated the exact steps in a loop, with less and less waiting. Then I marked the input to see whether it was rebuilt or only reset. It was the same input, so the form had been reconnected with an old value. The page was hidden in a way that disconnects forms (`Activity`). Plain HTML `hidden` does not, and 25 out of 25 fast switches kept the text.

</details>

### Q8. Why hide the page at all when another tab changes the login?

<details><summary>Answer</summary>

The next person at this computer may be a customer. The old page would still show other people's addresses until the new login is checked. So it is hidden first, and shown again only when the API says that this is still the admin.

</details>

### Q9. An admin removes an abusive review. Why do the stars stay?

<details><summary>Answer</summary>

If removing a review also removed its stars, a shop could raise its average by deleting bad reviews. So only the text goes. The page also reminds the admin that a bad opinion is allowed to stay.

</details>

### Q10. The customer search uses what the admin typed inside a pattern. What can go wrong?

<details><summary>Answer</summary>

Characters such as `.` and `*` have a meaning in patterns. `.*` would match everyone, and a clever pattern can keep the database busy for a long time. So every special character is escaped first, and the text is at most 254 characters long.

**Follow-up: is it fast with a million customers?** No. It ignores capitals and looks inside names, so it cannot use an index well. Then I would add a search index.

</details>
