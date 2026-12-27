// Names are found however they are written: "isik" finds "IŞIK", "احمد" finds "أحمد".
// The same letters are in the frontend (utils/search.ts).
const FROM = "İIıŞşĞğÜüÖöÇçÂâÎîÛûÉéأإآٱىةؤئ";
const TO = "iiissgguuooccaaiiuueeاااايهوي";
const MARKS = "\u0640\u064B\u064C\u064D\u064E\u064F\u0650\u0651\u0652";   // the Arabic vowel marks, and the line that makes a word longer

/** The text for comparing in JavaScript. */
export const fold = (text: string) => [...text].map((letter) => (MARKS.includes(letter) ? "" : FROM.includes(letter) ? TO[FROM.indexOf(letter)] : letter)).join("").toLowerCase();

/** The same in SQL. Letters of FROM without a partner in TO are removed. */
const foldSql = (sql: string) => `lower(translate(${sql}, '${FROM}${MARKS}', '${TO}'))`;

/** SQL: is the text anywhere in the column? The value comes from contains(). */
export const found = (column: string, place: string) => `${foldSql(column)} LIKE ${place}`;

/** % and _ are searched as they are written. */
export const contains = (search: string) => `%${fold(search).replace(/[\\%_]/g, "\\$&")}%`;
