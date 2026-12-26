// Records the microphone and gives a small WAV file: 16 kHz, one channel.
// Every browser records in another format, so it is always changed into this one.

const SAMPLE_RATE = 16_000;
/** Below this loudness (0 to 1) nobody spoke. */
const SILENCE = 0.01;

export interface Recording {
  /** The WAV file, or null when nothing was heard. */
  stop(): Promise<Blob | null>;
  cancel(): void;
}

export const canRecord = () => Boolean(navigator.mediaDevices?.getUserMedia) && 'MediaRecorder' in window;

export async function startRecording(): Promise<Recording> {
  const stream = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true } });
  const release = () => stream.getTracks().forEach((track) => track.stop());   // the red sign of the browser goes away
  try {
    const recorder = new MediaRecorder(stream);
    const chunks: Blob[] = [];
    recorder.ondataavailable = (event) => chunks.push(event.data);
    const ended = new Promise<void>((done) => { recorder.onstop = () => done(); });
    recorder.start();
    const end = () => {
      if (recorder.state !== 'inactive') recorder.stop();
      release();
    };
    return {
      cancel: end,
      async stop() {
        end();
        await ended;
        const samples = await toSamples(new Blob(chunks, { type: recorder.mimeType }));
        return samples.some((sample) => Math.abs(sample) > SILENCE) ? new Blob([toWav(samples)], { type: 'audio/wav' }) : null;
      },
    };
  } catch (error) {
    release();
    throw error;
  }
}

async function toSamples(recorded: Blob): Promise<Float32Array> {
  if (recorded.size === 0) return new Float32Array();
  // Decoding with this context also changes the sound to its sample rate.
  const audio = await new OfflineAudioContext(1, 1, SAMPLE_RATE).decodeAudioData(await recorded.arrayBuffer());
  return audio.getChannelData(0);
}

export function toWav(samples: Float32Array): ArrayBuffer {
  const view = new DataView(new ArrayBuffer(44 + samples.length * 2));
  const text = (at: number, value: string) => [...value].forEach((char, i) => view.setUint8(at + i, char.charCodeAt(0)));
  text(0, 'RIFF');
  view.setUint32(4, 36 + samples.length * 2, true);
  text(8, 'WAVEfmt ');
  view.setUint32(16, 16, true);
  view.setUint16(20, 1, true);   // plain samples
  view.setUint16(22, 1, true);   // one channel
  view.setUint32(24, SAMPLE_RATE, true);
  view.setUint32(28, SAMPLE_RATE * 2, true);
  view.setUint16(32, 2, true);
  view.setUint16(34, 16, true);
  text(36, 'data');
  view.setUint32(40, samples.length * 2, true);
  samples.forEach((sample, i) => view.setInt16(44 + i * 2, Math.max(-1, Math.min(1, sample)) * 0x7fff, true));
  return view.buffer;
}
