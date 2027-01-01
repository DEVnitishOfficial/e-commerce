# Interview prep 25: Returns, replacements and refunds

Try answering aloud before opening each answer.

### Q1. Why is a return its own record, and not a new status of the order?

<details><summary>Answer</summary>

One order can have several returns. A customer can send one shirt back for money today and change another for a bigger size tomorrow. One status on the order cannot say both.

So the order stays what it is: delivered and paid. Each return has its own number, items and steps. The order only keeps how many of each item are part of a return.

</details>

### Q2. What stops a customer from returning the same piece twice?

<details><summary>Answer</summary>

Each item may be in a request only once. Ids are turned into small letters before this check, because the database reads `AB` and `ab` as the same id.

Each item in the order has a number, `inReturn`. A new return checks that enough pieces are left and raises the number, in one transaction together with saving the return.

If two requests arrive together, both want to change the same order. MongoDB lets one through and makes the other start again. It then sees that the pieces are taken and gets a 409. A test sends two at once and expects exactly one return.

The same request sent twice, for example after a lost connection, is different: it carries the same `requestKey`, so it gets the first return back. When the customer changes something in the form, the key changes too. Otherwise the server would answer with the old return, and the change would be lost without a word.

</details>

### Q3. A customer used a coupon and returns one of three items. How much comes back?

<details><summary>Answer</summary>

The coupon made every item cheaper by the same share, so the same share is taken off. With 865 rupees of items and a coupon of 100, the customer paid 765. An item of 333 gives back 333 × 765 / 865 = 294 rupees.

Giving back 333 would mean that the customer keeps the coupon's money without buying enough for it.

</details>

### Q4. 294 is a rounded number. Do the parts add up at the end?

<details><summary>Answer</summary>

Yes, because the money is divided once, for the whole order, and not for each return. We go through all pieces and ask: how much was paid up to and including this one, in whole rupees? The difference to the piece before is what this piece gives back. The last piece ends exactly at what was paid.

Each return keeps the amounts of its pieces, and they are free again when it is cancelled. So it does not matter in which groups the pieces come back.

My first version rounded every return down and let the last one pay the rest. That was wrong in a rare case: after cancelling some returns and asking for the same pieces in other groups, the last one had already paid for rounding that no longer happened. An amount should depend on the order only, and not on what else was returned before.

</details>

### Q5. How do you make sure that a refund is never sent twice?

<details><summary>Answer</summary>

The dangerous moment is when Razorpay sends the money, but its answer gets lost. We do not know whether it worked, and simply trying again could pay twice.

Every refund carries the number of the return, such as `RT-10012`, as its `receipt`. Before sending, we ask Razorpay for the refunds of this payment and look for that receipt. If it is there, we only record it. And if two servers still ask at the same moment, Razorpay refuses a receipt that it has already seen for this payment.

A test sends a refund, throws the answer away, runs the check again, and expects one refund.

</details>

### Q6. For cancelled orders, you refund "everything that is left". Why not here?

<details><summary>Answer</summary>

"Everything that is left" is safe to repeat only when the whole payment goes back: the second time, nothing is left. With a part, something is always left, and a second try would take it. So a part needs a name that can be found again.

</details>

### Q7. How does the customer get money back for an order that was paid in cash?

<details><summary>Answer</summary>

There is no payment to send back. The customer enters a UPI ID, and the shop sends the money with its payment app and enters the bank's reference number. The customer sees the number and can find the money with it.

Razorpay can also send money to a UPI ID, but that needs a second product, RazorpayX, with its own account and balance. It can be added later without changing the steps.

</details>

### Q8. When is the stock changed?

<details><summary>Answer</summary>

- **A replacement** is taken out of stock when the customer asks for it. Otherwise the last piece could be sold while the old one is on its way back, and we could not keep our promise.
- **The returned item** goes back into stock only when the shop has it and says that it can be sold again. A damaged shirt must not be sold to the next customer.
- When a replacement is cancelled or rejected, the reserved piece is free again.

</details>

### Q9. The time for returns is seven days. Seven days from when, and until when?

<details><summary>Answer</summary>

It ends with the seventh day after the delivery, at midnight in India. So a customer sees a day, "until 8 January", and not a time that depends on when the courier came. The server decides it. The website only shows it, so changing the clock of a computer does not help.

</details>

### Q10. Why can a customer not cancel a return on the day of the pickup?

<details><summary>Answer</summary>

The courier may already have the parcel. If the return were cancelled then, the shop would have the item and no record of why. Until the day before, cancelling is free. The check is part of the database update itself, so it also holds when the shop changes the day at the same moment.

</details>

### Q11. The admin only marked the items as received. Who sent the refund?

<details><summary>Answer</summary>

The server, because the order was paid online. Receiving the items is the decision to refund, so nobody has to press a second button or open the Razorpay dashboard.

1. `receiveReturn` in `server/src/services/return.service.ts` sets the status to `RECEIVED` and `refund.checkAt` to now.
2. Every minute, `server/src/server.ts` calls `checkDueRefunds` in `server/src/services/refund.service.ts`. It finds returns whose `checkAt` has passed.
3. `sendRefund` in the same file asks Razorpay to send the amount back. Razorpay knows from the payment which card or UPI ID that is.
4. Razorpay answers `pending` or `processed`. When it is pending, we ask again after five minutes, or earlier when its webhook calls us. When it is processed, the return becomes `COMPLETED` and keeps Razorpay's refund id. When it has failed, the next check sends a new one, with a number such as `RT-10012-2`.

Why not directly in step 1? If Razorpay did not answer then, the admin would see an error although the items are there, and somebody would have to remember the refund. This way the plan is saved first, and the server tries until it has worked.

</details>

### Q12. How does the admin know what to do with a return?

<details><summary>Answer</summary>

The API sends the next step: approve, receive, refund, ship or deliver. The page shows only that step, with what to check before it. The rule is in one place, and the page cannot offer something that the API would refuse.

If a colleague or the customer was faster, the API answers 409, and the page loads the new status and explains it.

</details>
