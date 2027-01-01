# Interview prep 23: Wishlist

Try answering aloud before opening each answer.

### Q1. How did you store the wishlist, and why not as a list inside the user?

<details><summary>Answer</summary>

One small document for each customer and product, with a unique index on both. So the database itself makes sure that nothing is saved twice, and the list can be read in pages.

A list inside the user would be loaded with every request, because the login check reads the user. It would also grow without an end.

</details>

### Q2. What happens when someone presses the heart twice quickly, or the request is sent again?

<details><summary>Answer</summary>

Nothing bad. Saving uses PUT and removing uses DELETE, and both describe the result, not a change: "this product is saved". Doing it twice gives the same result as once. This is called **idempotent**.

A route such as `POST /wishlist/toggle` looks simpler, but a repeated request would undo the first one.

</details>

### Q3. A page shows 50 products. How does each heart know whether it is on?

<details><summary>Answer</summary>

The website loads the ids of all saved products once, and every heart looks in that set. The list has at most 200 ids, so it is small.

**Why not put "isSaved" into each product?** Products are the same for everyone, so the server keeps them ready and shares them. With personal data inside, every visitor would need their own copy, and a mistake could show one customer's data to another.

**What if the ids are not there yet, or could not be loaded?** "I do not know" is different from "not saved". Pressing an empty heart then saves the product, and saving twice does no harm. The wishlist page waits for the ids, because an empty heart there would be wrong. Undo in the bag only takes a product off the wishlist when we know that it was not there before.

</details>

### Q4. The heart fills before the server has answered. What if it fails?

<details><summary>Answer</summary>

The page shows the saved ids **plus** the changes that are still on their way. When a request fails, its change disappears from that list, so the heart goes back by itself, and a notice says why.

Changes are sent one after another. Otherwise "save" and "remove" could arrive in the wrong order. Each change also remembers the login it was made in. If someone else logs in on the same computer while it is still on its way, it does not show on their hearts.

</details>

### Q5. What happens when a visitor presses the heart?

<details><summary>Answer</summary>

We remember the product in `sessionStorage`, open the login page with the reason, and come back to the same page. The heart of that product then finishes the job. It works once, only where that product is on the page, and only for half an hour, so nothing is saved later as a surprise. The bag already did this, so both now share one small file.

</details>

### Q6. How can the page say "₹200 cheaper than when you saved it"?

<details><summary>Answer</summary>

The price is stored at the moment of saving and compared with today's price when the list is read. Only a lower price is shown. Saving again keeps the first price, so the saving is real and not invented.

</details>

### Q7. A saved product is taken out of the shop. What does the customer see?

<details><summary>Answer</summary>

It stays on the list with the label "No longer sold", without a link and without a button to buy. If it just disappeared, the customer would think the wishlist is broken. The API sends `isOnSale: false` for this.

</details>

### Q8. Moving something from the bag to the wishlist needs two requests. What if the second one fails?

<details><summary>Answer</summary>

The order is chosen so that nothing can be lost: first save it on the wishlist, then take it out of the bag. If the second request fails, the product is in both places, which is harmless. The other way round, it could be in neither.

**Follow-up: why not one request with a transaction?** That is right when half a change does damage, as with an order and its stock. Here it does not, and two simple routes are enough.

</details>

### Q9. What did you do for people who use a keyboard or a screen reader?

<details><summary>Answer</summary>

- The heart is a real button with the product's name, and it is announced as pressed or not pressed.
- It is not inside the card's link. A button inside a link is not valid, and nobody could tell what Enter does.
- After closing the size panel and the bag panel, the focus is back on "Move to bag".
- The notice is read out, and it waits while someone is using it.

</details>
