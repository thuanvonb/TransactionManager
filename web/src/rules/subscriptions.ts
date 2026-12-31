import { addDays, addMonths, daysBetween } from './dates';
import type { Subscription } from './types';

export const nextPaymentAfter = (date: string, value: number, unit: Subscription['cycleUnit']) =>
  unit === 'days' ? addDays(date, value) : addMonths(date, value);

export type DueState = 'overdue' | 'soon' | 'later';

export function dueStatus(nextPaymentDate: string, today: string): { state: DueState; days: number } {
  const days = daysBetween(today, nextPaymentDate);
  return { state: days < 0 ? 'overdue' : days <= 7 ? 'soon' : 'later', days };
}
