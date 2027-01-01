# Interview prep 26: Invoice

Try answering aloud before opening each answer.

### Q1. When should an invoice be made, and why not when the customer downloads it?

<details><summary>Answer</summary>

When the shop confirms the order. The shop then packs it and puts the printed invoice into the parcel.

If it were made at the first download, its date and number would depend on when somebody clicked, and an order that nobody looked at would have no invoice. Opening something should also never change data.

</details>

### Q2. Order numbers may have gaps, but invoice numbers may not. What is different in the code?

<details><summary>Answer</summary>

Both use the same counter in the database. The order counts outside its transaction: if the order fails, its number is lost, which harms nobody, and orders do not wait for each other.

The invoice counts inside the transaction that confirms the order. If anything fails, the count goes back too. The price is that two confirmations at the same moment have to wait for each other. That is fine, because only the shop confirms orders.

A test confirms five orders together, each one twice, and expects exactly five numbers in a row.

</details>

### Q3. Is the PDF saved?

<details><summary>Answer</summary>

No. It is drawn for each download, in less than a tenth of a second. Everything on it is already saved in the order, which keeps copies of titles, prices and the address. So there are no files to store, protect and back up.

This works only if nothing on it can change. The shop's own address comes from the settings, and it would change when the shop moves. So it is copied into each invoice as well.

</details>

### Q4. Why does the server draw the PDF, and not the browser?

<details><summary>Answer</summary>

"Print this page" looks different in every browser, and the customer could change the page first. The server's file is the same for everybody, and later it can be attached to an email.

We draw with PDFKit, which only writes the file. The other common way is to run a hidden Chrome that prints a web page. It is easier to design, but needs several hundred MB of memory on the server.

</details>

### Q5. What was difficult about the letters?

<details><summary>Answer</summary>

The fonts that every PDF reader has do not know the ₹ sign. So the file brings its own font, the same one as on the website, and only the letters that are used. A normal invoice has 15 KB.

That font has no Hindi letters. Each text is checked first, and one with other letters uses a second font, Noto Sans. We found both by looking at the finished page. A test that only checks that there is a PDF would not notice empty boxes.

</details>

### Q6. Why can the browser not just open the address of the PDF?

<details><summary>Answer</summary>

An invoice shows a name, an address and a phone number, so the API wants to see the login. Ours is a token in memory, and a link cannot carry it. Putting it into the address would leave it in the history and in log files.

So the page asks for the file like for any other data, and then offers it to the browser as a download. The answer says `no-store`, so it is not kept on a shared computer.

Another customer's order gets the same answer as one that does not exist: 404.

</details>

### Q7. What happens to the invoice of a cancelled order?

<details><summary>Answer</summary>

It stays, and the PDF says that it is no longer valid. Deleting it would leave a gap in the numbers, and nobody could say what was there. For the same reason, an order with an invoice cannot be deleted any more.

</details>

### Q8. How did orders that were confirmed before this step get an invoice?

<details><summary>Answer</summary>

When the API starts, it looks for confirmed orders without one and adds it, the oldest first. Usually it finds nothing. Running it twice, or on two servers at once, is safe: each order is checked again in the transaction that gives the number.

Their date is the day on which the invoice was made, not the day of the old order. Otherwise the dates and the numbers would be in a different order.

</details>

### Q9. Is this a GST invoice?

<details><summary>Answer</summary>

Not yet, and it does not pretend to be. A GST tax invoice needs the shop's GST number, a code for each product (HSN), and the tax rate and amount of each line, split by the state it is sent to. We have none of this data. Inventing a rate would be worse than leaving it out.

What exists already helps later: numbers without gaps for each financial year, and an invoice that never changes.

</details>

### Q10. What was wrong with the list of couriers, and how do you build a better one?

<details><summary>Answer</summary>

It was a `datalist`. The browser draws it, and CSS cannot reach it. In the owner's browser it was a large dark bubble over the page.

Our own list needs everything the browser did for free: open on a click or the arrow keys, choose with Enter, close with Escape, and narrow down while typing. Screen readers hear it as a `combobox` with a `listbox`. The cursor never leaves the input, and `aria-activedescendant` says which choice is marked. Enter must choose and not send the form.

</details>
