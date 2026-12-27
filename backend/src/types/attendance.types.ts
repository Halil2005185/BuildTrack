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

export interface AttendanceRecord extends AttendanceRow {
    late_minutes: number;         // came after work_start
    early_minutes: number;        // left before work_end
}

export interface WorkHours {
    workStart: string | null;
    workEnd: string | null;
}

export interface AttendanceCode {
    project_id: string;
    project_name: string;
    company_id: string;
    time_zone: string;
    day: string;
}
