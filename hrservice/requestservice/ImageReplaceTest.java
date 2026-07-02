import org.docx4j.openpackaging.packages.WordprocessingMLPackage;
import org.docx4j.wml.*;
import org.docx4j.XmlUtils;
import org.docx4j.openpackaging.parts.Part;
import java.io.File;
import java.util.List;
public class ImageReplaceTest {
    public static void main(String[] args) throws Exception {
        WordprocessingMLPackage p = WordprocessingMLPackage.load(new File("uploads/agreements/templates/f0bc2f2e-f33a-4952-b6c5-4b5b4161ae31_FREELANCE FORMAT.docx"));
        List<Object> sdts = p.getMainDocumentPart().getJAXBNodesViaXPath("//w:sdt", false);
        for(Object o : sdts) {
            SdtElement sdt = (SdtElement) XmlUtils.unwrap(o);
            List<Object> blips = XmlUtils.getJAXBNodesViaXPath(sdt, ".//a:blip", false);
            System.out.println("Found " + blips.size() + " blips in SDT");
            for(Object b : blips) {
                System.out.println("Blip: " + b.getClass().getName());
                org.docx4j.dml.CTBlip blip = (org.docx4j.dml.CTBlip) XmlUtils.unwrap(b);
                System.out.println("Embed ID: " + blip.getEmbed());
            }
        }
    }
}

