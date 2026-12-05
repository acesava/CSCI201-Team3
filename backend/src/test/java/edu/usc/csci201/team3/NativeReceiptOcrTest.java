package edu.usc.csci201.team3;

import com.fasterxml.jackson.databind.JsonNode;
import edu.usc.csci201.team3.Models.Preferences;
import edu.usc.csci201.team3.Models.User;
import java.io.IOException;
import java.io.InputStream;
import java.time.Clock;
import java.time.Instant;
import java.util.Base64;
import java.util.Map;
import java.util.UUID;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.condition.EnabledIfEnvironmentVariable;
import static org.junit.jupiter.api.Assertions.*;

@EnabledIfEnvironmentVariable(named = "RUN_NATIVE_OCR_TEST", matches = "true")
class NativeReceiptOcrTest {
    @Test void scansTheTwentyDollarReceiptWithTheNativeEngine() throws IOException {
        String encoded;
        try (InputStream fixture = NativeReceiptOcrTest.class.getResourceAsStream("/receipt-20.png")) {
            assertNotNull(fixture);
            encoded = Base64.getEncoder().encodeToString(fixture.readAllBytes());
        }
        Body request = Body.parse(Body.JSON.writeValueAsString(Map.of("imageBase64", encoded)));
        User user = new User(UUID.randomUUID(), "ocr@example.test", "Receipt test", "", Preferences.defaults(), Instant.EPOCH);
        ReceiptService service = new ReceiptService(TesseractOcrEngine.fromEnvironment(), new InMemoryRepository(), Clock.systemUTC());
        JsonNode draft = Body.JSON.valueToTree(service.scan(user, request));

        assertEquals("CAMPUS CAFE", draft.path("merchant").asText(), draft.toString());
        assertEquals(2000, draft.path("totalCents").asInt(), draft.toString());
        assertEquals(1800, draft.path("subtotalCents").asInt(), draft.toString());
        assertEquals(200, draft.path("taxCents").asInt(), draft.toString());
        assertEquals("2026-12-04", draft.path("date").asText());
        assertTrue(draft.path("needsReview").asBoolean());
        assertEquals(2, draft.path("items").size(), draft.toString());
        assertEquals("Coffee", draft.path("items").get(0).path("name").asText());
        assertEquals(800, draft.path("items").get(0).path("totalCents").asInt());
        assertEquals("Sandwich", draft.path("items").get(1).path("name").asText());
        assertEquals(1000, draft.path("items").get(1).path("totalCents").asInt());
    }
}
