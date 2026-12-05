package edu.usc.csci201.team3;

import edu.usc.csci201.team3.Models.Preferences;
import edu.usc.csci201.team3.Models.ShareRow;
import edu.usc.csci201.team3.Models.User;
import java.net.http.HttpTimeoutException;
import java.time.Clock;
import java.time.Instant;
import java.time.LocalDate;
import java.time.YearMonth;
import java.time.ZoneOffset;
import java.util.List;
import java.util.UUID;
import java.util.concurrent.atomic.AtomicInteger;
import org.junit.jupiter.api.Test;
import static org.junit.jupiter.api.Assertions.*;

class MonthlySummaryServiceTest {
    private static final Clock CLOCK = Clock.fixed(Instant.parse("2026-01-01T00:00:00Z"), ZoneOffset.UTC);
    private static final User USER = new User(UUID.randomUUID(), "user@example.com", "Private name", "hash",
            Preferences.defaults(), CLOCK.instant());

    private static InMemoryRepository repository(long current, Long previous) {
        return new InMemoryRepository() {
            @Override public synchronized List<ShareRow> findMonthlyShares(UUID userId, YearMonth month) {
                assertEquals(USER.id(), userId);
                if (month.equals(YearMonth.of(2026, 1))) {
                    return List.of(new ShareRow(LocalDate.of(2026, 1, 1), "Dining", current));
                }
                assertEquals(YearMonth.of(2025, 12), month, "Compare with the previous calendar month across year boundaries");
                return previous == null ? List.of() : List.of(new ShareRow(LocalDate.of(2025, 12, 31), "Dining", previous));
            }
        };
    }

    @Test void geminiTimeoutKeepsStatisticsAndDoesNotCacheAFailure() {
        var repo = repository(1500, null);
        AtomicInteger calls = new AtomicInteger();
        var service = new MonthlySummaryService(repo, prompt -> {
            calls.incrementAndGet();
            throw new HttpTimeoutException("fake Gemini timeout");
        }, CLOCK);
        var response = service.summarize(USER, null);
        assertEquals(false, response.get("available"));
        assertNotNull(response.get("stats"));
        assertEquals(false, response.get("comparisonAvailable"));
        assertFalse(response.containsKey("summary"));
        assertTrue(repo.findSummary(USER.id(), YearMonth.of(2026, 1)).isEmpty());
        service.summarize(USER, null);
        assertEquals(2, calls.get(), "A failed generation can be retried");
    }

    @Test void zeroPreviousTotalNeverAsksGeminiToInventAPercentage() {
        var service = new MonthlySummaryService(repository(1500, 0L), prompt -> {
            assertTrue(prompt.contains("do not give a percentage change"));
            assertTrue(prompt.contains("two or three"));
            assertFalse(prompt.contains("Private name"));
            assertFalse(prompt.contains("changePercent"));
            return "Your share was $15.00. The previous month total was $0.00.";
        }, CLOCK);
        assertEquals(true, service.summarize(USER, null).get("available"));
    }

    @Test void previousMonthRollsBackAcrossTheNewYear() {
        var service = new MonthlySummaryService(new InMemoryRepository(), prompt -> fail("No recorded expenses"), CLOCK);

        assertEquals("2025-12", service.summarize(USER, "previous").get("month"));
    }

    @Test void removesCurrencySymbolsFromPercentagesInNewAndCachedSummaries() {
        var repo = repository(1500, 1000L);
        String raw = "Your share was $15.00. Dining was $100% of spending, and the change was $ 50.0%.";
        String expected = "Your share was $15.00. Dining was 100% of spending, and the change was 50.0%.";
        AtomicInteger calls = new AtomicInteger();
        var service = new MonthlySummaryService(repo, prompt -> {
            calls.incrementAndGet();
            return raw;
        }, CLOCK);
        assertEquals(expected, service.summarize(USER, null).get("summary"));

        YearMonth month = YearMonth.now(CLOCK);
        var cached = repo.findSummary(USER.id(), month).orElseThrow();
        assertEquals(expected, cached.summary());
        repo.saveSummary(USER.id(), month, cached.fingerprint(), raw, cached.createdAt());

        var response = service.summarize(USER, null);
        assertEquals(expected, response.get("summary"));
        assertEquals(cached.createdAt().toString(), response.get("generatedAt"));
        assertEquals(1, calls.get(), "Reading an older summary must not trigger generation");
    }

    @Test void quotaExhaustionStillReturnsStatisticsAndCachedSummariesDoNotUseQuota() {
        var repo = repository(1500, 1000L);
        AtomicInteger calls = new AtomicInteger();
        var service = new MonthlySummaryService(repo, prompt -> {
            calls.incrementAndGet();
            return "Your share was $15.00. Dining was your top category.";
        }, CLOCK);
        assertEquals(true, service.summarize(USER, null).get("available"));
        for (int i = 1; i < MonthlySummaryService.DAILY_GENERATION_LIMIT; i++) {
            assertTrue(repo.consumeQuota(USER.id(), "summary", LocalDate.now(CLOCK), MonthlySummaryService.DAILY_GENERATION_LIMIT));
        }
        assertEquals(true, service.summarize(USER, null).get("available"));
        assertEquals(1, calls.get());
        var exhausted = repository(2000, 1000L);
        for (int i = 0; i < MonthlySummaryService.DAILY_GENERATION_LIMIT; i++) {
            assertTrue(exhausted.consumeQuota(USER.id(), "summary", LocalDate.now(CLOCK), MonthlySummaryService.DAILY_GENERATION_LIMIT));
        }
        var unavailable = new MonthlySummaryService(exhausted, prompt -> fail("Quota must prevent Gemini calls"), CLOCK)
                .summarize(USER, null);
        assertEquals(false, unavailable.get("available"));
        assertNotNull(unavailable.get("stats"));
    }
}
