package edu.usc.csci201.team3;

import edu.usc.csci201.team3.Models.ShareRow;
import java.math.BigDecimal;
import java.time.LocalDate;
import java.time.YearMonth;
import java.util.List;
import org.junit.jupiter.api.Test;
import static org.junit.jupiter.api.Assertions.*;

class SpendingStatsTest {
    private static ShareRow row(String category, long cents) {
        return new ShareRow(LocalDate.of(2026, 11, 5), category, cents);
    }

    @Test void computesTotalsPercentagesAndChange() {
        var stats = SpendingStats.compute(YearMonth.of(2026, 11),
                List.of(row("Dining", 7500), row("Dining", 2500), row("Groceries", 5000)),
                List.of(row("Dining", 10000)));
        assertEquals(new BigDecimal("150.00"), stats.total());
        assertEquals("Dining", stats.categories().get(0).name());
        assertEquals(new BigDecimal("66.7"), stats.categories().get(0).percent());
        assertEquals(new BigDecimal("33.3"), stats.categories().get(1).percent());
        assertEquals(new BigDecimal("50.00"), stats.change());
        assertEquals(new BigDecimal("50.0"), stats.changePercent());
    }

    @Test void comparisonIsOmittedWithoutPreviousMonth() {
        var stats = SpendingStats.compute(YearMonth.of(2026, 11), List.of(row("Dining", 100)), List.of());
        assertFalse(stats.hasComparison());
        assertFalse(stats.toMap().containsKey("change"));
    }

    @Test void percentChangeNeedsAPositivePreviousTotal() {
        var stats = SpendingStats.compute(YearMonth.of(2026, 11), List.of(row("Dining", 100)), List.of(row("Dining", 0)));
        assertTrue(stats.hasComparison());
        assertNull(stats.changePercent());
    }

    @Test void noCurrentDataMeansNoSummary() {
        assertFalse(SpendingStats.compute(YearMonth.of(2026, 11), List.of(), List.of(row("Dining", 100))).hasCurrentData());
    }

    @Test void decimalCentsAndDecreasesAreExact() {
        var stats = SpendingStats.compute(YearMonth.of(2026, 11),
                List.of(row("Dining", 10), row("Dining", 20), row("Travel", 70)),
                List.of(row("Dining", 300)));
        assertEquals(new BigDecimal("1.00"), stats.total());
        assertEquals(new BigDecimal("-2.00"), stats.change());
        assertEquals(new BigDecimal("-66.7"), stats.changePercent());
        assertEquals("Travel", stats.categories().getFirst().name());
        assertEquals("70.0", stats.categories().getFirst().percent().toPlainString());
    }

    @Test void totalsDoNotOverflowLongCents() {
        var stats = SpendingStats.compute(YearMonth.of(2026, 11),
                List.of(row("Dining", Long.MAX_VALUE), row("Dining", Long.MAX_VALUE)), List.of());
        assertEquals(new BigDecimal("184467440737095516.14"), stats.total());
        assertEquals(new BigDecimal("100.0"), stats.categories().getFirst().percent());
    }

    @Test void zeroSharesRemainDataWithoutUndefinedPercentages() {
        var stats = SpendingStats.compute(YearMonth.of(2026, 11),
                List.of(row("Dining", 0)), List.of(row("Dining", 0)));
        assertTrue(stats.hasCurrentData());
        assertTrue(stats.hasComparison());
        assertEquals("0.00", stats.toMap().get("total"));
        assertEquals("0.00", stats.toMap().get("change"));
        assertFalse(stats.toMap().containsKey("changePercent"));
        assertEquals(new BigDecimal("0.0"), stats.categories().getFirst().percent());
    }
}
