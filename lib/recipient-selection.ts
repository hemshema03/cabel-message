export type RecipientSelectionMode = 'all' | 'eligible' | 'manual';

type BalanceRow = {
  id: string;
  balance?: number | string | null;
  unpaid_amount?: number | string | null;
};

/** Apply a checkbox selection mode independently from template send eligibility. */
export function applyRecipientSelection<T extends BalanceRow>(
  rows: T[],
  mode: RecipientSelectionMode,
  current: string[],
): string[] {
  if (mode === 'manual') return [...current];
  if (mode === 'all') return rows.map((row) => row.id);
  return rows
    .filter((row) => Number(row.unpaid_amount ?? row.balance ?? 0) > 0)
    .map((row) => row.id);
}

export function toggleRecipientSelection(
  current: string[],
  id: string,
  checked: boolean,
): string[] {
  return checked
    ? [...new Set([...current, id])]
    : current.filter((value) => value !== id);
}
