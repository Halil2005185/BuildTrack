import { describe, expect, it } from 'vitest';
import type { AttendanceRecord } from '../types/attendance';
import { breaks, clock, delays, duration, workedTime } from '../features/attendance/times';
import { buildingProgress, floorLabel, floorRange, siteSize } from './floors';
import { formatCurrency, formatDate } from './format';
import { ifcFileProblem } from './ifcFile';

describe('floors', () => {
  it('names basements, the ground floor and floors', () => {
    expect([-2, 0, 3].map(floorLabel)).toEqual(['B2', 'Ground', 'Floor 3']);
  });
  it('describes a building and a site', () => {
    expect(floorRange({ floors: 10, basements: 2 })).toBe('B2 to Floor 9 · 12 floors');
    expect(floorRange({ floors: 1, basements: 0 })).toBe('Ground · 1 floor');
    expect(siteSize({ buildings: 1, floors: 12 })).toBe('12 floors');
    expect(siteSize({ buildings: 3, floors: 34 })).toBe('3 buildings · 34 floors');
  });
  it('counts only the floors of this building, with the weight of each stage', () => {
    const floor = (buildingId: string | null, isDone: boolean) => ({ buildingId, isDone });
    const stages = [
      { weight: 30, floors: [floor('a', true), floor('a', false)] }, { weight: 10, floors: [floor('a', false), floor('a', false)] },
      { weight: 50, floors: [floor('b', true)] }, { weight: 5, floors: [floor(null, true)] },
    ];
    expect(buildingProgress('a', stages)).toBe(38);
    expect(buildingProgress(null, stages)).toBe(100);
    expect(buildingProgress('empty', stages)).toBe(0);
  });
});

describe('texts', () => {
  it('formats money and dates', () => {
    expect(formatCurrency(12345.6)).toBe('$12,346');
    expect(formatDate('2026-12-05')).toBe('05 Dec 2026');
    expect(formatDate(null)).toBe('—');
  });
  it('refuses files that are not IFC or too big', () => {
    const file = (name: string, size = 10) => Object.defineProperty(new File([], name), 'size', { value: size });
    expect(ifcFileProblem(file('Site.IFC'))).toBe('');
    expect(ifcFileProblem(file('site.rvt'))).toContain('.ifc');
    expect(ifcFileProblem(file('site.ifc', 201 * 1024 * 1024))).toContain('too big');
  });
});

describe('attendance times', () => {
  const record = (changes: Partial<AttendanceRecord>): AttendanceRecord => ({
    id: '1', user_id: '1', worker_name: 'Khalil', day: '2026-12-25', check_in: '2026-12-25T08:00:00', check_out: null,
    time_zone: 'Europe/Istanbul', by_hand: false, late_minutes: 0, early_minutes: 0, minutes: 0, at_work: false, periods: [], ...changes,
  });
  it('shows the clock of the site, not of this browser', () => {
    expect(clock('2026-12-25T06:00:00Z', 'Europe/Istanbul')).toBe('09:00');
    expect(clock('2026-12-25T06:00:00Z', 'Asia/Dubai')).toBe('10:00');
  });
  it('writes durations', () => {
    expect([5, 60, 75].map(duration)).toEqual(['5 min', '1 h', '1 h 15 min']);
  });
  it('shows the worked time, and the times of who left and came back', () => {
    expect(workedTime(record({ check_out: '2026-12-25T16:25:00', minutes: 485 }))).toBe('8 h 05 min');
    const morning = { check_in: '2026-12-25T05:00:00Z', check_out: '2026-12-25T09:00:00Z' };
    expect(breaks(record({ periods: [morning] }))).toBe('');
    expect(breaks(record({ periods: [morning, { check_in: '2026-12-25T10:00:00Z', check_out: null }] }))).toBe('08:00–12:00, 13:00–…');
    expect(workedTime(record({}))).toBeNull();
  });
  it('says who is late or left early', () => {
    expect(delays(record({ late_minutes: 23, early_minutes: 90 }))).toBe('23 min late, left 1 h 30 min early');
    expect(delays(record({}))).toBe('');
  });
});
