# Design system

These rules keep every page looking like the same shop. See them live at `http://localhost:3001/design-system`.

## The idea

The shop sells cloth, so the design comes from cloth: indigo dye, marigold and madder red, square-cut edges, and stitched lines. The layout follows large marketplaces such as Amazon and Flipkart: search first, many ways in, and a lot to see without feeling crowded.

## Page layout

- **Header:** indigo, always visible, with a large search bar. Under it, menus and shortcuts. On phones the search bar gets its own row.
- **Page:** light grey (`mist`) with white blocks (`panel`) on it. Gaps between blocks are 12 to 16 px, so more products fit on the screen.
- **Product list:** filters on the left, products on the right. On phones, filters open from a button.
- **Product page:** photos on the left, buying on the right, similar products below.
- **Home:** category photos, highlights, offers, collections, then more product rows.
- **Product rows** scroll sideways. Fingers swipe, and a mouse gets arrow buttons.
- The highlights move only when the visitor moves them. Moving banners hide what people are reading.

## Colour

Colours are defined once, in [globals.css](../../web/src/app/globals.css). Tailwind's own colours are switched off, so an off-palette colour cannot slip in.

| Name | Value | Use |
| --- | --- | --- |
| `ink` | `#16182D` | Text, strong borders |
| `ink-soft` | `#51546B` | Secondary text |
| `line-strong` | `#7F839C` | Borders of inputs |
| `line` | `#DCDEEA` | Dividers |
| `mist` | `#F3F4F9` | Quiet backgrounds, loading |
| `indigo` | `#2C2F8F` | Main actions |
| `indigo-deep` | `#1D1F63` | Header strip, footer, hover |
| `indigo-wash` | `#E8E9F8` | Information |
| `marigold` | `#F5AE1B` | Offers, and actions on indigo |
| `marigold-wash` | `#FEF2D5` | Warm sections, warnings |
| `madder`, `madder-wash` | `#B0202C`, `#FBE9EA` | Errors, the Sale link, the heart of a saved product |
| `leaf`, `leaf-wash` | `#1B6843`, `#E4F3EB` | Savings, success |

- One main action in each area. Only that one is indigo.
- Marigold never carries white text.
- Colour never says something alone. "Cancelled" is written, not only red.

Measured contrast. Text needs 4.5 and input borders need 3:

| Pair | Contrast |
| --- | --- |
| Ink on white | 17.5 |
| Ink soft on white | 7.4 |
| White on indigo | 11.0 |
| Ink on marigold | 9.1 |
| Madder on white | 6.8 |
| Leaf on leaf wash | 5.9 |
| Input border on white | 3.7 |

## Type

One family, Archivo, in two widths. Headings use the wide cut, which gives the shop its voice. Everything else uses the normal cut. The font is served from our own site. The ₹ sign has its own small file, so that it does not bring 85 KB of letters we rarely need.

| Class | Size | Use |
| --- | --- | --- |
| `type-display` | 40 to 72 px | One per section at most |
| `type-h1` | 32 to 44 px | Page and section titles |
| `type-h2` | 24 to 30 px | Parts of a page |
| `type-h3` | 18 px | Small groups, dialogs |
| `type-lead` | 18 px | Introductions |
| (none) | 16 px | Body, and all inputs, so iPhones do not zoom in |
| `type-small` | 14 px | Supporting text |
| `type-caption` | 13 px | Labels. Nothing is smaller |

Headings use sentence case, never all capitals.

Use a heading (`h1` to `h3`) only for a real section of the page, one level below the section it belongs to. For text that only needs to look bold, use a paragraph. Screen reader users move through a page by its headings, so a false one misleads them.

## Space and shape

- Spacing uses Tailwind's 4 px steps. `page-gutter` sets the page edges and `panel` the white blocks.
- Corners are 2 px on controls and 4 px on photos.
- Only things that float above the page have a shadow. Cards have no border or shadow.
- Product photos are always 4:5.
- Everything you tap is at least 44 px high. Small links in the footer and small buttons are the exception.

## Signature

- **Selvedge:** the finished edge of cloth, with a marigold thread. It marks the top of the page, of the footer and of the invoice, and nowhere else.
- **Stitched underline** (`link-stitch`): for links that stand alone. It becomes solid on hover.
- **Order timeline** (`stitch-down`): the steps of a delivery are sewn together. The marigold thread ends where the parcel is.

## Motion

- 150 ms for colour, 200 to 260 ms for menus and panels, and 500 to 700 ms for the slow zoom on photos.
- Things move only in answer to the customer. Nothing plays by itself except loading.
- If the device asks for less motion, almost all of it is removed.

## Focus outline

People who use a keyboard must always see where they are. The outline must stand out from the colour it is drawn on.

| Drawn on | Outline | How |
| --- | --- | --- |
| White, `mist` or marigold | Indigo | Automatic |
| Indigo or madder | Marigold | Put `on-dark` on the dark area |
| A light or marigold control with the outline inside it, in a dark area | Indigo | Put `on-light` around the control, as the search bar does |

## Sideways scrolling

Anything that scrolls sideways follows these rules. `Rail` already does.

- **Mouse:** always give it something visible to use, at every width. Use arrow buttons, or a thin scrollbar for small rows. Only touch screens may go without.
- **Less motion:** use the `scroll-smooth` class, never `behavior: "smooth"` in code. The class is switched off when the device asks for less motion, and the code version is not.
- **Keyboard:** everything in the row can be reached.

## Charts

- First ask whether one number is enough. A chart is only for how something changes.
- One measure in one chart, in `indigo`. Lines behind it are thin and `line`. Numbers and dates wear `ink-soft`, never the colour of the bars.
- Bars start at 0. Otherwise a small difference looks large.
- Pointing at a bar or the arrow keys show its numbers, and the same numbers are in a table below. Nothing can be read only by pointing.
- "More" and "less" are written beside the arrow, not only coloured.

## Components

| Component | Notes |
| --- | --- |
| `Button` | `primary`, `secondary`, `quiet`, `danger`, and `accent` for indigo backgrounds. `loading` also blocks a second click |
| `Field` | Label, hint and error are connected for screen readers. Optional fields say so |
| `SelectField` | A choice from a fixed list, with the same label, hint and error as `Field` |
| `SuggestField` | A `Field` that offers the usual answers, such as couriers, and still takes any other text. The list is ours, so it looks the same in every browser. Never use the browser's own `datalist` |
| `TextAreaField` | Longer text, with the same label, hint and error as `Field` |
| `PasswordField` | A `Field` with Show and Hide |
| `FormAlert` | A problem with the whole form, above the first field. Problems with one field go beside that field |
| `ConfirmDialog` | Asks before something that cannot be undone. The button names the action, such as "Delete address". It can hold a question, such as the reason for cancelling. Where undoing is possible, offer "Undo" instead and do not ask. Its button is red, or `primary` when the answer finishes something well, such as a delivery |
| `Badge` | Status and offers |
| `Price` | Bold price, old price crossed out, and the saving in green. All are explained to screen readers |
| `Rating` | Hidden until there is a rating. On the product page it leads to the reviews |
| `StarRow` | Five stars filled up to a rating, also in parts |
| `StarPicker` | Choosing one to five stars. A radio group, with a word for each choice |
| `Message` | Empty, missing and error states, always with a next step where one exists |
| `Skeleton` | Same shape as what is loading, so the page does not jump |
| `SmartImage` | Replaces a photo that fails to load |
| `SizePicker` | Sold-out sizes stay visible but cannot be chosen |
| `ProductCard` | One link per card, and a heart on the photo. The photo carries a label only for sold out or low stock |
| `HeartButton`, `HeartButtonLarge` | Saves a product. A filled heart is saved, and screen readers hear "pressed". On photos it is 36 px, but 44 px can be tapped |
| Notice (`WishlistProvider`) | A short line at the bottom after pressing a heart, with "Undo" or "View wishlist". It goes after 6 seconds, but not while someone points at it or uses it. Problems stay until they are closed |
| `Rail` | A row that scrolls sideways, with arrow buttons |
| `RecentRow`, `RecommendedRow` | What this visitor looked at, and products like those. An extra: without products, or when they do not load, the section is not there. "Clear" offers "Undo" instead of asking |
| `Breadcrumbs` | The way back up, on every page below the home page |
| `FilterColumn`, `FilterDialog` | The same filters twice: beside the list on wide screens, where changes show at once, and over the list on phones, where one button applies them |
| `ActiveFilters` | One label for each chosen filter. Pressing it removes the filter |
| `Pagination` | Page numbers, not endless scrolling, so the footer can be reached and a page can be shared |
| `Gallery` | Swipe, small photos, and a large view |
| `PurchaseBar` | Keeps the price and "Add to bag" in reach on phones |
| `AuthPage` | Log in and sign up: the form, and beside it a photo on wide screens |
| `AccountMenu` | In the header: "Log in" for visitors, a panel for customers |
| `AccountFrame` | Every account page: name, links and log out beside the content. Sends visitors to log in |
| `AdminFrame` | Every admin page. Customers read that it is for staff |
| `ShopDashboard` | The first admin page. What is waiting is `marigold-wash`, as in the lists; a number of 0 stays white |
| `SalesChart` | One bar for each day or week, made from the rules for charts |
| `AdminNav` | The parts of the shop admin, above every admin page |
| `AdminSearch`, `GroupLinks`, `AdminResults` | Every admin list is made of these: a search, groups with their numbers, and rows with pages. All choices are kept in the address |
| `ProductFields` | A long form in white blocks. The bar with the save button stays at the bottom of the screen and also shows the problem with the whole form, because the top is out of sight |
| `NextStep` | On the shop's order page: the one thing that can happen now, with what to check before it |
| `ReturnStep`, `ShipmentForm`, `CourierField` | The same for a return. A replacement is sent with the same form as an order |
| `OrderReturns` | On the customer's order page, above the delivery, because it is the newest thing that happens. One card for each return, with what happens now in a sentence |
| `ReturnFields` | Asking for a return: which items, why, and money or a replacement. The refund is shown before choosing. A choice that is not possible stays visible and says why |
| `BagLink` | The bag in the header, with the number of items |
| `BagPanel` | Shows that adding worked. From the right on wide screens, from below on phones |
| `MoveToBag` | On the wishlist. Asks for the size in a small panel when there are several |
| `BagItemRow` | One item: photo, notices, quantity, remove, and for customers move to the wishlist. The quantity is a normal select, because one choice is one request and phones show their own list |
| `CouponCode`, `OfferText` | A code looks like a ticket: `marigold-wash` with a stitched edge. Beside it, what it gives and when. The text is made from the coupon's rules, so it is never wrong |
| `CouponBox` | Above the totals, in the bag and at checkout. A button that names the best saving, or the coupon in use: green when it saves, marigold with the reason when it does not. The offers open like `BagPanel` |
| `CouponLogin` | The same button in the bag of a visitor. It leads to the login page |
| `ProductOffers`, `HomeOffers` | At most three offers. Without any, the section is not there |
| `Summary`, `SummaryBar` | The totals with the main action. On phones, the bar keeps the total and the button in reach |
| `PaymentMethods` | The ways to pay, as a radio group. Each choice is a whole row that can be pressed |
| `PaymentDue` | The button for an order that is not paid yet. After a payment that we could not confirm it says "Check my payment", so nobody pays twice |
| `UpdateFailed` | Above something that is still on the screen but may be out of date, with "Try again" |
| `ItemLine` | An item that cannot be changed any more, at checkout and in an order |
| `InvoiceButton` | Saves the invoice. Not there until the shop has confirmed the order |
| `Timeline` | The steps of a delivery or a return, done and still ahead, with times. "Not yet" is read out for steps ahead |
| `AddressForm`, `AddressText` | Used at checkout and in "My addresses" |
| `EmailStatus` | On the profile page: whether the email address is confirmed, and a button that sends the link again |
| `Swatch` | Shows the colour of a product. These are the only colours outside the palette, because they belong to the products |

## Emails

- They look like the shop: the name on `indigo-deep` with the marigold stitched line, a white sheet on `mist`, one indigo button.
- One column, at most 600 px. Mail programs do not know our fonts and tokens, so colours are written into the file `emailLayout.ts`, with the same values.
- The subject says what happened, with the order number. The first sentence says what the customer has to do, or that there is nothing to do.
- The same email also exists as plain text.

## Words

- A button says what happens: "Add to bag", "Place order". The same words appear in the confirmation.
- We say "bag" everywhere, never "cart".
- Errors say what to do next and never blame the customer.
- About money, say what is true now: paid, not paid, or not known yet. Never say "failed" when we do not know.
- We promise only what the shop does. No invented reviews, timers or "14 people are looking".

## Photos

Demo photos come from Unsplash and are free for commercial use. Choose photos without another brand's logo. Replace them with the client's own before going live. The extra photos on product pages are close-ups cut from the same photo, so they always show the real product.
