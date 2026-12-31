/** Dates are YYYY-MM-DD strings. Arithmetic is done in UTC so that no day is skipped. */
const toDate = (date: string) => new Date(`${date}T00:00:00Z`);
const toText = (date: Date) => date.toISOString().slice(0, 10);

export function todayLocal(now = new Date()): string {
  const month = String(now.getMonth() + 1).padStart(2, '0');
  const day = String(now.getDate()).padStart(2, '0');
  return `${now.getFullYear()}-${month}-${day}`;
}

export function addDays(date: string, days: number): string {
  const result = toDate(date);
  result.setUTCDate(result.getUTCDate() + days);
  return toText(result);
}

/** Clamps to the end of the month, as dateutil's relativedelta does. */
export function addMonths(date: string, months: number): string {
  const result = toDate(date);
  const day = result.getUTCDate();
  result.setUTCDate(1);
  result.setUTCMonth(result.getUTCMonth() + months);
  const lastDay = new Date(Date.UTC(result.getUTCFullYear(), result.getUTCMonth() + 1, 0)).getUTCDate();
  result.setUTCDate(Math.min(day, lastDay));
  return toText(result);
}

export function daysBetween(from: string, to: string): number {
  return Math.round((toDate(to).getTime() - toDate(from).getTime()) / 86_400_000);
}

export const monthOf = (date: string) => date.slice(0, 7);

/** Salary paid on the 25th or later counts toward the following month. */
export function incomeMonth(date: string): string {
  return Number(date.slice(8, 10)) >= 25 ? monthOf(addMonths(`${monthOf(date)}-01`, 1)) : monthOf(date);
}
