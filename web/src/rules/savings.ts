import { addDays, addMonths, daysBetween } from './dates';
import type { SavingAccount } from './types';

/** A problem with what the user entered. The message is shown as it is. */
export class RuleError extends Error {}

export interface AccountInput {
  label: string;
  principal: number;
  openedDate: string;
  dueDate: string;
}

export function checkAccount(input: AccountInput, today: string): void {
  if (!input.label.trim() || !Number.isInteger(input.principal) || input.principal <= 0) {
    throw new RuleError('Enter a name and a principal above 0.');
  }
  if (!input.openedDate || !input.dueDate || input.dueDate <= input.openedDate || input.openedDate > today) {
    throw new RuleError('The opening date cannot be in the future, and settlement must be after it.');
  }
}

export function checkInterest(interest: number, principal: number): void {
  if (!Number.isInteger(interest)) throw new RuleError('Enter the interest (0 if none).');
  if (interest < -principal) throw new RuleError('The loss cannot be larger than the principal.');
}

export const canRenew = (account: SavingAccount, today: string) =>
  account.closedDate === null && account.dueDate <= today;

/** The renewed account runs for as long as the old one did. */
export const suggestedDueDate = (account: SavingAccount, today: string) =>
  addDays(today, daysBetween(account.openedDate, account.dueDate));

export const defaultDueDate = (today: string) => addMonths(today, 6);
