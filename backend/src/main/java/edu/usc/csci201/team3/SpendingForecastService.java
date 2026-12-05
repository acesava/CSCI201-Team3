package edu.usc.csci201.team3;

import edu.usc.csci201.team3.Models.ShareRow;
import edu.usc.csci201.team3.Models.User;
import java.math.BigDecimal;
import java.math.RoundingMode;
import java.time.Clock;
import java.time.LocalDate;
import java.time.YearMonth;
import java.time.ZoneOffset;
import java.util.HashMap;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;

final class SpendingForecastService {
    private static final BigDecimal ZERO = new BigDecimal("0.00");
    private static final int LOOKBACK_MONTHS = 3;
    private static final int MIN_HISTORY_MONTHS = 2;

    private final Repository repo;
    private final Clock clock;

    SpendingForecastService(Repository repo, Clock clock) {
        this.repo = repo;
        this.clock = clock;
    }

    Map<String, Object> forecast(User user) {
        LocalDate today = LocalDate.now(clock.withZone(ZoneOffset.UTC));
        YearMonth month = YearMonth.from(today);
        List<ShareRow> shares = repo.findSharesBetween(user.id(), month.minusMonths(LOOKBACK_MONTHS).atDay(1),
                today.plusDays(1));
        BigDecimal spent = ZERO;
        int currentCount = 0;
        Map<YearMonth, BigDecimal> remainingByMonth = new HashMap<>();
        for (ShareRow share : shares) {
            YearMonth shareMonth = YearMonth.from(share.date());
            BigDecimal amount = Money.dollars(share.amountCents());
            if (shareMonth.equals(month)) {
                spent = spent.add(amount);
                currentCount++;
            } else {
                // A month with recorded expenses can contribute zero remaining spending.
                BigDecimal remaining = share.date().getDayOfMonth() > today.getDayOfMonth() ? amount : ZERO;
                remainingByMonth.merge(shareMonth, remaining, BigDecimal::add);
            }
        }

        int historicalMonths = remainingByMonth.size();
        Map<String, Object> result = new LinkedHashMap<>();
        result.put("month", month.toString());
        result.put("asOf", today.toString());
        result.put("spentToDate", spent.toPlainString());
        result.put("historicalMonths", historicalMonths);
        result.put("remainingDays", month.lengthOfMonth() - today.getDayOfMonth());

        boolean lastDay = today.equals(month.atEndOfMonth());
        if (lastDay ? currentCount == 0 : historicalMonths < MIN_HISTORY_MONTHS) {
            result.put("available", false);
            result.put("message", lastDay ? "No spending recorded for this month yet."
                    : "Record spending in at least two of the last three completed months to see a forecast.");
            return result;
        }

        BigDecimal remaining = lastDay ? ZERO : median(remainingByMonth.values().stream().sorted().toList());
        result.put("available", true);
        result.put("estimatedTotal", spent.add(remaining).toPlainString());
        return result;
    }

    private static BigDecimal median(List<BigDecimal> sorted) {
        int middle = sorted.size() / 2;
        if (sorted.size() % 2 == 1) return sorted.get(middle);
        return sorted.get(middle - 1).add(sorted.get(middle)).divide(BigDecimal.valueOf(2), 2, RoundingMode.HALF_UP);
    }
}
