import { readFileSync, writeFileSync } from "node:fs";

const indexHtml = readFileSync("docs/index.html", "utf8");
const notFoundHtml = indexHtml
  .replace(/<title>[\s\S]*?<\/title>/i, "<title>Página não encontrada | AleMarco OBD2</title>")
  .replace(/<link\s+rel="canonical"[^>]*\/?\s*>/i, "")
  .replace(/<meta\s+name="robots"[^>]*\/?\s*>/i, '<meta name="robots" content="noindex, follow" />')
  .replace(/<meta\s+property="og:url"[^>]*\/?\s*>/i, "")
  .replace(/<meta\s+name="twitter:url"[^>]*\/?\s*>/i, "");

writeFileSync("docs/404.html", notFoundHtml);
console.log("docs/404.html criado com noindex.");
