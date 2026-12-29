"use client";

import { X } from "lucide-react";
import { useLayoutEffect, useRef, type ButtonHTMLAttributes, type CSSProperties, type ReactNode } from "react";

type IconButtonProps = ButtonHTMLAttributes<HTMLButtonElement> & { label: string };

/** Kompyuterda 36px, telefonda 40px, planshetda 44px. Bosiladigan joyi har tomonga yana 4px keng: barmoq adashmaydi. */
export function IconButton({ label, className = "", children, ...props }: IconButtonProps) {
  return (
    <button
      type="button"
      aria-label={label}
      title={label}
      className={`relative grid size-9 shrink-0 place-items-center rounded-[3px] text-paper/80 transition before:absolute before:-inset-1 hover:bg-paper/10 hover:text-paper active:scale-95 max-sm:size-10 sm:pointer-coarse:size-11 [&_svg]:size-[18px] max-sm:[&_svg]:size-[19px] ${className}`}
      {...props}
    >
      {children}
    </button>
  );
}

type NamedButtonProps = ButtonHTMLAttributes<HTMLButtonElement> & { name: string };

/** Belgisi ustida, nomi ostida turadigan tugma: nima qilishi bosmasdan ham tushunarli. */
export function NamedButton({ name, className = "", children, ...props }: NamedButtonProps) {
  return (
    <button
      type="button"
      className={`flex h-12 min-w-12 shrink-0 flex-col items-center justify-center gap-0.5 rounded-[3px] px-1 text-paper/85 transition hover:bg-paper/10 hover:text-paper sm:min-w-16 sm:px-2 [&_svg]:size-[18px] ${className}`}
      {...props}
    >
      <span className="grid h-5 place-items-center">{children}</span>
      <span className="text-xs whitespace-nowrap text-paper/75">{name}</span>
    </button>
  );
}

/** Sahifadagi eng muhim bitta tugma. */
export function PrimaryButton({ className = "", type = "button", ...props }: ButtonHTMLAttributes<HTMLButtonElement>) {
  return (
    <button
      type={type}
      className={`flex h-11 items-center justify-center gap-2.5 rounded-[3px] bg-paper px-6 text-base font-medium text-ink transition hover:bg-white disabled:cursor-default disabled:opacity-40 ${className}`}
      {...props}
    />
  );
}

/** Matn yoziladigan maydonlarning umumiy ko'rinishi. */
export const FIELD = "w-full rounded-[3px] border border-paper/20 bg-ink/30 px-3 py-2.5 text-base placeholder:text-paper/60 focus:border-paper/50 focus:outline-none";

type SliderProps = {
  label: string;
  value: number;
  min?: number;
  max: number;
  step: number;
  thumb?: number;
  valueText?: string;
  onChange: (value: number) => void;
};

export function Slider({ label, value, min = 0, max, step, thumb = 16, valueText, onChange }: SliderProps) {
  const fill = `${((value - min) / (max - min)) * 100}%`;
  return (
    <input
      type="range"
      className="slider"
      aria-label={label}
      aria-valuetext={valueText}
      min={min}
      max={max}
      step={step}
      value={value}
      onChange={(event) => onChange(Number(event.target.value))}
      style={{ "--fill": fill, "--thumb": `${thumb}px` } as CSSProperties}
    />
  );
}

export function Switch({ label, checked, onChange }: { label: string; checked: boolean; onChange: (on: boolean) => void }) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      aria-label={label}
      onClick={() => onChange(!checked)}
      className={`relative h-5 w-9 shrink-0 rounded-full border transition-colors before:absolute before:-inset-3 max-sm:h-[22px] max-sm:w-10 ${checked ? "border-paper bg-paper" : "border-paper/45"}`}
    >
      <span className={`absolute top-[3px] left-[3px] size-3 rounded-full transition max-sm:size-3.5 ${checked ? "translate-x-4 bg-ink max-sm:translate-x-[18px]" : "bg-paper/75"}`} />
    </button>
  );
}

type SheetProps = { title: string; closeLabel: string; onClose: () => void; children: ReactNode };

/**
 * Pastdan chiqadigan oyna. <dialog> Escape va fokusni o'zi boshqaradi.
 * Ochilganda `data-autofocus` belgisi bor maydon fokus oladi.
 */
export function Sheet({ title, closeLabel, onClose, children }: SheetProps) {
  const ref = useRef<HTMLDialogElement>(null);

  /** Bosish oynaning tashqarisida boshlanganmi: matnni tanlab, tashqarida qo'yib yuborish oynani yopmasin. */
  const pressedOutside = useRef(false);

  // Layout effect: ichidagi komponentlarning effektlari ishlaganda oyna allaqachon ochiq bo'ladi.
  useLayoutEffect(() => {
    const dialog = ref.current;
    if (!dialog) return;
    dialog.showModal();
    dialog.querySelector<HTMLElement>("[data-autofocus]")?.focus();
    return () => dialog.close();
  }, []);

  return (
    <dialog
      ref={ref}
      aria-label={title}
      onCancel={(event) => {
        event.preventDefault();
        onClose();
      }}
      // Brauzer oynani o'zi yopib qo'ysa ham, ilova buni bilsin: aks holda u "ochiq" deb o'ylab qotib qoladi.
      onClose={() => !ref.current?.open && onClose()}
      onPointerDown={(event) => (pressedOutside.current = event.target === ref.current)}
      onClick={(event) => event.target === ref.current && pressedOutside.current && onClose()}
      className="mx-auto mt-auto mb-0 max-h-[85dvh] w-full max-w-md overflow-hidden rounded-t-[6px] border border-paper/15 glass p-0 text-base text-paper shadow-2xl sm:mb-auto sm:rounded-[4px]"
    >
      <div className="flex max-h-[85dvh] flex-col">
        <header className="flex items-center justify-between gap-4 py-3 pr-4 pl-6">
          <h2 className="font-serif text-xl">{title}</h2>
          <IconButton label={closeLabel} onClick={onClose}>
            <X />
          </IconButton>
        </header>
        <div data-scroll className="min-h-0 overflow-y-auto overscroll-contain px-6 pt-1 pb-[max(1.25rem,env(safe-area-inset-bottom))]">{children}</div>
      </div>
    </dialog>
  );
}

type ChoiceProps<T extends string> = { value: T; options: [T, string][]; onChange: (value: T) => void; stretch?: boolean };

/** Bir nechta variantdan bittasi. */
export function Choice<T extends string>({ value, options, onChange, stretch = false }: ChoiceProps<T>) {
  return (
    <div className={`flex shrink-0 ${stretch ? "border-b border-paper/20" : "-mr-2"}`}>
      {options.map(([id, name]) => (
        <button
          key={id}
          type="button"
          aria-pressed={id === value}
          onClick={() => onChange(id)}
          className={`h-9 min-w-11 px-2 text-[15px] whitespace-nowrap transition max-sm:h-10 ${stretch ? "-mb-px flex-1 border-b" : id === value ? "underline decoration-1 underline-offset-[7px]" : ""} ${id === value ? "border-paper font-medium" : "border-transparent text-paper/65 hover:text-paper"}`}
        >
          {name}
        </button>
      ))}
    </div>
  );
}
