/*
 * Data layer for the expense pages.
 * Logged in: talks to the Java API. No token: falls back to the sample data in mockExpenses.js,
 * so the team can still preview the pages without logging in.
 *
 * The pages use participant id 1 to mean "you" (a convention from the sample data).
 * In API mode the account holder's participant UUID is swapped for YOU on the way in
 * and back to the UUID on the way out, so every id sent to the backend is a real UUID.
 */
import { apiRequest } from './api';
import { clearSession, getToken } from './auth';
import { calculateBalances } from './balances';
import * as mock from './mockExpenses';
import { addNotification } from './notifications';

export const YOU = 1;

const PREVIEW_PARTICIPANTS = [
  { id: YOU, name: 'You' },
  { id: 2, name: 'Jordan' },
  { id: 3, name: 'Taylor' },
  { id: 4, name: 'Morgan' }
];

export function isPreview() {
  return !getToken();
}

async function call(path, method = 'GET', body = null) {
  try {
    return await apiRequest(path, method, body, getToken());
  } catch (error) {
    if (error.status === 401) {
      clearSession();
      window.location.replace('/login');
    }
    throw error;
  }
}

export function initials(name) {
  return (name || '?')
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map(word => word.charAt(0).toUpperCase())
    .join('');
}

// ---- Context shared by every API read ----

async function loadContext() {
  const [{ participants }, { expenses }, { settlements }] = await Promise.all([
    call('/participants?includeArchived=true'),
    call('/expenses'),
    call('/settlements')
  ]);
  const self = participants.find(participant => participant.isYou);
  return { selfId: self.id, participants, expenses, settlements };
}

/**
 * How much debtor owes creditor directly, from expenses one of them paid and confirmed payments between them.
 * The backend's /balances nets debts across the whole group (A owes B owes C becomes A owes C), which cannot
 * be shown per expense; this person-to-person view matches what "Settle Up" and "Mark as Paid" record.
 */
function owedBetween(debtorId, creditorId, context) {
  let cents = 0;
  for (const expense of context.expenses) {
    // ponytail: expenses with several payers are skipped; the pages only create single-payer expenses.
    if (expense.payments.length !== 1) continue;
    const payer = expense.payments[0].participantId;
    const shareOf = id => expense.shares.find(share => share.participantId === id)?.amountCents ?? 0;
    if (payer === creditorId) cents += shareOf(debtorId);
    if (payer === debtorId) cents -= shareOf(creditorId);
  }
  for (const settlement of context.settlements) {
    if (settlement.status !== 'confirmed') continue;
    if (settlement.fromParticipantId === debtorId && settlement.toParticipantId === creditorId) cents -= settlement.amountCents;
    if (settlement.fromParticipantId === creditorId && settlement.toParticipantId === debtorId) cents += settlement.amountCents;
  }
  return cents;
}

async function loadSelfId() {
  const { participants } = await call('/participants');
  return participants.find(participant => participant.isYou).id;
}

function toPage(id, selfId) {
  return id === selfId ? YOU : id;
}

function toApi(id, selfId) {
  return id === YOU ? selfId : id;
}

// Settlements have no expense id column, so "Mark as Paid" stores the expense in the settlement note.
const expenseNote = expenseId => `expense:${expenseId}`;

function paidForExpense(expenseId, fromId, toId, context) {
  const debts = [];

  // Collect expenses between these two participants.
  for (const expense of context.expenses) {
    if (expense.payments.length !== 1) continue;

    const payer = expense.payments[0].participantId;

    if (payer !== fromId && payer !== toId) continue;

    const debtor = payer === toId ? fromId : toId;

    const share = expense.shares.find(
      share => share.participantId === debtor
    );

    if (!share || share.amountCents <= 0) continue;

    debts.push({
      expenseId: expense.id,
      from: debtor,
      to: payer,
      remaining: share.amountCents,
      createdAt: expense.createdAt
    });
  }

  debts.sort((a, b) =>
    a.createdAt.localeCompare(b.createdAt) ||
    a.expenseId.localeCompare(b.expenseId)
  );

  const settlements = context.settlements
    .filter(settlement =>
      settlement.status === 'confirmed' &&
      (
        (settlement.fromParticipantId === fromId &&
          settlement.toParticipantId === toId) ||
        (settlement.fromParticipantId === toId &&
          settlement.toParticipantId === fromId)
      )
    )
    .sort((a, b) =>
      (a.confirmedAt || a.createdAt).localeCompare(
        b.confirmedAt || b.createdAt
      )
    );

  for (const settlement of settlements) {
    const settledAt =
      settlement.confirmedAt || settlement.createdAt;

    const eligible = debts.filter(debt =>
      debt.remaining > 0 &&
      debt.createdAt <= settledAt
    );

    let remainingPayment = settlement.amountCents;

    const outgoing = eligible.filter(debt =>
      debt.from === settlement.fromParticipantId &&
      debt.to === settlement.toParticipantId
    );

    // Handle payments for a specific expense.
    if (settlement.note?.startsWith('expense:')) {
      const debt = outgoing.find(debt =>
        settlement.note === expenseNote(debt.expenseId)
      );

      if (debt) {
        debt.remaining = Math.max(
          0, debt.remaining - remainingPayment
        );
      }

      continue;
    }

    // Apply a general settlement to outstanding debts.
    for (const debt of outgoing) {
      const applied = Math.min(
        debt.remaining, remainingPayment
      );

      debt.remaining -= applied;
      remainingPayment -= applied;

      if (remainingPayment === 0) break;
    }

    // Offset remaining mutual debts.
    const incoming = eligible.filter(debt =>
      debt.from === settlement.toParticipantId &&
      debt.to === settlement.fromParticipantId
    );

    for (const debt of outgoing) {
      for (const opposite of incoming) {
        const offset = Math.min(
          debt.remaining, opposite.remaining
        );

        debt.remaining -= offset;
        opposite.remaining -= offset;
      }
    }
  }

  const target = debts.find(debt =>
    debt.expenseId === expenseId &&
    debt.from === fromId &&
    debt.to === toId
  );

  return target?.remaining === 0;
}

function adaptExpense(expense, context) {
  const payment = expense.payments[0];
  const payerUuid = payment?.participantId;
  const payerId = toPage(payment?.participantId, context.selfId);

  return {
    id: expense.id,
    name: expense.description,
    category: expense.category,
    amountCents: expense.amountCents,
    date: expense.date,
    description: expense.notes || '',
    splitMethod: expense.splitMethod,
    paidBy: payment?.name ?? 'Unknown',
    payerId,
    payments: expense.payments,
    receiptUrl: null,
    hasReceipt: Boolean(expense.hasReceipt),
    participants: expense.shares.map(share => {
      const id = toPage(share.participantId, context.selfId);
      return {
        id,
        name: share.name,
        initials: initials(share.name),
        amountCents: share.amountCents,
        isYou: id === YOU,
        // Mark a share as paid only when the participant originally
        // paid the expense, owes nothing, or has a recorded payment.
        isPaid: id === payerId || share.amountCents === 0 ||
          paidForExpense(expense.id, share.participantId, payerUuid, context)
      };
    })
  };
}

// ---- Expenses ----

export async function getExpenses() {
  if (isPreview()) return mock.getExpenses();
  const context = await loadContext();
  return context.expenses.map(expense => adaptExpense(expense, context));
}

export async function getExpenseById(id) {
  if (isPreview()) return mock.getExpenseById(id);
  if (!id) return null;
  try {
    const [context, expense] = await Promise.all([loadContext(), call(`/expenses/${encodeURIComponent(id)}`)]);
    return adaptExpense(expense, context);
  } catch (error) {
    if (error.status === 404) return null;
    throw error;
  }
}

/** Takes the page's expense shape (see SplitExpense.jsx) and saves it. */
export async function createExpense(expense) {
  if (isPreview()) return mock.createExpense(expense);
  const selfId = await loadSelfId();
  const ids = expense.participants.map(participant => toApi(participant.id, selfId));
  const body = {
    description: expense.name,
    category: expense.category || 'Other',
    date: expense.date,
    totalCents: expense.amountCents,
    notes: expense.description || null,
    entryMethod: expense.entryMethod === 'receipt' ? 'receipt' : 'manual',
    splitMethod: expense.splitMethod === 'custom' ? 'custom' : 'equal',
    participants: ids,
    paidBy: toApi(expense.payerId, selfId)
  };
  if (body.splitMethod === 'custom') {
    body.customShares = expense.participants.map((participant, index) => ({
      participantId: ids[index],
      amountCents: participant.amountCents
    }));
  }
  const result = await call('/expenses', 'POST', body);

  await addNotification(
    'expense',
    'Expense added',
    `${expense.name} was successfully added for $${(
      expense.amountCents / 100
    ).toFixed(2)}.`
  );

  return result;
}

/** Saves name, date, category, and notes edits without re-splitting the amounts. */
export async function updateExpense(expense) {
  if (isPreview()) return mock.updateExpense(expense);
  const selfId = await loadSelfId();
  const ids = expense.participants.map(participant => toApi(participant.id, selfId));
  // The database returns shares sorted by participant id, so re-splitting an uneven equal split could move
  // the leftover cent to someone else. Only resend "equal" when every share is identical.
  const keepEqual = expense.splitMethod === 'equal' &&
    expense.participants.every(participant => participant.amountCents === expense.participants[0].amountCents);
  const body = {
    description: expense.name,
    category: expense.category || 'Other',
    date: expense.date,
    notes: expense.description || null,
    totalCents: expense.amountCents,
    splitMethod: keepEqual ? 'equal' : 'custom',
    participants: ids,
    payments: expense.payments.map(payment => ({
      participantId: payment.participantId,
      amountCents: payment.amountCents
    }))
  };
  if (!keepEqual) {
    body.customShares = expense.participants.map((participant, index) => ({
      participantId: ids[index],
      amountCents: participant.amountCents
    }));
  }
  await call(`/expenses/${encodeURIComponent(expense.id)}`, 'PUT', body);

  await addNotification(
    'expense',
    'Expense updated',
    `${expense.name} was successfully updated.`
  );

  return getExpenseById(expense.id);
}

export async function deleteExpense(id) {
  if (isPreview()) return mock.deleteExpense(id);

  const expense = await getExpenseById(id);

  await call(`/expenses/${encodeURIComponent(id)}`, 'DELETE');

  const { settlements } = await call('/settlements');

  await Promise.all(settlements
    .filter(settlement => settlement.note === expenseNote(id))
    .map(settlement => call(`/settlements/${settlement.id}`, 'DELETE')));

  await addNotification(
    'expense',
    'Expense deleted',
    `${expense.name} was successfully deleted.`
  );
}

// ---- Receipt images (API mode only; guests keep the sample data's receiptUrl) ----

/** imageDataUrl is a data URL or plain base64 JPEG/PNG. */
export async function uploadExpenseReceipt(expenseId, imageDataUrl) {
  if (isPreview()) return;
  await call(`/expenses/${encodeURIComponent(expenseId)}/receipt`, 'PUT', { imageBase64: imageDataUrl });
}

/** Returns a data URL for the stored receipt, or null if the expense has none. */
export async function getExpenseReceipt(expenseId) {
  if (isPreview()) return null;
  try {
    const { contentType, imageBase64 } = await call(`/expenses/${encodeURIComponent(expenseId)}/receipt`);
    return `data:${contentType};base64,${imageBase64}`;
  } catch (error) {
    if (error.status === 404) return null;
    throw error;
  }
}

export async function deleteExpenseReceipt(expenseId) {
  if (isPreview()) return;
  await call(`/expenses/${encodeURIComponent(expenseId)}/receipt`, 'DELETE');
}

/**
 * Records that a participant's share of this expense was paid.
 * If you paid the bill, the participant paid you; otherwise you paid the payer.
 */
export async function markParticipantPaid(expense, participantId) {
  if (isPreview()) {
    const youPaid = expense.payerId === YOU;
    const updated = {
      ...expense,
      participants: expense.participants.map(participant =>
        participant.id === participantId && !participant.isPaid &&
          (youPaid ? !participant.isYou : participant.isYou)
          ? { ...participant, isPaid: true, paidAt: new Date().toISOString() }
          : participant
      )
    };
    mock.updateExpense(updated);
    return updated;
  }
  const participant = expense.participants.find(person => person.id === participantId);
  const selfId = await loadSelfId();
  if (expense.payerId === YOU) {
    await recordSettlement(toApi(participantId, selfId), selfId, participant.amountCents, expenseNote(expense.id));
  } else {
    await recordSettlement(selfId, toApi(expense.payerId, selfId), participant.amountCents, expenseNote(expense.id));
  }
  return getExpenseById(expense.id);
}

// ---- Participants ----

export async function getParticipants() {
  if (isPreview()) return structuredClone(PREVIEW_PARTICIPANTS);
  const { participants } = await call('/participants');
  return participants.map(participant => ({
    id: participant.isYou ? YOU : participant.id,
    name: participant.isYou ? 'You' : participant.displayName,
    phone: participant.phone
  }));
}

/** The backend stores a name and an optional phone number; it has no email field. */
export async function addParticipant({ name, phone }) {
  if (isPreview()) return { id: crypto.randomUUID(), name, phone };

  const created = await call('/participants', 'POST', {
    displayName: name,
    phone: phone || null
  });

  await addNotification(
    'participant',
    'Participant added',
    `${created.displayName} was added to your participants.`
  );

  return {
    id: created.id,
    name: created.displayName,
    phone: created.phone
  };
}

// ---- Balances and settlements ----

async function recordSettlement(
  fromParticipantId,
  toParticipantId,
  amountCents,
  note = null
) {
  const settlement = await call('/settlements', 'POST', {
    fromParticipantId,
    toParticipantId,
    amountCents,
    note
  });

  if (settlement.status === 'pending') {
    await call(`/settlements/${settlement.id}/confirm`, 'POST');
  }

  const amount = `$${(amountCents / 100).toFixed(2)}`;
  const isExpensePayment = note?.startsWith('expense:');

  await addNotification(
    'settlement',
    isExpensePayment ? 'Payment recorded' : 'Balance settled',
    isExpensePayment
      ? `A payment of ${amount} was successfully recorded.`
      : `A balance of ${amount} was successfully settled.`
  );
}

/**
 * Returns { youOwe, youreOwed, totalYouOwe, totalYouAreOwed, recentSettlements }.
 * Each person: { id, name, initials, amountCents, expenses: [{ id, name, date, amountCents }] }.
 */
export async function getBalanceSummary() {
  if (isPreview()) {
    const expenses = mock.getExpenses();
    return { ...calculateBalances(expenses), recentSettlements: previewSettlementHistory(expenses) };
  }

  const context = await loadContext();
  const { selfId, expenses } = context;

  function sharedExpenses(otherId) {
    return expenses
      .filter(expense => {
        const ids = [...expense.shares, ...expense.payments].map(amount => amount.participantId);
        if (!ids.includes(otherId) || !ids.includes(selfId)) {
          return false;
        }

        const payerId = expense.payments[0]?.participantId;

        if (payerId !== selfId && payerId !== otherId) {
          return false;
        }

        const debtorId = payerId === selfId ? otherId : selfId;

        const share = expense.shares.find(
          share => share.participantId === debtorId
        );

        return Boolean(
          share &&
          share.amountCents > 0 &&
          !paidForExpense(expense.id, debtorId, payerId, context)
        );
      })
      .map(expense => ({
        id: expense.id,
        name: expense.description,
        date: expense.date,
        amountCents: expense.shares.find(share => share.participantId === otherId)?.amountCents ?? 0
      }));
  }

  const youOwe = [];
  const youreOwed = [];
  for (const participant of context.participants) {
    if (participant.isYou) continue;
    const owedToYou = owedBetween(participant.id, selfId, context);
    if (owedToYou === 0) continue;
    const person = {
      id: participant.id,
      name: participant.displayName,
      initials: initials(participant.displayName),
      amountCents: Math.abs(owedToYou),
      expenses: sharedExpenses(participant.id)
    };
    (owedToYou > 0 ? youreOwed : youOwe).push(person);
  }

  const names = new Map(context.participants.map(participant => [participant.id, participant.displayName]));
  const recentSettlements = context.settlements
    .filter(settlement => settlement.status === 'confirmed' &&
      (settlement.fromParticipantId === selfId || settlement.toParticipantId === selfId))
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt))
    .slice(0, 5)
    .map(settlement => {
      const received = settlement.toParticipantId === selfId;
      const name = names.get(received ? settlement.fromParticipantId : settlement.toParticipantId) ?? 'Unknown';
      return {
        id: settlement.id,
        name,
        initials: initials(name),
        type: received ? 'received' : 'sent',
        amountCents: settlement.amountCents,
        date: settlement.confirmedAt ?? settlement.date,
        expenseCount: null
      };
    });

  const sum = people => people.reduce((total, person) => total + person.amountCents, 0);
  return {
    youOwe,
    youreOwed,
    totalYouOwe: sum(youOwe),
    totalYouAreOwed: sum(youreOwed),
    recentSettlements
  };
}

/** type is 'owe' (you paid them) or 'owed' (they paid you). */
export async function settleBalance(person, type) {
  if (isPreview()) {
    mock.settleBalance(person, type);
    return;
  }
  const selfId = await loadSelfId();
  if (type === 'owe') {
    await recordSettlement(selfId, person.id, person.amountCents);
  } else {
    await recordSettlement(person.id, selfId, person.amountCents);
  }
}

/** Preview mode derives payment history from the sample data's per-participant paid flags. */
function previewSettlementHistory(expenses) {
  const settlementMap = new Map();

  expenses.forEach(expense => {
    const payerId = expense.payerId ?? YOU;
    const payer = expense.participants.find(participant => participant.id === payerId);

    expense.participants.forEach(participant => {
      if (!participant.isPaid || !participant.paidAt || participant.amountCents <= 0) {
        return;
      }

      let person;
      let type;

      if (payerId === YOU && !participant.isYou) {
        person = participant;
        type = 'received';
      } else if (payerId !== YOU && participant.isYou && payer) {
        person = payer;
        type = 'sent';
      } else {
        return;
      }

      const key = JSON.stringify([person.id, person.name, type, participant.paidAt]);

      if (!settlementMap.has(key)) {
        settlementMap.set(key, {
          id: key,
          name: person.name,
          initials: person.initials,
          type,
          amountCents: 0,
          date: participant.paidAt,
          expenseCount: 0
        });
      }

      const settlement = settlementMap.get(key);
      settlement.amountCents += participant.amountCents;
      settlement.expenseCount += 1;
    });
  });

  return Array.from(settlementMap.values())
    .sort((a, b) => new Date(b.date) - new Date(a.date))
    .slice(0, 5);
}
