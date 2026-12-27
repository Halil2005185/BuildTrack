import { AppError } from "./AppError";
import { clockIn, dayAfter, momentIn } from "./time";

/** Times on the clock of the site, as the engineer writes them. */
export interface WrittenPeriod {
    checkIn: string;             // HH:MM
    checkOut: string | null;     // null = still at work
}

export interface Period {
    checkIn: Date;
    checkOut: Date | null;
}

/**
 * The real moments of the periods of one day. A time that is not later than the one before is on the next day:
 * 20:00 to 04:00 is a night shift of 8 hours.
 */
export function periodsOf(timeZone: string, day: string, written: WrittenPeriod[], longestShiftHours: number): Period[] {
    let on = day;
    let before = "";
    const at = (time: string, isEnd: boolean) => {
        if (before && (isEnd ? time <= before : time < before)) {
            if (on !== day) throw new AppError("These times don't fit into one day of work", 400);
            on = dayAfter(day);
        }
        before = time;
        return momentIn(timeZone, on, time);
    };
    const periods = written.map(({ checkIn, checkOut }) => ({ checkIn: at(checkIn, false), checkOut: checkOut === null ? null : at(checkOut, true) }));
    for (const { checkIn, checkOut } of periods) {
        if (checkOut && checkOut.getTime() - checkIn.getTime() > longestShiftHours * 3_600_000) {
            throw new AppError(`From ${clockIn(timeZone, checkIn)} to ${clockIn(timeZone, checkOut)} is more than ${longestShiftHours} hours`, 400);
        }
    }
    const [first, last] = [periods[0], periods[periods.length - 1]];
    if ((last.checkOut ?? last.checkIn).getTime() - first.checkIn.getTime() > 24 * 3_600_000) throw new AppError("These times don't fit into one day of work", 400);
    return periods;
}
