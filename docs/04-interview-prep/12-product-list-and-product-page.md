# Interview prep 12: product list and product page

Try answering aloud before opening each answer.

### Q1. Why do you keep the filters in the page's address and not in React state?

<details><summary>Answer</summary>

Then a filtered list can be shared, bookmarked and reloaded, and the Back button takes away the last filter. The server can also read the address and send the finished list, so the page does not start empty. State in the browser would lose all of that.

</details>

### Q2. Anyone can edit an address. What happens with `?page=-1&sort=random`?

<details><summary>Answer</summary>

One function reads the address and ignores every value that is not allowed. The customer sees the normal list instead of an error. The API checks again and answers 400, because the website is not the only program that can call it.

</details>

### Q3. How do you show how many products each filter option has?

<details><summary>Answer</summary>

`GET /api/products/filters` takes the same filters as the list and counts with MongoDB aggregation. The important rule is that each filter ignores its own value. Someone who chose "Red" must still see how many blue products there are, otherwise they could never add a second colour. A test opens the list for every option and checks that it has exactly the promised number of products.

</details>

### Q4. The list and the counts use the same filters. How do you keep them from drifting apart?

<details><summary>Answer</summary>

One function, `buildFilter`, turns the customer's choices into the database filter. The list and the counts both call it. If the rules were written twice, one of them would be forgotten sooner or later.

</details>

### Q5. A checkbox should react at once, but the new list takes time. What do you do?

<details><summary>Answer</summary>

I use `useOptimistic` and `useTransition`. The checkbox changes immediately, the old list stays visible but dimmed, and the new list replaces it when it is ready. The page does not jump, and the keyboard focus stays on the checkbox.

</details>

### Q6. Why do filters work differently on phones?

<details><summary>Answer</summary>

On a wide screen, the filters and the list are visible together, so each change shows at once. On a phone, the filters cover the list. There the customer chooses several, presses "Show products", and the list changes once. That also saves requests on a slow connection. Both use the same fields component and differ only in what happens with a change.

</details>

### Q7. How do you stop filters from hurting search engine results?

<details><summary>Answer</summary>

A few filters can make thousands of addresses with nearly the same content. Each list names its plain category page as the main version (`canonical`), and filtered lists and searches are marked `noindex`. Every product page also has structured data with price and stock.

</details>

### Q8. Is there a security risk in structured data?

<details><summary>Answer</summary>

Yes. It is JSON inside a script tag, and React does not escape it there. A product title that contains `</script>` could close the tag and run its own code for every visitor. I replace every `<` with its JSON code, and a unit test checks it with such a title.

</details>

### Q9. Why does a missing product answer with status 200 and not 404?

<details><summary>Answer</summary>

The page sends its frame first and the product after it, so the status is already sent when we learn that the product is missing. Next.js adds `noindex` in that case, so search engines leave it out. An address that matches no page at all still gets a real 404. Waiting for the product first would give a correct status, but every product page would open later.

</details>

### Q10. What did testing find that you did not expect?

<details><summary>Answer</summary>

`?color=Red&color=red` counted as two colours, because duplicates were removed before the text was made lowercase. The accessibility check also found that product names skipped a heading level on list pages. Both are small, but a customer would have seen the first, and a screen reader user would have noticed the second.

</details>
