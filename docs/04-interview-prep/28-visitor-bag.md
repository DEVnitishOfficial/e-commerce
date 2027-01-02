# Interview prep 28: A bag for visitors

Try answering aloud before opening each answer.

### Q1. Why should people be able to fill a bag without an account?

<details><summary>Answer</summary>

Someone who is only looking does not want to fill in a form first. Asking for an account at "Add to bag" is asking at the worst moment. Now the shop asks at the checkout, when the customer has decided and the account is useful for the address and the order.

</details>

### Q2. Where do you keep the bag of somebody you do not know?

<details><summary>Answer</summary>

In the browser, in `localStorage`. It holds only what was chosen: product, size, quantity, and the price that was seen.

The other way is a bag in the database with a random id in a cookie. Then every visitor and every robot creates data that has to be cleaned up later, and the id has to be protected. That way is better when the shop wants to remind people about a forgotten bag. This shop does not.

The price of my choice: the bag stays on one device until the customer logs in. The bag page says so.

</details>

### Q3. People can change what is in `localStorage`. Is that dangerous?

<details><summary>Answer</summary>

No, because nothing in it is trusted. The browser sends products, sizes and quantities, and the API answers with its own prices and stock. The price that was seen is used for one thing only: saying "The price went up". At the checkout everything is calculated again.

The website also checks the list when it reads it. One damaged item is ignored, so it cannot block the whole bag.

</details>

### Q4. A customer has 2 shirts in their bag and chose 3 of the same as a visitor. What do they have after logging in?

<details><summary>Answer</summary>

Three. The larger quantity counts.

Adding them up to 5 looks natural, but it goes wrong when the answer of the API gets lost: the website sends the list again, and there are 8. With the larger number, sending it twice gives the same result as sending it once. This is called idempotent.

One gap is left. The list joins, the answer gets lost, the customer orders everything, and then the list is sent again: the ordered shirts would be back in the bag. So each choice also has a random key. The customer's bag remembers the newest 200 keys that joined, in the same transaction, and ignores them the second time. A new choice gets a new key, so choosing the same shirt again works.

It also fits what people mean. Somebody who finds a product again on another device usually wants the same thing, not more of it.

</details>

### Q5. When is the list deleted from the browser?

<details><summary>Answer</summary>

Only after the API has answered that it joined. Until then the browser has the only copy. Without a connection, the website tries again, and then the bag page says that the items are safe and offers "Try again" or "Leave them out". The checkout stays closed until one of them is done. Otherwise the customer would order an incomplete bag without noticing.

Only what was sent is deleted. If the customer added something in the meantime, it stays and joins next.

</details>

### Q6. A visitor presses "Go to checkout", logs in, and lands on the checkout. What could go wrong?

<details><summary>Answer</summary>

The checkout asks the API for the price, and that answer could come before the bags have joined. The page would show too few items.

So "the bag is busy" is true from the moment somebody is logged in while the browser still has a list. The checkout waits for that, as it already waits for changes that are being saved.

</details>

### Q7. What happens to products that are sold out by the time of the login?

<details><summary>Answer</summary>

They join the bag and are marked "Sold out in this size". If they were left out, the customer would think that the shop lost them. Only products that do not exist any more are left out, because there is nothing to show.

</details>

### Q8. Did you write a second bag page for visitors?

<details><summary>Answer</summary>

No. The API gives the same answer for both kinds of bag, so the page, the panel and the number in the header are the same. Only the small functions that load and change the bag know the difference: for a customer they call the customer's routes, for a visitor they change the list in the browser and ask for its prices.

The rows need an id that stays the same. The API makes new ids each time it prices a list, so the website uses the product and the size instead. Otherwise React would build every row again, and somebody using a keyboard would lose their place.

</details>

### Q9. Two tabs add something at the same moment. What can go wrong?

<details><summary>Answer</summary>

Each tab reads the list, asks the API whether the change is fine, and then saves. If the other tab saved in between, a change that was fine for the old list can break a limit in the new one, or the other tab's product disappears.

So after the answer, the tab checks that the list is still the one it asked about. If not, it starts again with the new list. Reading and saving happen without a pause between them.

</details>

### Q10. Two people share a computer. Can one see the bag of the other?

<details><summary>Answer</summary>

Not the bag of an account. Logging out never copies it into the browser, and a test checks that nothing is left.

A bag that was filled without an account does stay in the browser, and it joins the account of whoever logs in next. Every shop with such a bag works like this, and the customer sees it in their bag before ordering.

</details>

### Q11. Anyone can call the route that prices a list. Can it be misused?

<details><summary>Answer</summary>

It shows only what the product pages show. It saves nothing, takes at most 50 items, needs one search in the database for all of them, and counts toward the same limit of requests as every other route.

</details>
