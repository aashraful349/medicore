/**
 * Timezone-aware helpers for matching DoctorSchedule local wall-clock times (HH:mm)
 * with UTC-stored Appointment Timestamptz intervals.
 */

export interface ZonedLocalParts {
  dateStr: string; // YYYY-MM-DD
  dayOfWeek: number; // 0 = Sun .. 6 = Sat
  minutesFromMidnight: number; // 0 .. 1439
}

const WEEKDAY_MAP: Record<string, number> = {
  Sun: 0,
  Mon: 1,
  Tue: 2,
  Wed: 3,
  Thu: 4,
  Fri: 5,
  Sat: 6,
};

export function parseTimeToMinutes(hhmm: string): number {
  const [hoursStr, minsStr] = hhmm.split(':');
  return Number(hoursStr) * 60 + Number(minsStr);
}

export function formatMinutesToTime(totalMinutes: number): string {
  const hours = Math.floor(totalMinutes / 60);
  const mins = totalMinutes % 60;
  return `${String(hours).padStart(2, '0')}:${String(mins).padStart(2, '0')}`;
}

export function getZonedParts(utcDate: Date, timeZone: string): ZonedLocalParts {
  const formatter = new Intl.DateTimeFormat('en-US', {
    timeZone,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    weekday: 'short',
    hour: '2-digit',
    minute: '2-digit',
    hourCycle: 'h23',
  });

  const parts = formatter.formatToParts(utcDate);
  const lookup = (type: Intl.DateTimeFormatPartTypes): string =>
    parts.find((p) => p.type === type)?.value ?? '';

  const year = lookup('year');
  const month = lookup('month');
  const day = lookup('day');
  const weekday = lookup('weekday');
  const hour = Number(lookup('hour')) % 24;
  const minute = Number(lookup('minute'));

  return {
    dateStr: `${year}-${month}-${day}`,
    dayOfWeek: WEEKDAY_MAP[weekday] ?? utcDate.getUTCDay(),
    minutesFromMidnight: hour * 60 + minute,
  };
}

/**
 * Converts a local calendar date (`YYYY-MM-DD`) and wall-clock time (`HH:mm`) in `timeZone`
 * into an exact UTC `Date`.
 */
export function zonedDateTimeToUtc(dateStr: string, hhmm: string, timeZone: string): Date {
  const [y, m, d] = dateStr.split('-').map(Number);
  const [hh, mm] = hhmm.split(':').map(Number);

  // Initial UTC guess
  const utcGuess = new Date(Date.UTC(y!, m! - 1, d!, hh!, mm!, 0, 0));
  if (timeZone === 'UTC') {
    return utcGuess;
  }

  // Compute offset between UTC guess and its wall-clock representation in `timeZone`
  const zoned = getZonedParts(utcGuess, timeZone);
  const [zy, zm, zd] = zoned.dateStr.split('-').map(Number);
  const zonedAsUtc = Date.UTC(
    zy!,
    zm! - 1,
    zd!,
    Math.floor(zoned.minutesFromMidnight / 60),
    zoned.minutesFromMidnight % 60,
    0,
    0,
  );
  const offsetMs = zonedAsUtc - utcGuess.getTime();
  return new Date(utcGuess.getTime() - offsetMs);
}
