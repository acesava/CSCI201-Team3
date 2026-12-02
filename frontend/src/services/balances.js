export function calculateBalances(expenses) {
    const oweMap = new Map();
    const owedMap = new Map();

    function addBalance(map, participant, expense, amountCents) {
        if (!map.has(participant.id)) {
            map.set(participant.id, {
                id: participant.id,
                name: participant.name,
                initials: participant.initials,
                amountCents: 0,
                expenses: []
            });
        }

        const balance = map.get(participant.id);

        balance.amountCents += amountCents;

        balance.expenses.push({
            id: expense.id,
            name: expense.name,
            date: expense.date,
            amountCents: amountCents
        });
    }

    expenses.forEach(expense => {
        const payerId = expense.payerId ?? 1;

        const currentUser = expense.participants.find(
            participant => participant.isYou
        );

        const payer = expense.participants.find(
            participant => participant.id === payerId
        );

        if (payerId === 1) {
            expense.participants.forEach(participant => {
                if (
                    participant.isYou ||
                    participant.isPaid ||
                    participant.amountCents <= 0
                ) {
                    return;
                }

                addBalance(
                    owedMap,
                    participant,
                    expense,
                    participant.amountCents
                );
            });
        } else if (
            payer &&
            currentUser &&
            !currentUser.isPaid &&
            currentUser.amountCents > 0
        ) {
            addBalance(
                oweMap,
                payer,
                expense,
                currentUser.amountCents
            );
        }
    });

    const youOwe = Array.from(oweMap.values());
    const youreOwed = Array.from(owedMap.values());

    const totalYouOwe = youOwe.reduce(
        (total, person) => total + person.amountCents,
        0
    );

    const totalYouAreOwed = youreOwed.reduce(
        (total, person) => total + person.amountCents,
        0
    );

    return {
        youOwe,
        youreOwed,
        totalYouOwe,
        totalYouAreOwed
    };
}