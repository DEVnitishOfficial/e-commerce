# Interview prep 13: account and login in the browser

Try answering aloud before opening each answer.

### Q1. Where does the website keep the login, and why not in localStorage?

<details><summary>Answer</summary>

There are two tokens. The access token lasts 15 minutes and lives only in a variable in memory. The refresh token is in an `httpOnly` cookie, which scripts cannot read at all. Any script on the page can read localStorage, so one bad script could steal a token kept there and use it somewhere else.

This does not make a bad script harmless. It can call `/auth/refresh`, send the new access token elsewhere, and that token works until its 15 minutes are over, even after the page is closed. What it cannot do is read the refresh token and keep the login for weeks. So the real protection is still to keep bad scripts off the page, and the short lifetime limits the damage.

</details>

### Q2. A reload clears the memory. How does the customer stay logged in?

<details><summary>Answer</summary>

The browser still has the cookie. The page calls `POST /auth/refresh`, gets a new access token and then loads the profile.

For visitors that request would always fail. So localStorage has one small note, `signed-in`, which says only that this browser has a login. It is not a secret and gives no access. Without it, the website sends no login request.

</details>

### Q3. Five requests find an expired token at the same moment. What happens?

<details><summary>Answer</summary>

One refresh is sent and all five wait for the same promise. This matters because each refresh token works only once. Five refreshes would send the same token five times, and four would be refused.

</details>

### Q4. And if two tabs do it at the same time? They do not share memory.

<details><summary>Answer</summary>

The browser has a lock for this, `navigator.locks`, which works across tabs of the same website. The second tab waits, and by then the browser has the new cookie. For browsers without it, the API helps: a token that was used a moment ago gives the same new token again, so both tabs get the same answer.

</details>

### Q5. When do you log the customer out, and when not?

<details><summary>Answer</summary>

Only when the API clearly says no, with 401 on the refresh. A lost connection, a 500 or "too many requests" says nothing about the login, so the page shows "Check your connection" with a button to try again. Logging people out in a train tunnel is a common and annoying mistake.

It also works the other way. If logging out fails, we say "You are still logged in", because the cookie is still valid. Pretending would be dangerous on a shared computer.

</details>

### Q6. What is an open redirect, and how do you prevent it?

<details><summary>Answer</summary>

After login we return to the page in `?next=`. Anyone can write a link such as `/login?next=//evil.com`. The customer sees our real login page, logs in, and lands on a copy of the shop that asks for a card number.

`safeNextPage` lets the browser's own `URL` parser read the value and accepts it only when it stays on our website. Checking only that it starts with `/` is not enough, because browsers read `//evil.com` and `/\evil.com` as other websites. The unit tests include these tricks.

</details>

### Q7. The account page sends visitors away in the browser. Is that secure?

<details><summary>Answer</summary>

No, and it does not have to be. It is only for convenience. The page itself holds no private data. The data comes from the API, which checks the token on every request.

</details>

### Q8. The same rules are in the browser and in the API. Is that not duplication?

<details><summary>Answer</summary>

They have different jobs. The browser's check gives a quick message beside the field. The API's check protects the data, because anyone can call it without our website. When they disagree, the API wins, and its message is also shown beside the right field. In the TypeScript step the rules can become one shared package.

</details>

### Q9. Why does a wrong login not say whether the email or the password was wrong?

<details><summary>Answer</summary>

"This email does not exist" would let anyone test which people have an account. Signing up does say that an email is taken, because the customer cannot continue otherwise. Without email verification that cannot be hidden, so the API limits how often it can be tried.

</details>

### Q10. Why TanStack Query and not Redux or `useEffect`?

<details><summary>Answer</summary>

The customer's data belongs to the server, and the browser has a copy. The hard parts are loading, errors, trying again, and keeping every place that shows the copy the same. TanStack Query does exactly that. When the profile is saved, the name in the header changes too, with no code that connects them.

</details>

### Q11. Two customers use the same computer. What do you clean up?

<details><summary>Answer</summary>

Logging out removes all of the customer's data from memory, and the other open tabs follow through the `storage` event. Next.js also keeps recently visited pages in memory, so the forms are emptied when the customer leaves them. We test that the Back button shows nothing private after logging out.

</details>

### Q12. Tell me about a bug that only the browser test found.

<details><summary>Answer</summary>

Saving the profile worked, but "Your changes are saved" never appeared. The message depended on the form library's own success flag, which we could not rely on after resetting the form with the saved values. Types, lint and unit tests were all fine. Now the form keeps its own simple `saved` value. The lesson: test what the customer sees, not only what the server stored.

</details>

### Q13. Why is the account panel in the header not a `menu` for screen readers?

<details><summary>Answer</summary>

The `menu` role is for commands, as in a desktop program, and it may contain only menu items. Ours also shows the customer's name and possibly an error. The automatic accessibility check reported it. It is now a panel with normal links and a button, which screen readers read completely.

</details>

### Q14. How can a customer remove their phone number?

<details><summary>Answer</summary>

In a `PATCH` request, a missing field means "do not change it", so leaving the number out cannot remove it. We send `null`, which means "remove it". An empty text would be a third meaning, and the API refuses it.

</details>

### Q15. A customer logs out while a profile request is still on its way. What can go wrong?

<details><summary>Answer</summary>

The late answer can put the customer's name and email back on the screen, for the next person at that computer. Worse, a refused save can be tried again after someone else has logged in, and then changes the wrong account.

We count logins. Every request remembers the count it started with. If the count is different when the answer arrives, the answer is dropped and nothing is sent again. The profile query is also cancelled before its data is cleared.

</details>

### Q16. Why must login, refresh, password change and logout wait for each other?

<details><summary>Answer</summary>

Each of them changes the same cookie, and the browser keeps the one that arrives last, not the one that was asked for last. If a slow refresh ends after a password change, the browser keeps the old cookie, which the server has already ended. The customer is logged out a few minutes later for no visible reason. So these requests take turns, with the same lock across all tabs.

Counting logins cannot solve this one, because JavaScript never sees the cookie. Only the order of the requests helps.

</details>

### Q17. The same profile form is open on two devices. How do you avoid undoing the other device's change?

<details><summary>Answer</summary>

When newer data arrives, the form updates every field the customer has not touched and keeps what they are typing. Without that, a phone number removed on one device would come back when the other device saves only a new first name. While a save is running the fields are read-only, so nothing typed in that moment gets lost.

One gap stays: between two loads the form can still be out of date. Sending only the changed fields, or a version number the API compares, would close it.

</details>
