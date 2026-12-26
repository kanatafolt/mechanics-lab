// Short, non-musical UI sounds. No audio is loaded or started before an interaction.
let context,
  output,
  noise,
  last = -Infinity;
export function unlockAudio() {
  try {
    if (!context) {
      const ctx = new AudioContext();
      output = ctx.createGain();
      output.gain.value = 0.075;
      output.connect(ctx.destination);
      noise = ctx.createBuffer(
        1,
        Math.ceil(ctx.sampleRate * 0.21),
        ctx.sampleRate,
      );
      const samples = noise.getChannelData(0);
      for (let i = 0; i < samples.length; i++)
        samples[i] = Math.random() * 2 - 1;
      context = ctx;
    }
    if (context.state === "suspended") context.resume().catch(() => {});
  } catch {
    /* Audio is optional. */
  }
}
export function sound(kind) {
  unlockAudio();
  const ctx = context;
  if (!ctx || ctx.currentTime - last < 0.045) return;
  const now = (last = ctx.currentTime);
  // A short pitch slide gives controls a rounded attack. Filtered noise adds paper texture.
  function pulse(delay, hz, end, duration, level, brush = false) {
    const start = now + delay,
      gain = ctx.createGain();
    const source = brush ? ctx.createBufferSource() : ctx.createOscillator();
    let frequency;
    if (brush) {
      source.buffer = noise;
      const band = ctx.createBiquadFilter();
      band.type = "bandpass";
      band.Q.value = 0.85;
      source.connect(band).connect(gain);
      frequency = band.frequency;
    } else {
      frequency = source.frequency;
      source.connect(gain);
    }
    frequency.setValueAtTime(hz, start);
    frequency.exponentialRampToValueAtTime(end, start + duration);
    gain.connect(output);
    gain.gain.setValueAtTime(0, start);
    gain.gain.linearRampToValueAtTime(level, start + 0.004);
    gain.gain.exponentialRampToValueAtTime(0.0001, start + duration);
    source.start(start);
    source.stop(start + duration);
  }
  switch (kind) {
    case "die":
      [0, 0.048, 0.09, 0.124].forEach((d, i) => {
        pulse(d, 620 + i * 115, 330, 0.047, 0.42 - i * 0.06);
        pulse(d, 1900, 950, 0.044, 0.38, true);
      });
      break;
    case "shuffle":
      for (let i = 0; i < 5; i++)
        pulse(i * 0.038, 1150 + i * 235, 590, 0.083, 0.62, true);
      break;
    case "draw":
    case "collect":
    case "flip":
    case "card":
    case "rotate":
      pulse(0, 900, kind === "flip" ? 3200 : 2000, 0.15, 0.62, true);
      pulse(0.049, 480, 260, 0.054, 0.32);
      break;
    case "start":
      pulse(0, 435, 960, 0.125, 0.6);
      break;
    case "stop":
      pulse(0, 770, 370, 0.13, 0.56);
      break;
    case "up":
    case "down":
      pulse(0, 610, kind === "up" ? 990 : 370, 0.075, 0.51);
      break;
    case "button":
      pulse(0, 440, 250, 0.067, 0.64);
      pulse(0.029, 810, 720, 0.075, 0.23);
      break;
    default:
      pulse(0, 315, 135, 0.085, 0.69);
      pulse(0, 1300, 710, 0.043, 0.23, true);
  }
}
