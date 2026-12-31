export type TransactionKind = 'normal' | 'savings_transfer' | 'savings_interest';

export interface Reason {
  id: number;
  label: string;
}

export interface Transaction {
  id: number;
  reasonId: number | null;
  change: number;
  description: string;
  /** YYYY-MM-DD */
  date: string;
  kind: TransactionKind;
}

export type CycleUnit = 'days' | 'months';

export interface Subscription {
  id: number;
  name: string;
  description: string;
  amount: number;
  nextPaymentDate: string;
  cycleValue: number;
  cycleUnit: CycleUnit;
  reasonId: number | null;
}

export interface SavingAccount {
  id: number;
  label: string;
  principal: number;
  interest: number;
  openedDate: string;
  dueDate: string;
  closedDate: string | null;
  closedHow: 'settled' | 'renewed' | null;
  transferTxnId: number | null;
}
