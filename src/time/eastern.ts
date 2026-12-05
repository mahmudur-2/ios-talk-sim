// One helper for every time the app shows: 12-hour US Eastern, month first ("9:42 PM", "December 4", "Fri"), never a 24-hour
// form. The rule of US Eastern time is worked out here (UTC-5; UTC-4 from the second Sunday of March, 2:00 AM, to the first
// Sunday of November, 2:00 AM; the rule since 2007), so it does not lean on the time zone data of the phone's JavaScript engine.
// eastern.test.ts holds it against Node's own time zone data.
const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
const DAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
const HOUR = 3_600_000;

export type Eastern = { time: string; date: string; weekday: string; year: number };

// the day of the month of the nth Sunday of a month (month 0 to 11)
const sunday = (year: number, month: number, n: number) => 1 + ((7 - new Date(Date.UTC(year, month, 1)).getUTCDay()) % 7) + 7 * (n - 1);

export function eastern(at: Date | number): Eastern {
  const ms = typeof at === 'number' ? at : at.getTime();
  const year = new Date(ms).getUTCFullYear();
  const start = Date.UTC(year, 2, sunday(year, 2, 2), 7), end = Date.UTC(year, 10, sunday(year, 10, 1), 6);   // 2:00 AM EST, 2:00 AM EDT
  const d = new Date(ms - (ms >= start && ms < end ? 4 : 5) * HOUR);   // its UTC fields are the Eastern wall clock
  const h = d.getUTCHours(), m = d.getUTCMinutes();
  return {
    time: `${h % 12 || 12}:${String(m).padStart(2, '0')} ${h < 12 ? 'AM' : 'PM'}`,
    date: `${MONTHS[d.getUTCMonth()]} ${d.getUTCDate()}`,
    weekday: DAYS[d.getUTCDay()],
    year: d.getUTCFullYear(),
  };
}
