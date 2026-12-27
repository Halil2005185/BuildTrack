import { AppError } from "./AppError";
import { WorkHours } from "../types/attendance.types";
import { clockIn, dayAfter, isNight, momentIn } from "./time";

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
 * 20:00 to 04:00 is a night shift of 8 hours. On a site with night shifts, who came at 00:30 came on the next day too.
 */
export function periodsOf(timeZone: string, day: string, written: WrittenPeriod[], hours: WorkHours, longestShiftHours: number): Period[] {
    let isNextDay = isNight(hours) && written[0].checkIn < hours.workEnd!;
    let before = "";
    let overlap: AppError | null = null;   // came back before leaving: right for a night shift, a mistake when the day gets too long
    const tooLong = () => overlap ?? new AppError("These times don't fit into one day of work", 400);
    const at = (time: string, isEnd: boolean) => {
        if (before && (isEnd ? time <= before : time < before)) {
            if (!isEnd) overlap ??= new AppError(`These times overlap: ${time} is before ${before}`, 400);
            if (isNextDay) throw tooLong();
            isNextDay = true;
        }
        before = time;
        return momentIn(timeZone, isNextDay ? dayAfter(day) : day, time);
    };
    const periods = written.map(({ checkIn, checkOut }) => ({ checkIn: at(checkIn, false), checkOut: checkOut === null ? null : at(checkOut, true) }));
    const [first, last] = [periods[0], periods[periods.length - 1]];
    if ((last.checkOut ?? last.checkIn).getTime() - first.checkIn.getTime() > 24 * 3_600_000) throw tooLong();
    for (const { checkIn, checkOut } of periods) {
        if (checkOut && checkOut.getTime() - checkIn.getTime() > longestShiftHours * 3_600_000) {
            throw new AppError(`From ${clockIn(timeZone, checkIn)} to ${clockIn(timeZone, checkOut)} is more than ${longestShiftHours} hours`, 400);
        }
    }
    return periods;
}
