# Interview prep 9: reviews and ratings

Try answering aloud before opening each answer.

### Q1. How do you prevent fake reviews?

<details><summary>Answer</summary>

A customer can rate or review a product only if they have a delivered order that contains it. The server checks this in the database. Each customer also has only one rating and one review per product, so nobody can push the average up by repeating.

**Follow-up: does this stop all fakes?** No. A seller could still buy their own product. Larger shops also look for unusual patterns.

</details>

### Q2. How do you guarantee one rating per customer?

<details><summary>Answer</summary>

There is a unique index on customer and product together, and saving uses an upsert: it updates the existing record or creates one. Checking first and inserting afterwards would let two quick clicks create two records. Rating again replaces the old value, because people change their minds.

</details>

### Q3. A product list shows 20 products with star ratings. How do you avoid 20 extra queries?

<details><summary>Answer</summary>

Each product stores the sum of its ratings and how many there are, and the average is worked out from those. The list needs no extra query. This is called denormalization: storing a calculated value to make reading faster. It suits this case because products are read far more often than they are rated.

</details>

### Q4. Why store the sum and count, and not the average?

<details><summary>Answer</summary>

A sum and count can be changed with a simple addition, which MongoDB does atomically. If a rating changes from 1 to 5, I add 4 to the sum and leave the count. Updating an average means reading, calculating and writing back, so two ratings at once could overwrite each other. Repeated rounding would also make it drift.

</details>

### Q5. How do you keep the stored totals correct?

<details><summary>Answer</summary>

The rating and the product's totals are saved in one transaction, so one cannot change without the other. A test sends seven ratings at once from five customers and checks the exact sum and count.

**Follow-up: what if they still go wrong, for example after a manual database change?** They can be rebuilt from the individual ratings, which remain the source of truth. The product's rating summary is already counted from them.

</details>

### Q6. Creating a rating used GET, and reading used PUT. Why does that matter?

<details><summary>Answer</summary>

GET must not change data. Browsers, caches and search engines assume it is safe, so they may repeat it, load it early or store the answer. Another website could also trigger it with a simple image link. Now POST saves and GET reads.

</details>

### Q7. A customer writes `<script>` in a review. Is that dangerous?

<details><summary>Answer</summary>

It would be, if the website showed it as HTML. That is stored XSS: the script would run for every visitor. React shows text as plain text by default, so it is safe unless someone uses `dangerouslySetInnerHTML`.

**Follow-up: why not remove the tags when saving?** The right protection depends on where the text is shown. Changing it on the way in can damage honest text, such as "size < M", and gives false confidence. The rule is: validate input, escape output.

</details>

### Q8. What does the public see about a reviewer?

<details><summary>Answer</summary>

The first name and one initial, such as "Asha R.". The old code sent the reviewer's whole user record, including email and role. A public response should contain only what the page needs.

</details>

### Q9. Why does deleting a review keep the rating?

<details><summary>Answer</summary>

An admin can remove abusive text, and a customer can take back their words. If that also removed the rating, a shop could raise its average by deleting critical reviews. Keeping the rating keeps the average honest.

</details>
