# Interview prep 1: getting the project running

Try answering aloud before opening each answer.

### Q1. You cloned an unfamiliar project. What did you check before running it?

<details><summary>Answer</summary>

I read the config and startup code first, to see what the app would connect to. The database URL was hardcoded to a remote Atlas cluster, so simply starting the server would have connected to a shared database. I moved the URL to an environment variable and ran MongoDB locally in Docker.

**Follow-up: why Docker?** Everyone gets the same database version with one command, and test data stays off shared systems.

</details>

### Q2. A password was committed to git. Is deleting it in a new commit enough?

<details><summary>Answer</summary>

No. Git keeps every old version, so anyone with the repo can still find it. The real fix is to rotate the credential so the leaked one stops working. After that, load it from an environment variable, ignore `.env`, and add secret scanning. Rewriting the history is optional cleanup, because others may already have copies.

</details>

### Q3. Why does the server exit when `MONGO_URI` is missing?

<details><summary>Answer</summary>

It should fail fast. A clear message at startup is easier to diagnose than a confusing error later. It also avoids falling back to the wrong database without anyone noticing.

</details>

### Q4. The server crashed on Node 26 although our code had not changed. Why?

<details><summary>Answer</summary>

`jsonwebtoken` 9.0.2 depends indirectly on `buffer-equal-constant-time`, which uses `SlowBuffer`. Newer Node versions removed `SlowBuffer`, so the package crashed on import. I followed the stack trace, used `npm ls` to find which package pulled it in, tested 9.0.3 separately, and then upgraded.

**Follow-up: why not just downgrade Node?** That works for a while, but the patch upgrade was smaller and keeps the project on a current runtime.

</details>

### Q5. What is the difference between `npm ci` and `npm install`?

<details><summary>Answer</summary>

`npm ci` installs exactly what the lockfile says and fails if it disagrees with `package.json`. `npm install` may update the lockfile. I use `npm ci` for a fresh clone and in CI, because the result is repeatable.

</details>

### Q6. The production build passed, but the dev app showed "Module not found". How?

<details><summary>Answer</summary>

Two imports said `homeSectionCard`, but the file is `HomeSectionCard.jsx`. Windows ignores letter case, so the build found the file. The Create React App dev server checks case and reported an error. On Linux, which most CI and hosting uses, the build would fail too.

</details>

### Q7. How did you confirm that the app was really running?

<details><summary>Answer</summary>

I did not rely on a 200 response. Port 3000 returned 200, but another project was answering. I checked which process owned the port, moved this client to 3001, and opened real pages to confirm that they showed products from the database.

</details>
