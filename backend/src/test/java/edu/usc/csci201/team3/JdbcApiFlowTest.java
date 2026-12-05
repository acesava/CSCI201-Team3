package edu.usc.csci201.team3;

import java.net.URI;
import java.sql.Connection;
import java.sql.DriverManager;
import java.sql.SQLException;
import java.sql.Statement;
import org.junit.jupiter.api.condition.EnabledIfEnvironmentVariable;

/**
 * Optional integration test: every ApiFlowTest scenario against a disposable local Postgres
 * with database/migrations applied. Example:
 * POSTGRES_TEST_URL=jdbc:postgresql://127.0.0.1:55432/postgres?user=csci201_lambda_app ./mvnw verify
 */
@EnabledIfEnvironmentVariable(named = "POSTGRES_TEST_URL", matches = ".+")
class JdbcApiFlowTest extends ApiFlowTest {
    @Override Repository newRepository() {
        String url = System.getenv("POSTGRES_TEST_URL");
        String host = URI.create(url.substring("jdbc:".length())).getHost();
        if (!"127.0.0.1".equals(host) && !"localhost".equals(host)) {
            throw new IllegalStateException("This test truncates the application tables; it must only use a local disposable database");
        }
        try (Connection c = DriverManager.getConnection(url); Statement s = c.createStatement()) {
            s.execute("truncate team3_app.users, team3_app.sessions, team3_app.participants, team3_app.expenses, team3_app.expense_items,"
                    + " team3_app.item_allocations, team3_app.expense_payments, team3_app.expense_shares, team3_app.settlements,"
                    + " team3_app.monthly_summaries, team3_app.usage_counters, team3_app.receipt_images");
        } catch (SQLException failure) {
            throw new IllegalStateException(failure);
        }
        return new JdbcRepository(new Database(() -> DriverManager.getConnection(url)));
    }
}
