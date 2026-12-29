"use client";

import { useMediaQuery } from "@/hooks/useMediaQuery";
import { useSettings } from "@/hooks/useSettings";
import { PrimaryButton, Sheet } from "./ui";

/** Uchta qisqa maslahat. Birinchi kitobda o'zi chiqadi, keyin faqat "Yordam" bosilganda. */
export function HelpSheet({ onClose }: { onClose: () => void }) {
  const { t } = useSettings();
  const isTouch = useMediaQuery("(pointer: coarse)");
  return (
    <Sheet title={t.helpTitle} closeLabel={t.close} onClose={onClose}>
      <Steps items={isTouch ? t.tipsTouch : t.tipsMouse} />
      <PrimaryButton onClick={onClose} className="mt-4 w-full">
        {t.helpDone}
      </PrimaryButton>
    </Sheet>
  );
}

/** Raqamlangan qadamlar: qisqa sarlavha va bitta gap. `row`: keng ekranda yonma-yon. */
export function Steps({ items, row = false }: { items: string[][]; row?: boolean }) {
  return (
    <ol className={row ? "grid gap-x-12 sm:grid-cols-3" : ""}>
      {items.map(([title, text], i) => (
        <li key={title} className="flex gap-4 border-t border-paper/20 py-3.5">
          <span className="w-4 shrink-0 font-serif text-xl leading-6 text-mist" aria-hidden="true">
            {i + 1}
          </span>
          <div>
            <p className="font-serif text-lg leading-6">{title}</p>
            <p className="mt-1 text-[15px] leading-snug text-paper/75">{text}</p>
          </div>
        </li>
      ))}
    </ol>
  );
}
