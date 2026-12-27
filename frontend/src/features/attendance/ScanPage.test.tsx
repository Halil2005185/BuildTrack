import { screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { Route, Routes } from 'react-router-dom';
import { describe, expect, it, vi } from 'vitest';
import * as attendanceApi from '../../api/attendance';
import { logInAs, show } from '../../test/render';
import type { AttendanceRecord } from '../../types/attendance';
import { ScanPage } from './ScanPage';

vi.mock('../../api/attendance');

const record = (changes: Partial<AttendanceRecord> = {}): AttendanceRecord => ({
  id: '1', user_id: '1', worker_name: 'Khalil', day: '2026-12-25', check_in: '2026-12-25T08:05:00', check_out: null,
  time_zone: 'Europe/Istanbul', by_hand: false, late_minutes: 5, early_minutes: 0, minutes: 540, at_work: true, periods: [{ check_in: '2026-12-25T08:05:00', check_out: null }], ...changes,
});
const scanned = (saved: AttendanceRecord | null) => ({ projectId: 'p', projectName: 'Garden Tower', record: saved });
const open = () => show(<Routes><Route path="/attendance/:code" element={<ScanPage />} /></Routes>, '/attendance/the-code');

describe('ScanPage', () => {
  it('checks in on the first scan and says how late it is', async () => {
    logInAs('EMPLOYEE');
    vi.mocked(attendanceApi.openAttendanceCode).mockResolvedValue(scanned(null));
    vi.mocked(attendanceApi.recordAttendance).mockResolvedValue(scanned(record()));
    open();
    await userEvent.click(await screen.findByRole('button', { name: 'Check in' }));
    expect(await screen.findByText('You are 5 min late.')).toBeTruthy();
    expect(attendanceApi.recordAttendance).toHaveBeenCalledWith('the-code', 'in');
    // No check-out button right after checking in: it could be pressed by mistake.
    expect(screen.queryByRole('button')).toBeNull();
  });

  it('checks out on the second scan', async () => {
    logInAs('EMPLOYEE');
    vi.mocked(attendanceApi.openAttendanceCode).mockResolvedValue(scanned(record()));
    vi.mocked(attendanceApi.recordAttendance).mockResolvedValue(scanned(record({ check_out: '2026-12-25T17:05:00' })));
    open();
    await userEvent.click(await screen.findByRole('button', { name: 'Check out' }));
    expect(await screen.findByText(/9 h 00 min/)).toBeTruthy();
    expect(attendanceApi.recordAttendance).toHaveBeenCalledWith('the-code', 'out');
  });

  it('lets someone who left check in again', async () => {
    logInAs('EMPLOYEE');
    const morning = { check_in: '2026-12-25T08:05:00', check_out: '2026-12-25T12:00:00' };
    vi.mocked(attendanceApi.openAttendanceCode).mockResolvedValue(scanned(record({ check_out: morning.check_out, periods: [morning] })));
    vi.mocked(attendanceApi.recordAttendance).mockResolvedValue(scanned(record({ periods: [morning, { check_in: '2026-12-25T13:00:00', check_out: null }] })));
    open();
    await userEvent.click(await screen.findByRole('button', { name: 'Check in again' }));
    expect(attendanceApi.recordAttendance).toHaveBeenLastCalledWith('the-code', 'in');
    expect(await screen.findByText('Checked in')).toBeTruthy();
    expect(screen.queryByText(/late/)).toBeNull();   // that was this morning
  });

  it('explains a code that does not work', async () => {
    logInAs('EMPLOYEE');
    vi.mocked(attendanceApi.openAttendanceCode).mockRejectedValue(new Error('This QR code is from another day.'));
    open();
    expect((await screen.findByRole('alert')).textContent).toContain('another day');
  });

  it('is only for employees', () => {
    logInAs('ENGINEER');
    open();
    expect(screen.getByText('Only for employees')).toBeTruthy();
    expect(attendanceApi.openAttendanceCode).not.toHaveBeenCalled();
  });
});
