# Design prototype

A clickable version of the new shop, made to agree the design before building it in Next.js.

**To open it, double-click `index.html`.** Nothing needs to be installed. An internet connection is needed for the photos and the font.

## A five-minute tour for a client

1. **Start with a colour.** Press the coloured strips under the model. The model, the giant word, the products and the whole shop change with it. On a phone you can also swipe.
2. **Take it off the table.** Scroll to "One weekend, four pieces". Press the numbers on the photo and watch the total change.
3. **Browse the list.** Move over Dresses, Suits or Sarees to see a photo follow the pointer.
4. **Filter.** Open any section, pick a colour and a price. The Back button undoes one filter at a time.
5. **Look closer.** Open a product and move over the photo to see the cloth. Its colour tints the page.
6. **Buy it.** Add it to the bag, check out with cash on delivery, then press the demo button to follow the parcel to the door.

## The idea

*Taana* is the warp: the long threads a cloth is built on. Seven strips of dyed thread run through the shop. They choose the colour on the home page, filter the shop, and close every page.

People often know the colour they want before they know the garment, so the first screen asks for that. It gives visitors something to press at once, and there are six more colours to be curious about.

## Design rules

| Part | Rule |
| --- | --- |
| Colour | White and ink, plus one chosen colour. Each has a strong shade for large areas and a pale one for panels |
| Text on colour | Always ink, so it is easy to read on all seven. White is only used for the giant decorative word |
| Type | Mona Sans. Narrow and heavy for headings, normal for reading |
| Shape | Square corners, no shadows on cards |
| Photos | Product photos are 4:5. Models are cut out only on the home page |
| Movement | Only when the customer does something. Devices that ask for less movement get almost none |
| Words | Short and plain. A button says what it does |

## Files

| File | Contents |
| --- | --- |
| `index.html` | The page frame |
| `style.css` | All styles. The colours and sizes are at the top |
| `app.js` | Screens and behaviour, without any library |
| `products.js` | The 76 sample products |
| `assets/` | Models with their backgrounds removed |

## What is not real

- There is no server. The bag is lost when the page is refreshed, and no order is really placed.
- Login, reviews, order history and the admin pages are not designed yet. They will follow these rules.
- Photos are from Unsplash, which allows commercial use. Before a real shop goes live, replace them with its own photos.
