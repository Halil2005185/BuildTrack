/** One period of work. Who leaves and comes back on the same day has more than one. */
export interface AttendanceRow {
    id: string;
    user_id: string | null;       // null if that account was deleted
    worker_name: string;
    day: string;                  // YYYY-MM-DD
    check_in: Date;
    check_out: Date | null;
    work_start: string | null;    // HH:MM, the work hours of that day
    work_end: string | null;
    by_hand: boolean;             // written by the engineer, not scanned
    time_zone: string;            // of the project: the pages show the clock of the site
}

/** The day of one person: check_in is the first, check_out the last (null = still at work, or forgotten). */
export interface AttendanceRecord extends AttendanceRow {
    periods: { check_in: Date; check_out: Date | null; by_hand: boolean }[];
    minutes: number;              // of all periods with a check-out
    at_work: boolean;             // now; false when the check-out was forgotten
    late_minutes: number;         // came after work_start
    early_minutes: number;        // left before work_end
}

export interface WorkHours {
    workStart: string | null;
    workEnd: string | null;
}

export interface AttendanceCode extends WorkHours {
    project_id: string;
    project_name: string;
    company_id: string;
    time_zone: string;
    day: string;
    archived: boolean;
}
