"use client";

import { ArrowLeft, Bookmark, CircleHelp, Moon, RotateCcw, Settings2 } from "lucide-react";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { LETTERS_PER_SECOND, useAutoScroll, type ScrollHandle } from "@/hooks/useAutoScroll";
import { useMarks } from "@/hooks/useMarks";
import { useIsPhone } from "@/hooks/useMediaQuery";
import { updateSettings, useSettings } from "@/hooks/useSettings";
import { useSleepTimer } from "@/hooks/useSleepTimer";
import { rectToAnchor, SLOP, useTextSelection, type Anchor } from "@/hooks/useTextSelection";
import { useWakeLock } from "@/hooks/useWakeLock";
import type { Strings } from "@/lib/i18n";
import { isBookmarkIn, toOffset, toPieces, type Color, type Highlight, type Mark, type Piece, type Place, type TextRange } from "@/lib/marks";
import { segmentAt, toSegments, type Segment } from "@/lib/segments";
import { getProgress, readLocal, saveProgress, writeLocal } from "@/lib/storage";
import type { Book } from "@/lib/types";
import { BookSheet, type ContentsItem } from "./BookSheet";
import { Controls, nextSpeed, RainMenu } from "./Controls";
import { HelpSheet } from "./HelpSheet";
import { MarkToolbar } from "./MarkToolbar";
import { NoteSheet } from "./NoteSheet";
import { SettingsSheet } from "./SettingsSheet";
import { NamedButton } from "./ui";

const HIDE_AFTER_MS = 4000;
const SAVE_EVERY_MS = 2000;
const NOTICE_MS = 4000;

/** Maslahatlar bir marta ko'rsatilgani shu yerda eslab qolinadi. */
const HELP_SEEN = "reading-rain:help-seen";
const MARK_SEEN = "reading-rain:mark-tip-seen";

const LINE_HEIGHT = { tight: 1.5, normal: 1.7, loose: 2.05 };
const COLUMN = { narrow: "w-[76%] max-w-md", normal: "w-[86%] max-w-2xl", wide: "w-[92%] max-w-4xl" };

type Props = {
  book: Book;
  onClose: () => void;
  onInteract: () => void;
  /** Uyqu taymeri tugadi: yomg'ir ovozi ham so'nsin. */
  onSleep: () => void;
};

export function Reader({ book, onClose, onInteract, onSleep }: Props) {
  const { t, night, speed, textScale, font, spacing, width, autoHide } = useSettings();
  const segments = useMemo(() => toSegments(book.blocks), [book]);
  const [startOffset] = useState(() => {
    const saved = getProgress(book.id);
    return saved && saved.percent < 99.9 ? saved.offset : 0;
  });
  const [playing, setPlaying] = useState(() => !window.matchMedia("(prefers-reduced-motion: reduce)").matches);
  const [sheet, setSheet] = useState<"book" | "settings" | "help" | null>(() => (readLocal<boolean>(HELP_SEEN) ? null : "help"));
  const [touched, setTouched] = useState<{ id: string; anchor: Anchor } | null>(null);
  const [noteId, setNoteId] = useState<string | null>(null);
  const [found, setFound] = useState<TextRange | null>(null);
  /** Mundarija, belgi yoki qidiruvdan kelingan abzas: bir zum yorishib, qayerga o'tilganini ko'rsatadi. */
  const [landed, setLanded] = useState<number | null>(null);
  const isPhone = useIsPhone();
  const { notice, notify } = useNotice();
  const fontSize = Math.round((isPhone ? 22 : 27) * textScale);

  const { marks, highlight, change, remove, toggleBookmark } = useMarks(book.id, book.blocks);
  const isBusy = sheet !== null || touched !== null || noteId !== null;
  const scroll = useRef<ScrollHandle>(null);
  const selecting = useRef(false);
  const { stageRef, trackRef, active, percent, total, visible, from } = useAutoScroll({
    segments,
    startOffset,
    playing: playing && !isBusy,
    speed,
    layoutKey: `${fontSize}-${font}-${spacing}-${width}`,
    onEnd: useCallback(() => setPlaying(false), []),
    selecting,
    handle: scroll,
  });
  useWakeLock(playing);
  const { selected, clear } = useTextSelection({
    stage: stageRef,
    track: trackRef,
    segments,
    onSelecting: useCallback((now: boolean) => void (selecting.current = now), []),
  });
  const touchedMark = marks.find((mark): mark is Highlight => mark.id === touched?.id);
  const noteMark = marks.find((mark): mark is Highlight => mark.id === noteId);
  const hasBookmark = marks.some((mark) => segments[active] && isBookmarkIn(mark, segments[active]));

  const sleep = useSleepTimer(
    useCallback(() => {
      setPlaying(false);
      onSleep();
    }, [onSleep]),
  );

  const finished = percent >= 100;
  const { hidden, wake } = useAutoHide(autoHide && playing && !isBusy && !selected);

  const togglePlay = useCallback(() => {
    onInteract();
    if (finished) scroll.current?.seek(0);
    setPlaying((now) => finished || !now);
  }, [finished, onInteract]);

  useSaveProgress(book.id, scroll, total);

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      const target = event.target as HTMLElement;
      if (isBusy || event.ctrlKey || event.metaKey || event.altKey || target.matches("input, textarea")) return;
      const actions: Record<string, () => void> = {
        " ": togglePlay,
        ArrowLeft: () => scroll.current?.skip(-1),
        ArrowRight: () => scroll.current?.skip(1),
        ArrowUp: () => updateSettings({ speed: nextSpeed(speed, 1) }),
        ArrowDown: () => updateSettings({ speed: nextSpeed(speed, -1) }),
      };
      const isMenu = target.closest("[role=menu]");
      const isButton = target.closest("button");
      if (!actions[event.key] || isMenu || (event.key === " " && isButton)) return;
      event.preventDefault();
      actions[event.key]();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [isBusy, speed, togglePlay]);

  // Ekranga bir bosish: pauza va tugmalar, yana bir bosish: davom etadi.
  const tap = useRef({ x: 0, y: 0, hadSelection: false });
  const contents = useMemo(() => toContents(book, segments, total), [book, segments, total]);
  // Foiz yaxlitlangan, qalin kitobda u qo'shni bobga tushib qolishi mumkin. Shuning uchun turgan abzasdan chiqmaydi.
  const here = segments[active];
  const offset = here ? Math.min(here.start + here.text.length, Math.max(here.start, (percent / 100) * total)) : 0;
  const minutesTo = (end: number) => Math.max(1, Math.round((end - offset) / (LETTERS_PER_SECOND * speed) / 60));
  const chapterEnd = contents.generated ? undefined : contents.items.find((item) => item.offset > offset + 1)?.offset;
  const placeOffset = (place: Place) => toOffset(segments, place);

  const jump = (target: number) => {
    scroll.current?.seek(target);
    setLanded(segmentAt(segments, target));
    setSheet(null);
  };
  const openNote = (id: string) => {
    clear();
    setTouched(null);
    setNoteId(id);
  };
  const chrome = `behind-sheet transition-opacity duration-500 ${hidden ? "pointer-events-none opacity-0" : ""}`;

  return (
    <div
      className={`appear absolute inset-0 ${hidden ? "cursor-none" : ""}`}
      onPointerDownCapture={(event) => {
        tap.current = { x: event.clientX, y: event.clientY, hadSelection: selected !== null };
        wake();
      }}
      onPointerMove={(event) => event.pointerType === "mouse" && wake()}
      onFocusCapture={wake}
      onKeyDownCapture={wake}
    >
      <div
        ref={stageRef}
        data-testid="stage"
        className="text-stage behind-sheet transition-opacity absolute inset-0 touch-none overflow-hidden"
        onWheel={() => {
          // Matn surildi: panel eski joyida qolib ketmasin.
          if (touched) setTouched(null);
          if (selected) clear();
        }}
        onClick={(event) => {
          const moved = Math.hypot(event.clientX - tap.current.x, event.clientY - tap.current.y) > SLOP;
          const target = (event.target as HTMLElement).closest<HTMLElement>("[data-mark]");
          setFound(null);
          if (tap.current.hadSelection && !moved) return clear();
          if (moved || selected) return;
          if (touched) setTouched(null);
          else if (target?.dataset.mark) setTouched({ id: target.dataset.mark, anchor: rectToAnchor(target.getBoundingClientRect()) });
          else togglePlay();
        }}
      >
        <div
          ref={trackRef}
          className={`absolute inset-x-0 top-0 mx-auto text-center will-change-transform ${COLUMN[width]} ${font === "serif" ? "font-serif" : ""}`}
          style={{ fontSize, lineHeight: LINE_HEIGHT[spacing] }}
        >
          {visible.map((segment, i) => (
            <SegmentText
              key={from + i}
              index={from + i}
              segment={segment}
              pieces={toPieces(segment, marks, found, selected?.range ?? null)}
              bookmarked={marks.some((mark) => isBookmarkIn(mark, segment))}
              opacity={opacityOf(segments, from + i, active)}
              warm={night}
              onLanded={from + i === landed ? () => setLanded(null) : undefined}
            />
          ))}
        </div>
      </div>

      {notice && !isBusy && !selected && (
        <p key={notice.at} role="status" className="appear pointer-events-none absolute inset-x-6 bottom-36 mx-auto w-fit max-w-md rounded-[4px] glass px-5 py-2.5 text-center text-balance text-[15px] text-paper/90 sm:bottom-28">
          {notice.text}
        </p>
      )}

      {finished && (
        <div className="appear absolute inset-x-0 top-[46%] flex flex-col items-center gap-2">
          <p className="font-serif text-xl">{t.finished}</p>
          <button type="button" onClick={togglePlay} className="mt-2 flex h-10 items-center gap-2 rounded-[3px] border border-paper/35 px-4 text-[15px] hover:bg-paper/10">
            <RotateCcw className="size-4" />
            {t.again}
          </button>
        </div>
      )}

      <header className={`absolute inset-x-0 top-0 flex items-center px-3 pt-[max(0.75rem,env(safe-area-inset-top))] sm:px-4 ${chrome}`}>
        <button type="button" onClick={onClose} aria-label={t.home} className="-ml-1 flex h-11 items-center gap-2 rounded-[3px] px-1 text-[15px] whitespace-nowrap text-paper/85 transition hover:text-paper active:bg-paper/10 sm:px-2">
          <ArrowLeft className="size-[18px]" />
          {t.library}
        </button>
        {!isPhone && <p className="pointer-events-none absolute left-1/2 max-w-[34%] -translate-x-1/2 truncate font-serif text-[15px] text-paper/60">{book.title}</p>}
        <div className="ml-auto flex sm:gap-1">
          <NamedButton
            name={t.bookmark}
            aria-pressed={hasBookmark}
            onClick={() => {
              toggleBookmark(segments[active]);
              notify(hasBookmark ? t.bookmarkOff : t.bookmarkOn);
            }}
          >
            <Bookmark className={hasBookmark ? "text-mist" : ""} fill={hasBookmark ? "currentColor" : "none"} />
          </NamedButton>
          {isPhone ? (
            <RainMenu sleepMinutes={sleep.minutesLeft} onSleep={sleep.start} />
          ) : (
            <NamedButton name={t.night} aria-pressed={night} onClick={() => updateSettings({ night: !night })}>
              <Moon className={night ? "text-[#dccfb8]" : ""} fill={night ? "currentColor" : "none"} />
            </NamedButton>
          )}
          <NamedButton name={t.settings} onClick={() => setSheet("settings")}>
            <Settings2 />
          </NamedButton>
          <NamedButton name={t.help} onClick={() => setSheet("help")}>
            <CircleHelp />
          </NamedButton>
        </div>
      </header>

      <footer className={`absolute inset-x-0 bottom-0 bg-linear-to-t from-ink/80 to-transparent pt-10 ${chrome}`}>
        <Controls
          playing={playing}
          percent={percent}
          timeLeft={formatMinutes(minutesTo(total), t)}
          sleepMinutes={sleep.minutesLeft}
          onSleep={sleep.start}
          onPlayPause={togglePlay}
          onSkip={(direction) => scroll.current?.skip(direction)}
          onSeek={(value) => scroll.current?.seek((value / 100) * total)}
          onContents={() => setSheet("book")}
        />
      </footer>

      {!isBusy && selected?.done && (
        <MarkToolbar
          anchor={selected.anchor}
          onColor={(color: Color) => {
            highlight(selected.range, color);
            clear();
            // Belgilar qayerda turishini faqat birinchi marta aytamiz.
            if (!readLocal<boolean>(MARK_SEEN)) notify(t.markSaved);
            writeLocal(MARK_SEEN, true);
          }}
          onNote={() => openNote(highlight(selected.range, "yellow").id)}
          onRemove={clear}
        />
      )}
      {touched && touchedMark && (
        <MarkToolbar
          key={touched.id}
          anchor={touched.anchor}
          mark={touchedMark}
          onColor={(color: Color) => {
            change(touchedMark.id, { color });
            setTouched(null);
          }}
          onNote={() => openNote(touchedMark.id)}
          onRemove={() => {
            remove(touchedMark.id);
            setTouched(null);
          }}
        />
      )}
      {noteMark && (
        <NoteSheet
          mark={noteMark}
          onClose={() => setNoteId(null)}
          onSave={(note) => {
            change(noteMark.id, { note });
            setNoteId(null);
          }}
        />
      )}
      {sheet === "book" && (
        <BookSheet
          blocks={book.blocks}
          items={contents.items}
          generated={contents.generated}
          offset={offset}
          timeLeft={formatMinutes(minutesTo(total), t)}
          chapterTimeLeft={chapterEnd === undefined ? null : formatMinutes(minutesTo(chapterEnd), t)}
          marks={marks}
          percentOf={({ start }) => (placeOffset(start) / Math.max(1, total)) * 100}
          onClose={() => setSheet(null)}
          onSelect={jump}
          onOpenMark={(mark: Mark) => jump(placeOffset(mark.start))}
          onOpenFound={(range) => {
            setFound(range);
            jump(placeOffset(range.start));
          }}
          onRemoveMark={remove}
        />
      )}
      {sheet === "settings" && <SettingsSheet onClose={() => setSheet(null)} />}
      {sheet === "help" && (
        <HelpSheet
          onClose={() => {
            writeLocal(HELP_SEEN, true);
            setSheet(null);
          }}
        />
      )}
    </div>
  );
}

type SegmentTextProps = {
  index: number;
  segment: Segment;
  pieces: Piece[];
  bookmarked: boolean;
  opacity: number;
  warm: boolean;
  /** Berilsa, abzas bir zum yorishadi va tugagach shu chaqiriladi. */
  onLanded?: () => void;
};

function SegmentText({ index, segment, pieces, bookmarked, opacity, warm, onLanded }: SegmentTextProps) {
  const Tag = segment.kind === "heading" ? "h2" : "p";
  const spacing = segment.kind === "heading" ? "pt-[1.5em] text-[1.4em] leading-tight" : segment.continued ? "pt-[0.35em]" : "pt-[1em]";
  return (
    <div style={{ opacity }} className="relative transition-opacity duration-700">
      {onLanded && <span onAnimationEnd={onLanded} className={`landed ${segment.kind === "heading" ? "top-[1.8em]" : "top-[0.7em]"}`} aria-hidden="true" />}
      {bookmarked && <Bookmark className="absolute bottom-1 -left-4 size-3 text-mist" fill="currentColor" aria-hidden="true" />}
      <Tag
        data-segment={index}
        className={`break-words whitespace-pre-line [text-shadow:0_1px_12px_rgb(6_8_10/0.8)] ${spacing} ${warm ? "text-[#dccfb8]" : "text-paper"}`}
      >
        {pieces.map((piece, i) => (
          <MarkedText key={i} piece={piece} />
        ))}
      </Tag>
    </div>
  );
}

/** Belgi qorong'i fonda matnni to'sib qo'ymasligi uchun rang yarim shaffof va tagi chizilgan. */
const HIGHLIGHT: Record<Color, string> = {
  yellow: "bg-[#d3b76a]/32 decoration-[#d3b76a]",
  green: "bg-[#8fb497]/32 decoration-[#8fb497]",
  blue: "bg-[#8aa9c9]/36 decoration-[#8aa9c9]",
  pink: "bg-[#c793a0]/34 decoration-[#c793a0]",
};

/** Telefonda tanlovning ikki uchi: barmoq bilan surib, tanlovni uzaytirsa bo'ladi. */
const HANDLE = "absolute hidden size-3 rounded-full bg-mist pointer-coarse:block";

function MarkedText({ piece: { text, mark, found, selected, starts, ends } }: { piece: Piece }) {
  if (!mark && !found && !selected) return text;
  const color = mark ? `cursor-pointer ${HIGHLIGHT[mark.color]} ${mark.note ? "underline underline-offset-4" : ""}` : "bg-transparent";
  return (
    <mark data-mark={mark?.id} className={`rounded-[2px] box-decoration-clone text-inherit ${selected ? "relative bg-mist/40" : color} ${found ? "ring-1 ring-paper/80" : ""}`}>
      {starts && <span className={`${HANDLE} -top-2 -left-1.5`} />}
      {text}
      {ends && <span className={`${HANDLE} -right-1.5 -bottom-2`} />}
    </mark>
  );
}

/** O'qilayotgan abzas (va uning sarlavhasi) yorqin, qolganlari uzoqlashgan sari xira. */
function opacityOf(segments: Segment[], index: number, active: number): number {
  const lead = segments[active]?.kind === "heading" && active < segments.length - 1 ? active + 1 : active;
  if (index === active || index === lead) return 1;
  if (index === active - 1 && segments[index].kind === "heading") return 1;
  if (index < active) return index === active - 1 ? 0.4 : 0.22;
  return [0.5, 0.34, 0.24][index - lead - 1] ?? 0.18;
}

/** Mundarija; bo'limlari yo'q kitobda har 10% dan bitta belgi. */
function toContents(book: Book, segments: Segment[], total: number): { items: ContentsItem[]; generated: boolean } {
  const item = (title: string, offset: number) => ({ title, offset, percent: (offset / Math.max(1, total)) * 100 });
  if (book.chapters.length > 1) {
    const starts = new Map<number, number>();
    for (const segment of segments) if (!starts.has(segment.block)) starts.set(segment.block, segment.start);
    return { generated: false, items: book.chapters.map((chapter) => item(chapter.title, starts.get(chapter.block) ?? 0)) };
  }
  const starts = Array.from({ length: 10 }, (_, i) => segments.findLast((segment) => segment.start <= (total * i) / 10)!);
  return { generated: true, items: [...new Set(starts)].map((segment) => item(segment.text, segment.start)) };
}

/** Bosilgan tugma nima qilganini bir zumga aytib turadi. */
function useNotice() {
  const [notice, setNotice] = useState<{ text: string; at: number } | null>(null);
  const notify = useCallback((text: string) => setNotice({ text, at: Date.now() }), []);
  useEffect(() => {
    if (!notice) return;
    const timer = setTimeout(() => setNotice(null), NOTICE_MS);
    return () => clearTimeout(timer);
  }, [notice]);
  return { notice, notify };
}

function formatMinutes(minutes: number, t: Strings): string {
  if (minutes < 60) return `${minutes} ${t.minute}`;
  const rest = minutes % 60;
  return `${Math.floor(minutes / 60)} ${t.hour}${rest > 0 ? ` ${rest} ${t.minute}` : ""}`;
}

/** O'qiyotganda tugmalar chalg'itmasin: bir oz qimirlamasang, yo'qoladi. */
function useAutoHide(enabled: boolean) {
  const [idle, setIdle] = useState(false);
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);

  const schedule = useCallback(() => {
    clearTimeout(timer.current);
    timer.current = setTimeout(function hide() {
      // Ochiq oyna turganda tugmalar yo'qolmaydi, birozdan keyin yana tekshiramiz.
      if (document.querySelector("dialog[open], [data-popover]")) timer.current = setTimeout(hide, HIDE_AFTER_MS);
      else setIdle(true);
    }, HIDE_AFTER_MS);
  }, []);

  const wake = useCallback(() => {
    setIdle(false);
    schedule();
  }, [schedule]);

  useEffect(() => {
    if (enabled) schedule();
    return () => clearTimeout(timer.current);
  }, [enabled, schedule]);

  return { hidden: enabled && idle, wake };
}

function useSaveProgress(id: string, scroll: React.RefObject<ScrollHandle | null>, total: number) {
  useEffect(() => {
    const handle = scroll.current;
    let saved = -1;
    const save = () => {
      const offset = Math.round(handle?.offset() ?? 0);
      if (offset === saved) return;
      saved = offset;
      saveProgress(id, offset, (offset / Math.max(1, total)) * 100);
    };
    const timer = setInterval(save, SAVE_EVERY_MS);
    window.addEventListener("pagehide", save);
    return () => {
      clearInterval(timer);
      window.removeEventListener("pagehide", save);
      save();
    };
  }, [id, scroll, total]);
}
