import env from "../config/env.ts";

// Turns the parts of an email into HTML and plain text. Mail programs know little of modern HTML, so this uses
// tables and styles inside each element.

// The colours of the website, see docs/06-frontend/02-design-system.md.
const INK = "#16182d";
const INK_SOFT = "#51546b";
const LINE = "#dcdeea";
const MIST = "#f3f4f9";
const INDIGO = "#2c2f8f";
const INDIGO_DEEP = "#1d1f63";
const MARIGOLD = "#f5ae1b";
const FONT = "Archivo, 'Helvetica Neue', Helvetica, Arial, sans-serif";

type Item = { title: string; details: string; imageUrl: string; amount?: string };
type Block =
  | { text: string }
  | { facts: [label: string, value: string][] }
  | { items: Item[] }
  | { button: string; url: string }
  | { link: string; url: string };
type Content = {
  subject: string;
  title: string;
  /** Shown after the subject in the list of emails. */
  preview: string;
  blocks: Block[];
};

const escape = (text: string) =>
  text.replace(/[&<>"']/g, (sign) => `&#${sign.charCodeAt(0)};`).replaceAll("\n", "<br>");

const itemRow = ({ title, details, imageUrl, amount }: Item) => `
<tr>
  <td width="64" style="padding:12px 0;border-top:1px solid ${LINE};vertical-align:top"><img src="${escape(imageUrl)}" width="64" alt="" style="display:block;width:64px;border-radius:6px"></td>
  <td style="padding:12px;border-top:1px solid ${LINE};vertical-align:top"><strong>${escape(title)}</strong><br><span style="color:${INK_SOFT};font-size:14px">${escape(details)}</span></td>
  <td align="right" style="padding:12px 0;border-top:1px solid ${LINE};vertical-align:top;white-space:nowrap"><strong>${escape(amount ?? "")}</strong></td>
</tr>`;

const factRow = ([label, value]: [string, string]) => `
<tr>
  <td style="padding:4px 16px 4px 0;color:${INK_SOFT};vertical-align:top;white-space:nowrap">${escape(label)}</td>
  <td style="padding:4px 0;vertical-align:top"><strong>${escape(value)}</strong></td>
</tr>`;

const table = (rows: string, style = "") =>
  `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="margin:0 0 20px;${style}">${rows}</table>`;

const toHtmlBlock = (block: Block) => {
  if ("text" in block) return `<p style="margin:0 0 20px">${escape(block.text)}</p>`;
  if ("facts" in block) return table(block.facts.map(factRow).join(""));
  if ("items" in block) return table(block.items.map(itemRow).join(""), `border-bottom:1px solid ${LINE}`);
  const url = escape(block.url);
  if ("link" in block) {
    return `<p style="margin:0 0 20px"><a href="${url}" style="color:${INDIGO}">${escape(block.link)}</a></p>`;
  }
  return `<table role="presentation" cellpadding="0" cellspacing="0" style="margin:4px 0 24px"><tr><td style="background:${INDIGO};border-radius:4px"><a href="${url}" style="display:inline-block;padding:14px 28px;color:#ffffff;font-weight:bold;text-decoration:none">${escape(block.button)}</a></td></tr></table>`;
};

const toTextBlock = (block: Block) => {
  if ("text" in block) return block.text;
  if ("facts" in block) return block.facts.map(([label, value]) => `${label}: ${value}`).join("\n");
  if ("items" in block) {
    return block.items
      .map(({ title, details, amount }) => `- ${title} (${details})${amount ? `, ${amount}` : ""}`)
      .join("\n");
  }
  return `${"link" in block ? block.link : block.button}:\n${block.url}`;
};

const footer = [env.SHOP_NAME, env.SHOP_ADDRESS, env.SHOP_EMAIL].filter((line) => line !== undefined);

const layOut = ({ subject, title, preview, blocks }: Content) => ({
  subject,
  text: [title, ...blocks.map(toTextBlock), `--\n${footer.join("\n")}`].join("\n\n"),
  html: `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<meta name="color-scheme" content="light">
<title>${escape(subject)}</title>
</head>
<body style="margin:0;padding:0;background:${MIST};color:${INK};font-family:${FONT};font-size:16px;line-height:1.5">
<div style="display:none;max-height:0;overflow:hidden">${escape(preview)}</div>
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:${MIST}"><tr><td align="center" style="padding:24px 12px">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:600px;background:#ffffff;border-radius:6px;overflow:hidden;text-align:left">
<tr><td style="background:${INDIGO_DEEP};padding:20px 28px;border-bottom:3px dashed ${MARIGOLD}"><a href="${escape(env.CLIENT_URLS[0] ?? "")}" style="color:#ffffff;font-size:24px;font-weight:900;text-decoration:none">${escape(env.SHOP_NAME.toLowerCase())}</a></td></tr>
<tr><td style="padding:28px 28px 8px">
<h1 style="margin:0 0 16px;font-size:24px;line-height:1.25">${escape(title)}</h1>
${blocks.map(toHtmlBlock).join("\n")}
</td></tr>
</table>
<p style="max-width:600px;margin:20px auto 0;color:${INK_SOFT};font-size:13px">${footer.map(escape).join("<br>")}</p>
</td></tr></table>
</body>
</html>
`,
});

export { layOut };
export type { Block, Content };
