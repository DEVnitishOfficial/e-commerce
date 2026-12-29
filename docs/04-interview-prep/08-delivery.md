# Interview prep 8: delivery and admin orders

Try answering aloud before opening each answer.

### Q1. Walk me through the life of an order after it is placed.

<details><summary>Answer</summary>

An admin confirms it, then ships it with a courier and tracking number, marks it out for delivery, and finally delivered. Each step is allowed only from the one before it, so an order cannot skip a step or go back. Every change is saved in a history with its time, which the customer sees as a tracking timeline.

</details>

### Q2. Why separate routes such as `/ship` and `/deliver`, and not one route that sets any status?

<details><summary>Answer</summary>

Each step has its own rules. Shipping needs tracking details, delivery records the payment, and cancelling returns stock. With one general route, all of that becomes a chain of conditions, and it is easy to set a status without its side effects. Separate actions also make the API easier to read.

</details>

### Q3. An admin ships an order at the same moment the customer cancels it. What happens?

<details><summary>Answer</summary>

Only one succeeds. Both updates include the allowed current status in their condition, and MongoDB applies them one after the other. The second no longer finds a matching order and gets a 409 that names the current status. A test sends both together and checks that the final status and the stock agree with whichever one won.

</details>

### Q4. When is a cash on delivery order paid?

<details><summary>Answer</summary>

When it is delivered, because the courier collects the cash at the door. The delivered status, the delivery time and the payment status change in one update, so an order can never be delivered but unpaid.

**Follow-up: is that fully accurate?** It is a simplification. In a real shop, the courier collects the cash and transfers it days later. A larger shop would track that transfer separately.

</details>

### Q5. The customer refuses the parcel. How do you handle it?

<details><summary>Answer</summary>

This is common with cash on delivery. If orders could only move forward, this one would stay "out for delivery" forever and its stock would be lost. So the shop can cancel a shipped order, with a reason. That returns the items to stock, so the admin should do it only once the parcel is back.

Customers cannot cancel at that stage, because the parcel is already on its way.

</details>

### Q6. An admin filters orders for 10 March. Which orders should appear?

<details><summary>Answer</summary>

Orders placed on 10 March in the shop's time zone. The database stores times in UTC, and India is 5 hours 30 minutes ahead, so an order placed at 1:30 am on 10 March is stored as 9 March. I convert the start and end of the Indian day to UTC before searching.

**Follow-up: why search "before the next midnight" and not "until 23:59:59"?** The second misses orders in the last second of the day.

</details>

### Q7. You store the expected delivery day as text. Why not as a date?

<details><summary>Answer</summary>

It is a calendar day, not a moment in time. A date object always includes a time and a time zone, so "5 January" could show as 4 January to someone in another country. Text such as `2027-01-05` stays the same everywhere, and it still sorts correctly. The time an order was delivered is a real moment, so that is stored as a date.

</details>

### Q8. How do you know which admin changed an order?

<details><summary>Answer</summary>

Every entry in the history stores the id of the user who made the change. This is a small audit trail, useful when something goes wrong. Customers see the status and time but not the admin's id, because they do not need internal details.

</details>

### Q9. Customers and admins read the same order. How do you control what each one sees?

<details><summary>Answer</summary>

There are two output functions. The customer version lists exactly the fields a customer may see. The admin version adds the customer's contact details and the next possible step. Both name their fields explicitly, so a new internal field stays hidden until someone decides to show it.

**In the code:** `toPublicOrder` and `toAdminOrder` in `src/services/orderService.js`

</details>
