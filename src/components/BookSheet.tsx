"use client";

import { Bookmark, Copy, Search, Trash2 } from "lucide-react";
import { useDeferredValue, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { useSettings } from "@/hooks/useSettings";
import { copyText } from "@/lib/copy";
import type { Mark, TextRange } from "@/lib/marks";
import { searchBook } from "@/lib/search";
import type { Block } from "@/lib/types";
import { SWATCH } from "./MarkToolbar";
import { Choice, IconButton, Sheet } from "./ui";

export type ContentsItem = { title: string; offset: number; percent: number };

type Props = {
  blocks: Block[];
  items: ContentsItem[];
  /** Kitobda bo'limlar yo'q, ro'yxat foizlardan yig'ilgan. */
  generated: boolean;
  offset: number;
  timeLeft: string;
  marks: Mark[];
  percentOf: (range: Pick<TextRange, "start">) => number;
  onSelect: (offset: number) => void;
  onOpenMark: (mark: Mark) => void;
  onOpenFound: (range: TextRange) => void;
  onRemoveMark: (id: string) => void;
  onClose: () => void;
};

type Tab = "contents" | "marks" | "search";

/** Kitob bo'ylab yurish: mundarija, belgilar va qidiruv bitta oynada. */
export function BookSheet(props: Props) {
  const { t } = useSettings();
  const [tab, setTab] = useState<Tab>("contents");
  const { marks } = props;
  return (
    <Sheet title={t.book} closeLabel={t.close} onClose={props.onClose}>
      <Choice
        value={tab}
        options={[["contents", t.contents], ["marks", marks.length > 0 ? `${t.marks} ${marks.length}` : t.marks], ["search", t.search]]}
        onChange={setTab}
        stretch
      />
      <div className="mt-3 min-h-64">
        {tab === "contents" && <Contents {...props} />}
        {tab === "marks" && <Marks {...props} />}
        {tab === "search" && <SearchBook {...props} />}
      </div>
    </Sheet>
  );
}

function Contents({ items, generated, offset, timeLeft, onSelect }: Props) {
  const { t } = useSettings();
  const currentRef = useRef<HTMLButtonElement>(null);
  const current = Math.max(0, items.findLastIndex((item) => item.offset <= offset + 1));

  // Hozirgi bo'lim ko'rinib tursin. Faqat ro'yxatning o'zi suriladi: scrollIntoView butun oynani ham surib yuborishi mumkin.
  useEffect(() => {
    const row = currentRef.current;
    const list = row?.closest<HTMLElement>("[data-scroll]");
    if (row && list) list.scrollTop += row.getBoundingClientRect().top - list.getBoundingClientRect().top - list.clientHeight / 2;
  }, []);

  return (
    <>
      <p className="mb-2 text-sm text-paper/65">
        {t.bookLeft} {timeLeft}
        {generated && `. ${t.noContents}`}
      </p>
      <ol>
        {items.map((item, index) => (
          <li key={`${index}-${item.offset}`}>
            <button
              ref={index === current ? currentRef : undefined}
              type="button"
              aria-current={index === current || undefined}
              onClick={() => onSelect(item.offset)}
              className={`flex min-h-12 w-full items-center gap-4 border-t border-paper/10 py-2 text-left font-serif text-[17px] leading-snug transition hover:text-paper ${index === current ? "text-paper" : "text-paper/65"}`}
            >
              <span className="line-clamp-2 flex-1">{item.title}</span>
              {index === current && <span className="size-1.5 shrink-0 rounded-full bg-mist" />}
              <Percent value={item.percent} />
            </button>
          </li>
        ))}
      </ol>
    </>
  );
}

function Marks({ marks, percentOf, onOpenMark, onRemoveMark }: Props) {
  const { t } = useSettings();
  const [copied, setCopied] = useState(false);
  if (marks.length === 0) return <Hint>{t.marksEmpty}</Hint>;

  const highlights = marks.filter((mark) => mark.kind === "highlight");
  const asText = highlights.map((mark) => mark.text + (mark.note ? `\n(${mark.note})` : "")).join("\n\n");
  return (
    <>
      <ul>
        {marks.map((mark) => (
          <li key={mark.id} className="flex items-start gap-1 border-t border-paper/10 first:border-t-0">
            <button type="button" onClick={() => onOpenMark(mark)} className="flex min-w-0 flex-1 gap-3 py-3 text-left">
              {mark.kind === "bookmark" ? (
                <Bookmark className="mt-1 size-3.5 shrink-0 text-mist" fill="currentColor" aria-label={t.bookmark} />
              ) : (
                <span className={`mt-1.5 size-3 shrink-0 rounded-full ${SWATCH[mark.color]}`} />
              )}
              <span className="min-w-0 flex-1">
                <span className="line-clamp-2 font-serif text-[17px] leading-snug text-paper/90">{mark.text}</span>
                {mark.kind === "highlight" && mark.note && <span className="mt-0.5 line-clamp-2 text-[15px] text-paper/70">{mark.note}</span>}
              </span>
              <Percent value={percentOf(mark)} />
            </button>
            <IconButton label={`${t.remove}: ${mark.text.slice(0, 30)}`} onClick={() => onRemoveMark(mark.id)} className="mt-0.5 text-paper/60!">
              <Trash2 />
            </IconButton>
          </li>
        ))}
      </ul>
      {highlights.length > 0 && (
        <button
          type="button"
          onClick={() => void copyText(asText).then(setCopied)}
          className="mt-2 flex h-11 items-center gap-2 text-[15px] text-paper/75 hover:text-paper"
        >
          <Copy className="size-4" />
          {copied ? t.copied : t.copyAll}
        </button>
      )}
    </>
  );
}

function SearchBook({ blocks, percentOf, onOpenFound }: Props) {
  const { t } = useSettings();
  const [query, setQuery] = useState("");
  const wanted = useDeferredValue(query);
  const results = useMemo(() => searchBook(blocks, wanted), [blocks, wanted]);
  return (
    <>
      <label className="flex h-11 items-center gap-2.5 rounded-[3px] border border-paper/20 bg-ink/30 px-3 focus-within:border-paper/50">
        <Search className="size-4 shrink-0 text-paper/65" aria-hidden="true" />
        <input
          id="book-search"
          type="text"
          autoFocus
          autoComplete="off"
          enterKeyHint="search"
          value={query}
          onChange={(event) => setQuery(event.target.value)}
          placeholder={t.searchHint}
          aria-label={t.searchHint}
          className="min-w-0 flex-1 bg-transparent text-base outline-none placeholder:text-paper/60"
        />
      </label>
      {results.length === 0 && <Hint>{wanted.trim().length > 1 ? t.searchEmpty : t.searchStart}</Hint>}
      <ul className="mt-2">
        {results.map((result) => (
          <li key={`${result.start.block}-${result.start.char}`}>
            <button type="button" onClick={() => onOpenFound(result)} className="flex w-full gap-4 border-t border-paper/10 py-3 text-left font-serif text-[17px] leading-snug text-paper/65 transition hover:text-paper/85">
              <span className="line-clamp-2 flex-1">
                {result.before}
                <b className="font-semibold text-paper">{result.text}</b>
                {result.after}
              </span>
              <Percent value={percentOf(result)} />
            </button>
          </li>
        ))}
      </ul>
    </>
  );
}

function Percent({ value }: { value: number }) {
  return <span className="shrink-0 font-sans text-sm text-paper/65 tabular-nums">{Math.round(value)}%</span>;
}

function Hint({ children }: { children: ReactNode }) {
  return <p className="py-4 text-base leading-relaxed text-paper/65">{children}</p>;
}
