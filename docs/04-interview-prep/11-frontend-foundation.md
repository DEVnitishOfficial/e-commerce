# Interview prep 11: frontend foundation

Try answering aloud before opening each answer.

### Q1. Why did you move from Create React App to Next.js?

<details><summary>Answer</summary>

Create React App is no longer maintained, and it sends an almost empty page that JavaScript must fill in. For a shop that is slow on phones and weak for search engines and shared links. Next.js sends readable HTML first. It also gives us image optimisation, caching and routing without extra libraries.

</details>

### Q2. What is a design system, and how is it different from a component library?

<details><summary>Answer</summary>

A component library is the set of parts, such as buttons and fields. A design system also contains the decisions behind them: which colour means what, how large headings are, how much space to leave, and how messages are worded. Ours has design tokens, components, written rules and a live page that shows them.

</details>

### Q3. What are design tokens?

<details><summary>Answer</summary>

Named design values, such as `indigo` or `ink-soft`. Components use the name, never the raw colour. To rebrand the shop for a client, I change the values in one file. I also removed Tailwind's default colours, so nobody can use a colour outside the system by accident.

</details>

### Q4. What is the difference between server and client components?

<details><summary>Answer</summary>

Server components run on the server and send only their result, so their code is not downloaded. Client components also run in the browser and can handle clicks and state. I use the server by default. For example, a product card is a server component, but the size picker is a client component.

</details>

### Q5. How do you decide what to cache?

<details><summary>Answer</summary>

I ask whether the answer is the same for everyone. Products are, so the Next.js server keeps them for about a minute. Bags and orders are private, so they are never put in a shared cache. A price can be a minute old on a list, but that is safe because the API calculates the real total at checkout.

</details>

### Q6. What happens on your home page if the API is down?

<details><summary>Answer</summary>

The header, hero and footer still appear, because they do not need the API. Each product section is loaded separately and shows its own message if it fails. Building the site does not need the API either.

</details>

### Q7. How do you make a site accessible?

<details><summary>Answer</summary>

I start with the right HTML, enough contrast and visible focus. For difficult parts such as menus and dialogs I use Radix, which handles focus and keyboard control. Then I run an automatic check and try the page with only a keyboard, because automatic checks find only some of the problems.

</details>

### Q8. Why not use a ready-made component library such as MUI?

<details><summary>Answer</summary>

The old site used it, and sites built that way tend to look alike. Changing its look deeply means fighting its styles. Radix gives the difficult behaviour without any look, so the design is fully ours.

</details>

### Q9. An admin can enter any image address. What can go wrong?

<details><summary>Answer</summary>

Next.js only optimises images from hosts we allow, and throws an error for others. One product could then break a whole page. My image component shows unknown hosts without optimising them, and replaces a photo that fails to load. I do not allow every host, because then anyone could use our server to process their images.

</details>

### Q10. How did you organise the code?

<details><summary>Answer</summary>

By business area. Everything about products is in `features/catalog`, and general parts such as buttons are in `components/ui`. Dependencies go one way: pages use features, and features use shared parts. It is easy to find things, and a feature can change without breaking another.

</details>
