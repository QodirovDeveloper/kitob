import { createRandom } from "./random";

export type Stereo = [Float32Array<ArrayBuffer>, Float32Array<ArrayBuffer>];

/**
 * Yomg'irning uzluksiz shovqini: uzoqdagi minglab tomchilar qo'shilib "shuvillab" eshitiladi.
 * Oq shovqindan bas va o'tkir baland chastotalarni kesib olamiz.
 */
export function rainBed(sampleRate: number, seconds: number): Stereo {
  return stereo((seed) => {
    const random = createRandom(seed);
    const overlap = sampleRate; // choksiz aylanishi uchun 1 soniya ortiqcha
    const length = sampleRate * seconds;
    const out = new Float32Array(length + overlap);
    const body = lowPass(sampleRate, 1100);
    const air = lowPass(sampleRate, 4200);
    const soft = lowPass(sampleRate, 6000); // xona ichidan eshitilgandek yumshoq
    const rumble = lowPass(sampleRate, 130);
    const cut = lowPass(sampleRate, 260);
    for (let i = 0; i < out.length; i++) {
      const white = random() * 2 - 1;
      const t = i / sampleRate;
      // Shamol: yomg'ir goh kuchayadi, goh sekinlaydi.
      const gust = 1 + 0.16 * Math.sin(t * 0.9 + seed) + 0.1 * Math.sin(t * 2.3 + seed * 2);
      const middle = soft(body(white) * 1.5 + air(white) * 0.7);
      out[i] = (middle - cut(middle)) * gust * 0.3 + rumble(white) * 0.4;
    }
    return makeLoop(out, length);
  });
}

/** Yaqindagi tomchilar: har biri qisqa "chiq" yoki shishaga urilgan bo'g'iq tovush. */
export function rainDrops(sampleRate: number, seconds: number): Stereo {
  const length = sampleRate * seconds;
  const left = new Float32Array(length);
  const right = new Float32Array(length);
  const random = createRandom(11);

  const count = seconds * 95;
  for (let n = 0; n < count; n++) {
    const start = Math.floor(random() * length);
    const near = random() ** 7; // ko'pi uzoqda, bir nechtasi juda yaqin
    const onGlass = random() < 0.22;
    const pitch = onGlass ? 320 + random() * 520 : 1400 + random() * 3800;
    const decay = onGlass ? 0.012 + random() * 0.02 : 0.0025 + random() * 0.006;
    const gain = (0.05 + near * 0.42) * (onGlass ? 1.1 : 0.8);
    const pan = random();
    const noise = lowPass(sampleRate, pitch * 1.6);
    const size = Math.floor(decay * 7 * sampleRate);

    for (let i = 0; i < size; i++) {
      const t = i / sampleRate;
      const attack = Math.min(1, i / (sampleRate * 0.0007));
      const tone = Math.sin(2 * Math.PI * pitch * t * (1 - t * 4)) * 0.6 + noise(random() * 2 - 1) * 0.9;
      const sample = tone * attack * Math.exp(-t / decay) * gain;
      const at = (start + i) % length; // oxiridan chiqqani boshiga o'tadi, chok bo'lmaydi
      left[at] += sample * Math.sqrt(1 - pan);
      right[at] += sample * Math.sqrt(pan);
    }
  }
  return [left, right];
}

function stereo(channel: (seed: number) => Float32Array<ArrayBuffer>): Stereo {
  return [channel(1), channel(2)];
}

/** Ortiqcha dumini boshiga eritib qo'shadi: oxiri bilan boshi ulanib ketadi. */
function makeLoop(samples: Float32Array<ArrayBuffer>, length: number): Float32Array<ArrayBuffer> {
  const overlap = samples.length - length;
  const loop = samples.slice(0, length);
  for (let i = 0; i < overlap; i++) {
    const mix = i / overlap;
    loop[i] = samples[i] * Math.sqrt(mix) + samples[length + i] * Math.sqrt(1 - mix);
  }
  return loop;
}

function lowPass(sampleRate: number, frequency: number): (input: number) => number {
  const k = 1 - Math.exp((-2 * Math.PI * frequency) / sampleRate);
  let value = 0;
  return (input) => (value += (input - value) * k);
}
