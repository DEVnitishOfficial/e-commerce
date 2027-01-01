# Interview prep 22: TypeScript in the backend

Try answering aloud before opening each answer.

### Q1. How do you move a working JavaScript server to TypeScript without breaking it?

<details><summary>Answer</summary>

In layers, from the bottom up: first the settings, helpers and validation, which import almost nothing. Then models and services, then controllers and routes. After each layer, all 215 API tests pass and we merge. The tests themselves did not change, except for file names, so they prove that the behaviour is the same.

Files in both languages can import each other, so the shop could go live on any day in between.

**Follow-up: why not all at once?** Nobody can review 3,000 changed lines well, and a mistake would be hard to find.

</details>

### Q2. There is no build step. How does the server run TypeScript?

<details><summary>Answer</summary>

Node.js removes the types when it loads a file ("type stripping") and runs what is left. That works because types have no meaning at runtime.

- Node.js does **not** check the types. `npm run typecheck` does, and GitHub runs it for every pull request.
- Imports name the real file, with `.ts` at the end.
- Parts of TypeScript that create code, such as `enum`, are not possible. The option `erasableSyntaxOnly` reports them. We use lists with `as const` instead.

**What do we gain?** Line numbers in errors are the real ones, starting is fast, and the hosting needs no extra step.

</details>

### Q3. Does TypeScript make the validation with Zod unnecessary?

<details><summary>Answer</summary>

No. TypeScript checks our code before it runs, and then the types are gone. A request from the internet can contain anything. Zod checks the real data while the server runs.

They work together: `z.infer` reads the type from the Zod rules. When a rule changes, the type changes with it, and TypeScript shows every place that no longer fits. Writing the types by hand would mean two lists that slowly drift apart.

</details>

### Q4. Where did you still have to tell TypeScript "trust me"?

<details><summary>Answer</summary>

In the places where data comes from outside the program:

- **A login token.** `jwt.verify` cannot know what we put in. It throws if the signature is not ours, so the content is what we signed.
- **Razorpay's answers.** The caller says what it expects. If a wrong value there could cost money, the code also checks it, for example the amount and the currency.

Each `as` is a promise that nobody checks, so each has a reason next to it. We turned on the strict options from the first day, because adding them later means going through every file again.

</details>

### Q5. Did this change improve the structure, or only add types?

<details><summary>Answer</summary>

It also removed wrong dependencies. The validation imported the order model only to get the list of statuses, and a service only to turn a name into an address. So checking a request loaded half of the database code. The lists and the helper now have their own small files, and all layers use them from there.

The types also got more exact: a status is one of seven words, not any text. A typing mistake such as `"SHIPED"` is now an error in the editor.

</details>

### Q6. Where do the types of the database data come from?

<details><summary>Answer</summary>

From the Mongoose models. `InferSchemaType` reads the type from the schema, so the fields are written once. A query then knows its result: `Order.findOne()` gives an order **or null**, and TypeScript insists on handling the null. Filters are checked too, so searching for `status: "SHIPED"` is an error.

Two things needed help:

- **Filled-in references.** In the database, `order.user` is an id. After `populate`, it is a customer, or null when the account is gone. We write that type at the `populate` call, next to the list of fields it loads.
- **Totals from the database** (`aggregate`). Mongoose cannot know what such a query returns, so we name the shape of its rows.

</details>

### Q7. Did TypeScript find real problems in code that already passed 215 tests?

<details><summary>Answer</summary>

No customer-facing bug, but several places that relied on something nobody had written down:

- A refund assumed that the order has a payment id. Now it says so and stops with a clear message.
- The user could be deleted between two steps of a request. That ended in a crash with "cannot read property of null".
- The checkout knew that every item can be bought, but the next lines could not see it. A small function, `isBuyable`, now checks this, and TypeScript understands that the product is really there.

Four lists of the API also built their page numbers with the same copied lines. Giving that shape one type led to one shared function.

</details>

### Q8. What is a type guard? Show me one from this project.

<details><summary>Answer</summary>

A function that checks something while the program runs and tells TypeScript what the result means:

```ts
const isBuyable = (item: PublicItem): item is BuyableItem => item.issue === null;

if (!items.every(isBuyable)) throw new AppError(409, "Some items cannot be bought right now");
// From here on, TypeScript knows that every item has its product.
```

An item in the bag can belong to a product that no longer exists. Then it has an issue and no title or price. After the check, the code can use the product without asking again. TypeScript trusts the function, so it must be right. That is why it stands directly below the code that sets `issue`.

</details>

### Q9. How does a controller know the type of `req.body`?

<details><summary>Answer</summary>

Express cannot know it, so by default the body is `any`, and every mistake passes. In this project it starts as `unknown`, which allows nothing until it was checked. The check and the controller are then joined in the route:

```ts
router.post("/", validate({ body: createAddressSchema }, addAddress));
```

`validate` takes the controller as its second argument, so TypeScript compares the two. If the schema checks less than the controller uses, the route is an error.

**Why not two separate arguments, as most Express code has it?** We had that first. But Express then looks for one type that suits both, and takes the more exact one. So it accepted a schema that checked only the quantity, in front of a controller that also uses the product.

**What is still not caught?** A route without any check at all, and a wrong name in the address, such as `/:itemId` for a controller that reads `id`. The API tests cover those.

</details>

### Q10. How do you make sure that nobody forgets the login check on a route?

<details><summary>Answer</summary>

`authenticate` stores the customer in `req.user`, and its type says that it can be missing. Controllers do not read it directly. They call `currentUser(req)`, which answers "Please log in" when nobody is there.

So a route that forgot `authenticate` refuses everyone. The mistake shows at the first try, and never gives data to a stranger. Writing `req.user!` would silence TypeScript and crash instead.

</details>

### Q11. How do the website and the API share their types?

<details><summary>Answer</summary>

A script reads the types of the API's answers with the TypeScript compiler, and writes them into one plain file for the website. Nobody writes them by hand:

1. `toPublicOrder` makes the answer, so its return type **is** the type of the answer.
2. `server/src/apiTypes.ts` gives these types names, such as `Order`.
3. `npm run api-types` writes them out as they arrive after JSON: a date or an id becomes text.

`npm run typecheck` also fails when the file is out of date, so GitHub stops a pull request that forgot it. If someone renames a field in the API, the website no longer compiles, and every place to change is listed.

**Why not import the server's files in the website?** Their types need Mongoose. The website would have to install the whole server to be built.

**Why not write the types once by hand, for both?** That works, but then the database, the code and the list can say different things.

**What does the script refuse?** `any`, and whole database documents. The first hides mistakes. The second could send a private field, such as a password hash, to the browser.

**Does this replace checking the answer while the website runs?** No. It says what our own API sends at the same version. We accept that, because both are in one repository and are published together.

</details>
