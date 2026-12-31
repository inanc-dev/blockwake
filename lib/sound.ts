export type SoundKind = "incoming" | "outgoing";

const NOTES: Record<SoundKind, number[]> = {
  incoming: [523.25, 659.25, 783.99],
  outgoing: [392, 261.63],
};
const NOTE_GAP = 0.13;
const NOTE_LENGTH = 0.35;
const VOLUME = 0.22;

let context: AudioContext | null = null;

export function prepareSound() {
  const resume = () => {
    context ??= new AudioContext();
    void context.resume();
  };
  addEventListener("pointerdown", resume);
  addEventListener("keydown", resume);
  return () => {
    removeEventListener("pointerdown", resume);
    removeEventListener("keydown", resume);
  };
}

export async function playSound(...kinds: SoundKind[]) {
  if (!context) return;
  if (context.state !== "running" && navigator.userActivation?.isActive) await context.resume();
  if (context.state !== "running") return;
  let at = context.currentTime + 0.02;
  for (const kind of kinds) {
    for (const hz of NOTES[kind]) {
      const oscillator = context.createOscillator();
      const gain = context.createGain();
      oscillator.type = kind === "incoming" ? "sine" : "triangle";
      oscillator.frequency.value = hz;
      gain.gain.setValueAtTime(0, at);
      gain.gain.linearRampToValueAtTime(VOLUME, at + 0.015);
      gain.gain.exponentialRampToValueAtTime(0.001, at + NOTE_LENGTH);
      oscillator.connect(gain).connect(context.destination);
      oscillator.start(at);
      oscillator.stop(at + NOTE_LENGTH);
      at += NOTE_GAP;
    }
    at += 0.4;
  }
}
