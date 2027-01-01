import { readFileSync } from "node:fs";
import { buffer } from "node:stream/consumers";
import PDFDocument from "pdfkit";
import type { Order } from "../models/order.model.ts";
import { dayInIndia } from "../utils/day.ts";

// Draws an invoice on A4. All positions are in points: 72 are one inch, and zero is at the top left.
// Everything comes from the order, so the same order always gives the same invoice.

const readFont = (name: string) => readFileSync(new URL(`../../assets/fonts/${name}.ttf`, import.meta.url));
const FONTS = {
  regular: readFont("archivo"),
  bold: readFont("archivo-bold"),
  wide: readFont("archivo-wide"),
  regularHindi: readFont("noto-sans"),
  boldHindi: readFont("noto-sans-bold"),
};
// What the website's font can write. A text with anything else, such as a name in Hindi, uses the other font.
const IN_ARCHIVO = /^[ -~\u00a0-\u017f–—‘’“”•…−₹]*$/;

// The colours of the website, see docs/06-frontend/02-design-system.md.
const INK = "#16182d";
const INK_SOFT = "#51546b";
const LINE = "#dcdeea";
const MIST = "#f3f4f9";
const INDIGO_DEEP = "#1d1f63";
const MARIGOLD = "#f5ae1b";
const MADDER = "#b0202c";

const WIDTH = 595.28;
const HEIGHT = 841.89;
const LEFT = 48;
const RIGHT = WIDTH - LEFT;
const INNER = RIGHT - LEFT;
// Below this is the footer.
const BOTTOM = HEIGHT - 72;

const CELL = 10;
const COLUMNS = {
  item: { x: LEFT + CELL, width: 210 },
  price: { x: 272, width: 68, align: "right" },
  quantity: { x: 344, width: 44, align: "right" },
  discount: { x: 392, width: 68, align: "right" },
  amount: { x: 464, width: RIGHT - CELL - 464, align: "right" },
} as const;

const money = new Intl.NumberFormat("en-IN", { style: "currency", currency: "INR", maximumFractionDigits: 0 });
const day = new Intl.DateTimeFormat("en-IN", { dateStyle: "long", timeZone: "Asia/Kolkata" });
const minus = (amount: number) => (amount > 0 ? `−${money.format(amount)}` : "–");

type Style = {
  size?: number;
  font?: "regular" | "bold" | "wide";
  color?: string;
  align?: "left" | "right";
  width?: number;
};
type Pen = ReturnType<typeof createPen>;

const createPen = (doc: PDFKit.PDFDocument) => {
  const prepare = (text: string, { size = 9.5, font = "regular", color = INK }: Style) => {
    const clean = text.replace(/\s+/g, " ").trim();
    const name = IN_ARCHIVO.test(clean) ? font : font === "regular" ? "regularHindi" : "boldHindi";
    doc.font(name).fontSize(size).fillColor(color);
    return clean;
  };
  const options = ({ width = INNER, align = "left" }: Style) => ({ width, align, lineGap: 1.5 });
  return {
    /** Writes a text, and gives back where it ends. */
    write: (text: string, x: number, y: number, style: Style = {}) => {
      doc.text(prepare(text, style), x, y, options(style));
      return doc.y;
    },
    heightOf: (text: string, style: Style = {}) => doc.heightOfString(prepare(text, style), options(style)),
    line: (y: number, from = LEFT, color = LINE) =>
      doc.moveTo(from, y).lineTo(RIGHT, y).lineWidth(0.75).strokeColor(color).stroke(),
    box: (x: number, y: number, width: number, height: number, color: string) =>
      doc.rect(x, y, width, height).fill(color),
  };
};

// The edge of woven cloth, as at the top of the website.
const drawSelvedge = (doc: PDFKit.PDFDocument, pen: Pen) => {
  pen.box(0, 0, WIDTH, 10, INDIGO_DEEP);
  doc.moveTo(0, 5).lineTo(WIDTH, 5).lineWidth(1.75).dash(12, { space: 5 }).strokeColor(MARIGOLD).stroke().undash();
};

const drawFacts = (pen: Pen, facts: [string, string][], top: number) => {
  const x = 330;
  let y = top;
  for (const [label, value] of facts) {
    pen.write(label, x, y, { color: INK_SOFT, width: 90 });
    y = pen.write(value, x + 90, y, { font: "bold", align: "right", width: RIGHT - x - 90 }) + 2;
  }
  return y;
};

const drawParty = (pen: Pen, title: string, name: string, lines: string[], x: number, top: number) => {
  const width = INNER / 2 - 20;
  let y = pen.write(title, x, top, { color: INK_SOFT, width }) + 3;
  y = pen.write(name, x, y, { font: "bold", size: 10.5, width }) + 1;
  for (const line of lines) y = pen.write(line, x, y, { width });
  return y;
};

const drawTableHead = (pen: Pen, y: number) => {
  pen.box(LEFT, y, INNER, 24, MIST);
  const titles = { item: "Item", price: "Price", quantity: "Quantity", discount: "Discount", amount: "Amount" };
  for (const [name, column] of Object.entries(COLUMNS)) {
    pen.write(titles[name as keyof typeof titles], column.x, y + 7, { ...column, font: "bold", size: 9 });
  }
  return y + 24;
};

type Item = Order["items"][number];

const ROW_SPACE = 9;
const title: Style = { ...COLUMNS.item, font: "bold" };
const details: Style = { ...COLUMNS.item, size: 8.5, color: INK_SOFT };
const describe = ({ brand, color, size }: Item) =>
  `${brand}, ${color}, ${size === "ONE SIZE" ? "one size" : `size ${size}`}`;
const rowHeight = (pen: Pen, item: Item) =>
  pen.heightOf(item.title, title) + 1 + pen.heightOf(describe(item), details) + 2 * ROW_SPACE;

const drawRow = (pen: Pen, item: Item, top: number) => {
  const { quantity, unitPrice, unitDiscountedPrice } = item;
  const y = top + ROW_SPACE;
  pen.write(money.format(unitPrice), COLUMNS.price.x, y, COLUMNS.price);
  pen.write(String(quantity), COLUMNS.quantity.x, y, COLUMNS.quantity);
  pen.write(minus((unitPrice - unitDiscountedPrice) * quantity), COLUMNS.discount.x, y, COLUMNS.discount);
  pen.write(money.format(unitDiscountedPrice * quantity), COLUMNS.amount.x, y, { ...COLUMNS.amount, font: "bold" });
  const end = pen.write(item.title, COLUMNS.item.x, y, title) + 1;
  const bottom = pen.write(describe(item), COLUMNS.item.x, end, details) + ROW_SPACE;
  pen.line(bottom);
  return bottom;
};

const TOTALS_HEIGHT = 130;

const drawTotals = (pen: Pen, order: Order, top: number) => {
  const { totalItems, totalPrice, discount, coupon, totalDiscountedPrice } = order;
  const x = 330;
  const width = RIGHT - CELL - x;
  const lines: [string, string][] = [
    [totalItems === 1 ? "1 item" : `${totalItems} items`, money.format(totalPrice - discount)],
    ...(coupon ? [[`Coupon ${coupon.code}`, minus(coupon.discount)] as [string, string]] : []),
    ["Delivery", "Free"],
  ];
  let y = top + 12;
  for (const [label, value] of lines) {
    // A coupon's code can be long.
    const end = pen.write(label, x, y, { color: INK_SOFT, width: width - 80 });
    pen.write(value, x, y, { align: "right", width });
    y = end + 4;
  }
  pen.line(y + 3, x, INK);
  y += 11;
  pen.write("Total", x, y, { font: "bold", size: 13, width });
  return pen.write(money.format(totalDiscountedPrice), x, y, { font: "bold", size: 13, align: "right", width });
};

const drawInvoice = (doc: PDFKit.PDFDocument, order: Order, invoice: NonNullable<Order["invoice"]>) => {
  const pen = createPen(doc);
  const { seller } = invoice;
  const to = order.shippingAddress;

  drawSelvedge(doc, pen);
  const nameEnd = pen.write(seller.name.toLowerCase(), LEFT, 40, { font: "wide", size: 25, color: INDIGO_DEEP, width: 260 });
  pen.write("Invoice", 330, 43, { font: "wide", size: 18, align: "right", width: RIGHT - 330 });

  const factsEnd = drawFacts(
    pen,
    [
      ["Invoice number", invoice.number],
      ["Invoice date", day.format(invoice.issuedAt)],
      ["Order number", order.orderNumber],
      ["Order date", day.format(order.createdAt)],
      ["Payment", order.paymentMethod === "COD" ? "Cash on delivery" : "Paid online"],
    ],
    82
  );
  // A long name of the shop needs several lines.
  let y = Math.max(nameEnd, factsEnd);

  if (order.status === "CANCELLED") {
    y = pen.write("This order was cancelled. This invoice is no longer valid.", LEFT, y + 14, {
      font: "bold", size: 11, color: MADDER,
    });
  }

  y += 18;
  pen.line(y);
  y += 16;
  const sellerLines = [seller.address, seller.email].filter((line) => line != null);
  const customerLines = [to.streetAddress, `${to.city}, ${to.state} ${to.zipCode}`, `Phone: ${to.mobile}`];
  y = Math.max(
    drawParty(pen, "Sold by", seller.name, sellerLines, LEFT, y),
    drawParty(pen, "Deliver to", `${to.firstName} ${to.lastName}`, customerLines, 330, y)
  );

  const nextPage = () => {
    doc.addPage();
    return 48;
  };
  y = drawTableHead(pen, y + 24);
  for (const item of order.items) {
    if (y + rowHeight(pen, item) > BOTTOM) y = drawTableHead(pen, nextPage());
    y = drawRow(pen, item, y);
  }
  // The totals stay together.
  if (y + TOTALS_HEIGHT > BOTTOM) y = nextPage();
  drawTotals(pen, order, y);

  // The number of pages is only known now.
  const { count } = doc.bufferedPageRange();
  for (let page = 0; page < count; page += 1) {
    doc.switchToPage(page);
    pen.line(HEIGHT - 56);
    const small: Style = { size: 8.5, color: INK_SOFT };
    pen.write("Prices include all taxes. Made by a computer, so it needs no signature.", LEFT, HEIGHT - 46, small);
    const text = count > 1 ? `${invoice.number}, page ${page + 1} of ${count}` : invoice.number;
    pen.write(text, LEFT, HEIGHT - 46, { ...small, align: "right" });
  }
};

/** The invoice as a PDF file. */
const createInvoicePdf = (order: Order, invoice: NonNullable<Order["invoice"]>): Promise<Buffer> => {
  const doc = new PDFDocument({
    size: "A4",
    // Without margins PDFKit never starts a page by itself.
    margin: 0,
    bufferPages: true,
    lang: "en-IN",
    displayTitle: true,
    info: {
      Title: `Invoice ${invoice.number}`,
      Author: invoice.seller.name,
      Subject: `Order ${order.orderNumber} of ${dayInIndia(order.createdAt)}`,
      CreationDate: invoice.issuedAt,
    },
  });
  for (const [name, font] of Object.entries(FONTS)) doc.registerFont(name, font);
  const file = buffer(doc);
  drawInvoice(doc, order, invoice);
  doc.end();
  return file;
};

export default createInvoicePdf;
