# Interview prep 30: Emails and password reset

Try answering aloud before opening each answer.

### Q1. A customer places an order and the email service is down. What happens?

<details><summary>Answer</summary>

The order works as always. Inside the order's database transaction I only save a small note: "send the email about this order". A job looks for such notes every three seconds and sends them. If that fails, it tries again after one, two, four minutes and so on, up to once an hour, for two days.

This is called the **outbox pattern**. It avoids two mistakes. If I sent the email inside the request, a slow email service would make the checkout slow. If I sent it after saving, a crash between the two would lose the email.

</details>

### Q2. Why not send the email inside the transaction?

<details><summary>Answer</summary>

A transaction can be undone and can run twice after a conflict. An email cannot be called back. So a customer could get an email about an order that does not exist. The note in the database is undone together with the order.

</details>

### Q3. Can a customer get the same email twice?

<details><summary>Answer</summary>

Yes, in one rare case: the email service took it, and our server stopped before it could write that down. I cannot rule this out, because the two systems share no transaction. I chose "at least once", because a missing email is worse than a second one.

Every try has the same `Message-ID`. Many mail programs then show it once. Resend also understands a key in the header and drops the second one.

</details>

### Q4. Two copies of the API run. Do both send it?

<details><summary>Answer</summary>

No. Taking a note is one database operation that finds it and moves its time five minutes ahead. Only one server can win that. If that server stops, the time passes and the other one takes it. So no note stays locked forever.

</details>

### Q5. How does the link for a new password work?

<details><summary>Answer</summary>

It contains 32 random bytes. The database keeps only their SHA-256 hash, with the account, the purpose and an end time. When the link is used, I hash the secret again and look for it.

So a stolen copy of the database contains no working link. The link works once, for one hour. Using it makes all other links of this account useless, ends every login and sends an email "Your password was changed".

</details>

### Q6. You use bcrypt for passwords. Why SHA-256 here?

<details><summary>Answer</summary>

bcrypt is slow on purpose, because people choose passwords that can be guessed. Nobody can guess 32 random bytes, so a fast hash is enough. It also gives the same result every time, so the database can search for it.

</details>

### Q7. Why is the secret behind a # in the link?

<details><summary>Answer</summary>

Browsers never send that part to a server. So it is in no server log and in no `Referer` header. The page reads it there and sends it in the body of a request.

**Follow-up: does it stay in the address bar?** For a new password, until the password is saved. After that the link is useless anyway. The link that confirms an address stays, but it can do nothing else.

</details>

### Q8. What does the page say when the address has no account?

<details><summary>Answer</summary>

The same as for every other address: "If this address has an account, an email is on its way." Otherwise anyone could test who shops here.

The time must be the same too. The request never looks up the account. It saves the note, and the job looks it up later.

</details>

### Q9. How do you stop somebody from filling another person's mailbox?

<details><summary>Answer</summary>

With two limits, and they answer differently:

- At most three links for a new password go to one **email address** in an hour. After that, the page still gives the same answer, but no email is sent. The link that confirms an address has the same limit, but there the answer says so (429). Only the logged-in customer can ask for it, so nothing is given away.
- One **internet address** can ask 20 times in 15 minutes. After that it gets "Too many requests" (429).

**Follow-up: what if several requests come at the same moment?** My first version counted the sent emails and then saved a new one. Four requests at once all counted zero. Now each address has three places in the database with a unique id, and a request must take one. The database gives each place to only one of them.

**Follow-up: and somebody who signs up with a thousand invented addresses?** Each of them would get a confirmation email, until the email service sends nothing more that day. So one internet address causes only 20 of these emails a day. The number is a setting. Each copy of the API counts for itself and starts again after a restart, so with several copies it is more. Signing up still works after that, only without the email. Many internet addresses together could still do it. Against that, a captcha or a bigger plan helps.

**Follow-up: can an account with somebody else's address send them emails in other ways?** It could order and cancel all day, or change its password again and again. So an address that is not confirmed gets at most ten emails about orders and three warnings about the password in a day. Everything in the shop still works, and a confirmed address gets every email.

</details>

### Q10. Why does an email to an unconfirmed address not contain the name?

<details><summary>Answer</summary>

Anyone can sign up with the address of somebody else. If the first name is "You won, open evil.com", our shop would send that text to a stranger, with our good name as the sender. So texts that a customer typed go only to an address that was confirmed.

For the same reason all text is escaped before it goes into the HTML.

</details>

### Q11. Why can the confirmation link be used several times?

<details><summary>Answer</summary>

Some mail programs and virus scanners open every link before the person does. If the link worked once, the customer would see "This link does not work". Confirming twice does no harm, so it may be repeated. A new password is different. There, opening the page does nothing. Only pressing the button uses the link.

</details>

### Q12. Must a customer confirm the address before ordering?

<details><summary>Answer</summary>

No. Every extra step before paying loses customers, and with cash on delivery the address is not needed to be paid. The shop reminds them on the profile page.

</details>

### Q13. Why SMTP and not the API of one email company?

<details><summary>Answer</summary>

Every service offers SMTP. Changing the company is then a change of five settings and no code. An API gives more, such as news about emails that bounced. That can be added once it is needed.

</details>

### Q14. How do you test emails?

<details><summary>Answer</summary>

In three ways. Without an email service, emails become files. The server tests and the browser tests read them, and the browser test really follows the link. A small mail server inside a test checks the real way over SMTP. And I looked at the emails in a browser, wide and narrow.

</details>

### Q15. Why do so many emails land in the spam folder, and what can a shop do?

<details><summary>Answer</summary>

Anyone can write any sender into an email. So mail services check the domain: **SPF** lists which servers may send for it, **DKIM** signs each email, and **DMARC** says what to do when both fail. These are DNS records of the shop's own domain. Without them, good emails look like fake ones.

</details>
