import { WorkHours } from "../types/attendance.types";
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

/** "22:00" to "06:00": the work ends on the next day. */
export const isNight = ({ workStart, workEnd }: WorkHours) => !!workStart && !!workEnd && workEnd < workStart;

/** The day of the shift that is going on. On a site with night shifts, 00:30 still belongs to the evening before. */
export function shiftDay(timeZone: string, hours: WorkHours, at = new Date()): string {
    const day = dateIn(timeZone, at);
    return isNight(hours) && clockIn(timeZone, at) < hours.workEnd! ? daysBefore(day, 1) : day;
}

/** For things that already happened, like a report or a payment. */
export function checkNotFuture(timeZone: string, day: string | undefined) {
    if (day && day > dateIn(timeZone)) throw new AppError("The date can't be in the future", 400);
}

export const dayAfter = (day: string) => daysBefore(day, -1);

/** The date some days before: ("2026-03-01", 1) → "2026-02-28". */
export function daysBefore(day: string, days: number): string {
    return new Date(Date.parse(`${day}T00:00:00Z`) - days * 86_400_000).toISOString().slice(0, 10);
}
