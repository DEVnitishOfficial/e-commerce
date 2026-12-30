// A clickable design prototype. It has no server: the bag lives in this browser tab only.

// ---------- Colours ----------
// "shades" are the product colours that belong to each dye.
const DYES = [
  { id: "marigold", hex: "#ffc62e", pale: "#fff3cf", dark: "#6b4a00", shades: ["Yellow", "Gold", "Beige"], hero: "cropped-fleece-tracksuit" },
  { id: "madder", hex: "#ff6166", pale: "#ffe4e3", dark: "#8f0f1f", shades: ["Red", "Maroon"], hero: "red-sweep-maxi-dress" },
  { id: "aubergine", hex: "#bfa2e6", pale: "#f0e8fb", dark: "#4d2578", shades: ["Purple", "Pink"], hero: "aubergine-zari-silk-saree" },
  { id: "cobalt", hex: "#7fb0fb", pale: "#e3eefe", dark: "#123f8c", shades: ["Blue", "Dark Blue", "Light Blue"], hero: "royal-blue-suit" },
  { id: "tangerine", hex: "#ff9450", pale: "#ffe9db", dark: "#8a3500", shades: ["Orange", "Brown"], hero: "tangerine-sweatshirt" },
  { id: "mint", hex: "#93d9bc", pale: "#e2f6ee", dark: "#0d5a3d", shades: ["Green"], hero: "mint-chikankari-anarkali-set" },
  { id: "ink", hex: "#c9c6d0", pale: "#f1f0f4", dark: "#18151d", shades: ["Black", "Grey", "White"], hero: "black-two-button-suit", strip: "#18151d" },
];
const dyeOf = (product) => DYES.find((dye) => dye.shades.includes(product.colour));
// The shop opens with the hero pieces and then mixes the departments.
{
  const heroes = DYES.map((dye) => PRODUCTS.find(({ id }) => id === dye.hero));
  const groups = ["Women", "Men", "Accessories"].map((dept) => PRODUCTS.filter((product) => product.dept === dept && !heroes.includes(product)).reverse());
  const mixed = [];
  while (groups.some((group) => group.length)) groups.forEach((group) => group.length && mixed.push(group.shift()));
  PRODUCTS.splice(0, PRODUCTS.length, ...heroes, ...mixed);
}
const byId = (id) => PRODUCTS.find((product) => product.id === id);

const DEPARTMENTS = ["Women", "Men", "Accessories"];
const STATUSES = [
  ["Order placed", "We have your order"],
  ["Confirmed", "Checked and packed"],
  ["Shipped", "Handed to the courier"],
  ["Out for delivery", "Arriving today"],
  ["Delivered", "Enjoy it"],
];

const state = { dye: DYES[0], bag: [], order: null, packed: new Set([0, 1, 2, 3]) };

// ---------- Helpers ----------
const $ = (selector, root = document) => root.querySelector(selector);
const $$ = (selector, root = document) => [...root.querySelectorAll(selector)];
const escapeHtml = (text) => String(text).replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
const rupees = new Intl.NumberFormat("en-IN", { style: "currency", currency: "INR", maximumFractionDigits: 0 });
const money = (amount) => rupees.format(amount);
const photo = (product, width) =>
  `https://images.unsplash.com/photo-${product.photo}?auto=format&fit=crop&w=${width}&h=${Math.round(width * 1.25)}&q=75`;
const plural = (count, word) => `${count} ${word}${count === 1 ? "" : "s"}`;
const sizeName = (size) => (size === "ONE SIZE" ? "One size" : size);
const inStock = (product) => product.sizes.some(([, left]) => left > 0);
const calm = matchMedia("(prefers-reduced-motion: reduce)");

const icon = {
  search: '<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="11" cy="11" r="7"/><path d="m20 20-4-4"/></svg>',
  bag: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 8h14l1 13H4zM8.5 8V6.5a3.5 3.5 0 0 1 7 0V8"/></svg>',
  close: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 5l14 14M19 5 5 19"/></svg>',
  menu: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M3 8h18M3 16h18"/></svg>',
  arrow: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 12h16M14 6l6 6-6 6"/></svg>',
  plus: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 4v16M4 12h16"/></svg>',
};

const priceHtml = ({ price, now }) =>
  now < price
    ? `<span class="sr">Sale price </span>${money(now)} <s><span class="sr">Was </span>${money(price)}</s>`
    : money(now);

const cardHtml = (product, className = "") => {
  const off = Math.round((1 - product.now / product.price) * 100);
  const flag = !inStock(product) ? "Sold out" : off ? `${off}% off` : "";
  return `<article class="card ${className}">
    <div class="shot" data-photo="${product.id}"><img src="${photo(product, className ? 900 : 480)}" alt="" loading="lazy">
      ${flag ? `<span class="flag">${flag}</span>` : ""}
      ${inStock(product) ? `<div class="quick"><div class="opts" role="group" aria-label="Choose a size of ${product.title}">${product.sizes
        .filter(([, left]) => left > 0)
        .map(([size]) => `<button type="button" data-add="${product.id}" data-size="${size}">${sizeName(size)}</button>`)
        .join("")}</div><button type="button" class="plus" data-quick aria-expanded="false" aria-label="Quick add ${product.title}">${icon.plus}</button></div>` : ""}
    </div>
    <h3><a href="#/product/${product.id}">${product.title}</a></h3>
    <p class="price">${priceHtml(product)}</p>
  </article>`;
};

const warpHtml = (selected, label) =>
  `<div class="warp" role="group" aria-label="${label}">${DYES.map(
    (dye) =>
      `<button type="button" data-dye="${dye.id}" aria-pressed="${dye.id === selected}" class="${dye.strip ? "on-ink" : ""}" style="--c:${dye.strip ?? dye.hex}">${dye.id}</button>`,
  ).join("")}</div>`;

let toastTimer;
const toast = (message) => {
  const box = $("#toast");
  box.textContent = message;
  box.classList.add("on");
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => box.classList.remove("on"), 2600);
};

// ---------- Dyeing the shop ----------
const applyDye = (dye) => {
  const { style } = document.documentElement;
  style.setProperty("--dye", dye.hex);
  style.setProperty("--dye-pale", dye.pale);
  style.setProperty("--dye-dark", dye.dark);
  $('meta[name="theme-color"]').content = dye.hex;
};

const chooseDye = (id) => {
  state.dye = DYES.find((dye) => dye.id === id);
  applyDye(state.dye);
  $$(".hero .warp button").forEach((button) => button.setAttribute("aria-pressed", button.dataset.dye === id));
  $("#stage").innerHTML = stageHtml();
  $("#shades").innerHTML = shadesHtml();
  fitWord();
};

// Makes the colour's name as wide as the screen, whatever its length.
const fitWord = () => {
  const word = $(".word");
  if (!word) return;
  const letters = word.dataset.word.length;
  word.style.fontStretch = letters > 7 ? "82%" : letters > 5 ? "104%" : "125%";
  word.style.fontSize = "100px";
  const stage = $(".stage");
  const phone = innerWidth <= 860;
  const byWidth = ((stage.clientWidth * (phone ? 1.02 : 0.95)) / word.offsetWidth) * 100;
  word.style.fontSize = `${Math.min(byWidth, stage.clientHeight * (phone ? 0.5 : 0.68))}px`;
};

// ---------- Home ----------
const stageHtml = () => {
  const { dye } = state;
  const product = byId(dye.hero);
  return `<div class="word" data-word="${dye.id}" aria-hidden="true">${[...dye.id].map((letter, i) => `<i style="--i:${i}">${letter}</i>`).join("")}</div>
    <div class="figure"><img src="assets/${dye.id}.webp" alt="Model wearing the ${product.title.toLowerCase()}"></div>
    <a class="tag" href="#/product/${product.id}"><b>${product.title}</b><span class="go"><span class="price">${priceHtml(product)}</span>${icon.arrow}</span></a>`;
};

const shadesHtml = () => {
  const { dye } = state;
  const products = PRODUCTS.filter((product) => dyeOf(product) === dye && product.id !== dye.hero);
  // Alternate departments, so one colour never looks like only one department.
  const groups = DEPARTMENTS.map((name) => products.filter((product) => product.dept === name));
  const mixed = [];
  while (groups.some((group) => group.length)) groups.forEach((group) => group.length && mixed.push(group.shift()));
  return `<div class="wrap head"><h2 class="d2">Everything in ${dye.id}</h2><a class="link" href="#/shop?dye=${dye.id}">See all ${products.length + 1}</a></div>
    <div class="rail" tabindex="0" role="region" aria-label="Products in ${dye.id}">${mixed.slice(0, 10).map((product) => cardHtml(product)).join("")}</div>`;
};

const PACK = [
  { id: "rugged-tan-work-boots", x: 30, y: 36 },
  { id: "loopback-crew-sweatshirt", x: 72, y: 58 },
  { id: "clear-frame-sunglasses", x: 70, y: 36 },
  { id: "slim-leather-strap-watch", x: 34, y: 62 },
];

const packTotal = () => PACK.reduce((sum, { id }, i) => sum + (state.packed.has(i) ? byId(id).now : 0), 0);

const TYPES = [
  ["Women", "Dresses"], ["Men", "Suits"], ["Women", "Sarees"], ["Men", "Jackets"],
  ["Women", "Coats"], ["Accessories", "Heels"], ["Men", "Shirts"], ["Accessories", "Handbags"],
];

const homeView = () => {
  setTimeout(() => (document.fonts?.ready ?? Promise.resolve()).then(fitWord));
  return `
  <section class="hero" aria-label="Choose a colour">
    <div class="stage">
      <div id="stage">${stageHtml()}</div>
      <div class="pitch"><h1>Start with a colour. We’ll dress the rest.</h1><a class="btn" href="#/shop">Shop everything</a></div>
    </div>
    ${warpHtml(state.dye.id, "Colour")}
  </section>

  <section class="section" id="shades" aria-live="polite">${shadesHtml()}</section>

  <section class="pack" aria-labelledby="pack-title"><div class="pack-grid">
    <div class="flat"><div class="table"><img src="https://images.unsplash.com/photo-1479064555552-3ef4979f8908?auto=format&fit=crop&crop=top&w=1300&h=1040&q=75" alt="Boots, a belt, a watch, sunglasses, trousers and a white top laid out on a table" loading="lazy">
      ${PACK.map(({ id, x, y }, i) => `<button type="button" class="pin" data-pack="${i}" style="left:${x}%;top:${y}%" aria-pressed="${state.packed.has(i)}" aria-label="${i + 1}, ${byId(id).title}">${i + 1}</button>`).join("")}
    </div></div>
    <div class="pack-list"><h2 class="d2" id="pack-title">One weekend, four pieces</h2>
      <p class="lead" style="margin-top:1rem">Take what you need off the table. Leave the rest.</p>
      <ul>${PACK.map(({ id }, i) => `<li><label><input type="checkbox" data-pack="${i}" ${state.packed.has(i) ? "checked" : ""}><img src="${photo(byId(id), 120)}" alt="" loading="lazy"><span>${i + 1}. ${byId(id).title}</span><span class="price">${money(byId(id).now)}</span></label></li>`).join("")}</ul>
      <p class="total"><span>Your weekend</span><b class="d3" id="pack-total">${money(packTotal())}</b></p>
      <button type="button" class="btn wide" id="pack-add" style="margin-top:1.25rem">Add ${plural(state.packed.size, "piece")} to bag</button>
      <p class="small" style="margin-top:.7rem">We add a middle size. You can change it in your bag.</p>
    </div>
  </div></section>

  <section class="section wrap index" aria-labelledby="index-title"><div class="head"><h2 class="d3" id="index-title">Or go straight to it</h2></div>
    <ul>${TYPES.map(([dept, type]) => {
      const items = PRODUCTS.filter((product) => product.dept === dept && product.type === type);
      return `<li><a href="#/shop?dept=${dept}&type=${type}" data-peek="${photo(items[0], 480)}"><img src="${photo(items[0], 120)}" alt="" loading="lazy"><b>${type}</b><span>${plural(items.length, "style")}</span></a></li>`;
    }).join("")}</ul><div class="peek" aria-hidden="true"></div>
  </section>

  <section class="silk" aria-labelledby="silk-title"><div class="wrap silk-grid">
    <div class="silk-copy"><h2 class="d1" id="silk-title">Six yards, no two the same</h2>
      <p class="lead">Peacocks woven into the border. Silver thread by the metre. Every saree comes with its own unstitched blouse piece.</p>
      <a class="btn" href="#/shop?dept=Women&type=Sarees">Shop sarees</a></div>
    <div class="trio">
      <a href="#/product/indigo-paithani-silk-saree"><img src="assets/saree-indigo.webp" alt="" loading="lazy"><span>Indigo Paithani</span></a>
      <a href="#/product/aubergine-zari-silk-saree"><img src="assets/aubergine.webp" alt="" loading="lazy"><span>Aubergine zari</span></a>
      <a href="#/product/vermilion-silk-saree"><img src="assets/saree-vermilion.webp" alt="" loading="lazy"><span>Vermilion silk</span></a>
    </div>
  </div></section>`;
};

// ---------- Shop ----------
const SORTS = {
  picked: ["Our order", () => 0],
  low: ["Price, low to high", (a, b) => a.now - b.now],
  high: ["Price, high to low", (a, b) => b.now - a.now],
  sale: ["Biggest saving", (a, b) => b.price - b.now - (a.price - a.now)],
};
const PRICES = { 2500: "Under ₹2,500", 5000: "Under ₹5,000", 10000: "Under ₹10,000" };

const findProducts = (q) =>
  PRODUCTS.filter(
    (product) =>
      (!q.get("dye") || dyeOf(product).id === q.get("dye")) &&
      (!q.get("dept") || product.dept === q.get("dept")) &&
      (!q.get("type") || product.type === q.get("type")) &&
      (!q.get("max") || product.now <= Number(q.get("max"))) &&
      (!q.get("sale") || product.now < product.price),
  ).sort((SORTS[q.get("sort")] ?? SORTS.picked)[1]);

const options = (entries, selected) =>
  entries.map(([value, label]) => `<option value="${value}" ${value === (selected ?? "") ? "selected" : ""}>${label}</option>`).join("");

const shopView = (q) => {
  const dye = DYES.find(({ id }) => id === q.get("dye"));
  const dept = DEPARTMENTS.includes(q.get("dept")) ? q.get("dept") : "";
  const types = [...new Set(PRODUCTS.filter((product) => !dept || product.dept === dept).map(({ type }) => type))].sort();
  const type = types.includes(q.get("type")) ? q.get("type") : "";
  if (dye) applyDye(dye);
  const products = findProducts(q);
  const thing = type || (q.get("sale") ? "Sale" : dept || "Everything");
  const filtered = ["dye", "dept", "type", "max", "sale"].some((key) => q.get(key));

  return `<section class="shop-top" style="${dye ? `--shop-dye:${dye.hex}` : ""}"><div class="wrap">
      <h1 class="d1">${thing}${dye ? ` in ${dye.id}` : ""}</h1></div></section>
    <div class="shop-top" style="padding:0">${warpHtml(dye?.id, "Filter by colour")}</div>
    <div class="filters"><form class="wrap" id="filters">
      <select name="dept" aria-label="Department">${options([["", "All departments"], ...DEPARTMENTS.map((d) => [d, d])], dept)}</select>
      <select name="type" aria-label="Type">${options([["", "All types"], ...types.map((t) => [t, t])], type)}</select>
      <select name="max" aria-label="Price">${options([["", "Any price"], ...Object.entries(PRICES)], q.get("max"))}</select>
      <select name="sort" aria-label="Sort by">${options(Object.entries(SORTS).map(([key, [label]]) => [key === "picked" ? "" : key, label]), q.get("sort"))}</select>
      <label class="check"><input type="checkbox" name="sale" value="1" ${q.get("sale") ? "checked" : ""}> On sale</label>
      ${filtered ? '<a class="link" href="#/shop">Clear all</a>' : ""}
      <output>${plural(products.length, "piece")}</output>
    </form></div>
    <div class="wrap">${
      products.length
        ? `<h2 class="sr">Products</h2><div class="grid">${products.map((product, i) => cardHtml(product, products.length > 8 && i % 11 === 2 ? "big" : "")).join("")}</div>`
        : `<div class="section"><div class="empty"><h2 class="d3">Nothing matches all of that</h2><p>Try another colour, or remove a filter to see more.</p><a class="btn" href="#/shop">Clear all filters</a></div></div>`
    }</div>`;
};

// ---------- Product ----------
const goesWith = (product) =>
  PRODUCTS.filter((other) => other !== product && other.type !== product.type && inStock(other))
    .map((other) => [other, (dyeOf(other) === dyeOf(product) ? 2 : 0) + (other.dept === product.dept || other.dept === "Accessories" ? 1 : 0)])
    .sort((a, b) => b[1] - a[1])
    .slice(0, 8)
    .map(([other]) => other);

const productView = (id) => {
  const product = byId(id);
  if (!product) return lostView();
  const dye = dyeOf(product);
  applyDye(dye);
  const single = product.sizes.length === 1;
  document.title = `${product.title} | Taana`;
  return `<section class="product" style="--item-pale:${dye.pale}">
    <div class="big-shot" data-photo="${product.id}"><img src="${photo(product, 1300)}" alt="${product.title}"><span class="hint">Move over the photo to see the cloth</span></div>
    <div class="buy">
      <nav class="crumbs" aria-label="Breadcrumb"><a href="#/shop?dept=${product.dept}">${product.dept}</a><span aria-hidden="true">/</span><a href="#/shop?dept=${product.dept}&type=${product.type}">${product.type}</a></nav>
      <h1 class="d2">${product.title}</h1>
      <p class="price">${priceHtml(product)}</p>
      <p class="lead">${product.text}</p>
      <form id="buy" data-id="${product.id}" novalidate>
        <fieldset><legend>${single ? "Size" : "Choose your size"}</legend><div class="sizes">${product.sizes
          .map(([size, left]) => `<label><input type="radio" name="size" value="${size}" ${left ? "" : "disabled"} ${single && left ? "checked" : ""}><span>${sizeName(size)}</span></label>`)
          .join("")}</div><p class="note" id="size-note" role="status"></p></fieldset>
        <div class="actions"><button class="btn wide" ${inStock(product) ? "" : "disabled"}>${inStock(product) ? "Add to bag" : "Sold out"}</button></div>
      </form>
      <div class="facts">
        <details open><summary>Delivery and payment</summary><p>Delivery is free. Pay in cash when your order arrives. You can follow every step from our door to yours.</p></details>
        <details><summary>Changed your mind?</summary><p>You can cancel an order yourself at any time before it is shipped.</p></details>
        <details><summary>Colour</summary><p>${product.colour}. <a class="link" href="#/shop?dye=${dye.id}">See everything in ${dye.id}</a></p></details>
      </div>
    </div></section>
    <section class="section"><div class="wrap head"><h2 class="d2">Goes well with it</h2></div>
      <div class="rail" tabindex="0" role="region" aria-label="Goes well with it">${goesWith(product).map((other) => cardHtml(other)).join("")}</div></section>`;
};

// ---------- Bag ----------
const bagTotals = (lines = state.bag) => {
  const full = lines.reduce((sum, { id, quantity }) => sum + byId(id).price * quantity, 0);
  const now = lines.reduce((sum, { id, quantity }) => sum + byId(id).now * quantity, 0);
  return { full, now, saved: full - now, count: lines.reduce((sum, { quantity }) => sum + quantity, 0) };
};
const stockOf = (id, size) => byId(id).sizes.find(([name]) => name === size)[1];

const addToBag = (id, size) => {
  const line = state.bag.find((item) => item.id === id && item.size === size);
  if ((line?.quantity ?? 0) >= stockOf(id, size)) {
    toast(`Only ${stockOf(id, size)} left in this size`);
    return false;
  }
  if (line) line.quantity += 1;
  else state.bag.push({ id, size, quantity: 1 });
  renderHeader();
  return true;
};

const totalsHtml = ({ full, now, saved }) => `<dl><div><dt>Pieces</dt><dd>${money(full)}</dd></div>
  ${saved ? `<div><dt>You save</dt><dd class="good">−${money(saved)}</dd></div>` : ""}
  <div><dt>Delivery</dt><dd>Free</dd></div><div class="grand"><dt>Total</dt><dd>${money(now)}</dd></div></dl>`;

const renderBag = () => {
  const totals = bagTotals();
  const lines = state.bag
    .map(({ id, size, quantity }, i) => {
      const product = byId(id);
      return `<li class="item"><a href="#/product/${id}" tabindex="-1" aria-hidden="true"><img src="${photo(product, 180)}" alt=""></a><div><h3><a href="#/product/${id}">${product.title}</a></h3>
        <div class="ctl">${product.sizes.length > 1 ? `<select data-line="${i}" aria-label="Size of ${product.title}">${product.sizes.map(([name, left]) => `<option ${name === size ? "selected" : ""} ${left ? "" : "disabled"}>${name}</option>`).join("")}</select>` : ""}
          <div class="qty"><button type="button" data-less="${i}" aria-label="One less ${product.title}" ${quantity === 1 ? "disabled" : ""}>−</button><output>${quantity}</output><button type="button" data-more="${i}" aria-label="One more ${product.title}" ${quantity >= stockOf(id, size) ? "disabled" : ""}>+</button></div></div>
        <button type="button" class="rm" data-remove="${i}">Remove<span class="sr"> ${product.title}</span></button></div>
        <p class="price">${money(product.now * quantity)}</p></li>`;
    })
    .join("");
  $("#bag").innerHTML = `<div class="panel-head"><h2 class="d3" id="bag-title">Your bag${totals.count ? ` (${totals.count})` : ""}</h2><button type="button" class="icon" data-close aria-label="Close bag">${icon.close}</button></div>
    ${
      state.bag.length
        ? `<ul class="lines">${lines}</ul><div class="sum">${totalsHtml(totals)}<a class="btn wide" href="#/checkout">Check out</a></div>`
        : `<div class="empty" style="flex:1;display:grid;place-content:center"><h3 class="d2">Nothing in here yet</h3><p>Pick a colour and see where it takes you.</p><a class="btn" href="#/shop">Start shopping</a></div>`
    }`;
};

const openDialog = (id) => {
  const dialog = $(id);
  if (!dialog.open) dialog.showModal();
  document.body.classList.add("locked");
};
const closeDialogs = () => $$("dialog[open]").forEach((dialog) => dialog.close());
const openBag = () => {
  renderBag();
  openDialog("#bag");
};

// ---------- Checkout and order ----------
const FIELDS = [
  ["firstName", "First name", "given-name", /\S/, "Enter your first name"],
  ["lastName", "Last name", "family-name", /\S/, "Enter your last name"],
  ["street", "House and street", "street-address", /\S{1}.{3,}/, "Enter your house number and street", "full"],
  ["city", "City", "address-level2", /\S/, "Enter your city"],
  ["state", "State", "address-level1", /\S/, "Enter your state"],
  ["pin", "PIN code", "postal-code", /^[1-9]\d{5}$/, "Enter the 6 digits of your PIN code"],
  ["mobile", "Mobile number", "tel", /^\+?\d{10,15}$/, "Enter 10 digits, such as 9876543210"],
];

const checkoutView = () => {
  if (!state.bag.length) {
    return `<div class="wrap section"><div class="empty"><h1 class="d2">Your bag is empty</h1><p>Add something you like, then come back here.</p><a class="btn" href="#/shop">Start shopping</a></div></div>`;
  }
  const totals = bagTotals();
  return `<div class="wrap checkout"><form id="checkout" novalidate>
      <h1 class="d1">Nearly yours</h1>
      <h2 class="d3" style="margin-top:2.5rem">Where should it go?</h2>
      <div class="fields">${FIELDS.map(([name, label, auto, , , wide]) => `<div class="field ${wide ?? ""}"><label for="f-${name}">${label}</label><input id="f-${name}" name="${name}" autocomplete="${auto}" ${["pin", "mobile"].includes(name) ? 'inputmode="numeric"' : ""} aria-describedby="e-${name}"><p class="bad" id="e-${name}"></p></div>`).join("")}</div>
      <fieldset class="pay"><legend class="d3">How would you like to pay?</legend>
        <label><input type="radio" name="pay" checked><span><b>Cash on delivery</b>Pay the courier when it arrives</span></label>
        <label><input type="radio" name="pay" disabled><span><b>Card or UPI</b>Coming soon</span></label></fieldset>
      <button class="btn wide">Place order, ${money(totals.now)}</button></form>
    <aside class="summary" aria-label="Order summary"><h2 class="d3">${plural(totals.count, "piece")}</h2>
      <ul>${state.bag.map(({ id, size, quantity }) => `<li class="item"><img src="${photo(byId(id), 140)}" alt=""><div><h3>${byId(id).title}</h3><p class="small">${sizeName(size)}, quantity ${quantity}</p></div><p class="price">${money(byId(id).now * quantity)}</p></li>`).join("")}</ul>
      ${totalsHtml(totals)}</aside></div>`;
};

const orderView = () => {
  const { order } = state;
  if (!order) return lostView();
  const { step } = order;
  return `<section class="done"><div class="wrap"><h1 class="d1">${step === 4 ? "It’s with you" : `Thank you, ${escapeHtml(order.name)}`}</h1>
      <p class="lead">Order ${order.number} is going to ${escapeHtml(order.place)}. Please keep ${money(order.total)} in cash ready for the courier.</p></div></section>
    <div class="wrap section" style="padding-top:3rem"><h2 class="d2">Follow the thread</h2>
      <ol class="track">${STATUSES.map(([name, text], i) => `<li class="${i < step ? "past" : i === step ? "now" : ""}" ${i === step ? 'aria-current="step"' : ""}><b>${name}</b><span class="soft">${i <= step ? text : "Not yet"}</span></li>`).join("")}</ol>
      ${step < 4 ? `<div class="demo"><p><b>For the demo.</b> In the real shop, staff move the order forward from the admin pages.</p><button type="button" class="btn line" id="advance">Move to “${STATUSES[step + 1][0]}”</button></div>` : '<a class="btn" href="#/shop">Keep shopping</a>'}
    </div>`;
};

const lostView = () => `<div class="wrap section"><div class="empty"><h1 class="d2">This thread ends here</h1><p>We could not find that page. It may have moved.</p><a class="btn" href="#/">Go to the home page</a></div></div>`;

// ---------- Search ----------
const searchFor = (text) => {
  const words = text.toLowerCase().split(/\s+/).filter(Boolean);
  if (!words.length) return [];
  // Only the start of a word counts, so "red" does not find "gathered". A match in the name beats one in the text.
  const has = (text, word) => text.toLowerCase().split(/[^a-z0-9]+/).some((part) => part.startsWith(word));
  const score = (product, word) =>
    has(`${product.title} ${product.colour} ${product.type}`, word) ? 3 : has(`${product.dept} ${dyeOf(product).id}`, word) ? 2 : has(product.text, word) ? 1 : 0;
  return PRODUCTS.map((product) => [product, words.map((word) => score(product, word))])
    .filter(([, scores]) => scores.every(Boolean))
    .sort((a, b) => b[1].reduce((sum, n) => sum + n) - a[1].reduce((sum, n) => sum + n))
    .map(([product]) => product);
};
const renderHits = (text) => {
  const hits = searchFor(text);
  $("#hits").innerHTML = !text.trim()
    ? ""
    : hits.length
      ? `<p style="margin-top:1.25rem" role="status">${plural(hits.length, "piece")} found</p><div class="hits">${hits.slice(0, 12).map((product) => cardHtml(product)).join("")}</div>`
      : `<p class="lead" style="margin-top:1.5rem" role="status">Nothing for “${escapeHtml(text)}”. Try a colour, such as red, or a type, such as boots.</p>`;
};
const openSearch = () => {
  $("#search").innerHTML = `<div class="wrap"><div class="search-box"><input type="search" id="q" aria-label="Search the shop" placeholder="What are you after?" autocomplete="off"><button type="button" class="icon" data-close aria-label="Close search">${icon.close}</button></div>
    <div class="tips"><span>Try</span>${["silk", "leather", "blue dress", "denim", "gold"].map((tip) => `<button type="button" data-tip="${tip}">${tip}</button>`).join("")}</div><div id="hits"></div></div>`;
  openDialog("#search");
  $("#q").focus();
};

// ---------- Header, footer and menu ----------
const LINKS = [["Women", "#/shop?dept=Women"], ["Men", "#/shop?dept=Men"], ["Accessories", "#/shop?dept=Accessories"], ["Sale", "#/shop?sale=1"]];

const renderHeader = () => {
  const { count } = bagTotals();
  const here = location.hash;
  $("#header").innerHTML = `<div class="wrap bar"><button type="button" class="icon menu-open" data-open="menu" aria-label="Open menu">${icon.menu}</button>
    <a class="logo" href="#/" aria-label="Taana, home">taana</a>
    <nav class="nav" aria-label="Shop">${LINKS.map(([label, href]) => `<a href="${href}" ${here.startsWith(href) ? 'aria-current="page"' : ""}>${label}</a>`).join("")}</nav>
    <div class="tools"><button type="button" class="icon" data-open="search" aria-label="Search">${icon.search}</button>
    <button type="button" class="bag-open" data-open="bag" aria-label="Bag, ${plural(count, "piece")}">${icon.bag}<span>${count || ""}</span></button></div></div>`;
};

const renderFooter = () => {
  const list = (dept, types) => `<nav aria-label="${dept}"><h2>${dept}</h2><ul>${types.map((type) => `<li><a href="#/shop?dept=${dept}&type=${type}">${type}</a></li>`).join("")}</ul></nav>`;
  $("#footer").innerHTML = `<div class="warp" aria-hidden="true">${DYES.map((dye) => `<span style="--c:${dye.strip ? "#fff" : dye.hex}"></span>`).join("")}</div>
    <div class="wrap foot"><p class="lead">Taana is the warp: the long threads a cloth is built on. Everything else is woven across them.</p>
    ${list("Women", ["Dresses", "Coats", "Tops", "Jeans", "Sarees"])}${list("Men", ["Shirts", "Jackets", "Suits", "Jeans", "T-shirts"])}${list("Accessories", ["Boots", "Heels", "Handbags", "Watches", "Sunglasses"])}</div>
    <div class="sign wrap" aria-hidden="true">taana</div>`;
};

const renderMenu = () => {
  $("#menu").innerHTML = `<div style="display:flex;justify-content:space-between;align-items:center"><span class="logo">taana</span><button type="button" class="icon" data-close aria-label="Close menu">${icon.close}</button></div>
    <nav aria-label="Shop">${LINKS.map(([label, href]) => `<a class="d2" href="${href}">${label}</a>`).join("")}</nav><p>Free delivery on every order.<br>Pay in cash when it arrives.</p>`;
};

// ---------- Pages ----------
let pressedPhoto;
let shownPage;

const render = () => {
  const [path, query = ""] = location.hash.replace(/^#/, "").split("?");
  const [, page = "", id] = path.split("/");
  document.title = "Taana | Start with a colour";
  applyDye(state.dye);
  const views = { "": homeView, shop: () => shopView(new URLSearchParams(query)), product: () => productView(id), checkout: checkoutView, order: orderView };
  $("#main").innerHTML = (views[page] ?? lostView)();
  $("#header").classList.toggle("on-dye", page === "");
  renderHeader();
  // Changing a filter keeps the scroll position. A new page starts at the top.
  if (shownPage !== path) scrollTo({ top: 0, behavior: "instant" });
  shownPage = path;
};

const go = () => {
  if (!/^#(\/|$)/.test(location.hash) && location.hash) return;
  closeDialogs();
  const first = shownPage === undefined;
  const samePage = shownPage === location.hash.replace(/^#/, "").split("?")[0];
  const finish = () => {
    if (!first && !samePage) $("#main").focus({ preventScroll: true });
  };
  if (first || samePage || !document.startViewTransition || calm.matches) {
    render();
    return finish();
  }
  const from = pressedPhoto;
  pressedPhoto = undefined;
  if (from) from.style.viewTransitionName = "photo";
  const change = document.startViewTransition(() => {
    if (from) from.style.viewTransitionName = "";
    render();
    const to = $(".big-shot");
    if (from && to) to.style.viewTransitionName = "photo";
  });
  change.updateCallbackDone.then(finish);
  change.finished.finally(() => $(".big-shot")?.style.removeProperty("view-transition-name"));
};

const setFilter = (key, value) => {
  const query = new URLSearchParams(location.hash.split("?")[1]);
  if (value) query.set(key, value);
  else query.delete(key);
  if (key === "dept") query.delete("type");
  location.hash = query.size ? `/shop?${query}` : "/shop";
};

const refreshPack = () => {
  $$("[data-pack]").forEach((control) => {
    const on = state.packed.has(Number(control.dataset.pack));
    if (control.type === "checkbox") control.checked = on;
    else control.setAttribute("aria-pressed", on);
  });
  $("#pack-total").textContent = money(packTotal());
  const button = $("#pack-add");
  button.disabled = state.packed.size === 0;
  button.textContent = state.packed.size ? `Add ${plural(state.packed.size, "piece")} to bag` : "Pick a piece first";
};
const togglePack = (index) => {
  if (!state.packed.delete(index)) state.packed.add(index);
  refreshPack();
};

// ---------- Events ----------
document.addEventListener("click", (event) => {
  const link = event.target.closest("a[href^='#/product/']");
  if (link) pressedPhoto = link.closest(".card")?.querySelector(".shot");
  // The same address again does not change the hash, so close the panel by hand.
  if (event.target.closest("dialog a")) closeDialogs();

  const button = event.target.closest("button");
  if (event.target.matches("dialog")) event.target.close();
  if (!button) return;
  const { dataset } = button;

  if (dataset.dye) {
    if (button.closest(".hero")) chooseDye(dataset.dye);
    else setFilter("dye", button.getAttribute("aria-pressed") === "true" ? "" : dataset.dye);
  } else if ("quick" in dataset) {
    const box = button.parentElement;
    const product = $("[data-add]", box);
    if (product && $$("[data-add]", box).length === 1) return void (addToBag(product.dataset.add, product.dataset.size) && openBagSoon());
    button.setAttribute("aria-expanded", box.classList.toggle("open"));
  } else if (dataset.add) {
    if (addToBag(dataset.add, dataset.size)) openBagSoon();
  } else if (dataset.open) {
    ({ bag: openBag, search: openSearch, menu: () => (renderMenu(), openDialog("#menu")) })[dataset.open]();
  } else if ("close" in dataset) closeDialogs();
  else if (dataset.pack) togglePack(Number(dataset.pack));
  else if (dataset.tip) {
    $("#q").value = dataset.tip;
    renderHits(dataset.tip);
    $("#q").focus();
  } else if (dataset.remove || dataset.more || dataset.less) {
    const index = Number(dataset.remove ?? dataset.more ?? dataset.less);
    if (dataset.remove) state.bag.splice(index, 1);
    else state.bag[index].quantity += dataset.more ? 1 : -1;
    renderBag();
    renderHeader();
    const key = dataset.remove ? null : dataset.more ? "more" : "less";
    (key && $(`[data-${key}="${index}"]:not([disabled])`, $("#bag")) ? $(`[data-${key}="${index}"]`, $("#bag")) : $("[data-close]", $("#bag"))).focus();
  } else if (button.id === "pack-add") {
    const added = PACK.filter(({ id }, i) => {
      if (!state.packed.has(i)) return false;
      const sizes = byId(id).sizes.filter(([, left]) => left > 0);
      return addToBag(id, sizes[Math.floor((sizes.length - 1) / 2)][0]);
    });
    if (added.length) openBag();
  } else if (button.id === "advance") {
    state.order.step += 1;
    render();
    ($("#advance") ?? $("#main")).focus({ preventScroll: true });
  }
});

const openBagSoon = () => {
  closeDialogs();
  openBag();
};

document.addEventListener("change", (event) => {
  const { target } = event;
  if (target.type === "checkbox" && target.dataset.pack) togglePack(Number(target.dataset.pack));
  else if (target.closest("#filters")) setFilter(target.name, target.type === "checkbox" ? (target.checked ? "1" : "") : target.value);
  else if (target.dataset.line) {
    const line = state.bag[Number(target.dataset.line)];
    const twin = state.bag.find((item) => item !== line && item.id === line.id && item.size === target.value);
    const left = stockOf(line.id, target.value);
    if (twin) {
      twin.quantity = Math.min(twin.quantity + line.quantity, left);
      state.bag.splice(state.bag.indexOf(line), 1);
    } else {
      line.size = target.value;
      line.quantity = Math.min(line.quantity, left);
    }
    renderBag();
    renderHeader();
  } else if (target.name === "size") {
    const left = stockOf(target.form.dataset.id, target.value);
    const note = $("#size-note");
    note.className = "note";
    note.textContent = left <= 3 ? `Only ${left} left in this size` : "In stock";
  }
});

document.addEventListener("input", (event) => {
  const { target } = event;
  if (target.id === "q") renderHits(target.value);
  // Clear an error as soon as it is fixed. Doing it later would move the button under the customer's finger.
  if (target.closest("#checkout") && target.getAttribute("aria-invalid") === "true") checkField(FIELDS.find(([name]) => name === target.name));
});

const checkField = ([name, , , pattern, message]) => {
  const input = $(`#f-${name}`);
  const value = input.value.trim();
  const valid = pattern.test(name === "mobile" ? value.replace(/[\s-]/g, "") : value);
  input.setAttribute("aria-invalid", !valid);
  $(`#e-${name}`).textContent = valid ? "" : message;
  return valid;
};
document.addEventListener("focusout", (event) => {
  const field = event.target.closest?.("#checkout") && FIELDS.find(([name]) => name === event.target.name);
  if (field && event.target.value) checkField(field);
});

document.addEventListener("submit", (event) => {
  event.preventDefault();
  const form = event.target;
  if (form.id === "buy") {
    const size = new FormData(form).get("size");
    if (!size) {
      $("#size-note").className = "note bad";
      $("#size-note").textContent = "Choose a size first";
      return $("input[name=size]:not(:disabled)", form).focus();
    }
    if (addToBag(form.dataset.id, size)) openBag();
  } else if (form.id === "checkout") {
    const wrong = FIELDS.filter((field) => !checkField(field));
    if (wrong.length) return $(`#f-${wrong[0][0]}`).focus();
    const data = new FormData(form);
    state.order = { number: `TN-${String(Date.now()).slice(-6)}`, name: data.get("firstName").trim(), place: data.get("city").trim(), total: bagTotals().now, step: 0 };
    state.bag = [];
    location.hash = "/order";
  }
});

// Bigger photo of the cloth under the pointer.
document.addEventListener("pointermove", (event) => {
  const box = event.target.closest?.(".big-shot");
  if (box && event.pointerType === "mouse") {
    const area = box.getBoundingClientRect();
    box.classList.add("zoom");
    $("img", box).style.transformOrigin = `${((event.clientX - area.left) / area.width) * 100}% ${((event.clientY - area.top) / area.height) * 100}%`;
  }
  const row = event.target.closest?.("[data-peek]");
  const peek = $(".peek");
  if (!peek) return;
  const show = Boolean(row) && event.pointerType === "mouse" && innerWidth > 860;
  peek.classList.toggle("on", show);
  if (show) {
    if (peek.dataset.src !== row.dataset.peek) {
      peek.dataset.src = row.dataset.peek;
      peek.innerHTML = `<img src="${row.dataset.peek}" alt="">`;
    }
    const top = Math.min(Math.max(event.clientY - 170, 80), innerHeight - 350);
    peek.style.transform = `translate(${Math.min(event.clientX + 40, innerWidth - 300)}px, ${top}px)`;
  }
});
document.addEventListener("pointerout", (event) => {
  const box = event.target.closest?.(".big-shot");
  if (box && !box.contains(event.relatedTarget)) box.classList.remove("zoom");
});

// Swipe the hero to change its colour on a phone.
let swipeStart;
document.addEventListener("touchstart", (event) => {
  swipeStart = event.target.closest(".stage") ? [event.touches[0].clientX, event.touches[0].clientY] : null;
}, { passive: true });
document.addEventListener("touchend", (event) => {
  if (!swipeStart) return;
  const dx = event.changedTouches[0].clientX - swipeStart[0];
  const dy = event.changedTouches[0].clientY - swipeStart[1];
  if (Math.abs(dx) < 50 || Math.abs(dx) < Math.abs(dy) * 1.5) return;
  const next = (DYES.indexOf(state.dye) + (dx < 0 ? 1 : -1) + DYES.length) % DYES.length;
  chooseDye(DYES[next].id);
}, { passive: true });

$$("dialog").forEach((dialog) => dialog.addEventListener("close", () => document.body.classList.toggle("locked", Boolean($("dialog[open]")))));
addEventListener("resize", fitWord);
addEventListener("hashchange", go);
$(".skip").addEventListener("click", (event) => {
  event.preventDefault();
  $("#main").focus();
});

renderFooter();
go();
// Load the other models early, so changing colour feels instant.
addEventListener("load", () => DYES.forEach(({ id }) => (new Image().src = `assets/${id}.webp`)));
