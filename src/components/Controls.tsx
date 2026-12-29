"use client";

import { ChevronLeft, ChevronRight, List, Pause, Play, Volume2, VolumeX } from "lucide-react";
import { useEffect, useRef, useState, type ReactNode } from "react";
import { useIsPhone } from "@/hooks/useMediaQuery";
import { updateSettings, useSettings } from "@/hooks/useSettings";
import { NamedButton, Sheet, Slider, Switch } from "./ui";

const SPEEDS = [0.5, 0.75, 1, 1.25, 1.5, 2, 2.5, 3];

type Props = {
  playing: boolean;
  percent: number;
  /** "12 daq": kitob oxirigacha qolgan vaqt. */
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
    <div className="mx-auto flex w-full max-w-4xl items-center gap-1 px-4 pb-[max(0.75rem,env(safe-area-inset-bottom))]">
      <NamedButton name={t.backShort} aria-label={t.back} title={t.back} onClick={() => props.onSkip(-1)}>
        <ChevronLeft />
      </NamedButton>
      <PlayButton {...props} />
      <NamedButton name={t.forwardShort} aria-label={t.forward} title={t.forward} onClick={() => props.onSkip(1)}>
        <ChevronRight />
      </NamedButton>
      <div className="mx-3 flex flex-1 items-center gap-3">
        <ProgressLine {...props} />
      </div>
      <NamedButton name={t.contents} onClick={props.onContents}>
        <List />
      </NamedButton>
      <SpeedMenu />
      <RainMenu {...props} />
    </div>
  );
}

/** Telefon: hammasi bosh barmoq yetadigan joyda. */
function PhoneControls(props: Props) {
  const { t } = useSettings();
  return (
    <div className="px-4 pb-[max(0.5rem,env(safe-area-inset-bottom))]">
      <div className="flex items-center gap-3">
        <ProgressLine {...props} />
      </div>
      <div className="-mx-2 grid grid-cols-5 items-center">
        <NamedButton name={t.contents} onClick={props.onContents}>
          <List />
        </NamedButton>
        <NamedButton name={t.backShort} aria-label={t.back} onClick={() => props.onSkip(-1)}>
          <ChevronLeft />
        </NamedButton>
        <PlayButton {...props} />
        <NamedButton name={t.forwardShort} aria-label={t.forward} onClick={() => props.onSkip(1)}>
          <ChevronRight />
        </NamedButton>
        <SpeedMenu />
      </div>
    </div>
  );
}

/** Eng ko'p bosiladigan tugma: doira ichida, ostida hozir nima qilishi yozilgan. */
function PlayButton({ playing, onPlayPause }: Pick<Props, "playing" | "onPlayPause">) {
  const { t } = useSettings();
  return (
    <button type="button" onClick={onPlayPause} className="group flex h-16 flex-col items-center justify-center gap-1 text-paper sm:w-24">
      <span className="grid size-10 place-items-center rounded-full border border-paper/40 transition group-hover:border-paper/70 group-hover:bg-paper/10 group-active:scale-95 [&_svg]:size-[18px]">
        {playing ? <Pause fill="currentColor" strokeWidth={0} /> : <Play className="ml-0.5" fill="currentColor" strokeWidth={0} />}
      </span>
      <span className="text-xs whitespace-nowrap text-paper/75">{playing ? t.pause : t.play}</span>
    </button>
  );
}

function ProgressLine({ percent, timeLeft, onSeek }: Pick<Props, "percent" | "timeLeft" | "onSeek">) {
  const { t } = useSettings();
  return (
    <>
      <Slider label={t.progress} max={100} step={0.1} thumb={10} value={percent} valueText={`${Math.round(percent)}%`} onChange={onSeek} />
      <span className="shrink-0 text-right text-sm whitespace-nowrap text-paper/80 tabular-nums">
        {Math.round(percent)}% <span className="text-paper/60">· {timeLeft} {t.left}</span>
      </span>
    </>
  );
}

function SpeedMenu() {
  const { t, speed } = useSettings();
  return (
    <Popover
      title={t.speed}
      name={t.speedShort}
      label={`${t.speed}: ${formatSpeed(speed)}`}
      button={<span className="text-[15px] tabular-nums">{formatSpeed(speed)}</span>}
    >
      {(close) => (
        <div className="w-64 p-2 max-sm:w-full max-sm:p-0">
          <p className="mb-3 text-sm leading-snug text-paper/70 max-sm:text-[15px]">{t.speedHint}</p>
          <div role="menu" aria-label={t.speed} className="grid grid-cols-4 gap-2">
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
                className={`h-9 rounded-[3px] border text-[15px] tabular-nums max-sm:h-11 ${value === speed ? "border-paper bg-paper font-medium text-ink" : "border-paper/20 text-paper/75 hover:bg-paper/10"}`}
              >
                {formatSpeed(value)}
              </button>
            ))}
          </div>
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
    <Popover title={t.sound} name={t.soundShort} label={t.sound} button={silent ? <VolumeX /> : <Volume2 />}>
      {() => (
        <div className="flex w-64 flex-col gap-2 px-3 py-2 text-[15px] max-sm:w-full max-sm:gap-4 max-sm:px-0 max-sm:text-base">
          <div className="flex items-center justify-between">
            <span>{t.rain}</span>
            <Switch label={t.rain} checked={rain} onChange={(on) => updateSettings({ rain: on })} />
          </div>
          <div>
            <p>{t.volume}</p>
            <Slider label={t.volume} max={1} step={0.01} thumb={12} value={volume} valueText={`${Math.round(volume * 100)}%`} onChange={(value) => updateSettings({ volume: value })} />
          </div>
          <div className="flex items-center justify-between border-t border-paper/10 pt-2 max-sm:pt-4">
            <span>{t.sleep}</span>
            {sleepMinutes > 0 && <span className="text-paper/70 tabular-nums">{sleepMinutes} {t.minute} {t.left}</span>}
          </div>
          <p className="-mt-1 text-sm leading-snug text-paper/70 max-sm:-mt-3 max-sm:text-[15px]">{t.sleepHint}</p>
          <div className="grid grid-cols-4 gap-2">
            {SLEEP.map((minutes) => (
              <button
                key={minutes}
                type="button"
                aria-label={`${t.sleep}: ${minutes || t.off}`}
                onClick={() => onSleep(minutes)}
                className="h-9 rounded-[3px] border border-paper/20 text-sm whitespace-nowrap tabular-nums hover:bg-paper/10 max-sm:h-11"
              >
                {minutes ? `${minutes} ${t.minute}` : t.off}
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
  /** Tugma ostida yoziladigan qisqa nom. */
  name: string;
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
        <NamedButton name={name} {...toggle}>
          {button}
        </NamedButton>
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
      <NamedButton name={name} aria-label={label} title={label} aria-haspopup="true" aria-expanded={open} onClick={() => setOpen(!open)}>
        {button}
      </NamedButton>
      {open && (
        <div data-popover className="absolute right-0 bottom-14 z-10 rounded-[4px] border border-paper/15 glass p-1 shadow-2xl">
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
