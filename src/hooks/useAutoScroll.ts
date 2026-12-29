"use client";

import { useCallback, useEffect, useImperativeHandle, useLayoutEffect, useMemo, useRef, useState, type Ref } from "react";
import { segmentAt, totalLength, type Segment } from "@/lib/segments";

/** O'qilayotgan satr ekranning shu balandligida turadi (0 tepasi, 1 pasti). */
const FOCUS = 0.25;
/** Past ekranda ham o'qilayotgan satr tepadagi soyaga kirib ketmasin. */
const FOCUS_MIN = 140;
/** 1.0x tezlik: sekundiga shuncha harf (daqiqasiga taxminan 150 so'z). */
export const LETTERS_PER_SECOND = 15;
/** DOM da bir vaqtda faqat shu atrofdagi segmentlar turadi, qalin kitob ham qotmaydi. */
const BEFORE = 14;
const AFTER = 26;

/** Joylashuv: qaysi segment va uning qancha qismi (0..1) fokus chizig'idan o'tgan. */
type Position = { index: number; part: number };

export type ScrollHandle = {
  /** Oldingi (-1) yoki keyingi (+1) abzasga silliq o'tadi. */
  skip: (direction: -1 | 1) => void;
  /** Harf o'rniga birdan o'tadi (progress chizig'i, mundarija). */
  seek: (offset: number) => void;
  /** Hozirgi joy, harfda. */
  offset: () => number;
};

type Options = {
  segments: Segment[];
  startOffset: number;
  playing: boolean;
  speed: number;
  /** Matn kengligi yoki harf o'lchami o'zgarganda qayta o'lchash uchun. */
  layoutKey: string;
  onEnd: () => void;
  handle: Ref<ScrollHandle>;
};

/**
 * Matnni pastdan yuqoriga yurgizadi.
 *
 * Oddiy scroll o'rniga `transform` ishlatamiz: u pikselning bir qismiga ham suriladi,
 * shuning uchun sekin tezlikda matn sakramaydi.
 */
export function useAutoScroll({ segments, startOffset, playing, speed, layoutKey, onEnd, handle }: Options) {
  const total = useMemo(() => totalLength(segments), [segments]);
  const stageRef = useRef<HTMLDivElement>(null);
  const trackRef = useRef<HTMLDivElement>(null);
  const position = useRef<Position>(toPosition(segments, startOffset));
  /** Oynadagi har bir segmentning tepasi, oxirgi element esa trekning pasti. */
  const tops = useRef<number[]>([]);
  const glide = useRef<number | null>(null);
  const fling = useRef(0);
  const velocity = useRef(0);
  /** Barmoq yoki sichqoncha bosilib turibdi: matn qimirlamasin, so'zni tanlash oson bo'lsin. */
  const held = useRef(false);

  const [active, setActive] = useState(() => toPosition(segments, startOffset).index);
  const [center, setCenter] = useState(active);
  const [percent, setPercent] = useState(() => (startOffset / Math.max(1, total)) * 100);

  const from = Math.max(0, center - BEFORE);
  const to = Math.min(segments.length, center + AFTER);
  const windowRef = useRef({ from, to });

  const spanOf = useCallback((index: number) => {
    const i = index - windowRef.current.from;
    return Math.max(1, (tops.current[i + 1] ?? 0) - (tops.current[i] ?? 0));
  }, []);

  const place = useCallback(() => {
    const stage = stageRef.current;
    const track = trackRef.current;
    if (!stage || !track) return;
    const { index, part } = position.current;
    const top = tops.current[index - windowRef.current.from] ?? 0;
    const y = Math.max(stage.clientHeight * FOCUS, FOCUS_MIN) - top - part * spanOf(index);
    track.style.transform = `translate3d(0, ${y.toFixed(2)}px, 0)`;
  }, [spanOf]);

  const measure = useCallback(() => {
    const track = trackRef.current;
    if (!track) return;
    const items = [...track.children] as HTMLElement[];
    tops.current = [...items.map((item) => item.offsetTop), track.offsetHeight];
    place();
  }, [place]);

  const offset = useCallback(() => {
    const { index, part } = position.current;
    const segment = segments[index];
    return segment ? segment.start + part * segment.text.length : 0;
  }, [segments]);

  /** Joylashuv o'zgardi: React holatini faqat ko'zga ko'rinadigan farq bo'lsa yangilaymiz. */
  const publish = useCallback(() => {
    const { index } = position.current;
    setActive(index);
    setPercent(Math.round((offset() / Math.max(1, total)) * 1000) / 10);
    setCenter((old) => (Math.abs(old - index) > BEFORE / 2 ? index : old));
  }, [offset, total]);

  /** `pixels` musbat bo'lsa, matn yuqoriga ketadi. Kitob tugasa `false` qaytaradi. */
  const move = useCallback(
    (pixels: number) => {
      let { index, part } = position.current;
      const { from: first, to: end } = windowRef.current;
      if (index < first || index >= end) return true; // yangi joy hali chizilmagan
      let left = pixels + part * spanOf(index);
      while (left >= spanOf(index) && index < end - 1) left -= spanOf(index++);
      while (left < 0 && index > first) left += spanOf(--index);
      part = Math.min(1, Math.max(0, left / spanOf(index)));
      position.current = { index, part };
      place();
      publish();
      return !(index === segments.length - 1 && part >= 1);
    },
    [place, publish, segments.length, spanOf],
  );

  useLayoutEffect(() => {
    windowRef.current = { from, to };
    measure();
  }, [from, to, layoutKey, measure]);

  // Ekran burilsa yoki shrift kech yuklansa, balandliklar o'zgaradi.
  useEffect(() => {
    const observer = new ResizeObserver(measure);
    if (stageRef.current) observer.observe(stageRef.current);
    if (trackRef.current) observer.observe(trackRef.current);
    return () => observer.disconnect();
  }, [measure]);

  useEffect(() => {
    let frame = 0;
    // Birinchi kadr vaqti `performance.now()` dan orqada bo'lishi mumkin (sekin kompyuterda ancha).
    // Shuning uchun hisob birinchi kadrdan boshlanadi: aks holda matn pauza paytida orqaga sakraydi.
    let last: number | null = null;

    const tick = (now: number) => {
      const dt = Math.min(0.1, (now - (last ?? now)) / 1000); // varaq yashirilib qaytsa, matn sakramasin
      last = now;
      frame = requestAnimationFrame(tick);

      if (glide.current !== null) {
        const target = glide.current;
        const { from: first, to: end } = windowRef.current;
        if (target < first || target >= end) {
          position.current = { index: target, part: 0 };
          glide.current = null;
          publish();
          return;
        }
        const { index, part } = position.current;
        const here = tops.current[index - first] + part * spanOf(index);
        const distance = tops.current[target - first] - here;
        if (Math.abs(distance) < 0.6) glide.current = null;
        move(Math.abs(distance) < 0.6 ? distance + 0.01 : distance * Math.min(1, dt * 7));
        return;
      }

      if (held.current || hasSelection(stageRef.current)) {
        velocity.current = 0;
        return;
      }

      if (Math.abs(fling.current) > 8) {
        move(fling.current * dt);
        fling.current *= Math.exp(-dt * 3.2);
      }

      // Tezlik asta o'zgaradi: bosganda matn turtkilab ketmaydi.
      const { from: first, to: end } = windowRef.current;
      const letters = segments[end - 1].start + segments[end - 1].text.length - segments[first].start;
      const pixelsPerLetter = tops.current[tops.current.length - 1] / Math.max(1, letters);
      const target = playing ? pixelsPerLetter * LETTERS_PER_SECOND * speed : 0;
      velocity.current += (target - velocity.current) * Math.min(1, dt * 5);
      if (velocity.current > 0.5 && !move(velocity.current * dt) && playing) onEnd();
    };

    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
  }, [move, onEnd, playing, publish, segments, spanOf, speed]);

  // Qo'lda surish: barmoq yoki g'ildirak bilan. Sichqoncha bilan tortish matnni tanlaydi.
  useEffect(() => {
    const stage = stageRef.current;
    if (!stage) return;
    let pointer: { id: number; y: number; at: number } | null = null;

    const onWheel = (event: WheelEvent) => {
      event.preventDefault();
      glide.current = null;
      move(event.deltaY * (event.deltaMode === 1 ? 24 : 1));
    };
    const onDown = (event: PointerEvent) => {
      if (event.button !== 0) return; // o'ng tugma menyusi "qo'yib yuborildi" xabarini yo'qotib qo'yadi
      glide.current = null;
      fling.current = 0;
      held.current = true;
      if (event.pointerType === "mouse") return;
      pointer = { id: event.pointerId, y: event.clientY, at: event.timeStamp };
    };
    const onMove = (event: PointerEvent) => {
      if (event.buttons === 0) held.current = false; // tugma oyna tashqarisida qo'yib yuborilgan
      if (pointer?.id !== event.pointerId || hasSelection(stage)) return;
      const distance = pointer.y - event.clientY;
      const seconds = Math.max(0.004, (event.timeStamp - pointer.at) / 1000);
      fling.current = fling.current * 0.5 + (distance / seconds) * 0.5;
      pointer = { id: event.pointerId, y: event.clientY, at: event.timeStamp };
      move(distance);
    };
    const onUp = (event: PointerEvent) => {
      // Barmoq qo'yib yuborishdan oldin to'xtagan bo'lsa, matn ham to'xtaydi.
      if (pointer && event.timeStamp - pointer.at > 80) fling.current = 0;
      held.current = false;
      pointer = null;
    };

    stage.addEventListener("wheel", onWheel, { passive: false });
    stage.addEventListener("pointerdown", onDown);
    window.addEventListener("pointermove", onMove);
    window.addEventListener("pointerup", onUp);
    window.addEventListener("pointercancel", onUp);
    return () => {
      stage.removeEventListener("wheel", onWheel);
      stage.removeEventListener("pointerdown", onDown);
      window.removeEventListener("pointermove", onMove);
      window.removeEventListener("pointerup", onUp);
      window.removeEventListener("pointercancel", onUp);
    };
  }, [move]);

  useImperativeHandle(
    handle,
    () => ({
      offset,
      seek(target) {
        glide.current = null;
        fling.current = 0;
        position.current = toPosition(segments, Math.min(target, total));
        publish();
        place();
      },
      skip(direction) {
        fling.current = 0;
        const { index, part } = position.current;
        const at = glide.current ?? index;
        // "Orqaga" avval shu abzasning boshiga, keyin oldingisiga olib boradi.
        const restart = direction < 0 && glide.current === null && part * spanOf(index) > 40;
        glide.current = Math.min(segments.length - 1, Math.max(0, restart ? at : at + direction));
      },
    }),
    [offset, place, publish, segments, spanOf, total],
  );

  return { stageRef, trackRef, active, percent, total, visible: segments.slice(from, to), from };
}

/** Faqat kitob matnidagi tanlov hisob: boshqa joyda tanlangan yozuv matnni to'xtatib qo'ymasin. */
function hasSelection(stage: HTMLElement | null): boolean {
  const selection = document.getSelection();
  return selection?.isCollapsed === false && !!stage?.contains(selection.anchorNode);
}

function toPosition(segments: Segment[], offset: number): Position {
  const index = segmentAt(segments, offset);
  const segment = segments[index];
  return { index, part: segment ? Math.min(1, Math.max(0, (offset - segment.start) / segment.text.length)) : 0 };
}
