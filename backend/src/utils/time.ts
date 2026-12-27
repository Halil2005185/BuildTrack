import { AppError } from "./AppError";

// Days and clock times of a place, for example "Europe/Istanbul". Never the clock of the server:
// it can be in another country.

const parts = (timeZone: string, at: Date) => {
    const found = new Intl.DateTimeFormat("en-US", {
        timeZone, hourCycle: "h23", year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit", second: "2-digit",
    }).formatToParts(at);
    return Object.fromEntries(found.map(({ type, value }) => [type, value]));
};

export function isTimeZone(name: string): boolean {
    try {
        new Intl.DateTimeFormat("en-US", { timeZone: name });
        return true;
    } catch {
        return false;
    }
}

/** The date there, YYYY-MM-DD. */
export function dateIn(timeZone: string, at = new Date()): string {
    const { year, month, day } = parts(timeZone, at);
    return `${year}-${month}-${day}`;
}

/** The clock there, "08:05". */
export function clockIn(timeZone: string, at: Date): string {
    const { hour, minute } = parts(timeZone, at);
    return `${hour}:${minute}`;
}

/** The moment when the clock there shows this day and time. */
export function momentIn(timeZone: string, day: string, time: string): Date {
    const wanted = Date.parse(`${day}T${time}:00Z`);
    const offsetAt = (at: number) => {
        const p = parts(timeZone, new Date(at));
        return Date.parse(`${p.year}-${p.month}-${p.day}T${p.hour}:${p.minute}:${p.second}Z`) - at;
    };
    const first = wanted - offsetAt(wanted);
    return new Date(wanted - offsetAt(first));   // asked again, for the day the clocks change
}

/** For things that already happened, like a report or a payment. */
export function checkNotFuture(timeZone: string, day: string | undefined) {
    if (day && day > dateIn(timeZone)) throw new AppError("The date can't be in the future", 400);
}

/** ("2026-03-01", "2026-03-04") → 3 */
export const daysBetween = (from: string, to: string) => Math.round((Date.parse(`${to}T00:00:00Z`) - Date.parse(`${from}T00:00:00Z`)) / 86_400_000);

export const dayAfter = (day: string) => daysBefore(day, -1);

/** The date some days before: ("2026-03-01", 1) → "2026-02-28". */
export function daysBefore(day: string, days: number): string {
    return new Date(Date.parse(`${day}T00:00:00Z`) - days * 86_400_000).toISOString().slice(0, 10);
}
