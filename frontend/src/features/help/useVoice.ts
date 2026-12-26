import { useEffect, useRef, useState } from 'react';
import { transcribe } from '../../api/chat';
import { getErrorMessage } from '../../api/client';
import { startRecording, type Recording } from './recorder';

/** The server takes 1.2 MB, which is a little more than this. */
const MAX_SECONDS = 30;

function reason(error: unknown): string {
  const name = error instanceof DOMException ? error.name : '';
  if (name === 'NotAllowedError' || name === 'SecurityError') return 'The microphone is blocked. Allow it for this site in the browser, then try again.';
  if (name === 'NotFoundError') return 'No microphone was found.';
  if (name) return 'The microphone doesn’t work right now. You can type your question.';
  return getErrorMessage(error);
}

/** Speak instead of typing, in any language: the AI hears which one it is. `onText` gets what was said. */
export function useVoice(onText: (text: string) => void) {
  const [state, setState] = useState<'off' | 'listening' | 'writing'>('off');
  const [error, setError] = useState<string | null>(null);
  const recording = useRef<Recording | null>(null);
  const timer = useRef<number | undefined>(undefined);
  const turn = useRef(0);   // goes up with every start and cancel, so a late answer is thrown away
  const latest = useRef(onText);
  useEffect(() => { latest.current = onText; });

  function drop() {
    turn.current++;
    window.clearTimeout(timer.current);
    recording.current?.cancel();
    recording.current = null;
  }
  useEffect(() => drop, []);

  function cancel() {
    drop();
    setState('off');
  }

  async function stop() {
    const mine = turn.current;
    const now = recording.current;
    if (!now) return;
    recording.current = null;
    window.clearTimeout(timer.current);
    setState('writing');
    try {
      const sound = await now.stop();
      const text = sound ? await transcribe(sound) : '';
      if (mine !== turn.current) return;
      if (text) latest.current(text);
      else setError('I heard nothing. Press the microphone and speak again.');
    } catch (problem) {
      if (mine === turn.current) setError(reason(problem));
    }
    if (mine === turn.current) setState('off');
  }

  async function start() {
    drop();
    const mine = turn.current;
    setError(null);
    setState('listening');
    try {
      const started = await startRecording();
      if (mine !== turn.current) return started.cancel();   // closed while the browser was asking for permission
      recording.current = started;
      timer.current = window.setTimeout(() => void stop(), MAX_SECONDS * 1000);
    } catch (problem) {
      if (mine !== turn.current) return;
      setError(reason(problem));
      setState('off');
    }
  }

  return { state, error, start, stop, cancel };
}
