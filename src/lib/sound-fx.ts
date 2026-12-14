"use client";

let sharedCtx: AudioContext | null = null;

function getAudioContext(): AudioContext | null {
  if (typeof window === "undefined") return null;
  const AudioCtx =
    window.AudioContext ||
    (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
  if (!AudioCtx) return null;
  if (!sharedCtx) {
    sharedCtx = new AudioCtx();
  }
  if (sharedCtx.state === "suspended") {
    sharedCtx.resume().catch(() => {});
  }
  return sharedCtx;
}

function playTone(
  freq: number,
  duration: number,
  delay = 0,
  type: OscillatorType = "sine",
  volume = 0.09
) {
  const ctx = getAudioContext();
  if (!ctx) return;

  const start = ctx.currentTime + delay;
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, start);

  gain.gain.setValueAtTime(0.0001, start);
  gain.gain.exponentialRampToValueAtTime(volume, start + 0.015);
  gain.gain.exponentialRampToValueAtTime(0.0001, start + duration);

  osc.connect(gain);
  gain.connect(ctx.destination);

  osc.start(start);
  osc.stop(start + duration + 0.02);
}

export function playClickSound(enabled: boolean) {
  if (!enabled) return;
  playTone(540, 0.055, 0, "triangle", 0.05);
}

export function playXpSound(enabled: boolean) {
  if (!enabled) return;
  playTone(523.25, 0.12, 0, "triangle", 0.08);
  playTone(659.25, 0.14, 0.07, "triangle", 0.08);
  playTone(783.99, 0.2, 0.14, "sine", 0.09);
}

export function playScanSound(enabled: boolean) {
  if (!enabled) return;
  playTone(440, 0.08, 0, "sine", 0.06);
  playTone(880, 0.14, 0.08, "sine", 0.07);
}

export function playQuestSound(enabled: boolean) {
  if (!enabled) return;
  const notes = [523.25, 659.25, 783.99, 1046.5];
  notes.forEach((n, idx) => playTone(n, 0.18, idx * 0.075, "triangle", 0.09));
}

export function playBookFinishSound(enabled: boolean) {
  if (!enabled) return;
  const fanfare = [523.25, 659.25, 783.99, 1046.5, 1318.5];
  fanfare.forEach((n, idx) => playTone(n, 0.24, idx * 0.09, "triangle", 0.1));
}

export type AmbientPreset = "off" | "rain" | "lofi" | "fireplace";

class AmbientAudioController {
  private nodes: Array<{ stop?: () => void; disconnect: () => void }> = [];
  private current: AmbientPreset = "off";

  getPreset(): AmbientPreset {
    return this.current;
  }

  stop() {
    for (const n of this.nodes) {
      try {
        n.stop?.();
      } catch {
        // ignore
      }
      try {
        n.disconnect();
      } catch {
        // ignore
      }
    }
    this.nodes = [];
    this.current = "off";
  }

  start(preset: AmbientPreset) {
    this.stop();
    if (preset === "off") return;
    const ctx = getAudioContext();
    if (!ctx) return;

    this.current = preset;

    if (preset === "rain" || preset === "fireplace") {
      const bufferSize = ctx.sampleRate * 2;
      const buffer = ctx.createBuffer(1, bufferSize, ctx.sampleRate);
      const output = buffer.getChannelData(0);
      let lastOut = 0;
      for (let i = 0; i < bufferSize; i++) {
        const white = Math.random() * 2 - 1;
        // Brown/pink warm noise
        output[i] = (lastOut + 0.03 * white) / 1.03;
        lastOut = output[i];
        output[i] *= preset === "rain" ? 2.4 : 3.2;
      }

      const source = ctx.createBufferSource();
      source.buffer = buffer;
      source.loop = true;

      const filter = ctx.createBiquadFilter();
      filter.type = preset === "rain" ? "bandpass" : "lowpass";
      filter.frequency.value = preset === "rain" ? 900 : 320;
      filter.Q.value = preset === "rain" ? 0.6 : 0.8;

      const gain = ctx.createGain();
      gain.gain.value = preset === "rain" ? 0.09 : 0.12;

      source.connect(filter);
      filter.connect(gain);
      gain.connect(ctx.destination);
      source.start();

      this.nodes.push(source, filter, gain);
      return;
    }

    if (preset === "lofi") {
      // Soft warm lo-fi pad chord
      const freqs = [220, 261.63, 329.63, 392.0];
      const masterGain = ctx.createGain();
      masterGain.gain.value = 0.028;

      const filter = ctx.createBiquadFilter();
      filter.type = "lowpass";
      filter.frequency.value = 650;

      filter.connect(masterGain);
      masterGain.connect(ctx.destination);
      this.nodes.push(filter, masterGain);

      for (const f of freqs) {
        const osc = ctx.createOscillator();
        osc.type = "triangle";
        osc.frequency.value = f;
        osc.connect(filter);
        osc.start();
        this.nodes.push(osc);
      }
    }
  }
}

export const ambientAudio = new AmbientAudioController();
