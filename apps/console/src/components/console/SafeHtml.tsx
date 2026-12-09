import type { ReactNode } from "react";

const SAFE_HREF = /^https?:\/\/[^\s"'<>\\]+$/i;

type Node = { tag: string; children: Array<Node | string> };

function safeHref(value: string): string | null {
  if (!SAFE_HREF.test(value)) return null;
  try {
    const url = new URL(value);
    if (url.username || url.password) return null;
    if (url.protocol !== "http:" && url.protocol !== "https:") return null;
    return url.toString();
  } catch {
    return null;
  }
}

function parse(html: string): Array<Node | string> {
  const root: Node = { tag: "root", children: [] };
  const stack: Node[] = [root];
  const pattern = /<\/?([a-z0-9]+)[^>]*>|[^<]+/gi;
  let match: RegExpExecArray | null = pattern.exec(html);
  while (match) {
    const token = match[0];
    const parent = stack[stack.length - 1] ?? root;
    if (!token.startsWith("<")) {
      parent.children.push(token);
    } else if (token.startsWith("</")) {
      if (stack.length > 1) stack.pop();
    } else {
      const tag = (match[1] ?? "").toLowerCase();
      const node: Node = { tag, children: [] };
      if (tag === "a") {
        const href = /href\s*=\s*"([^"]+)"/i.exec(token)?.[1] ?? "";
        node.children.push(href);
      }
      parent.children.push(node);
      if (tag !== "br") stack.push(node);
    }
    match = pattern.exec(html);
  }
  return root.children;
}

function renderNodes(nodes: Array<Node | string>, keyPrefix: string): ReactNode[] {
  return nodes.map((node, index) => {
    const key = `${keyPrefix}-${index}`;
    if (typeof node === "string") return <span key={key}>{node}</span>;
    const children = renderNodes(node.children.filter((child) => !(node.tag === "a" && typeof child === "string" && child.startsWith("http"))), key);
    if (node.tag === "br") return <br key={key} />;
    if (node.tag === "b" || node.tag === "strong") return <strong key={key}>{children}</strong>;
    if (node.tag === "i" || node.tag === "em") return <em key={key}>{children}</em>;
    if (node.tag === "u") return <u key={key}>{children}</u>;
    if (node.tag === "p") return <p key={key} className="mb-2">{children}</p>;
    if (node.tag === "ul") return <ul key={key} className="mb-2 list-disc pl-5">{children}</ul>;
    if (node.tag === "ol") return <ol key={key} className="mb-2 list-decimal pl-5">{children}</ol>;
    if (node.tag === "li") return <li key={key}>{children}</li>;
    if (node.tag === "a") {
      const href = node.children.find((child): child is string => typeof child === "string") ?? "";
      const safe = safeHref(href);
      if (!safe) return <span key={key}>{children}</span>;
      return (
        <a key={key} href={safe} target="_blank" rel="noreferrer" className="text-primary underline">
          {children}
        </a>
      );
    }
    return <span key={key}>{children}</span>;
  });
}

export function SafeHtml({ html }: { html: string }) {
  return <div className="text-sm leading-6 text-ink">{renderNodes(parse(html), "n")}</div>;
}
