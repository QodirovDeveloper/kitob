import { rainBed, rainDrops, type Stereo } from "./synth";

/**
 * O'z yozuvingni qo'ymoqchi bo'lsang: faylni `public/` ga solib, manzilini shu yerga yoz,
 * masalan "/sounds/rain.mp3". `null` bo'lsa, ovoz kod bilan yaratiladi.
 */
const RECORDING: string | null = null;

/**
 * Yomg'ir ovozi. Tayyor audio fayl yo'q: ovoz brauzerning o'zida hisoblanadi,
 * shuning uchun litsenziya masalasi ham, yuklab olish ham yo'q.
 */
export class RainSound {
  private context?: AudioContext;
  private gain?: GainNode;
  private volume = 0;

  /** Brauzer ovozni faqat foydalanuvchi biror narsani bosgandan keyin ruxsat beradi. */
  async start() {
    if (!this.context) {
      const context = new AudioContext();
      this.context = context;
      this.gain = context.createGain();
      this.gain.gain.value = 0;
      this.gain.connect(context.destination);
      if (RECORDING) {
        const file = await fetch(RECORDING);
        this.loop(await context.decodeAudioData(await file.arrayBuffer()));
      } else {
        // Uzunligi har xil ikki halqa: bir xil joyi qayta-qayta eshitilmaydi.
        this.loop(this.toBuffer(rainBed(context.sampleRate, 13)));
        this.loop(this.toBuffer(rainDrops(context.sampleRate, 19)));
      }
    }
    await this.context.resume();
    this.fadeTo(this.volume);
  }

  /** 0..1. Quloq ovozni logarifmik eshitadi, shuning uchun kvadratga ko'taramiz. */
  setVolume(volume: number) {
    this.volume = volume;
    this.fadeTo(volume);
  }

  /** Uyqu taymeri tugadi: ovoz birdan uzilmaydi, sekin so'nadi. */
  fadeOut() {
    if (!this.context || !this.gain) return;
    this.gain.gain.setTargetAtTime(0, this.context.currentTime, 4);
  }

  /** Varaq yashirilganda to'xtatamiz, batareya tejaladi. */
  async pause() {
    if (this.context?.state === "running") await this.context.suspend();
  }

  async dispose() {
    await this.context?.close();
    this.context = undefined;
    this.gain = undefined;
  }

  private fadeTo(volume: number) {
    if (!this.context || !this.gain) return;
    this.gain.gain.setTargetAtTime(volume * volume * 1.6, this.context.currentTime, 0.25);
  }

  private toBuffer(channels: Stereo): AudioBuffer {
    const { sampleRate } = this.context!;
    const buffer = new AudioBuffer({ numberOfChannels: 2, length: channels[0].length, sampleRate });
    channels.forEach((samples, channel) => buffer.copyToChannel(samples, channel));
    return buffer;
  }

  private loop(buffer: AudioBuffer) {
    if (!this.context || !this.gain) return;
    const source = this.context.createBufferSource();
    source.buffer = buffer;
    source.loop = true;
    source.connect(this.gain);
    source.start();
  }
}
