package edu.usc.csci201.team3;

import com.sun.jna.Pointer;
import edu.usc.csci201.team3.ReceiptParser.Line;
import edu.usc.csci201.team3.ReceiptParser.Page;
import java.awt.Rectangle;
import java.awt.image.BufferedImage;
import java.io.IOException;
import java.nio.charset.StandardCharsets;
import java.util.ArrayList;
import java.util.Comparator;
import java.util.List;
import java.util.concurrent.TimeUnit;
import java.util.concurrent.TimeoutException;
import net.sourceforge.tess4j.Tesseract;
import net.sourceforge.tess4j.Word;

/**
 * Tess4J binding. Lambda needs libtesseract and leptonica on LD_LIBRARY_PATH (a Lambda layer)
 * and eng.traineddata under TESSDATA_PREFIX, which defaults to /opt/tessdata.
 */
final class TesseractOcrEngine implements ReceiptService.OcrEngine {
    private final String dataPath;

    TesseractOcrEngine(String dataPath) {
        this.dataPath = dataPath;
    }

    static TesseractOcrEngine fromEnvironment() {
        String path = System.getenv("TESSDATA_PREFIX");
        return new TesseractOcrEngine(path == null || path.isBlank() ? "/opt/tessdata" : path);
    }

    public Page recognize(BufferedImage image, int pageSegMode, long deadlineNanos) throws Exception {
        // Each worker owns its engine and the cached recognition results for this page.
        PageRecognizer ocr = new PageRecognizer();
        ocr.setDatapath(dataPath);
        ocr.setLanguage("eng");
        ocr.setPageSegMode(pageSegMode);
        return ocr.read(image, deadlineNanos);
    }

    private static final class PageRecognizer extends Tesseract {
        Page read(BufferedImage image, long deadlineNanos) throws IOException, TimeoutException {
            if (deadlineNanos - System.nanoTime() <= 0) throw new TimeoutException();
            try {
                init();
                setImage(image);
                var api = getAPI();
                var monitor = api.TessMonitorCreate();
                try {
                    long millis = TimeUnit.NANOSECONDS.toMillis(deadlineNanos - System.nanoTime());
                    if (millis < 1) throw new TimeoutException();
                    api.TessMonitorSetDeadlineMSecs(monitor, Math.toIntExact(millis));
                    if (api.TessBaseAPIRecognize(getHandle(), monitor) != 0) throw new IOException("OCR pass interrupted");
                } finally {
                    api.TessMonitorDelete(monitor);
                }
                // Both renderings read the same recognized page. getWords(image) would recognize it again.
                Pointer tsv = api.TessBaseAPIGetTsvText(getHandle(), 0);
                if (tsv == null) throw new IOException("Missing recognized word data");
                try {
                    List<Word> words = wordsFromTsv(tsv.getString(0, StandardCharsets.UTF_8.name()));
                    // On empty pages GetUTF8Text would start recognition again without the monitor.
                    String text = words.isEmpty() ? "" : getOCRText(null, 1);
                    return new Page(text, groupLines(words), image.getHeight());
                } finally {
                    api.TessDeleteText(tsv);
                }
            } finally {
                dispose();
            }
        }
    }

    private static List<Word> wordsFromTsv(String tsv) {
        List<Word> words = new ArrayList<>();
        for (String row : tsv.split("\n")) {
            if (!row.startsWith("5\t")) continue; // Level 5 contains words with bounds and confidence.
            String[] fields = row.split("\t", 12);
            if (fields.length != 12 || fields[11].isBlank()) continue;
            Rectangle box = new Rectangle(Integer.parseInt(fields[6]), Integer.parseInt(fields[7]),
                    Integer.parseInt(fields[8]), Integer.parseInt(fields[9]));
            words.add(new Word(fields[11], Float.parseFloat(fields[10]), box));
        }
        return words;
    }

    /** Groups words whose vertical centers line up into text lines, top to bottom. */
    static List<Line> groupLines(List<Word> words) {
        List<Word> valid = new ArrayList<>();
        for (Word word : words) {
            if (word.getText() != null && !word.getText().isBlank() && word.getBoundingBox() != null) valid.add(word);
        }
        valid.sort(Comparator.comparingInt((Word w) -> w.getBoundingBox().y).thenComparingInt(w -> w.getBoundingBox().x));
        List<List<Word>> groups = new ArrayList<>();
        for (Word word : valid) {
            Rectangle box = word.getBoundingBox();
            List<Word> match = null;
            for (List<Word> group : groups) {
                Rectangle first = group.get(0).getBoundingBox();
                int tolerance = Math.max(4, Math.min(first.height, box.height) / 2);
                if (Math.abs((first.y + first.height / 2) - (box.y + box.height / 2)) <= tolerance) {
                    match = group;
                    break;
                }
            }
            if (match == null) {
                match = new ArrayList<>();
                groups.add(match);
            }
            match.add(word);
        }
        List<Line> lines = new ArrayList<>();
        for (List<Word> group : groups) {
            group.sort(Comparator.comparingInt(w -> w.getBoundingBox().x));
            StringBuilder text = new StringBuilder();
            Rectangle bounds = null;
            double weighted = 0;
            int chars = 0;
            for (Word word : group) {
                String part = word.getText().trim();
                if (text.length() > 0) text.append(' ');
                text.append(part);
                bounds = bounds == null ? new Rectangle(word.getBoundingBox()) : bounds.union(word.getBoundingBox());
                weighted += word.getConfidence() * part.length();
                chars += part.length();
            }
            if (bounds != null && chars > 0) {
                lines.add(new Line(text.toString(), bounds.x, bounds.y, bounds.width, bounds.height, weighted / chars));
            }
        }
        lines.sort(Comparator.comparingInt(Line::y));
        return lines;
    }
}
