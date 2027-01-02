# Emails

The shop writes to customers about their orders, returns and account. The full list is in step 30 of the [execution plan](../03-roadmap/execution-plan.md).

On your computer nothing is needed. Without an email service, each email is saved in `server/emails` as an `.html` file to look at and a `.txt` file.

## Send real emails

Any email service with SMTP works. Two that have a free plan:

| | Brevo | Resend |
| --- | --- | --- |
| Free emails (checked January 2027) | 300 a day | 100 a day, 3,000 a month |
| `SMTP_HOST` | `smtp-relay.brevo.com` | `smtp.resend.com` |
| `SMTP_PORT` | `587` or `2525` | `587` or `2587` |
| `SMTP_USER` | The SMTP login from the dashboard | `resend` |
| `SMTP_PASSWORD` | The SMTP key | The API key |

1. Create an account there, and an SMTP key.
2. Add your domain and put the DNS records that they show you (SPF and DKIM) where you bought the domain. Without them, emails land in the spam folder or are refused.
3. Fill in `SMTP_HOST`, `SMTP_PORT`, `SMTP_USER`, `SMTP_PASSWORD` and `EMAIL_FROM` in `server/.env`. `EMAIL_FROM` is the address customers see, such as `orders@example.com`. It must belong to your domain.
4. Set `SHOP_EMAIL` to a mailbox that somebody reads. Answers of customers go there.
5. Restart the API, sign up with your own address, and look at the email.

Never write the key into a file that git knows.

## On a server

- A live server does not start without these settings, because nobody would notice missing emails.
- Many hosting companies block some ports for email. Render's free plan blocks 25, 465 and 587. Use 2525 or 2587 there. Port 25 is blocked almost everywhere.
- The links in the emails lead to the first address in `CLIENT_URLS`. When it is wrong, every link is wrong.

## When an email does not arrive

1. Look in the spam folder.
2. Look in the API's log for "could not be sent". It says what the email service answered. The shop tries again after 1, 2, 4 minutes and so on.
3. Look in the dashboard of the email service. It shows what it delivered and what was refused.
4. Look in the `emails` collection of the database. `sentAt` means that the email service took it. `failedAt` means that we gave up. `sendAt` is the time of the next try.

Entries are deleted after 30 days, and after one day for a new password.
