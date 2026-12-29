"use client";

import { Loader2, Moon, Settings2, Trash2 } from "lucide-react";
import { useCallback, useEffect, useRef, useState, type ButtonHTMLAttributes, type DragEvent } from "react";
import { updateSettings, useSettings } from "@/hooks/useSettings";
import { BookError, parseFile, parseText, type BookErrorCode } from "@/lib/parse";
import { SAMPLE_TEXT, SAMPLE_TITLE } from "@/lib/sample";
import { deleteBook, getBook, getProgress, listBooks, saveBook } from "@/lib/storage";
import type { Book, BookInfo, BookSource, ParsedBook } from "@/lib/types";
import { Brand } from "./Brand";
import { Steps } from "./HelpSheet";
import { PasteSheet } from "./PasteSheet";
import { SettingsSheet } from "./SettingsSheet";
import { NamedButton, PrimaryButton } from "./ui";

type Props = {
  onOpen: (book: Book) => void;
  /** Foydalanuvchi biror narsani bosdi: endi ovozni yoqish mumkin. */
  onInteract: () => void;
};

export function Home({ onOpen, onInteract }: Props) {
  const { t, night } = useSettings();
  const [books, setBooks] = useState<BookInfo[]>([]);
  const [loading, setLoading] = useState<string | null>(null);
  const [error, setError] = useState<BookErrorCode | null>(null);
  const [dragging, setDragging] = useState(false);
  const [sheet, setSheet] = useState<"paste" | "settings" | null>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  const refresh = useCallback(() => listBooks().then(setBooks), []);
  useEffect(() => {
    void refresh();
  }, [refresh]);

  const add = async (parsed: ParsedBook, source: BookSource) => {
    const book: Book = { ...parsed, source, id: createId(), addedAt: Date.now() };
    await saveBook(book);
    onOpen(book);
  };

  const openFile = async (file: File | undefined) => {
    if (!file || loading) return;
    onInteract();
    setError(null);
    setLoading(file.name);
    try {
      const { source, ...parsed } = await parseFile(file);
      await add(parsed, source);
    } catch (reason) {
      setError(reason instanceof BookError ? reason.code : "broken");
    } finally {
      setLoading(null);
    }
  };

  const openSaved = async (id: string) => {
    onInteract();
    const book = await getBook(id);
    if (book) onOpen(book);
    else void refresh();
  };

  /** Namuna bir marta saqlanadi: qayta bosilsa, ro'yxatda ikkinchisi paydo bo'lmaydi. */
  const openSample = () => {
    const saved = books.find((book) => book.source === "text" && book.title === SAMPLE_TITLE);
    if (saved) return void openSaved(saved.id);
    onInteract();
    void add(parseText(SAMPLE_TEXT, SAMPLE_TITLE), "text");
  };

  const onDrop = (event: DragEvent) => {
    event.preventDefault();
    setDragging(false);
    void openFile(event.dataTransfer.files[0]);
  };

  return (
    <div
      className="appear absolute inset-0 overflow-y-auto"
      onDragOver={(event) => {
        event.preventDefault();
        setDragging(true);
      }}
      onDragLeave={(event) => {
        if (!event.currentTarget.contains(event.relatedTarget as Node | null)) setDragging(false);
      }}
      onDrop={onDrop}
    >
      {dragging && <div className="pointer-events-none fixed inset-3 z-10 border border-paper/60 bg-paper/10" />}

      <div className="behind-sheet mx-auto flex min-h-full max-w-6xl flex-col px-6 pt-[max(0.75rem,env(safe-area-inset-top))] pb-10 sm:px-10 sm:pt-6 transition-opacity">
        <header className="flex items-center">
          <Brand />
          <div className="ml-auto flex gap-1">
            <NamedButton name={t.night} aria-pressed={night} onClick={() => updateSettings({ night: !night })}>
              <Moon className={night ? "text-[#dccfb8]" : ""} fill={night ? "currentColor" : "none"} />
            </NamedButton>
            <NamedButton name={t.settings} onClick={() => setSheet("settings")}>
              <Settings2 />
            </NamedButton>
          </div>
        </header>

        <div className={`grid flex-1 content-start gap-x-24 gap-y-12 pt-[8vh] sm:content-center sm:py-10 ${books.length > 0 ? "lg:grid-cols-2 lg:items-center" : ""}`}>
          <section>
            <h1 className="max-w-[14ch] font-serif text-[42px] leading-[1.1] text-balance sm:text-6xl">{t.tagline}</h1>
            <p className="mt-5 max-w-md text-[17px] leading-relaxed text-balance text-paper/85">{t.intro}</p>
            {loading ? (
              <div role="status" className="mt-9 flex items-center gap-3 text-base">
                <Loader2 className="size-5 shrink-0 animate-spin" />
                <span className="min-w-0">
                  {t.loading}
                  <span className="block truncate text-[15px] text-paper/65">{loading}</span>
                </span>
              </div>
            ) : (
              <>
                <PrimaryButton onClick={() => inputRef.current?.click()} className="mt-7 max-sm:h-12 max-sm:w-full sm:w-fit sm:px-8">
                  {t.dropButton}
                </PrimaryButton>
                <p className="mt-3 max-w-md text-[15px] leading-snug text-paper/70">{t.dropHint}</p>
                <div className="mt-6 grid max-w-xl gap-x-10 gap-y-3 sm:grid-cols-2">
                  <TextButton
                    name={t.sampleButton}
                    hint={t.sampleHint}
                    onClick={openSample}
                  />
                  <TextButton name={t.pasteButton} hint={t.pasteHint} onClick={() => setSheet("paste")} />
                </div>
              </>
            )}
            <input
              ref={inputRef}
              id="book-file"
              type="file"
              hidden
              accept=".pdf,.epub,.txt,.md,application/pdf,application/epub+zip,text/plain"
              onChange={(event) => {
                void openFile(event.target.files?.[0]);
                event.target.value = "";
              }}
            />
            {error && (
              <p role="alert" className="mt-6 max-w-md rounded-[3px] border border-paper/30 bg-ink/70 px-4 py-3 text-base">
                {t.errors[error]}
              </p>
            )}
          </section>

          {books.length > 0 && (
            <section className="min-w-0">
              <h2 className="font-serif text-2xl">{t.library}</h2>
              <p className="mt-1 pb-4 text-[15px] text-paper/70">{t.libraryHint}</p>
              <ul className="border-t border-paper/20">
                {books.map((book) => (
                  <BookRow key={book.id} book={book} onOpen={() => openSaved(book.id)} onDelete={() => deleteBook(book.id).then(refresh)} />
                ))}
              </ul>
            </section>
          )}
        </div>

        <section className="mt-12 sm:mt-4">
          <Steps items={t.steps} row />
        </section>
      </div>

      {sheet === "paste" && (
        <PasteSheet
          onClose={() => setSheet(null)}
          onSubmit={(text, title) => {
            onInteract();
            void add(parseText(text, title), "text");
          }}
        />
      )}
      {sheet === "settings" && <SettingsSheet onClose={() => setSheet(null)} />}
    </div>
  );
}

function BookRow({ book, onOpen, onDelete }: { book: BookInfo; onOpen: () => void; onDelete: () => void }) {
  const { t } = useSettings();
  const [asking, setAsking] = useState(false);
  const percent = Math.round(getProgress(book.id)?.percent ?? 0);

  return (
    <li className="relative flex items-center gap-1 border-b border-paper/20">
      {/* Qator ostidagi chiziq qancha o'qilganini ham ko'rsatadi. */}
      <span className="absolute -bottom-px left-0 h-px bg-mist" style={{ width: `${percent}%` }} aria-hidden="true" />
      <button type="button" onClick={onOpen} className="group min-w-0 flex-1 py-3.5 text-left">
        <span className="block truncate font-serif text-xl text-paper/90 transition group-hover:text-paper">{book.title}</span>
        <span className="mt-0.5 block text-[15px] text-paper/65 tabular-nums">
          {percent === 0 ? t.notStarted : percent === 100 ? t.allRead : `${percent}% ${t.percentRead}`}
        </span>
      </button>
      {asking ? (
        <button
          type="button"
          autoFocus
          onClick={onDelete}
          onBlur={() => setAsking(false)}
          className="h-9 rounded-[3px] bg-[#8f3b36] px-3 text-[15px]"
        >
          {t.removeSure}
        </button>
      ) : (
        <NamedButton name={t.remove} aria-label={`${t.remove}: ${book.title}`} onClick={() => setAsking(true)} className="text-paper/70!">
          <Trash2 />
        </NamedButton>
      )}
    </li>
  );
}

/** Ikkinchi darajali amal: tagi chizilgan nom va uning ostida nima bo'lishi. */
function TextButton({ name, hint, ...props }: ButtonHTMLAttributes<HTMLButtonElement> & { name: string; hint: string }) {
  return (
    <button type="button" className="group py-1.5 text-left" {...props}>
      <span className="block text-base underline decoration-paper/35 decoration-1 underline-offset-[6px] transition group-hover:decoration-paper">{name}</span>
      <span className="mt-2 block text-[15px] leading-snug text-paper/70">{hint}</span>
    </button>
  );
}

/** `crypto.randomUUID` faqat https da bor, telefondan lokal IP orqali ochilganda bo'lmaydi. */
function createId(): string {
  return `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`;
}
