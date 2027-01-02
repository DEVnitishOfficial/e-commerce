# Interview prep 29: Recently viewed and recommended products

Try answering aloud before opening each answer.

### Q1. Where do you keep what somebody looked at, and why there?

<details><summary>Answer</summary>

In the browser, in `localStorage`, and only the ids of the last 13 products. It works without an account, costs no database space, and the shop does not collect what people look at. That also means less to protect and less to explain in the privacy text.

The price of this choice: the list is different on each device. A large shop stores it on the server, because it has a whole team working with that data.

</details>

### Q2. Why only the ids, and not the title, photo and price?

<details><summary>Answer</summary>

Because those change. A stored price would be wrong after the next sale, and a hidden product would still be shown. With ids, the website asks the API each time, and one request gets all products at once. What is no longer sold is left out of the answer.

</details>

### Q3. The API finds products with `$in`. Why does it sort them afterwards in the code?

<details><summary>Answer</summary>

MongoDB returns them in the order in which it finds them, not in the order of the list. For "Recently viewed" the order is the whole point. So the code puts them in a `Map` by id and walks through the list of ids. It is at most 24 products, so this costs nothing.

</details>

### Q4. How do you decide what is similar?

<details><summary>Answer</summary>

With two rules that everyone can understand: the same kind of product, and the closest price. If there are fewer than 12, the wider category fills the row: first shirts, then all clothing for men, then everything for men.

The database does the sorting and the search stops as soon as the row is full. So in a large shop it usually reads one small category and never the whole catalogue.

</details>

### Q5. Someone looked at a watch, a saree and jeans. What do you recommend?

<details><summary>Answer</summary>

Something for each. The API makes one list for each of the last five products and takes from them in turns: the best of each, then the second best of each. Otherwise the row would show twelve watches.

</details>

### Q6. How does "Often bought with this" work?

<details><summary>Answer</summary>

It looks at the newest 500 orders with this product, takes the other products in them, and counts how many different customers ordered each. An index on the product in the orders makes the search fast, and the limit keeps it equally fast when a product sells very well.

It counts customers and not orders. One person who buys the same two things every month is one opinion, not twelve. Cancelled orders and online orders that are not paid yet do not count. Cash on delivery counts from the start, because that order is placed.

Sold-out products are taken out before the row is cut to 12. In the other order, many sold-out products could push out the one that is still there. The code review found that mistake in my first version.

</details>

### Q7. Why does it need at least two customers?

<details><summary>Answer</summary>

Privacy. If one person ordered a product, then "often bought with this" would be a copy of the rest of their order. Someone who knows that a friend bought that rare saree could read what else is in the parcel. With two customers, an outsider cannot tell who ordered what.

It also makes the row better, because one order is no pattern.

</details>

### Q8. Two people share a computer. What can the second one see?

<details><summary>Answer</summary>

After logging out: nothing. Logging out empties the list, in all open tabs, and "Undo" cannot bring it back. That matters, because it can be a present or something private.

A visitor without an account has the "Clear" button. It does not ask "Are you sure?", because "Undo" is right there.

</details>

### Q9. The server cannot know this list. How do you stop the page from jumping?

<details><summary>Answer</summary>

The server sends the page without the row, and the browser adds it. On the home page it is below the first screen, so nothing that the visitor sees moves. While the products load, grey shapes of the same size hold the space. I measured the layout shift: it is practically 0.

</details>

### Q10. The visitor bag already kept a list in the browser. Did you copy that code?

<details><summary>Answer</summary>

No. I moved the part that both need into one helper: reading and saving, following other tabs, and working when the browser blocks storage. Each feature adds only its own rule for what a valid item is. The tests of the bag did not change, which showed that it still works the same.

</details>

### Q11. What happens when a recommendation does not load?

<details><summary>Answer</summary>

The row is not there, and nobody sees an error. People came for the product, and that page is complete without an extra. It is different for the bag or an order: there a missing part must be said clearly.

</details>
