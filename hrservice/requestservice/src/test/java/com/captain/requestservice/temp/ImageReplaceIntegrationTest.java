package com.captain.requestservice.temp;

import org.docx4j.TraversalUtil;
import org.docx4j.XmlUtils;
import org.docx4j.dml.CTBlip;
import org.docx4j.openpackaging.packages.WordprocessingMLPackage;
import org.docx4j.openpackaging.parts.WordprocessingML.BinaryPartAbstractImage;
import org.docx4j.relationships.Relationship;
import org.docx4j.wml.P;
import org.docx4j.wml.R;
import org.docx4j.wml.SdtElement;
import org.docx4j.wml.Tc;
import org.junit.jupiter.api.Test;

import java.io.File;
import java.nio.charset.StandardCharsets;
import java.nio.file.Files;
import java.nio.file.Path;
import java.util.ArrayList;
import java.util.Base64;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import java.util.regex.Matcher;
import java.util.regex.Pattern;
import java.util.zip.ZipEntry;
import java.util.zip.ZipInputStream;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertTrue;

public class ImageReplaceIntegrationTest {

    private static final String TEMPLATE =
            "uploads/agreements/templates/f0bc2f2e-f33a-4952-b6c5-4b5b4161ae31_FREELANCE FORMAT.docx";

    @Test
    public void replacePictureContentControlsPreservesTablesAndDimensions() throws Exception {
        WordprocessingMLPackage wordPackage = WordprocessingMLPackage.load(new File(TEMPLATE));

        byte[] pngBytes;
        try (ZipInputStream zip = new ZipInputStream(Files.newInputStream(Path.of(TEMPLATE)))) {
            ZipEntry entry;
            byte[] found = null;
            while ((entry = zip.getNextEntry()) != null) {
                if ("word/media/image2.png".equals(entry.getName())) {
                    found = zip.readAllBytes();
                    break;
                }
            }
            if (found == null) {
                throw new IllegalStateException("Template test image missing");
            }
            pngBytes = found;
        }
        Map<String, String> media = new HashMap<>();
        media.put("iqamaImage", "data:image/png;base64," + Base64.getEncoder().encodeToString(pngBytes));
        media.put("employeePhoto", "data:image/png;base64," + Base64.getEncoder().encodeToString(pngBytes));

        replaceContentControlImages(wordPackage, media);

        Path out = Path.of("target/test-output/image-replace-test.docx");
        Files.createDirectories(out.getParent());
        wordPackage.save(out.toFile());

        String xml = readZipEntry(out, "word/document.xml");
        assertTrue(xml.contains("<w:tbl>"), "tables must be preserved");
        assertEquals(7, count(xml, "<w:tbl>"), "expected 7 tables");
        assertEquals(2, count(xml, "<w:sdt>"), "picture content controls must remain");
        assertTrue(xml.contains("3473450"), "iqamaImage width must be preserved");
        assertTrue(xml.contains("1416050"), "iqamaImage height must be preserved");
        assertTrue(xml.contains("1479550"), "employeePhoto width must be preserved");
        assertTrue(xml.contains("1733550"), "employeePhoto height must be preserved");
        assertTrue(xml.contains("rId11") || xml.contains("rId12"), "uploaded images should be linked in the document");
        assertFalse(xml.contains("r:embed=\"rId8\""), "placeholder image relationship should be replaced");
    }

    private void replaceContentControlImages(WordprocessingMLPackage wordPackage, Map<String, String> mediaValuesByName) throws Exception {
        @SuppressWarnings("unchecked")
        List<Object> contentControls = wordPackage.getMainDocumentPart().getJAXBNodesViaXPath("//w:sdt", false);
        for (Object contentControlObject : contentControls) {
            Object unwrapped = XmlUtils.unwrap(contentControlObject);
            if (!(unwrapped instanceof SdtElement sdt)) {
                continue;
            }
            String bindingName = getBindingName(sdt);
            if (bindingName == null || !mediaValuesByName.containsKey(bindingName)) {
                continue;
            }
            byte[] imageBytes = decodeDataUrl(mediaValuesByName.get(bindingName));
            if (imageBytes.length == 0) {
                continue;
            }
            replaceInPlace(wordPackage, sdt, bindingName, imageBytes);
        }
    }

    private void replaceInPlace(WordprocessingMLPackage wordPackage, SdtElement sdt, String placeholderName, byte[] imageBytes) throws Exception {
        List<CTBlip> blips = findEmbeddedBlips(sdt);

        BinaryPartAbstractImage imagePart = BinaryPartAbstractImage.createImagePart(
                wordPackage,
                wordPackage.getMainDocumentPart(),
                imageBytes
        );
        Relationship relationship = wordPackage.getMainDocumentPart().getRelationshipsPart().getRel(imagePart.getPartName());
        if (relationship == null) {
            relationship = wordPackage.getMainDocumentPart().addTargetPart(imagePart);
        }
        String relId = relationship.getId();

        if (!blips.isEmpty()) {
            for (CTBlip blip : blips) {
                blip.setEmbed(relId);
            }
            return;
        }

        long[] extent = readTemplateImageExtent(sdt);
        long widthEmu = extent[0] > 0 ? extent[0] : 2_286_000L;
        long heightEmu = extent[1] > 0 ? extent[1] : Math.round(widthEmu * 0.75);
        int id1 = (int) (Math.random() * 100000) + 10000;
        int id2 = (int) (Math.random() * 100000) + 10000;
        var inline = imagePart.createImageInline(placeholderName, placeholderName, id1, id2, widthEmu, true);
        if (inline.getExtent() != null) {
            inline.getExtent().setCy(heightEmu);
        }

        var factory = new org.docx4j.wml.ObjectFactory();
        var drawing = factory.createDrawing();
        drawing.getAnchorOrInline().add(inline);
        R run = factory.createR();
        run.getContent().add(drawing);
        insertRunIntoContentControl(sdt, run, factory);
    }

    private List<CTBlip> findEmbeddedBlips(SdtElement sdt) {
        List<CTBlip> blips = new ArrayList<>();
        TraversalUtil.visit(sdt, new TraversalUtil.CallbackImpl() {
            @Override
            public List<Object> apply(Object node) {
                Object unwrapped = XmlUtils.unwrap(node);
                if (unwrapped instanceof CTBlip blip && blip.getEmbed() != null) {
                    blips.add(blip);
                }
                return null;
            }
        });
        return blips;
    }

    private void insertRunIntoContentControl(SdtElement sdt, R run, org.docx4j.wml.ObjectFactory factory) {
        if (sdt.getSdtContent() == null) {
            return;
        }
        List<Object> content = sdt.getSdtContent().getContent();
        if (content.isEmpty()) {
            P paragraph = factory.createP();
            paragraph.getContent().add(run);
            content.add(paragraph);
            return;
        }
        Object first = XmlUtils.unwrap(content.get(0));
        if (first instanceof R existingRun) {
            existingRun.getContent().clear();
            existingRun.getContent().addAll(run.getContent());
        } else if (first instanceof P paragraph) {
            paragraph.getContent().clear();
            paragraph.getContent().add(run);
        } else if (first instanceof Tc tc) {
            P paragraph = null;
            for (Object tcChild : tc.getContent()) {
                if (XmlUtils.unwrap(tcChild) instanceof P found) {
                    paragraph = found;
                    break;
                }
            }
            if (paragraph == null) {
                paragraph = factory.createP();
                tc.getContent().add(paragraph);
            }
            paragraph.getContent().clear();
            paragraph.getContent().add(run);
        } else {
            content.add(0, run);
        }
    }

    private long[] readTemplateImageExtent(SdtElement sdt) {
        Matcher matcher = Pattern.compile("wp:extent cx=\"(\\d+)\" cy=\"(\\d+)\"").matcher(XmlUtils.marshaltoString(sdt));
        if (matcher.find()) {
            return new long[]{Long.parseLong(matcher.group(1)), Long.parseLong(matcher.group(2))};
        }
        return new long[]{0, 0};
    }

    private String getBindingName(SdtElement sdt) {
        if (sdt.getSdtPr() == null || sdt.getSdtPr().getTag() == null) {
            return null;
        }
        return sdt.getSdtPr().getTag().getVal();
    }

    private byte[] decodeDataUrl(String value) {
        int commaIndex = value.indexOf(',');
        String base64 = commaIndex >= 0 ? value.substring(commaIndex + 1) : value;
        return Base64.getDecoder().decode(base64.getBytes(StandardCharsets.UTF_8));
    }

    private int count(String haystack, String needle) {
        int count = 0;
        int index = 0;
        while ((index = haystack.indexOf(needle, index)) >= 0) {
            count++;
            index += needle.length();
        }
        return count;
    }

    private String readZipEntry(Path docx, String entryName) throws Exception {
        try (ZipInputStream zip = new ZipInputStream(Files.newInputStream(docx))) {
            ZipEntry entry;
            while ((entry = zip.getNextEntry()) != null) {
                if (entryName.equals(entry.getName())) {
                    return new String(zip.readAllBytes(), StandardCharsets.UTF_8);
                }
            }
        }
        throw new IllegalStateException("Missing entry: " + entryName);
    }
}
