/** Times as they are written: "20:00" to "04:00". An empty end = still at work. */
export interface WrittenPeriod {
  checkIn: string;
  checkOut: string;
}

const minutes = (time: string) => Number(time.slice(0, 2)) * 60 + Number(time.slice(3));

/** How long the periods are together, and if they go on after midnight. A time that is not later than the one before is on the next day. */
export function workOf(periods: WrittenPeriod[], workStart: string | null = null, workEnd: string | null = null): { minutes: number; nextDay: boolean } {
  // On a site with night shifts, who came at 00:30 came on the next day.
  let day = workStart && workEnd && workEnd < workStart && periods[0].checkIn && periods[0].checkIn < workEnd ? 1 : 0;
  let before = -1;
  const at = (time: string, isEnd: boolean) => {
    const now = minutes(time);
    if (before >= 0 && (isEnd ? now <= before : now < before)) day++;
    before = now;
    return day * 1440 + now;
  };
  let sum = 0;
  for (const { checkIn, checkOut } of periods) {
    if (!checkIn) continue;
    const start = at(checkIn, false);
    if (checkOut) sum += at(checkOut, true) - start;
  }
  return { minutes: sum, nextDay: day > 0 };
}
