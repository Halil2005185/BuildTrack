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

function recognizer() {
  // Brave and Opera have the feature by name, but no service behind it. Without https no browser gives the microphone.
  if ('brave' in navigator || /\bOPR\//.test(navigator.userAgent) || window.isSecureContext === false) return undefined;
  return (window as SpeechWindow).SpeechRecognition ?? (window as SpeechWindow).webkitSpeechRecognition;
}

/** The browser has no working service for speech. Edge, for example, only shows this when it is tried. */
const NO_SERVICE = ['network', 'service-not-allowed', 'language-not-supported'];
/** A working browser gives text, or stops by itself after about 8 silent seconds. Others say nothing at all. */
const NO_ANSWER_MS = 12_000;

/** The browser can't hear the language by itself, it must be told. ar-LB is the nearest to Syrian that browsers know. */
export const speechLanguages = { en: { label: 'EN', name: 'English', code: 'en-US' }, tr: { label: 'TR', name: 'Turkish', code: 'tr-TR' }, ar: { label: 'ع', name: 'Arabic', code: 'ar-LB' } };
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
};

async function isAskingPermission(): Promise<boolean> {
  try {
    return (await navigator.permissions.query({ name: 'microphone' })).state === 'prompt';
  } catch {
    return false;   // this browser doesn't tell
  }
}

/** `onText` gets everything that was said since the start, again and again while the person speaks. */
export function useDictation(onText: (text: string) => void) {
  const current = useRef<Recognition | null>(null);
  const [listening, setListening] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [broken, setBroken] = useState(false);   // tried, and this browser can't do it: the button goes away
  const worked = useRef(false);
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
    let answered = false;   // text or an error came
    const giveUp = () => {
      setBroken(true);
      setError('This browser can’t write what you say. Type your question, or open the site in Chrome to speak.');
    };
    // The first time, the browser asks the person to allow the microphone. That time doesn't count.
    const waitForAnswer = (asked: boolean) => window.setTimeout(async () => {
      const asking = active() && !answered && await isAskingPermission();
      if (!active() || answered) return;
      if (asking || asked) return void waitForAnswer(asking);
      cancel();
      if (worked.current) setError(errors['no-speech']);
      else giveUp();
    }, NO_ANSWER_MS);
    recognition.lang = speechLanguages[language].code;
    recognition.interimResults = true;
    recognition.onresult = ({ results }) => {
      if (!active()) return;
      answered = worked.current = true;
      onText(Array.from(results, (result) => result[0].transcript).join('').trim());
    };
    recognition.onerror = (event) => {
      if (!active() || event.error === 'aborted') return;
      answered = true;
      if (NO_SERVICE.includes(event.error) && !navigator.onLine) return setError('Speaking needs an internet connection.');
      if (NO_SERVICE.includes(event.error) && !worked.current) return giveUp();
      setError(errors[event.error] ?? 'The microphone doesn’t work right now. You can type your question.');
    };
    recognition.onend = () => {
      if (!active()) return;
      current.current = null;
      setListening(false);
      if (!answered) setError(errors['no-speech']);
    };
    current.current = recognition;
    try {
      recognition.start();
      setListening(true);
      waitForAnswer(false);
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

  return { supported: !broken && Boolean(recognizer()), listening, error, language, changeLanguage, start, stop: () => current.current?.stop(), cancel };
}
