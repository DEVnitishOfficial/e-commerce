# Interview prep 4: addresses

Try answering aloud before opening each answer.

### Q1. What is an IDOR vulnerability? Give an example from your project.

<details><summary>Answer</summary>

IDOR means Insecure Direct Object Reference: the server trusts an id from the client without checking who owns the record. In our project, placing an order accepted any address id, so a customer could use someone else's address. Now every address query includes both the address id and the logged-in user's id.

**In the code:** `findOwnAddress` in `src/services/address.service.js`

</details>

### Q2. Why put the owner in the query instead of checking it afterwards?

<details><summary>Answer</summary>

It is harder to forget. A separate check can be left out in one function, while a query with the owner in it simply finds nothing. All address reads for editing, deleting and ordering go through one function, so the rule lives in one place.

</details>

### Q3. A customer's first order always failed. What was the cause?

<details><summary>Answer</summary>

The user held a list of addresses, and each address held its user. The order code put the full user inside the address and the full address inside the user. That made a loop, which cannot be turned into JSON, so the request failed with a 500. By then the address was already saved.

I removed the list from the user. The address stores its owner's id, and that is enough to find all of a customer's addresses.

</details>

### Q4. When do you embed data in MongoDB, and when do you reference it?

<details><summary>Answer</summary>

I embed data that is always read with its parent, stays small and is not needed on its own. I reference data that is shared, grows without limit or is changed separately. Addresses could have gone either way, because each customer has only a few. I kept them as a separate collection because it already existed and each address is edited by its own id.

</details>

### Q5. How do you guarantee that a customer has only one default address?

<details><summary>Answer</summary>

I store the default address's id once, on the user. With an `isDefault` flag on every address, changing the default means updating two documents, and a mistake or two simultaneous requests could leave two defaults. A single field can hold only one value.

The API still returns `isDefault` on each address, but it is calculated.

</details>

### Q6. Why does deleting an address use a transaction?

<details><summary>Answer</summary>

Deleting the default takes two writes: remove the address and choose a new default. If the server stopped between them, the default would point to an address that no longer exists. The transaction makes both happen or neither.

</details>

### Q7. Why is the PIN code stored as text when it contains only digits?

<details><summary>Answer</summary>

It is a label, not a quantity: nobody adds two PIN codes together. As a number, leading zeros disappear, which matters for postcodes in many countries. The same applies to phone numbers.

</details>

### Q8. A customer edits an address after ordering. Should the old order change?

<details><summary>Answer</summary>

No. An order is a record of what was agreed at that time, so it should keep its own copy of the address. The same applies to product names and prices. In our project, orders still point to the address; copying it is part of the orders step.

</details>

### Q9. Why use PATCH for editing an address and not PUT?

<details><summary>Answer</summary>

PATCH changes only the fields that are sent. PUT means replacing the whole resource, so a missing field should be cleared. Customers usually correct one field, so PATCH fits.

**Follow-up: can PUT be risky?** Yes. If an admin opens a product form, three items sell, and the admin then saves the whole form, the old stock number comes back. With PATCH, only the changed field is sent. That is why product editing uses PATCH too.

</details>
