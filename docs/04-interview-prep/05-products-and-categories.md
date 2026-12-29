# Interview prep 5: products and categories

Try answering aloud before opening each answer.

### Q1. How did you design categories?

<details><summary>Answer</summary>

There are three levels, such as Men, Clothing, Kurtas. Each category stores its parent and its full path, such as `men/clothing/kurtas`. The path is unique and matches the page address on the website.

**Follow-up: why is the name alone not enough?** "Watches" exists under both Men and Women. The old code searched by name and took the first match, so one group's watches could never be shown.

**In the code:** `src/services/category.service.js`

</details>

### Q2. How do you show everything under "Men", including subcategories?

<details><summary>Answer</summary>

I find the category with that path plus every path that starts with `men/`, then fetch products in any of them. The slash matters: without it, `men` would also match a category such as `mens-care`.

This is called the materialized path pattern. It needs one query for a whole branch, where parent links alone need one query per level. The cost is that moving a category means updating the paths below it.

</details>

### Q3. Why does the server calculate the discount percentage?

<details><summary>Answer</summary>

It depends on two other values, so storing it separately lets them disagree: a product could claim 80% off when the prices say 40%. The server works it out from the prices whenever a product is saved. Total stock is calculated from the sizes in the same way.

**Follow-up: why store it at all?** So the database can filter and sort by it. I round down, so the site never claims a bigger discount than the real one.

</details>

### Q4. Why does your sorting include `_id`?

<details><summary>Answer</summary>

Many products can have the same price, and MongoDB does not promise a fixed order between equal values. A product could then appear on two pages or on none. Adding the unique `_id` as the last sort key makes the order always the same.

</details>

### Q5. How does your search work, and when would you replace it?

<details><summary>Answer</summary>

I split the text into words. Each word must match the start of a word in the title, brand, colour or category, so "green kurtas" finds a green kurta. It uses regular expressions, which read many documents, and that is fine for a small shop.

For a large catalogue I would use a search engine such as Atlas Search or Elasticsearch. They use an index built for text, rank results by relevance and forgive spelling mistakes.

</details>

### Q6. What can go wrong when user text goes into a regular expression?

<details><summary>Answer</summary>

Special characters change its meaning: `(` caused a 500 error, and `.*` would match everything. A crafted pattern can also take extremely long to run, which is called ReDoS. I escape special characters in the colour filter, and search keeps only letters and digits.

</details>

### Q7. What are the limits of page-number pagination?

<details><summary>Answer</summary>

`skip` still walks through every skipped document, so page 5000 is slow. Items can also shift between pages when new products are added. For endless scrolling I would use cursor pagination, which asks for items after the last one seen. Page numbers suit a shop, where customers want to jump to a page and see the total.

I also cap the page size at 100, so one request cannot fetch the whole catalogue.

</details>

### Q8. Why do you hide deleted products instead of removing them?

<details><summary>Answer</summary>

Old orders refer to them. Removing the product would leave orders with missing details. I set `deletedAt`, which is called a soft delete, and every customer query ignores those products.

**Follow-up: what is the risk?** Forgetting the condition in one query. I load single products through one shared function, and a test checks the list, the details page and the cart.

</details>

### Q9. An admin uploads 40 products and number 25 is invalid. What happens?

<details><summary>Answer</summary>

Nothing is saved, and the response says which product and which field is wrong. The whole list is checked first, and the products are then saved in one transaction. Saving the first 24 would leave the admin guessing, and uploading again would create duplicates.

</details>

### Q10. Two admins add products to the same new category at once. Could it be created twice?

<details><summary>Answer</summary>

No. I use an upsert, which finds or creates in one operation, together with a unique index on the path. If two requests try to create it together, the index lets only one succeed, and the other uses the existing category. A test sends four at once and expects one category.

</details>
