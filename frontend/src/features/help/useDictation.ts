import { useEffect, useRef, useState } from 'react';

// Speaking instead of typing. The browser turns the speech into text (Chrome, Edge, Safari),
// so it needs no key and costs nothing. TypeScript doesn't know this browser feature yet.
interface Recognition {
  lang: string;
  interimResults: boolean;
  onresult: ((event: { results: ArrayLike<ArrayLike<{ transcript: string }>> }) => void) | null;
  onerror: ((event: { error: string }) => void) | null;
  onend: (() => void) | null;
  start(): void;
  stop(): void;
  abort(): void;
}
type SpeechWindow = { SpeechRecognition?: new () => Recognition; webkitSpeechRecognition?: new () => Recognition };

const recognizer = () => (window as SpeechWindow).SpeechRecognition ?? (window as SpeechWindow).webkitSpeechRecognition;

/** The browser can't hear the language by itself, it must be told. ar-LB is the nearest to Syrian that browsers know. */
export const speechLanguages = { ar: { label: 'ع', name: 'Arabic', code: 'ar-LB' }, en: { label: 'EN', name: 'English', code: 'en-US' }, tr: { label: 'TR', name: 'Turkish', code: 'tr-TR' } };
export type SpeechLanguage = keyof typeof speechLanguages;

const STORAGE_KEY = 'siteboard-speech-language';
const known = (language: string | null | undefined): language is SpeechLanguage => Boolean(language && Object.hasOwn(speechLanguages, language));

function firstLanguage(): SpeechLanguage {
  try {
    const saved = localStorage.getItem(STORAGE_KEY);
    if (known(saved)) return saved;
  } catch {
    // Private windows may not allow it.
  }
  const browser = navigator.language.slice(0, 2);
  return known(browser) ? browser : 'en';
}

const errors: Record<string, string> = {
  'not-allowed': 'The microphone is blocked. Allow it for this site in the browser, then try again.',
  'audio-capture': 'No microphone was found.',
  'no-speech': 'I heard nothing. Press the microphone and speak again.',
  network: 'Speaking needs an internet connection.',
};

/** `onText` gets everything that was said since the start, again and again while the person speaks. */
export function useDictation(onText: (text: string) => void) {
  const current = useRef<Recognition | null>(null);
  const [listening, setListening] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [language, setLanguage] = useState(firstLanguage);

  /** Stops at once: words that come later are not written. */
  function cancel() {
    const recognition = current.current;
    current.current = null;
    recognition?.abort();
    setListening(false);
  }

  useEffect(() => () => {
    const recognition = current.current;
    current.current = null;
    recognition?.abort();
  }, []);

  function start() {
    const Recognizer = recognizer();
    if (!Recognizer) return;
    cancel();
    setError(null);
    const recognition = new Recognizer();
    const active = () => current.current === recognition;
    recognition.lang = speechLanguages[language].code;
    recognition.interimResults = true;
    recognition.onresult = ({ results }) => {
      if (active()) onText(Array.from(results, (result) => result[0].transcript).join('').trim());
    };
    recognition.onerror = (event) => {
      if (active() && event.error !== 'aborted') setError(errors[event.error] ?? 'The microphone doesn’t work right now. You can type your question.');
    };
    recognition.onend = () => {
      if (!active()) return;
      current.current = null;
      setListening(false);
    };
    current.current = recognition;
    try {
      recognition.start();
      setListening(true);
    } catch {
      current.current = null;
      setError('The microphone doesn’t work right now. You can type your question.');
    }
  }

  function changeLanguage(next: SpeechLanguage) {
    cancel();
    setError(null);
    setLanguage(next);
    try {
      localStorage.setItem(STORAGE_KEY, next);
    } catch {
      // Then it is chosen again next time.
    }
  }

  return { supported: Boolean(recognizer()), listening, error, language, changeLanguage, start, stop: () => current.current?.stop(), cancel };
}
