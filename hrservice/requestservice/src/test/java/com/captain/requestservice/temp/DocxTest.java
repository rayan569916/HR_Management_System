package com.captain.requestservice.temp;

import org.docx4j.openpackaging.packages.WordprocessingMLPackage;
import org.docx4j.wml.P;
import org.docx4j.wml.R;
import org.docx4j.wml.Text;
import org.docx4j.XmlUtils;
import org.docx4j.wml.ContentAccessor;
import org.docx4j.wml.SdtElement;
import org.junit.jupiter.api.Test;
import java.io.File;
import java.nio.file.Paths;
import java.util.List;
import java.util.ArrayList;

public class DocxTest {

    @Test
    public void testDocxLoad() {
        try {
            File docxFile = new File("uploads/agreements/templates/f0bc2f2e-f33a-4952-b6c5-4b5b4161ae31_FREELANCE FORMAT.docx");
            System.out.println("Loading file: " + docxFile.getAbsolutePath());
            if (!docxFile.exists()) {
                System.out.println("FILE DOES NOT EXIST");
                return;
            }

            WordprocessingMLPackage wordPackage = WordprocessingMLPackage.load(docxFile);
            System.out.println("Loaded successfully.");

            System.out.println("Replacing text placeholders...");
            List<Object> paragraphs = wordPackage.getMainDocumentPart().getJAXBNodesViaXPath("//w:p", true);
            System.out.println("Found " + paragraphs.size() + " paragraphs.");
            for (Object paragraphObject : paragraphs) {
                Object unwrapped = XmlUtils.unwrap(paragraphObject);
                if (!(unwrapped instanceof P)) {
                    continue;
                }
                P paragraph = (P) unwrapped;
                List<Text> textNodes = new ArrayList<>();
                collectTextNodes(paragraph, textNodes);
                if (textNodes.isEmpty()) continue;
                
                StringBuilder sb = new StringBuilder();
                for (Text text : textNodes) {
                    sb.append(text.getValue() != null ? text.getValue() : "");
                }
                String original = sb.toString();
                if (original.contains("{{")) {
                    System.out.println("Found placeholder in text: " + original);
                    paragraph.getContent().clear();
                    org.docx4j.wml.ObjectFactory factory = new org.docx4j.wml.ObjectFactory();
                    R run = factory.createR();
                    Text newText = factory.createText();
                    newText.setValue(original.replace("{{", "").replace("}}", ""));
                    run.getContent().add(newText);
                    paragraph.getContent().add(run);
                }
            }

            System.out.println("Replacing image placeholders...");
            List<Object> contentControls = wordPackage.getMainDocumentPart().getJAXBNodesViaXPath("//w:sdt", false);
            System.out.println("Found " + contentControls.size() + " content controls.");
            for (Object cc : contentControls) {
                Object unwrapped = XmlUtils.unwrap(cc);
                if (unwrapped instanceof SdtElement) {
                    SdtElement sdt = (SdtElement) unwrapped;
                    String alias = "";
                    if (sdt.getSdtPr() != null && sdt.getSdtPr().getTag() != null) {
                        alias = sdt.getSdtPr().getTag().getVal();
                    }
                    System.out.println("Found SDT with Tag: " + alias);
                }
            }

            System.out.println("Done analyzing template.");

        } catch (Exception e) {
            System.out.println("ERROR OCCURRED:");
            e.printStackTrace();
        }
    }

    private void collectTextNodes(Object node, List<Text> textNodes) {
        Object unwrapped = XmlUtils.unwrap(node);
        if (unwrapped instanceof Text text) {
            textNodes.add((Text) unwrapped);
            return;
        }
        if (unwrapped instanceof ContentAccessor contentAccessor) {
            for (Object child : contentAccessor.getContent()) {
                collectTextNodes(child, textNodes);
            }
        }
    }
}
