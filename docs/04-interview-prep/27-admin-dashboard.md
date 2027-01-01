# Interview prep 27: Admin dashboard

Try answering aloud before opening each answer.

### Q1. How did you decide what belongs on a dashboard?

<details><summary>Answer</summary>

By what the owner does after looking at it. First comes work: orders to confirm and send, returns to handle, products to restock. Each number is a link to exactly that list. Then comes how the shop is doing: sales, orders, the average order, and refunds.

A number that nobody would act on was left out.

</details>

### Q2. What exactly is "sales" here? Why does it matter to write it down?

<details><summary>Answer</summary>

The total of the orders placed in this time, after discounts and coupons, without unpaid and cancelled ones. The page says so under the chart.

Two people can mean different things by the same word: money received, orders placed, or orders delivered. With cash on delivery these are days apart. If the meaning is not written down, somebody will compare the number with the bank account and think that the page is wrong.

</details>

### Q3. It is 10 in the morning. How do you compare this week with the last one fairly?

<details><summary>Answer</summary>

The last 7 days include today, which has only 10 hours so far. Comparing them with 7 whole days would make the shop look bad every morning and fine every evening.

So the time before is the same piece of time moved back by 7 days. It also ends at 10 in the morning.

</details>

### Q4. What can go wrong when orders are grouped by day?

<details><summary>Answer</summary>

- **The time zone.** The database keeps UTC. An order at 2 at night in India would count for the day before. MongoDB gets the time zone `Asia/Kolkata` for the grouping, and a test puts one order on each side of midnight.
- **Days without orders.** The database gives no row for them. Without filling them in, the chart would put Monday beside Thursday as if nothing was missing.

</details>

### Q5. Why does the database add everything up, and not your code?

<details><summary>Answer</summary>

Otherwise every order of three months would travel to the server only to become 91 numbers. The aggregation reads the orders with the index on `createdAt` and sends back one row for each day.

Only 7, 30 and 91 days are allowed, so nobody can make the database read ten years with one request.

</details>

### Q6. Would you save the daily numbers in their own collection?

<details><summary>Answer</summary>

Not yet. They would be faster to read, but they must be corrected whenever an order of a past day is cancelled, and a mistake there is hard to notice. Reading the orders is always right.

With many thousands of orders each day it would pay off, for finished days only.

</details>

### Q7. "Running low" can have a hundred products. Which five do you show?

<details><summary>Answer</summary>

The ones that sold most in the chosen time. A sold-out size of a bestseller costs money today. A sold-out size of something nobody buys can wait. Sorting by the number of pieces left would mix both.

</details>

### Q8. Why bars, and why without a chart library?

<details><summary>Answer</summary>

Each day is its own amount, and many days of a small shop are zero. A line would draw a slope between two days where nothing was sold.

It is one kind of chart with one measure. A few elements with a height in percent do it, in our own colours, and the page does not load a large library. With several kinds of charts I would decide differently.

</details>

### Q9. How does somebody read the chart who cannot see it or use a mouse?

<details><summary>Answer</summary>

The chart takes one stop of the Tab key, not thirty. The arrow keys move from bar to bar, and a screen reader hears the day, the amount and the orders. Below it, the same numbers are a normal table.

"12% less" is written beside the red arrow, because colour alone says nothing to some people.

</details>

### Q10. Why is there sometimes "₹0 before" and no percentage?

<details><summary>Answer</summary>

A percentage needs something to compare with. From 0 to 4,000 rupees is not "100% more", and dividing by zero gives no number at all. So we show what there was.

</details>
