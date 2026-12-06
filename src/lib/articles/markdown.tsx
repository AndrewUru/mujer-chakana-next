import Link from "next/link";
import type { ReactNode } from "react";
import { slugify } from "./types";

// Markdown mínimo para los artículos: ## y ### títulos, párrafos, listas (- y 1.),
// citas (>), **negrita**, *cursiva* y [enlaces](/ruta o https://…).
// Devuelve elementos React, nunca HTML: el texto siempre se escapa.

type Block =
  | { type: "h2" | "h3"; text: string; id: string }
  | { type: "p" | "quote"; text: string }
  | { type: "ul" | "ol"; items: string[] };

export type Heading = { id: string; text: string };

export function parseMarkdown(markdown: string): Block[] {
  const blocks: Block[] = [];
  const ids = new Set<string>();
  const uniqueId = (text: string) => {
    const base = slugify(text) || "seccion";
    let id = base;
    for (let n = 2; ids.has(id); n++) id = `${base}-${n}`;
    ids.add(id);
    return id;
  };
  let paragraph: string[] = [];
  let quote: string[] = [];
  let list: { type: "ul" | "ol"; items: string[] } | null = null;
  const flush = () => {
    if (paragraph.length) blocks.push({ type: "p", text: paragraph.join(" ") });
    if (quote.length) blocks.push({ type: "quote", text: quote.join(" ") });
    if (list) blocks.push(list);
    paragraph = []; quote = []; list = null;
  };

  for (const raw of markdown.replace(/\r\n?/g, "\n").split("\n")) {
    const line = raw.trim();
    if (!line) { flush(); continue; }
    const heading = /^(#{2,3})\s+(.+)$/.exec(line);
    if (heading) { flush(); const text = heading[2].trim(); blocks.push({ type: heading[1].length === 2 ? "h2" : "h3", text, id: uniqueId(text) }); continue; }
    const bullet = /^[-*]\s+(.+)$/.exec(line);
    const numbered = /^\d+[.)]\s+(.+)$/.exec(line);
    if (bullet || numbered) {
      const type = bullet ? "ul" : "ol";
      if (!list || list.type !== type) { flush(); list = { type, items: [] }; }
      list.items.push((bullet ?? numbered)![1]);
      continue;
    }
    if (line.startsWith(">")) { if (!quote.length) flush(); quote.push(line.replace(/^>\s?/, "")); continue; }
    // Una línea suelta tras una lista continúa el último elemento.
    if (list) { list.items[list.items.length - 1] += ` ${line}`; continue; }
    if (quote.length) flush();
    paragraph.push(line);
  }
  flush();
  return blocks;
}

export function articleHeadings(markdown: string): Heading[] {
  return parseMarkdown(markdown).flatMap(block => block.type === "h2" ? [{ id: block.id, text: block.text }] : []);
}

// Primer párrafo en texto plano: para comprobar que responde pronto a la búsqueda.
export function firstParagraph(markdown: string) {
  const block = parseMarkdown(markdown).find(item => item.type === "p");
  return block && "text" in block ? block.text.replace(/\*\*?|\[|\]\([^)]*\)/g, "") : "";
}

const INLINE = /(\*\*[^*]+\*\*|\*[^*\s][^*]*\*|\[[^\]]+\]\([^)\s]+\))/g;

function inline(text: string, keyPrefix: string): ReactNode[] {
  return text.split(INLINE).filter(Boolean).map((part, index) => {
    const key = `${keyPrefix}-${index}`;
    if (part.startsWith("**") && part.endsWith("**") && part.length > 4) return <strong key={key}>{part.slice(2, -2)}</strong>;
    if (part.startsWith("*") && part.endsWith("*") && part.length > 2) return <em key={key}>{part.slice(1, -1)}</em>;
    const link = /^\[([^\]]+)\]\(([^)\s]+)\)$/.exec(part);
    if (link) {
      const [, label, href] = link;
      if (href.startsWith("/") && !href.startsWith("//")) return <Link key={key} href={href}>{label}</Link>;
      if (/^https:\/\//.test(href)) return <a key={key} href={href} target="_blank" rel="noopener noreferrer">{label}</a>;
      return label; // Cualquier otro esquema (javascript:, data:…) se muestra como texto.
    }
    return part;
  });
}

export function ArticleBody({ markdown }: { markdown: string }) {
  return <>{parseMarkdown(markdown).map((block, index) => {
    const key = `b${index}`;
    switch (block.type) {
      case "h2": return <h2 key={key} id={block.id}>{block.text}</h2>;
      case "h3": return <h3 key={key} id={block.id}>{block.text}</h3>;
      case "quote": return <blockquote key={key}><p>{inline(block.text, key)}</p></blockquote>;
      case "ul": return <ul key={key}>{block.items.map((item, i) => <li key={i}>{inline(item, `${key}-${i}`)}</li>)}</ul>;
      case "ol": return <ol key={key}>{block.items.map((item, i) => <li key={i}>{inline(item, `${key}-${i}`)}</li>)}</ol>;
      default: return <p key={key}>{inline(block.text, key)}</p>;
    }
  })}</>;
}
