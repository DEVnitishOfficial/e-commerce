# Interview prep 24: Coupons and offers

Try answering aloud before opening each answer.

### Q1. What does the bag store when a customer uses a coupon?

<details><summary>Answer</summary>

Only the code. What it saves is calculated again every time the bag is read, and once more while the order is saved.

If we stored "₹500 off" instead, the customer could put in a large bag, use the coupon, and then remove almost everything and keep the ₹500.

</details>

### Q2. How do you make sure that the last use of a coupon goes to one customer only?

<details><summary>Answer</summary>

The number of uses is raised in the same database transaction that saves the order and takes the stock. Two orders at the same moment both want to change the same coupon. MongoDB lets one go through and makes the other start again. It then reads the coupon fresh, finds it used up, and is refused.

A test sends four orders at once for a coupon with one use. Exactly one gets it.

**Follow-up: what does this cost?** Orders with the same coupon wait for each other for a moment. That is fine for this shop. With thousands of orders a second, the uses would be handed out in blocks instead.

</details>

### Q3. And "once per customer"? Where is that number stored?

<details><summary>Answer</summary>

Nowhere. We count the customer's orders with this code that are not cancelled. So there is no second number that could become wrong.

Two orders of one customer at the same moment cannot both pass, because both empty the same bag, and again one of them has to start over.

</details>

### Q4. What happens to the coupon when an order is cancelled or never paid?

<details><summary>Answer</summary>

It can be used again. The use is given back in the same transaction that cancels the order and returns the stock. When an online order was not paid in time, the items come back into the bag together with the coupon.

</details>

### Q5. The bag becomes too small for the coupon. What do you do?

<details><summary>Answer</summary>

The coupon stays in the bag, saves nothing, and says why: "Add items worth ₹300 more to use it". When the customer adds something, it works again by itself. If we threw it out, they would have to remember and type the code again.

The bag can still be ordered without it. Such an order does not count as a use.

</details>

### Q6. The price changed between the checkout page and the order. Can a customer pay more than they saw?

<details><summary>Answer</summary>

No. The website sends the total that the customer saw. The server calculates its own, and refuses the order when they differ. This protects against a coupon that ends at midnight just as well as against a changed product price. The total from the website is only compared and never used as the price.

</details>

### Q7. Could an order cost nothing, or less than nothing?

<details><summary>Answer</summary>

No. For a fixed amount, the smallest order must be higher than the discount, and a percentage is at most 90. The rule is checked when the shop saves the coupon, so a mistake is found by the person who makes it and not by a customer.

Discounts are rounded down to whole rupees, because prices are whole rupees too.

</details>

### Q8. How do you keep secret codes secret?

<details><summary>Answer</summary>

- A coupon can be hidden from the shop. Then it is in no list and only works for people who know it.
- A code that is paused or starts next week gives the same answer as a code that does not exist. So nobody can find out about an offer early.
- After 30 refused codes, a customer has to wait up to 15 minutes. Otherwise a program could simply try all of them.

</details>

### Q9. `totalDiscountedPrice` existed before. Why did you not add a new field for the price after the coupon?

<details><summary>Answer</summary>

It always meant "what the customer pays", and online payment, cash at the door and refunds all use it. By keeping that meaning, none of them had to change, and none could be forgotten. The coupon is a new field beside it: `totalPrice - discount - coupon.discount = totalDiscountedPrice`.

</details>

### Q10. The offers on the product page are stored on the website's server. What happens when the shop changes one?

<details><summary>Answer</summary>

They are kept under a name, `offers`. When an admin saves a coupon, the website is told to forget everything with that name, so the next visitor sees the change at once.

If that message fails, the offers renew themselves: the first visit after a minute still gets the old ones and starts loading the new ones in the background. Until then a visitor can read an old offer, but it can never cost money, because the server decides what a coupon saves.

</details>

### Q11. Two people edit the same coupon at the same time. What happens?

<details><summary>Answer</summary>

Every coupon has a number that goes up with each change. The page sends back the number it has seen, and the server saves only when it is still the same. Without this, someone who changes the last day on an old page would also switch a paused coupon on again, without noticing.

The second person does not lose anything. The page loads the new version, puts their own changes on top, and asks them to check and save again. This is called **optimistic locking**: nobody is kept out, and a conflict is found when saving.

</details>

### Q12. What did testing in a real browser find?

<details><summary>Answer</summary>

After choosing a coupon, the keyboard focus was lost. The panel was removed together with the button that had opened it, before it could pass the focus on. Someone who uses a keyboard would have started again at the top of the page. Now the panel stays until it has closed, and the focus goes to the coupon in the bag.

</details>
