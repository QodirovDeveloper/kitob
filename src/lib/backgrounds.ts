import type { Lang } from "./i18n";

type Name = Record<Lang, string>;

/** Tayyor video. Yomg'ir uning ichida, ustiga hech narsa chizilmaydi. */
export type VideoBackground = {
  kind: "video";
  id: string;
  name: Name;
  /** Tik (telefon) variant. */
  src: string;
  poster: string;
  /** Keng ekran varianti. Bo'lmasa, tik video ekranni to'ldirib kattalashadi. */
  wide?: { src: string; poster: string };
};

/** Rasmsiz, bir xil rangli fon: faqat matn. */
export type PlainBackground = { kind: "plain"; id: string; name: Name; color: string };

export type Background = VideoBackground | PlainBackground;

/**
 * Yangi video qo'shish:
 *   1. bash scripts/prepare-background.sh videom.mp4 videom
 *   2. shu ro'yxatga bitta yozuv qo'shish: video("videom", { uz: "...", en: "..." })
 * Ro'yxatdagi birinchi fon asosiy hisoblanadi.
 */
export const BACKGROUNDS: Background[] = [
  video("kitobFon1", { uz: "Yomgʻirli oyna", en: "Rainy window" }),
  { kind: "plain", id: "sepia", name: { uz: "Jigarrang", en: "Brown" }, color: "#2b2219" },
  { kind: "plain", id: "black", name: { uz: "Qora", en: "Black" }, color: "#08090b" },
];

export const DEFAULT_BACKGROUND = BACKGROUNDS[0].id;

/** Ro'yxatda yo'q (masalan, olib tashlangan) fon o'rniga asosiysi chiqadi. */
export function findBackground(id: string): Background {
  return BACKGROUNDS.find((background) => background.id === id) ?? BACKGROUNDS[0];
}

/** `isPortrait`: tik video, uning uchun skript `-wide` variantini ham yasagan. */
function video(file: string, name: Name, isPortrait = true): VideoBackground {
  const path = `/backgrounds/${file}`;
  return {
    kind: "video",
    id: file,
    name,
    src: `${path}.mp4`,
    poster: `${path}.jpg`,
    wide: isPortrait ? { src: `${path}-wide.mp4`, poster: `${path}-wide.jpg` } : undefined,
  };
}
