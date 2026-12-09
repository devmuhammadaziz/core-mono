"use client";

import { useRef, useState } from "react";
import { Link1, TextBold, TextItalic } from "iconsax-react";
import { SafeHtml } from "@/components/console/SafeHtml";
import { Button } from "@/components/ui/Button";
import { Input } from "@/components/ui/Input";

function mark(value: string, start: number, end: number, tag: "b" | "i"): string {
  const selected = value.slice(start, end) || "text";
  return `${value.slice(0, start)}<${tag}>${selected}</${tag}>${value.slice(end)}`;
}

export function BroadcastEditor({
  value,
  onChange,
  disabled,
}: {
  value: string;
  onChange: (value: string) => void;
  disabled?: boolean;
}) {
  const ref = useRef<HTMLTextAreaElement>(null);
  const [linkOpen, setLinkOpen] = useState(false);
  const [link, setLink] = useState("");

  function apply(tag: "b" | "i") {
    const field = ref.current;
    if (!field) return;
    onChange(mark(value, field.selectionStart, field.selectionEnd, tag));
  }

  function insertLink() {
    const href = link.trim();
    if (!/^https?:\/\//i.test(href)) return;
    const field = ref.current;
    const start = field?.selectionStart ?? value.length;
    const end = field?.selectionEnd ?? value.length;
    const selected = value.slice(start, end) || "link";
    onChange(`${value.slice(0, start)}<a href="${href}">${selected}</a>${value.slice(end)}`);
    setLink("");
    setLinkOpen(false);
  }

  return (
    <div className="flex flex-col gap-3">
      <div className="flex gap-1">
        <button type="button" className="inline-flex size-10 items-center justify-center rounded-[12px] text-ink hover:bg-canvas" aria-label="Bold" disabled={disabled} onClick={() => apply("b")}>
          <TextBold size={20} color="currentColor" />
        </button>
        <button type="button" className="inline-flex size-10 items-center justify-center rounded-[12px] text-ink hover:bg-canvas" aria-label="Italic" disabled={disabled} onClick={() => apply("i")}>
          <TextItalic size={20} color="currentColor" />
        </button>
        <button type="button" className="inline-flex size-10 items-center justify-center rounded-[12px] text-ink hover:bg-canvas" aria-label="Insert link" disabled={disabled} onClick={() => setLinkOpen((open) => !open)}>
          <Link1 size={20} color="currentColor" />
        </button>
      </div>
      {linkOpen ? (
        <div className="flex items-end gap-2">
          <Input label="Link URL" value={link} onChange={(event) => setLink(event.target.value)} placeholder="https://" />
          <Button type="button" size="sm" variant="secondary" onClick={insertLink}>Insert</Button>
        </div>
      ) : null}
      <textarea
        ref={ref}
        value={value}
        disabled={disabled}
        maxLength={8000}
        onChange={(event) => onChange(event.target.value)}
        className="field-focus min-h-36 w-full rounded-[12px] border border-border bg-surface px-3.5 py-3 text-[15px] text-ink outline-none disabled:opacity-50"
        aria-label="Broadcast message"
      />
      <p className="text-right text-[13px] tabular-nums text-muted">{value.length}/8000</p>
      <div className="rounded-[12px] bg-canvas p-3">
        <p className="mb-2 text-xs font-medium uppercase tracking-wide text-muted">Preview</p>
        {value.trim() ? <SafeHtml html={value} /> : <p className="text-sm text-muted">The message preview shows here.</p>}
      </div>
    </div>
  );
}
