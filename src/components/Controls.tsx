"use client";

import { FastForward, List, Pause, Play, Rewind, Volume2, VolumeX } from "lucide-react";
import { useEffect, useRef, useState, type ButtonHTMLAttributes, type ReactNode } from "react";
import { useIsPhone } from "@/hooks/useMediaQuery";
import { updateSettings, useSettings } from "@/hooks/useSettings";
import { IconButton, Sheet, Slider, Switch } from "./ui";

const SPEEDS = [0.5, 0.75, 1, 1.25, 1.5, 2, 2.5, 3];

type Props = {
  playing: boolean;
  percent: number;
  /** "12 daq": bo'lim oxirigacha qolgan vaqt. */
  timeLeft: string;
  sleepMinutes: number;
  onSleep: (minutes: number) => void;
  onPlayPause: () => void;
  onSkip: (direction: -1 | 1) => void;
  onSeek: (percent: number) => void;
  onContents: () => void;
};

/** Pastdagi panel: faqat o'qiyotganda kerak bo'ladigan narsalar. */
export function Controls(props: Props) {
  return useIsPhone() ? <PhoneControls {...props} /> : <WideControls {...props} />;
}

function WideControls(props: Props) {
  const { t } = useSettings();
  return (
    <div className="mx-auto flex w-full max-w-3xl items-center gap-1 px-4 pb-[max(0.75rem,env(safe-area-inset-bottom))]">
      <IconButton label={t.back} onClick={() => props.onSkip(-1)}>
        <Rewind fill="currentColor" />
      </IconButton>
      <PlayButton {...props} className="size-10!" />
      <IconButton label={t.forward} onClick={() => props.onSkip(1)}>
        <FastForward fill="currentColor" />
      </IconButton>
      <div className="mx-2 flex flex-1 items-center gap-3">
        <ProgressLine {...props} />
      </div>
      <IconButton label={t.book} onClick={props.onContents}>
        <List />
      </IconButton>
      <SpeedMenu />
      <RainMenu {...props} />
    </div>
  );
}

/** Telefon: hammasi bosh barmoq yetadigan joyda, tugmalar ostida nomi yozilgan. */
function PhoneControls(props: Props) {
  const { t } = useSettings();
  return (
    <div className="px-4 pb-[max(0.5rem,env(safe-area-inset-bottom))]">
      <div className="flex items-center gap-3">
        <ProgressLine {...props} />
      </div>
      <div className="grid grid-cols-5 items-center">
        <NamedButton name={t.book} onClick={props.onContents}>
          <List />
        </NamedButton>
        <NamedButton name={t.backShort} onClick={() => props.onSkip(-1)}>
          <Rewind fill="currentColor" />
        </NamedButton>
        <PlayButton {...props} className="mx-auto size-[46px]! [&_svg]:size-5!" />
        <NamedButton name={t.forwardShort} onClick={() => props.onSkip(1)}>
          <FastForward fill="currentColor" />
        </NamedButton>
        <SpeedMenu />
      </div>
    </div>
  );
}

function PlayButton({ playing, onPlayPause, className }: Pick<Props, "playing" | "onPlayPause"> & { className: string }) {
  const { t } = useSettings();
  return (
    <IconButton label={playing ? t.pause : t.play} className={`bg-white/12 text-white! hover:bg-white/20! ${className}`} onClick={onPlayPause}>
      {playing ? <Pause fill="currentColor" /> : <Play className="ml-0.5" fill="currentColor" />}
    </IconButton>
  );
}

function ProgressLine({ percent, timeLeft, onSeek }: Pick<Props, "percent" | "timeLeft" | "onSeek">) {
  const { t } = useSettings();
  return (
    <>
      <Slider label={t.progress} max={100} step={0.1} thumb={10} value={percent} valueText={`${Math.round(percent)}%`} onChange={onSeek} />
      <span className="shrink-0 text-right text-[13px] whitespace-nowrap text-white/70 tabular-nums" title={`${t.chapterLeft} ${timeLeft}`}>
        {Math.round(percent)}% <span className="text-white/45">· {timeLeft}</span>
      </span>
    </>
  );
}

type NamedButtonProps = ButtonHTMLAttributes<HTMLButtonElement> & { name: string };

/** Belgisi ustida, nomi ostida turadigan tugma. */
function NamedButton({ name, children, ...props }: NamedButtonProps) {
  return (
    <button
      type="button"
      className="flex h-12 flex-col items-center justify-center gap-0.5 rounded-xl text-white/85 active:bg-white/10 [&_svg]:size-[18px]"
      {...props}
    >
      <span className="grid h-5 place-items-center">{children}</span>
      <span className="text-[11px] text-white/70">{name}</span>
    </button>
  );
}

function SpeedMenu() {
  const { t, speed } = useSettings();
  return (
    <Popover
      title={t.speed}
      name={t.speedShort}
      label={`${t.speed}: ${formatSpeed(speed)}`}
      button={<span className="text-[13px] tabular-nums max-sm:text-sm max-sm:font-medium">{formatSpeed(speed)}</span>}
    >
      {(close) => (
        <div role="menu" aria-label={t.speed} className="w-20 max-sm:grid max-sm:w-full max-sm:grid-cols-4 max-sm:gap-2">
          {SPEEDS.map((value) => (
            <button
              key={value}
              type="button"
              role="menuitemradio"
              aria-checked={value === speed}
              onClick={() => {
                updateSettings({ speed: value });
                close();
              }}
              className={`block h-9 w-full rounded-lg text-center text-[13px] tabular-nums hover:bg-white/10 max-sm:h-11 max-sm:rounded-xl max-sm:text-[15px] ${value === speed ? "font-semibold text-white max-sm:bg-accent" : "text-white/65 max-sm:bg-white/8 max-sm:text-white/85"}`}
            >
              {formatSpeed(value)}
            </button>
          ))}
        </div>
      )}
    </Popover>
  );
}

const SLEEP = [0, 15, 30, 60];

export function RainMenu({ sleepMinutes, onSleep }: Pick<Props, "sleepMinutes" | "onSleep">) {
  const { t, rain, volume } = useSettings();
  const silent = !rain || volume === 0;
  return (
    <Popover title={t.sound} label={t.sound} button={silent ? <VolumeX /> : <Volume2 />}>
      {() => (
        <div className="flex w-56 flex-col gap-2 px-3 py-2 text-sm max-sm:w-full max-sm:gap-4 max-sm:px-0 max-sm:text-[15px]">
          <div className="flex items-center justify-between">
            <span>{t.rain}</span>
            <Switch label={t.rain} checked={rain} onChange={(on) => updateSettings({ rain: on })} />
          </div>
          <Slider label={t.volume} max={1} step={0.01} thumb={12} value={volume} valueText={`${Math.round(volume * 100)}%`} onChange={(value) => updateSettings({ volume: value })} />
          <div className="flex items-center justify-between border-t border-white/10 pt-2 max-sm:pt-4">
            <span>{t.sleep}</span>
            {sleepMinutes > 0 && <span className="text-white/60 tabular-nums">{sleepMinutes} {t.minute}</span>}
          </div>
          <div className="flex justify-between max-sm:grid max-sm:grid-cols-4 max-sm:gap-2">
            {SLEEP.map((minutes) => (
              <button
                key={minutes}
                type="button"
                aria-label={`${t.sleep}: ${minutes || t.off}`}
                onClick={() => onSleep(minutes)}
                className="h-9 min-w-11 rounded-lg bg-white/8 px-2 text-[13px] tabular-nums hover:bg-white/20 max-sm:h-11 max-sm:rounded-xl max-sm:text-[15px]"
              >
                {minutes || t.off}
              </button>
            ))}
          </div>
        </div>
      )}
    </Popover>
  );
}

type PopoverProps = {
  title: string;
  label: string;
  /** Telefondagi pastki qatorda tugma ostida yoziladigan nom. */
  name?: string;
  button: ReactNode;
  children: (close: () => void) => ReactNode;
};

/** Kompyuterda tugma ustidagi kichik oyna, telefonda pastdan chiqadigan katta oyna. */
function Popover({ title, label, name, button, children }: PopoverProps) {
  const { t } = useSettings();
  const isPhone = useIsPhone();
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open || isPhone) return; // telefonda buni <dialog> o'zi bajaradi
    const close = (event: Event) => {
      if (event instanceof KeyboardEvent ? event.key === "Escape" : !ref.current?.contains(event.target as Node)) setOpen(false);
    };
    document.addEventListener("pointerdown", close);
    document.addEventListener("keydown", close);
    return () => {
      document.removeEventListener("pointerdown", close);
      document.removeEventListener("keydown", close);
    };
  }, [open, isPhone]);

  if (isPhone) {
    const toggle = { "aria-haspopup": "dialog", "aria-label": label, onClick: () => setOpen(true) } as const;
    return (
      <>
        {name ? (
          <NamedButton name={name} {...toggle}>
            {button}
          </NamedButton>
        ) : (
          <IconButton label={label} {...toggle}>
            {button}
          </IconButton>
        )}
        {open && (
          <Sheet title={title} closeLabel={t.close} onClose={() => setOpen(false)}>
            {children(() => setOpen(false))}
          </Sheet>
        )}
      </>
    );
  }

  return (
    <div ref={ref} className="relative">
      <IconButton label={label} aria-haspopup="true" aria-expanded={open} onClick={() => setOpen(!open)}>
        {button}
      </IconButton>
      {open && (
        <div data-popover className="absolute right-0 bottom-11 z-10 rounded-xl border border-white/10 glass p-1 shadow-2xl">
          {children(() => setOpen(false))}
        </div>
      )}
    </div>
  );
}

function formatSpeed(speed: number): string {
  return `${Number.isInteger(speed) ? speed.toFixed(1) : speed}x`;
}

/** Klaviaturadagi yuqoriga/pastga tugmalari uchun qo'shni tezlik. */
export function nextSpeed(speed: number, direction: -1 | 1): number {
  const index = SPEEDS.indexOf(speed);
  return SPEEDS[Math.min(SPEEDS.length - 1, Math.max(0, index + direction))] ?? 1;
}
