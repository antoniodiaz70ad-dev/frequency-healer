import {readFileSync, writeFileSync} from 'node:fs';

const defaultPhases = JSON.parse(readFileSync(new URL('../src/app/punto-cero-inmersivo/phases.json', import.meta.url)));
const recipes = JSON.parse(readFileSync(new URL('../src/app/punto-cero-inmersivo/recipes.json', import.meta.url)));
for (const recipe of recipes) {
  const phases = recipe.stages ?? defaultPhases;
  const channels = recipe.rightTones ? [recipe.tones, recipe.rightTones] : [recipe.tones];
  const frameBytes = channels.length * 2;
  if (channels.some(tones => tones.length !== phases.length || !tones.every(hz => Number.isFinite(hz) && hz > 0 && hz <= 2000))) {
    throw new Error('Secuencia de tonos inválida en ' + recipe.name);
  }
  const rate = 12000;
  const samples = (phases.at(-1).end + (recipe.silenceSeconds ?? 0)) * rate;
  const wav = Buffer.alloc(44 + samples * frameBytes);
  wav.write('RIFF');
  wav.writeUInt32LE(wav.length - 8, 4);
  wav.write('WAVEfmt ', 8);
  wav.writeUInt32LE(16, 16);
  wav.writeUInt16LE(1, 20);
  wav.writeUInt16LE(channels.length, 22);
  wav.writeUInt32LE(rate, 24);
  wav.writeUInt32LE(rate * frameBytes, 28);
  wav.writeUInt16LE(frameBytes, 32);
  wav.writeUInt16LE(16, 34);
  wav.write('data', 36);
  wav.writeUInt32LE(samples * frameBytes, 40);

  let start = 0;
  for (const [index, {end}] of phases.entries()) {
    for (let i = start; i < end * rate; i++) {
      const t = (i - start) / rate;
      const envelope = Math.min(1, t / 0.4, (end - i / rate) / 0.4);
      for (let ch = 0; ch < channels.length; ch++) {
        const angle = 2 * Math.PI * channels[ch][index] * t;
        const fundamental = Math.sin(angle);
        const tone = recipe.rightTones ? 0.25 * fundamental
          : 0.23 * fundamental + 0.09 * Math.sin(2 * angle) + 0.04 * Math.sin(3 * angle);
        wav.writeInt16LE(Math.round(32767 * envelope * tone), 44 + i * frameBytes + ch * 2);
      }
    }
    start = end * rate;
  }
  writeFileSync(new URL('../public/' + recipe.audio, import.meta.url), wav);
}
