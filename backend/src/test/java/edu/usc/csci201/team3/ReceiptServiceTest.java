package edu.usc.csci201.team3;

import edu.usc.csci201.team3.Models.Preferences;
import edu.usc.csci201.team3.Models.User;
import edu.usc.csci201.team3.ReceiptParser.Page;
import java.awt.image.BufferedImage;
import java.io.ByteArrayOutputStream;
import java.io.IOException;
import java.time.Clock;
import java.time.Instant;
import java.util.Base64;
import java.util.List;
import java.util.Map;
import java.util.UUID;
import java.util.concurrent.CopyOnWriteArrayList;
import javax.imageio.ImageIO;
import org.junit.jupiter.api.Test;
import static org.junit.jupiter.api.Assertions.*;

class ReceiptServiceTest {
    @Test void allFiveVotingPassesRespectBothSizeLimitsOnNarrowImages() throws IOException {
        List<Integer> modes = new CopyOnWriteArrayList<>();
        ReceiptService.OcrEngine ocr = (image, mode, deadline) -> {
            assertTrue(image.getWidth() <= 2000 && image.getHeight() <= 2000);
            assertTrue((long) image.getWidth() * image.getHeight() <= 2_100_000);
            modes.add(mode);
            return new Page("Total 1.00", List.of(), image.getHeight());
        };
        var service = new ReceiptService(ocr, new InMemoryRepository(), Clock.systemUTC());
        var user = new User(UUID.randomUUID(), "fixture@example.test", "Fixture", "", Preferences.defaults(), Instant.EPOCH);
        for (var dimensions : List.of(new int[]{900, 1800}, new int[]{800, 9000})) {
            modes.clear();
            String image = encode(dimensions[0], dimensions[1]);
            var draft = service.scan(user, Body.parse(Body.JSON.writeValueAsString(Map.of("imageBase64", image))));
            assertEquals(100L, draft.get("totalCents"));
            assertEquals(List.of(3, 4, 4, 6, 6), modes.stream().sorted().toList());
        }
    }

    @Test void rejectsOverResolutionImagesBeforeOcr() throws IOException {
        String image = encode(5000, 4001);
        ApiException failure = assertThrows(ApiException.class, () -> ReceiptService.decode(image));
        assertEquals(413, failure.status());
    }

    private static String encode(int width, int height) throws IOException {
        var bytes = new ByteArrayOutputStream();
        ImageIO.write(new BufferedImage(width, height, BufferedImage.TYPE_BYTE_BINARY), "png", bytes);
        return Base64.getEncoder().encodeToString(bytes.toByteArray());
    }
}
