# Interview prep 3: login and user

Try answering aloud before opening each answer.

### Q1. Explain your login flow.

<details><summary>Answer</summary>

After the password check, the server gives two tokens. The access token is a JWT that lasts 15 minutes and is sent with each request. The refresh token lasts 7 days, sits in a cookie, and is only used to get a new access token. So a stolen access token is useful only briefly, and customers do not have to log in every 15 minutes.

</details>

### Q2. Why not just use one JWT that lasts 7 days?

<details><summary>Answer</summary>

A JWT cannot be cancelled once issued, so a stolen one would work for the whole week, even after logout. Refresh tokens are stored in the database, so I can end a session by deleting its record.

**Follow-up: does logout stop the access token immediately?** No. It can work for up to 15 more minutes. Checking the session on every request would fix that, at the cost of one more database query each time.

</details>

### Q3. Why keep the refresh token in a cookie and not in localStorage?

<details><summary>Answer</summary>

Any script on the page can read localStorage, including one injected through an XSS bug. An `HttpOnly` cookie cannot be read by scripts. I also set `SameSite=Strict`, so other websites cannot make the browser send it, and `Secure` in production, so it only travels over HTTPS.

**Follow-up: does this make XSS harmless?** No. An injected script could still send requests as the user while the page is open. It just cannot steal the long-lived token.

**In the code:** `src/utils/refreshCookie.js`

</details>

### Q4. What is refresh token rotation?

<details><summary>Answer</summary>

Each refresh token works once and is replaced by a new one. If an old token comes back, two people may be holding copies, and I cannot tell which is the real customer. So I end the session and both must log in again.

**Follow-up: what if two browser tabs refresh at the same moment?** That looks like reuse but is normal. For 10 seconds after a rotation, the previous token gives the same new token again. After that, it ends the session.

**Follow-up: why the same token, and not another new one?** With two different tokens, the browser keeps whichever arrives last, and the server may know only the other one. So the next token is not random. It is an HMAC of the previous token with the server's secret. Asking twice gives the same answer, and nobody can calculate it without the secret. An operation that can be repeated safely like this is called idempotent.

**Follow-up: what is that needed for, besides two tabs?** A page can close, or the connection can drop, after the server has swapped the token but before the browser receives it. The browser then holds only the old token. My first version answered "try again" and later ended the login, so a quick reload on a slow connection could log a customer out.

**Follow-up: what does it cost?** Someone who steals an old token can also use it in those 10 seconds. That is a small risk, because the stolen copy is still noticed as soon as an older token comes back later. Being logged out on a weak mobile connection happens far more often.

**In the code:** `rotateSession` in `src/services/session.service.js`

</details>

### Q5. Two refresh requests arrive together. How do you make sure only one wins?

<details><summary>Answer</summary>

I use one `findOneAndUpdate` that matches the current token hash and replaces it. MongoDB updates a single document atomically, so the second request no longer finds a match. Reading first and saving afterwards would let both succeed.

</details>

### Q6. You store passwords with bcrypt but refresh tokens with SHA-256. Why the difference?

<details><summary>Answer</summary>

People choose guessable passwords, so the hash must be slow to make guessing expensive. A refresh token is 32 random bytes, which nobody can guess, so a fast hash is enough. In both cases, a leaked database does not hand over usable credentials.

</details>

### Q7. The password length rule existed but never worked. Why?

<details><summary>Answer</summary>

The rule was on the database model, but the password was hashed before it reached the model. A bcrypt hash is always 60 characters, so even a one-letter password passed. I moved the check to the request, before hashing.

**Follow-up: why is there also a maximum?** bcrypt ignores everything after 72 bytes, so I refuse longer passwords instead of silently cutting them.

</details>

### Q8. What is NoSQL injection, and how did you stop it?

<details><summary>Answer</summary>

The login passed the email from the request straight into a MongoDB query. Sending `{"$ne": null}` instead of text turned it into "any email that is not null". Now a schema requires the email to be text in email format, so the request is rejected before it reaches the database.

**In the code:** `src/validation/user.schema.js`

</details>

### Q9. How do you stop someone signing up as an admin?

<details><summary>Answer</summary>

This attack is called mass assignment: the client adds `"role": "ADMIN"` to the request and the server saves everything it receives. My signup schema keeps only the expected fields, and profile updates reject unknown fields. Responses work the same way, using a fixed list of fields.

</details>

### Q10. You check whether the email exists before creating the user. Is that enough?

<details><summary>Answer</summary>

No. Two requests can both check, both find nothing, and both create the account. The real protection is the unique index in the database; the earlier check only gives a friendly answer sooner. My test sends three signups at once and expects one success and two 409 responses. It also caught a bug: the duplicate error was first reported as a 500.

</details>

### Q11. Why does signup use a transaction?

<details><summary>Answer</summary>

Signup creates a user and a cart. If the cart failed, the account would exist but could never shop, and signing up again would say the email is taken. The transaction saves both or neither.

</details>

### Q12. What happens when a customer changes their password?

<details><summary>Answer</summary>

They must enter the current password, so an unlocked phone is not enough to take over the account. Then every session is deleted, and access tokens from before the change are rejected. Every token and session contains the time of the last password change, and it must be the same as in the account. The current device gets a new session, so the customer stays logged in there.

**Follow-up: why not compare with the time when the token was issued?** I did that first. A login that checked the old password just before the change could create its session just after it, and that one looked new. Now the login carries the version of the password that it really checked.

</details>

### Q13. Can response time reveal which emails are registered?

<details><summary>Answer</summary>

Yes. bcrypt is slow on purpose, so skipping it for an unknown email makes that answer noticeably faster. I compare against a dummy hash in that case, so both take about the same time.

**Follow-up: is registration fully hidden now?** No. Signup still says when an email is already registered. Hiding that needs email verification, which is on the add-on list.

</details>
