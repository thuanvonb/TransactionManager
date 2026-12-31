export const format = (amount: number) => amount.toLocaleString('en-US');

export const signed = (amount: number) => (amount > 0 ? '+' : '') + format(amount);

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

/** 2026-03-05 becomes "5 Mar 2026". */
export const dayLabel = (date: string) =>
  `${Number(date.slice(8, 10))} ${MONTHS[Number(date.slice(5, 7)) - 1]} ${date.slice(0, 4)}`;

/** 2026-03 becomes "Mar ’26". */
export const monthLabel = (month: string) => `${MONTHS[Number(month.slice(5, 7)) - 1]} ’${month.slice(2, 4)}`;

/** Keeps the digits of what was typed, up to 999,999,999 as in the desktop app. */
export const digits = (text: string) => text.replace(/\D/g, '').slice(0, 9);
