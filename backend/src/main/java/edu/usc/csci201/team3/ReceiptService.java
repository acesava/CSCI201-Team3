package edu.usc.csci201.team3;

import edu.usc.csci201.team3.Models.User;
import edu.usc.csci201.team3.ReceiptParser.Draft;
import edu.usc.csci201.team3.ReceiptParser.Page;
import java.awt.Color;
import java.awt.Graphics2D;
import java.awt.RenderingHints;
import java.awt.image.BufferedImage;
import java.io.ByteArrayInputStream;
import java.io.ByteArrayOutputStream;
import java.io.IOException;
import java.time.Clock;
import java.time.LocalDate;
import java.time.ZoneOffset;
import java.util.ArrayList;
import java.util.Base64;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.concurrent.ExecutionException;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;
import java.util.concurrent.Future;
import java.util.concurrent.TimeUnit;
import java.util.concurrent.TimeoutException;
import javax.imageio.IIOImage;
import javax.imageio.ImageIO;
import javax.imageio.ImageReader;
import javax.imageio.ImageWriteParam;
import javax.imageio.ImageWriter;
import javax.imageio.stream.ImageOutputStream;
import javax.imageio.stream.MemoryCacheImageInputStream;
import javax.imageio.stream.MemoryCacheImageOutputStream;

/**
 * Receipt scanning. Several OCR passes run on worker threads at once and the parser votes across them.
 * The result is only a draft: the user reviews and corrects it before saving an expense.
 */
final class ReceiptService {
    /** One OCR pass. Implementations must not share engine state between threads. */
    interface OcrEngine {
        Page recognize(BufferedImage image, int pageSegMode, long deadlineNanos) throws Exception;
    }

    private record Pass(BufferedImage image, int pageSegMode) {}

    static final int DAILY_SCAN_LIMIT = 20;
    static final int MAX_IMAGE_BYTES = 4 * 1024 * 1024;
    static final long MAX_PIXELS = 20_000_000L;
    static final int MAX_STORED_EDGE = 1600;
    private static final float STORED_JPEG_QUALITY = 0.8f;
    private static final int MAX_WORKING_EDGE = 2000;
    private static final int MAX_WORKING_PIXELS = 2_100_000;
    private static final int WORKERS = 3;
    private static final long DEADLINE_MILLIS = 20_000;
    private final OcrEngine engine;
    private final Repository repo;
    private final Clock clock;

    ReceiptService(OcrEngine engine, Repository repo, Clock clock) {
        this.engine = engine;
        this.repo = repo;
        this.clock = clock;
    }

    Map<String, Object> scan(User user, Body body) {
        long deadline = System.nanoTime() + TimeUnit.MILLISECONDS.toNanos(DEADLINE_MILLIS);
        BufferedImage image = decode(body.text("imageBase64", MAX_IMAGE_BYTES * 2));
        if (!repo.consumeQuota(user.id(), "ocr", LocalDate.ofInstant(clock.instant(), ZoneOffset.UTC), DAILY_SCAN_LIMIT)) {
            throw new ApiException(429, "You have reached today's receipt scan limit. You can still enter the receipt manually.");
        }
        List<Page> pages = runPasses(image, deadline);
        if (pages.isEmpty()) {
            throw new ApiException(422, "We could not read this receipt. Try a clearer photo or enter the details manually.");
        }
        Draft draft = ReceiptParser.combine(pages);
        if (draft.totalCents() == null && draft.items().isEmpty()) {
            throw new ApiException(422, "We could not find any prices on this receipt. Try a clearer photo or enter the details manually.");
        }
        return view(draft);
    }

    private List<Page> runPasses(BufferedImage original, long deadline) {
        BufferedImage enlarged = resize(original, original.getWidth() < 1000 ? 3 : 1, true);
        BufferedImage header = original.getSubimage(0, 0, original.getWidth(), Math.max(1, original.getHeight() / 4));
        List<Pass> passes = List.of(new Pass(original, 3), new Pass(original, 4), new Pass(enlarged, 4),
                new Pass(enlarged, 6), new Pass(header, 6));
        List<Page> pages = new ArrayList<>();
        boolean engineMissing = false;
        // Every task finishes or is cancelled before this block exits, so no work outlives the invocation.
        try (ExecutorService workers = Executors.newFixedThreadPool(WORKERS)) {
            List<Future<Page>> futures = new ArrayList<>();
            for (Pass pass : passes) futures.add(workers.submit(() -> engine.recognize(pass.image(), pass.pageSegMode(), deadline)));
            for (Future<Page> future : futures) {
                try {
                    pages.add(future.get(Math.max(0, deadline - System.nanoTime()), TimeUnit.NANOSECONDS));
                } catch (TimeoutException slow) {
                    future.cancel(true);
                } catch (ExecutionException failed) {
                    if (failed.getCause() instanceof LinkageError) engineMissing = true;
                    System.err.println("OCR pass failed: " + failed.getCause().getClass().getSimpleName());
                } catch (InterruptedException interrupted) {
                    Thread.currentThread().interrupt();
                    break;
                }
            }
            workers.shutdownNow();
        }
        if (pages.isEmpty() && engineMissing) {
            throw new ApiException(503, "Receipt scanning is temporarily unavailable. Please enter the receipt manually.");
        }
        return pages;
    }

    static BufferedImage decode(String base64) {
        String data = base64;
        int comma = data.indexOf(',');
        if (data.startsWith("data:") && comma > 0) data = data.substring(comma + 1);
        byte[] bytes;
        try {
            bytes = Base64.getMimeDecoder().decode(data);
        } catch (IllegalArgumentException invalid) {
            throw ApiException.badRequest("The image could not be decoded");
        }
        if (bytes.length == 0) throw ApiException.badRequest("The image is empty");
        if (bytes.length > MAX_IMAGE_BYTES) throw new ApiException(413, "The image must be 4 MB or smaller");
        try (var input = new MemoryCacheImageInputStream(new ByteArrayInputStream(bytes))) {
            var readers = ImageIO.getImageReaders(input);
            if (!readers.hasNext()) throw ApiException.badRequest("Upload a JPEG or PNG image");
            ImageReader reader = readers.next();
            try {
                reader.setInput(input, true, true);
                int width = reader.getWidth(0);
                int height = reader.getHeight(0);
                if ((long) width * height > MAX_PIXELS) throw new ApiException(413, "The image resolution is too high");

                // Decode near the target size so camera photos do not require a full-resolution raster.
                int subsampling = Math.max(1, (int) (1 / workingScale(width, height, 1)));
                var parameters = reader.getDefaultReadParam();
                parameters.setSourceSubsampling(subsampling, subsampling, 0, 0);
                return resize(reader.read(0, parameters), 1, false);
            } finally {
                reader.dispose();
            }
        } catch (IOException unreadable) {
            throw ApiException.badRequest("Upload a JPEG or PNG image");
        }
    }

    /** Stored receipts are a viewing copy: longest side at most 1600 px, JPEG, so responses stay far below Lambda's 6 MB. */
    static byte[] toStoredJpeg(BufferedImage image) {
        double scale = Math.min(1, (double) MAX_STORED_EDGE / Math.max(image.getWidth(), image.getHeight()));
        int width = Math.max(1, (int) Math.round(image.getWidth() * scale));
        int height = Math.max(1, (int) Math.round(image.getHeight() * scale));
        // Always redraw onto opaque RGB: the JPEG writer rejects alpha and indexed PNGs.
        BufferedImage rgb = new BufferedImage(width, height, BufferedImage.TYPE_INT_RGB);
        Graphics2D g = rgb.createGraphics();
        try {
            g.setRenderingHint(RenderingHints.KEY_INTERPOLATION, RenderingHints.VALUE_INTERPOLATION_BICUBIC);
            g.drawImage(image, 0, 0, width, height, Color.WHITE, null);
        } finally {
            g.dispose();
        }
        ImageWriter writer = ImageIO.getImageWritersByFormatName("jpeg").next();
        ByteArrayOutputStream bytes = new ByteArrayOutputStream();
        try {
            ImageWriteParam parameters = writer.getDefaultWriteParam();
            parameters.setCompressionMode(ImageWriteParam.MODE_EXPLICIT);
            parameters.setCompressionQuality(STORED_JPEG_QUALITY);
            // The stream must be closed before reading the bytes, or the JPEG is truncated.
            try (ImageOutputStream output = new MemoryCacheImageOutputStream(bytes)) {
                writer.setOutput(output);
                writer.write(null, new IIOImage(rgb, null, null), parameters);
            }
        } catch (IOException impossible) {
            throw new IllegalStateException(impossible);
        } finally {
            writer.dispose();
        }
        return bytes.toByteArray();
    }

    private static double workingScale(int width, int height, int requestedScale) {
        double edgeScale = (double) MAX_WORKING_EDGE / Math.max(width, height);
        double pixelScale = Math.sqrt((double) MAX_WORKING_PIXELS / ((long) width * height));
        return Math.min(requestedScale, Math.min(edgeScale, pixelScale));
    }

    private static BufferedImage resize(BufferedImage image, int requestedScale, boolean grayscale) {
        double scale = workingScale(image.getWidth(), image.getHeight(), requestedScale);
        int width = Math.max(1, (int) (image.getWidth() * scale));
        int height = Math.max(1, (int) (image.getHeight() * scale));
        boolean sizeMatches = width == image.getWidth() && height == image.getHeight();
        if (sizeMatches && (!grayscale || image.getType() == BufferedImage.TYPE_BYTE_GRAY)) return image;
        BufferedImage result = new BufferedImage(width, height, grayscale ? BufferedImage.TYPE_BYTE_GRAY : BufferedImage.TYPE_INT_RGB);
        Graphics2D g = result.createGraphics();
        try {
            g.setRenderingHint(RenderingHints.KEY_INTERPOLATION, RenderingHints.VALUE_INTERPOLATION_BICUBIC);
            g.drawImage(image, 0, 0, width, height, Color.WHITE, null);
        } finally {
            g.dispose();
        }
        return result;
    }

    private static Map<String, Object> view(Draft draft) {
        Map<String, Object> view = new LinkedHashMap<>();
        view.put("merchant", draft.merchant());
        view.put("totalCents", draft.totalCents());
        view.put("subtotalCents", draft.subtotalCents());
        view.put("taxCents", draft.taxCents());
        view.put("tipCents", draft.tipCents());
        view.put("date", draft.date());
        view.put("category", draft.category());
        view.put("items", draft.items().stream().map(item -> {
            Map<String, Object> itemView = new LinkedHashMap<>();
            itemView.put("name", item.name());
            itemView.put("quantity", item.quantity());
            itemView.put("totalCents", item.totalCents());
            return itemView;
        }).toList());
        view.put("needsReview", true);
        return view;
    }
}
