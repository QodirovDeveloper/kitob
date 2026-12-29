/** Matnni almashish buferiga oladi. Yangi usul ishlamasa (masalan, http), eskisini sinaydi. */
export async function copyText(text: string): Promise<boolean> {
  try {
    await navigator.clipboard.writeText(text);
    return true;
  } catch {
    const area = document.createElement("textarea");
    area.value = text;
    area.style.position = "fixed";
    area.style.opacity = "0";
    // Ochiq <dialog> tashqarisidagi maydon fokus olmaydi, shuning uchun ichiga qo'yamiz.
    (document.querySelector("dialog[open]") ?? document.body).append(area);
    area.select();
    const done = document.execCommand?.("copy") ?? false;
    area.remove();
    return done;
  }
}
