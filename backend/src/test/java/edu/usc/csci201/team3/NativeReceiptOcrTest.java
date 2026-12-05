package edu.usc.csci201.team3;

import com.fasterxml.jackson.databind.JsonNode;
import edu.usc.csci201.team3.Models.Preferences;
import edu.usc.csci201.team3.Models.User;
import java.awt.Color;
import java.awt.image.BufferedImage;
import java.io.ByteArrayInputStream;
import java.io.ByteArrayOutputStream;
import java.io.IOException;
import java.io.InputStream;
import java.time.Clock;
import java.time.Instant;
import java.util.Base64;
import java.util.Map;
import java.util.UUID;
import javax.imageio.ImageIO;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.condition.EnabledIfEnvironmentVariable;
import static org.junit.jupiter.api.Assertions.*;

@EnabledIfEnvironmentVariable(named = "RUN_NATIVE_OCR_TEST", matches = "true")
class NativeReceiptOcrTest {
    @Test void scansTheTwentyDollarReceiptWithTheNativeEngine() throws IOException {
        assertCafeReceipt(scan(fixture()));
    }

    @Test void scansACameraSizedJpegWithTheSameTotalsAndItems() throws IOException {
        BufferedImage original = ImageIO.read(new ByteArrayInputStream(fixture()));
        BufferedImage camera = new BufferedImage(2048, 2560, BufferedImage.TYPE_INT_RGB);
        var g = camera.createGraphics();
        g.setColor(Color.WHITE);
        g.fillRect(0, 0, camera.getWidth(), camera.getHeight());
        g.drawImage(original, 200, 450, 1700, 952, null);
        g.dispose();
        var jpeg = new ByteArrayOutputStream();
        ImageIO.write(camera, "jpg", jpeg);
        assertCafeReceipt(scan(jpeg.toByteArray()));
    }

    @Test void blankScanReturnsManualEntryFeedback() throws IOException {
        var blank = new BufferedImage(250, 250, BufferedImage.TYPE_BYTE_GRAY);
        var g = blank.createGraphics();
        g.setColor(Color.WHITE);
        g.fillRect(0, 0, blank.getWidth(), blank.getHeight());
        g.dispose();
        var png = new ByteArrayOutputStream();
        ImageIO.write(blank, "png", png);
        ApiException error = assertThrows(ApiException.class, () -> scan(png.toByteArray()));
        assertEquals(422, error.status());
        assertTrue(error.getMessage().contains("manually"));
    }

    private static byte[] fixture() throws IOException {
        try (InputStream fixture = NativeReceiptOcrTest.class.getResourceAsStream("/receipt-20.png")) {
            assertNotNull(fixture);
            return fixture.readAllBytes();
        }
    }

    private static JsonNode scan(byte[] image) throws IOException {
        String encoded = Base64.getEncoder().encodeToString(image);
        Body request = Body.parse(Body.JSON.writeValueAsString(Map.of("imageBase64", encoded)));
        User user = new User(UUID.randomUUID(), "ocr@example.test", "Receipt test", "", Preferences.defaults(), Instant.EPOCH);
        ReceiptService service = new ReceiptService(TesseractOcrEngine.fromEnvironment(), new InMemoryRepository(), Clock.systemUTC());
        return Body.JSON.valueToTree(service.scan(user, request));
    }

    private static void assertCafeReceipt(JsonNode draft) {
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
