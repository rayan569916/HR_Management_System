package com.captain.requestservice.service.agreement;

import org.apache.poi.xwpf.usermodel.XWPFDocument;
import org.apache.poi.xwpf.usermodel.XWPFParagraph;
import org.apache.poi.xwpf.usermodel.XWPFTable;
import org.apache.poi.xwpf.usermodel.XWPFTableCell;
import org.apache.poi.xwpf.usermodel.XWPFTableRow;
import org.springframework.stereotype.Service;
import org.springframework.web.multipart.MultipartFile;

import java.io.InputStream;
import java.util.HashSet;
import java.util.List;
import java.util.Set;
import java.util.regex.Matcher;
import java.util.regex.Pattern;

@Service
public class DocxParserService {

    private static final Pattern PLACEHOLDER_PATTERN = Pattern.compile("\\{\\{([^}]+)\\}\\}");

    public Set<String> extractPlaceholders(MultipartFile file) {
        Set<String> placeholders = new HashSet<>();
        try (InputStream is = file.getInputStream(); XWPFDocument document = new XWPFDocument(is)) {
            
            // Extract from paragraphs
            for (XWPFParagraph paragraph : document.getParagraphs()) {
                extractFromText(paragraph.getText(), placeholders);
            }
            
            // Extract from tables
            for (XWPFTable table : document.getTables()) {
                for (XWPFTableRow row : table.getRows()) {
                    for (XWPFTableCell cell : row.getTableCells()) {
                        for (XWPFParagraph paragraph : cell.getParagraphs()) {
                            extractFromText(paragraph.getText(), placeholders);
                        }
                    }
                }
            }
            
        } catch (Exception e) {
            throw new RuntimeException("Failed to parse DOCX file", e);
        }
        return placeholders;
    }

    private void extractFromText(String text, Set<String> placeholders) {
        if (text == null || text.isEmpty()) {
            return;
        }
        Matcher matcher = PLACEHOLDER_PATTERN.matcher(text);
        while (matcher.find()) {
            // Group 1 contains the placeholder name without braces
            placeholders.add(matcher.group(1).trim());
        }
    }
}
