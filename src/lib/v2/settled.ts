import type { Bill, BillResult } from "@/lib/calculator/types";

/** Keeps the stamps of people who are on the bill. Without any, the field stays away as in v1. */
export function readSettled(
  input: unknown,
  ids: ReadonlySet<string>,
): Pick<Bill, "settledByParticipantId"> {
  const stamped = Object.entries(typeof input === "object" && input !== null ? input : {})
    .filter(([id, done]) => ids.has(id) && done === true)
    .map(([id]) => [id, true] as const);
  return stamped.length ? { settledByParticipantId: Object.fromEntries(stamped) } : {};
}

/** Stamps somebody, or takes the stamp back. */
export function toggleSettled(bill: Bill, id: string): Bill {
  const { settledByParticipantId: before, ...rest } = bill;
  const { [id]: had, ...others } = before ?? {};
  const after = had ? others : { ...others, [id]: true as const };
  return Object.keys(after).length ? { ...rest, settledByParticipantId: after } : rest;
}

/** What a payer still hands over: their transfers once somebody paid at the till, else their share. */
export function dueOf(result: BillResult, id: string): number {
  const { settlement, unassigned, payables } = result;
  if (settlement?.paid && settlement.delta === 0 && unassigned === 0) {
    return settlement.transfers.reduce((sum, { from, amount }) => (from === id ? sum + amount : sum), 0);
  }
  return payables.find((payable) => payable.id === id)?.total ?? 0;
}

/** How far along everybody is, leaving out who has nothing to pay. */
export function progressOf(bill: Bill, result: BillResult) {
  const owing = result.payables.filter(({ id }) => dueOf(result, id) > 0);
  const open = owing.filter(({ id }) => !bill.settledByParticipantId?.[id]);
  return {
    done: owing.length - open.length,
    of: owing.length,
    left: open.reduce((sum, { id }) => sum + dueOf(result, id), 0),
  };
}
