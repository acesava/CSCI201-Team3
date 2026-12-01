const mockExpenses = [
  {
    id: 1,
    name: "Bella's Cafe",
    category: 'Food & Dining',
    amountCents: 2150,
    date: '2026-10-10',
    paidBy: 'You (Alex)',
    description: 'Coffee and breakfast',
    splitMethod: 'equal',
    participants: [
      {
        id: 1,
        name: 'You (Alex)',
        initials: 'A',
        amountCents: 717,
        isPaid: true,
        isYou: true
      },
      {
        id: 2,
        name: 'Jordan',
        initials: 'J',
        amountCents: 717,
        isPaid: false,
        isYou: false
      },
      {
        id: 3,
        name: 'Taylor',
        initials: 'T',
        amountCents: 716,
        isPaid: false,
        isYou: false
      }
    ],
    receiptUrl: '/receipts/sample-receipt.jpg'
  },
  {
    id: 2,
    name: "Trader Joe's",
    category: 'Groceries',
    amountCents: 8400,
    date: '2026-10-08',
    paidBy: 'You (Alex)',
    description: 'Weekly groceries',
    splitMethod: 'equal',
    participants: [
      {
        id: 1,
        name: 'You (Alex)',
        initials: 'A',
        amountCents: 4200,
        isPaid: true,
        isYou: true
      },
      {
        id: 2,
        name: 'Jordan',
        initials: 'J',
        amountCents: 4200,
        isPaid: true,
        isYou: false
      }
    ],
    receiptUrl: null
  },
  {
    id: 3,
    name: 'Uber',
    category: 'Transportation',
    amountCents: 3600,
    date: '2026-10-05',
    paidBy: 'You (Alex)',
    description: 'Ride downtown',
    splitMethod: 'equal',
    participants: [
      {
        id: 1,
        name: 'You (Alex)',
        initials: 'A',
        amountCents: 1800,
        isPaid: true,
        isYou: true
      },
      {
        id: 3,
        name: 'Taylor',
        initials: 'T',
        amountCents: 1800,
        isPaid: true,
        isYou: false
      }
    ],
    receiptUrl: null
  },
  {
    id: 4,
    name: 'Movie Night',
    category: 'Entertainment',
    amountCents: 6000,
    date: '2026-10-03',
    paidBy: 'You (Alex)',
    description: 'Movie tickets',
    splitMethod: 'equal',
    participants: [
      {
        id: 1,
        name: 'You (Alex)',
        initials: 'A',
        amountCents: 2000,
        isPaid: true,
        isYou: true
      },
      {
        id: 2,
        name: 'Jordan',
        initials: 'J',
        amountCents: 2000,
        isPaid: false,
        isYou: false
      },
      {
        id: 3,
        name: 'Taylor',
        initials: 'T',
        amountCents: 2000,
        isPaid: true,
        isYou: false
      }
    ],
    receiptUrl: null
  }
];

const STORAGE_KEY = 'splitTogetherMockExpenses';

export function getExpenses() {
  const storedExpenses = sessionStorage.getItem(STORAGE_KEY);

  if (storedExpenses !== null) {
    try {
      const parsed = JSON.parse(storedExpenses);

      if (Array.isArray(parsed)) {
        return parsed;
      }
    } catch {
      sessionStorage.removeItem(STORAGE_KEY);
    }
  }

  return structuredClone(mockExpenses);
}

export function getExpenseById(id) {
  return getExpenses().find(
    expense => String(expense.id) === String(id)
  ) ?? null;
}

export function updateExpense(updatedExpense) {
  const expenses = getExpenses();

  const updatedExpenses = expenses.map(expense =>
    expense.id === updatedExpense.id
      ? updatedExpense
      : expense
  );

  sessionStorage.setItem(
    STORAGE_KEY,
    JSON.stringify(updatedExpenses)
  );

  return updatedExpense;
}

export function deleteExpense(id) {
  const expenses = getExpenses();

  const remainingExpenses = expenses.filter(
    expense => String(expense.id) !== String(id)
  );

  sessionStorage.setItem(
    STORAGE_KEY,
    JSON.stringify(remainingExpenses)
  );
}

export function resetMockExpenses() {
  sessionStorage.removeItem(STORAGE_KEY);
}

export function createExpense(expenseData) {
  const expenses = getExpenses();

  const newExpense = {
    ...expenseData,
    id: crypto.randomUUID()
  };

  sessionStorage.setItem(
    STORAGE_KEY,
    JSON.stringify([...expenses, newExpense])
  );

  return newExpense;
}