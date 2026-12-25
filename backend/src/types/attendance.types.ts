export interface AttendanceRecord {
    id: string;
    worker_name: string;
    day: string;              // YYYY-MM-DD
    check_in: Date;
    check_out: Date | null;
}

export interface AttendanceCode {
    project_id: string;
    project_name: string;
    company_id: string;
    day: string;
}
