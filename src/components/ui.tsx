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
      className={`relative grid size-9 shrink-0 place-items-center rounded-full text-white/80 transition before:absolute before:-inset-1 hover:bg-white/10 hover:text-white active:scale-95 max-sm:size-10 sm:pointer-coarse:size-11 [&_svg]:size-[18px] max-sm:[&_svg]:size-[19px] ${className}`}
      {...props}
    >
      {children}
    </button>
  );
}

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
      className={`relative h-5 w-9 shrink-0 rounded-full transition-colors before:absolute before:-inset-3 max-sm:h-6 max-sm:w-11 ${checked ? "bg-accent" : "bg-white/25"}`}
    >
      <span className={`absolute top-0.5 left-0.5 size-4 rounded-full bg-white transition-transform max-sm:size-5 ${checked ? "translate-x-4 max-sm:translate-x-5" : ""}`} />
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
      className="mx-auto mt-auto mb-0 max-h-[85dvh] w-full max-w-md overflow-hidden rounded-t-2xl border border-white/10 glass p-0 text-[15px] text-white shadow-2xl sm:mb-auto sm:rounded-2xl"
    >
      <div className="flex max-h-[85dvh] flex-col">
        <span className="mx-auto mt-2 h-1 w-9 rounded-full bg-white/20 sm:hidden" aria-hidden="true" />
        <header className="flex items-center justify-between gap-4 px-5 pt-1 pb-1 sm:pt-3">
          <h2 className="text-base font-semibold">{title}</h2>
          <IconButton label={closeLabel} onClick={onClose}>
            <X />
          </IconButton>
        </header>
        <div data-scroll className="min-h-0 overflow-y-auto overscroll-contain px-5 pt-1 pb-[max(1.25rem,env(safe-area-inset-bottom))]">{children}</div>
      </div>
    </dialog>
  );
}

type ChoiceProps<T extends string> = { value: T; options: [T, string][]; onChange: (value: T) => void; stretch?: boolean };

/** Bir nechta variantdan bittasi. */
export function Choice<T extends string>({ value, options, onChange, stretch = false }: ChoiceProps<T>) {
  return (
    <div className="flex shrink-0 rounded-full bg-white/8 p-0.5">
      {options.map(([id, name]) => (
        <button
          key={id}
          type="button"
          aria-pressed={id === value}
          onClick={() => onChange(id)}
          className={`h-8 rounded-full px-3 text-[13px] whitespace-nowrap transition max-sm:h-9 max-sm:px-3.5 sm:pointer-coarse:h-10 ${stretch ? "flex-1" : ""} ${id === value ? "bg-white/20 font-medium" : "text-white/75 hover:text-white"}`}
        >
          {name}
        </button>
      ))}
    </div>
  );
}
