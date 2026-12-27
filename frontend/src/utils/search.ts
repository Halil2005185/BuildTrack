// Names are found however they are written: "isik" finds "IŞIK", "احمد" finds "أحمد".
// The same letters are in the backend (utils/search.ts).
const FROM = 'İIıŞşĞğÜüÖöÇçÂâÎîÛûÉéأإآٱىةؤئ';
const TO = 'iiissgguuooccaaiiuueeاااايهوي';
const MARKS = '\u0640\u064B\u064C\u064D\u064E\u064F\u0650\u0651\u0652';   // the Arabic vowel marks, and the line that makes a word longer

const fold = (text: string) => [...text].map((letter) => (MARKS.includes(letter) ? '' : FROM.includes(letter) ? TO[FROM.indexOf(letter)] : letter)).join('').toLowerCase();

/** Is the search somewhere in one of these texts? */
export function matches(search: string, ...texts: (string | null | undefined)[]): boolean {
  const wanted = fold(search.trim());
  return texts.some((text) => text && fold(text).includes(wanted));
}
