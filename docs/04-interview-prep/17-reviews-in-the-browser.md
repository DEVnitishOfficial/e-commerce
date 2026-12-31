# Interview prep 17: reviews in the browser

Try answering aloud before opening each answer. The rules behind ratings are in [part 9](09-reviews-and-ratings.md).

### Q1. How does the page know whether to show the review form?

<details><summary>Answer</summary>

It asks the API: `GET /api/reviews/mine/:productId` answers with `canReview` and what the customer wrote before. The page only uses this to show the right thing: "Log in to review it", "after it has been delivered to you", a form, or the customer's own review.

**Follow-up: is that secure?** The hidden form is a convenience, not a lock. The API checks for a delivered order again when saving.

</details>

### Q2. Stars and text had two API calls. Why did you add one that saves both?

<details><summary>Answer</summary>

With two calls, the first can work and the second fail. Then the stars are public while the page says "could not save". One `PUT` saves both in one transaction, so it is all or nothing.

It is a `PUT` because the customer has exactly one review per product, and sending the same one twice gives the same result. The text must always be sent, and `null` removes it, so it cannot disappear by accident.

</details>

### Q3. Product pages are cached for a minute. How does a customer see their own review at once?

<details><summary>Answer</summary>

Everything cached about one product has the same tag. After saving, the browser calls a small server action that marks this tag as out of date, and Next.js sends the fresh page back in the same answer. The average, the bars and the stars at the top all change without a reload, and the next visitor sees them too.

**Follow-up: anyone can call a server action. Is that a problem?** It takes only a product id, checks its form, and changes no data. The worst result is one extra request to the API.

</details>

### Q4. Why is the first page of reviews rendered on the server?

<details><summary>Answer</summary>

Visitors see it without waiting for scripts, and search engines find it in the page. The browser takes it over as the first page of its list, so it is not requested twice. "Show more" and the star filter load the rest from the browser.

</details>

### Q5. A new review arrives while someone presses "Show more". What happens?

<details><summary>Answer</summary>

The new one moves all others down by one, so the last review of page 1 comes again as the first of page 2. The list keeps each review once, by its id. Without this, the customer reads it twice and React complains about equal keys.

**Follow-up: how would you avoid it completely?** With a cursor: ask for "reviews older than this one" and not for "page 2". That is worth it for long, busy lists.

</details>

### Q6. How do five stars work without a mouse?

<details><summary>Answer</summary>

They are a radio group, because that is what they are: one choice of five. The arrow keys move, and each star has a name such as "4 stars, Good". A row of clickable icons would look the same but be silent for a screen reader. The chosen word also stands beside the stars, so colour is not the only sign.

</details>

### Q7. A link to `/products/1#reviews` did not scroll there. Why, and what did you do?

<details><summary>Answer</summary>

Next.js looks for the place when the page opens, but this page still showed its loading state, so the section did not exist yet. Now the section scrolls to itself when it appears after such a link.

Two details came out of testing:

- Next.js keeps earlier pages hidden in memory, so two products could both have a `#reviews`. Only the visible page keeps the id.
- With the hash still in the address, going back jumped to the reviews and not to where the customer was. So the hash is removed once it has done its work.

</details>

### Q8. After the very first review, the keyboard focus was lost. Why?

<details><summary>Answer</summary>

The empty section and the full one were two different layouts, so React removed the customer's part and created a new one. The focus and the message "Your review is saved" went with it. Now that part stays at the same place in the tree and only its surroundings change.

</details>

### Q9. A customer writes HTML in a review. What does the page show?

<details><summary>Answer</summary>

Exactly what they typed. React puts text on the page as text, so `<b>` is not run as HTML. The API also stores it unchanged, because changing text while saving damages it, for example "size < M". The browser test includes a review with a tag.

</details>

### Q10. What do you tell customers before they publish?

<details><summary>Answer</summary>

That everyone can read it, and with which name, such as "Asha R.". People should know what becomes public before they press the button. The API sends only this short name, so the full name is not hidden somewhere in the page's data.

</details>
