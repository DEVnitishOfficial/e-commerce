# Interview prep 21: going live

Try answering aloud before opening each answer. The steps themselves are in [going live](../01-setup/going-live.md).

### Q1. What is a Content Security Policy, and what does ours allow?

<details><summary>Answer</summary>

It is a header that tells the browser what a page may load and where it may send data. If an attacker gets a script into a page, it cannot load more code, and its `fetch` calls to the attacker's server are refused.

Ours allows code from the shop and Razorpay, and requests to our API and Razorpay. Photos may come from any `https` address, because the shop can enter any photo link. No other website can show the shop inside a frame.

**Follow-up: why does it say `'unsafe-inline'` for scripts?** Next.js writes small scripts into each page. The strict way is a new random code (a nonce) for every visit, but then no page can be made in advance, and every visit gets slower. We chose speed, because React already escapes all text. The other rules still make an attack much harder.

**Follow-up: so is stolen data impossible?** No. Photos may come from anywhere, so a script could put data into the address of a picture. To close that gap, the shop would have to keep all photos on one address. The policy is a second wall. The first one is never letting a script in.

</details>

### Q2. A library broke that rule without any visible error. How did you notice?

<details><summary>Answer</summary>

Lighthouse listed a policy problem on the product page. Zod, which checks forms, tries whether it may create code while running, because that is faster. The browser blocked the try, and Zod went on without it. Nothing was broken, but every visit reported a violation, and real ones would be hard to see among them. We switched that feature off (`jitless`).

Our first fix wrapped Zod in our own file and exported it again. The script grew from 47 KB to 107 KB, because the bundler could no longer tell which parts were unused. We measured again after the fix, so we saw it. Now a small file only changes the setting, and the forms import Zod directly.

</details>

### Q3. The API limits requests per address. Why is that a problem on the internet?

<details><summary>Answer</summary>

Twice, in opposite directions:

- **Proxies.** The hosting company puts a proxy in front of the API, so all requests seem to come from one address. `TRUST_PROXY` says how many proxies there are, and Express then reads the real address from the header they add. If we trusted every header, an attacker could invent a new address for each password guess.
- **Our own website.** Its server asks the API for all visitors, from one address. It sends a secret key and gets a much higher limit. The key has no `NEXT_PUBLIC_` in its name, so it never reaches a browser.

</details>

### Q4. How do you learn that the shop is broken for a customer?

<details><summary>Answer</summary>

Errors on the server were already logged, but an error in the customer's browser was invisible to us. Now the browser sends its message, the place in the code and the page to the API, which logs it.

Anybody can call that route, so it is careful:

- At most 30 reports per address in 15 minutes, with short texts
- One line of JSON, so nobody can fake another log entry with a line break
- The part of the address after `?` is removed, because it can contain what the customer searched for

The browser sends at most five different errors per visit, and none from browser extensions.

**Follow-up: why not Sentry?** It groups errors and sends emails, and we can add it later. It is one more company that receives data about customers, and one more account.

</details>

### Q5. What should a health check test?

<details><summary>Answer</summary>

What the program needs to do its work. Ours asks the database for a sign of life and waits at most 2 seconds. If it only answered "OK", the hosting company would keep sending customers to a server that cannot load a single product.

It does not test Razorpay. If Razorpay is down, customers can still browse and pay in cash, so restarting our server would only make things worse. It has no request limit, because an error there would look like a broken server.

</details>

### Q6. You have more than 200 API tests. Why also tests in a browser?

<details><summary>Answer</summary>

They find what breaks between the parts: a wrong address, a cookie the browser refuses, a button that is covered, a security policy that blocks our own code. They are slow, so there are few: two journeys that earn the money, and a check of the public pages for accessibility, sideways scrolling and script errors.

They run with their own database, ports and build folder, so they never touch what a developer is working on.

**Follow-up: what makes such tests unreliable?** Waiting for a fixed time, and depending on old data. Ours wait for what the customer would see, such as "Thank you", and start with fresh products. The old data problem still caught us once: the sitemap showed the products of the previous run, because Next.js keeps answers from the API in its build folder.

</details>

### Q7. How did you make the pages faster?

<details><summary>Answer</summary>

We measured first, and then changed three things:

- The font had a second file of 85 KB, loaded only for the ₹ sign. We cut that sign out into its own file of 2 KB.
- The main photo now has a high priority, so the browser does not load it together with everything else.
- The script for forms lost the 60 KB from question 2.

The main photo of the product page came 0.7 seconds sooner in the same test. We narrowly miss our target of 2.5 seconds, and say so in the plan. The test imitates a slow phone on a slow computer, so the next measurement belongs on the real hosting.

</details>

### Q8. Why must the website and the API share a domain?

<details><summary>Answer</summary>

The cookie that keeps a customer logged in is `SameSite=Strict`: the browser sends it only when the website and the API belong to the same main domain. This stops other websites from acting in the customer's name. `www.example.com` and `api.example.com` are the same site. Two free addresses from two hosting companies are not, and then the cookie is never sent.

Locally it works because the port does not count: `localhost:3001` and `localhost:5000` are the same site.

</details>
