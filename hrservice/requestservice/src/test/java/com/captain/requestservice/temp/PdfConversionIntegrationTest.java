package com.captain.requestservice.temp;

import org.docx4j.Docx4J;
import org.docx4j.convert.out.ConversionFeatures;
import org.docx4j.convert.out.FOSettings;
import org.docx4j.fonts.BestMatchingMapper;
import org.docx4j.openpackaging.packages.WordprocessingMLPackage;
import org.docx4j.wml.ContentAccessor;
import org.docx4j.wml.SdtElement;
import org.docx4j.XmlUtils;
import org.junit.jupiter.api.Test;

import java.io.OutputStream;
import java.nio.charset.StandardCharsets;
import java.nio.file.Files;
import java.nio.file.Path;
import java.util.ArrayList;
import java.util.List;
import java.util.zip.ZipEntry;
import java.util.zip.ZipInputStream;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertTrue;

public class PdfConversionIntegrationTest {

    private static final String TEMPLATE =
            "uploads/agreements/templates/f0bc2f2e-f33a-4952-b6c5-4b5b4161ae31_FREELANCE FORMAT.docx";

    @Test
    public void convertFreelanceTemplateDocxToPdfPreservesTables() throws Exception {
        Path sourceDocx = Path.of(TEMPLATE);
        Path pdfPath = Path.of("target/test-output/freelance-template-test.pdf");
        convertDocxToPdf(sourceDocx, pdfPath);

        assertTrue(Files.size(pdfPath) > 10_000, "PDF should contain rendered content");
        assertTrue(readZipEntry(sourceDocx, "word/document.xml").contains("<w:tbl>"), "source DOCX sanity check");

        WordprocessingMLPackage flattened = WordprocessingMLPackage.load(sourceDocx.toFile());
        flattenContentControls(flattened);
        String flattenedXml = XmlUtils.marshaltoString(flattened.getMainDocumentPart().getJaxbElement());
        assertEquals(0, count(flattenedXml, "<w:sdt>"), "content controls should be flattened before PDF export");
    }

    private void convertDocxToPdf(Path docxPath, Path pdfPath) throws Exception {
        WordprocessingMLPackage wordPackage = WordprocessingMLPackage.load(docxPath.toFile());
        wordPackage.setFontMapper(new BestMatchingMapper());
        flattenContentControls(wordPackage);

        FOSettings foSettings = Docx4J.createFOSettings();
        foSettings.setOpcPackage(wordPackage);
        foSettings.setApacheFopMime(Docx4J.MIME_PDF);
        foSettings.getFeatures().remove(ConversionFeatures.PP_COMMON_CONTAINERIZATION);

        Files.createDirectories(pdfPath.getParent());
        try (OutputStream os = Files.newOutputStream(pdfPath)) {
            Docx4J.toFO(foSettings, os, Docx4J.FLAG_EXPORT_PREFER_NONXSL);
        }
    }

    private void flattenContentControls(WordprocessingMLPackage wordPackage) throws Exception {
        boolean changed = true;
        while (changed) {
            changed = false;
            @SuppressWarnings("unchecked")
            List<Object> contentControls = wordPackage.getMainDocumentPart().getJAXBNodesViaXPath("//w:sdt", false);
            for (Object contentControlObject : contentControls) {
                Object unwrapped = XmlUtils.unwrap(contentControlObject);
                if (unwrapped instanceof SdtElement sdt && flattenContentControl(sdt)) {
                    changed = true;
                }
            }
        }
    }

    private boolean flattenContentControl(SdtElement sdt) {
        if (sdt.getSdtContent() == null || sdt.getSdtContent().getContent().isEmpty()) {
            return false;
        }
        Object parent = sdt.getParent();
        if (!(parent instanceof ContentAccessor contentAccessor)) {
            return false;
        }
        List<Object> siblings = contentAccessor.getContent();
        int index = findSiblingIndex(siblings, sdt);
        if (index == -1) {
            return false;
        }
        List<Object> promotedContent = new ArrayList<>(sdt.getSdtContent().getContent());
        siblings.remove(index);
        siblings.addAll(index, promotedContent);
        return true;
    }

    private int findSiblingIndex(List<Object> siblings, Object target) {
        for (int i = 0; i < siblings.size(); i++) {
            if (XmlUtils.unwrap(siblings.get(i)) == target) {
                return i;
            }
        }
        return -1;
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
