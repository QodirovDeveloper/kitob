# Reading Rain

Kitobni yomg'ir ostida, matn sekin yuqoriga suzayotgan holda o'qiydigan sayt.
Next.js, TypeScript va Tailwind. Backend yo'q: kitob ham, progress ham foydalanuvchining qurilmasida qoladi.

## Ishga tushirish

Node.js 20.9 yoki yangirog'i kerak.

```bash
npm install
npm run dev      # http://localhost:3000
```

Production: `npm run build`, keyin `npm start`. Tekshirish: `npm run lint` va `npx tsc --noEmit`.

## Nima qayerda

| Joy | Vazifasi |
| --- | --- |
| `src/components/App.tsx` | Bosh sahifa va o'qish ekrani orasida almashadi |
| `src/components/Home.tsx` | Kitob yuklash, matn joylash, kitoblar ro'yxati |
| `src/components/Reader.tsx` | O'qish ekrani |
| `src/components/Controls.tsx` | Pastdagi ingichka boshqaruv qatori |
| `src/components/BookSheet.tsx` | Mundarija, belgilar ro'yxati va qidiruv |
| `src/components/HelpSheet.tsx` | Birinchi kitobda chiqadigan uchta maslahat, keyin "Yordam" tugmasida |
| `src/components/MarkToolbar.tsx` | So'z tanlanganda chiqadigan panel: rang va eslatma |
| `src/components/Backdrop.tsx` | Fon: video (ochilmasa, uning rasmi) yoki bir xil rang |
| `src/hooks/useAutoScroll.ts` | Matnni yurgizish, pauza, surish, o'tish |
| `src/hooks/useSettings.ts` | Tezlik, ovoz, fon, til va boshqa sozlamalar |
| `src/hooks/useTextSelection.ts` | So'zlarni belgilash uchun tanlash (brauzer tanlovisiz) |
| `src/hooks/useNoCopy.ts` | Saytdagi matndan nusxa olishni yopadi |
| `src/lib/marks.ts` | Xatcho'p, rangli belgi va eslatmalar |
| `src/lib/search.ts` | Kitob ichidan qidirish |
| `src/lib/parse/` | PDF, EPUB va TXT dan matn ajratish |
| `src/lib/backgrounds.ts` | Fonlar ro'yxati |
| `src/lib/sound/` | Yomg'ir ovozi, kod bilan yaratiladi |
| `src/lib/storage.ts` | Kitoblar (IndexedDB), progress va belgilar (localStorage) |
| `src/lib/i18n.ts` | O'zbekcha va inglizcha matnlar |

## Yangi video fon qo'shish

1. `bash scripts/prepare-background.sh videom.mp4 videom` (ffmpeg kerak). U videoni choksiz aylanadigan qiladi,
   ovozini olib tashlaydi va tik videodan keng ekran variantini yasaydi.
2. `src/lib/backgrounds.ts` dagi ro'yxatga qo'sh: `video("videom", { uz: "Nomi", en: "Name" })`.

Ro'yxatdagi birinchi fon asosiy bo'ladi. Yotiq (keng) video uchun oxiriga `false` qo'sh:
`video("videom", { uz: "Nomi", en: "Name" }, false)`.

## O'z yomg'ir ovozingni qo'yish

Faylni `public/sounds/` ga sol va `src/lib/sound/player.ts` dagi `RECORDING` ga manzilini yoz.

## Tugmalar

Bo'sh joy: pauza. Chap/o'ng: oldingi/keyingi abzas. Yuqori/past: tezlik. Ekranga bosish ham pauza qiladi.

## Belgilar

Matnni sichqoncha bilan tanla, telefonda esa bosib tur: matn to'xtaydi va rang va eslatma tugmalari chiqadi.
Belgini bossang, rangini o'zgartirish yoki o'chirish mumkin. Joyi "abzas + harf" ko'rinishida saqlanadi,
shuning uchun shrift, til yoki ekran o'zgarsa ham o'z so'zlarida qoladi.

## Bilib qo'y

- Saytdagi matndan nusxa olib bo'lmaydi, faqat yozish maydonlari odatdagidek ishlaydi. Ekran rasmi va brauzerning dasturchi oynasini esa sayt yopa olmaydi.
- Skaner qilingan PDF ochilmaydi: unda matn yo'q, faqat rasm. Do'kon himoyalagan (DRM) EPUB ham ochilmaydi.
- PDF da "abzas" degan narsa yo'q, uni satrlarning joylashuvidan taxmin qilamiz. EPUB doim aniqroq chiqadi.
- Akkaunt qo'shmoqchi bo'lsang, `src/lib/storage.ts` dagi funksiyalarni API ga ulash kifoya, ekranlar o'zgarmaydi.

## Litsenziyalar

Yomg'ir ovozi shu loyiha uchun kod bilan yaratilgan. `kitobFon1` videosi loyiha egasiniki.
Kutubxonalar: pdf.js (Apache 2.0), fflate (MIT), Lucide (ISC), Source Sans 3 va Source Serif 4 (OFL 1.1).
