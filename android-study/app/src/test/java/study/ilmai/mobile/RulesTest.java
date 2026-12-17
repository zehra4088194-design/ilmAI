package study.ilmai.mobile;
import org.junit.Test;
import static org.junit.Assert.*;
public class RulesTest {
    static final String ID="12345678-aaaa-4444-8bcd-aabbccddeeff";
    @Test public void freeOnly(){
        assertTrue(Rules.fresh(ID,ID,"FREE",true,1000,10999));
        for(String tier:new String[]{"PRO","ELITE","free",null,"", "unknown"})assertFalse(Rules.fresh(ID,ID,tier,true,1000,1001));
        assertFalse(Rules.fresh(ID,ID,"FREE",false,1000,1001));
    }
    @Test public void noStaleIdentity(){
        assertFalse(Rules.fresh(ID,ID,"FREE",true,1,10001));
        assertFalse(Rules.fresh(ID,null,"FREE",true,1,2));
        assertFalse(Rules.fresh(ID,ID,"FREE",true,10,1));
        assertFalse(Rules.fresh("bad","bad","FREE",true,1,2));
    }
    @Test public void safePrint(){
        String[] options={"blue","yellow"};
        String paper=Rules.forPrint("Colour?",options,"secret",false);
        assertFalse(paper.contains("secret"));assertTrue(paper.contains("B)  yellow"));
        assertTrue(Rules.forPrint("Colour?",options,"secret",true).contains("secret"));
    }
    @Test public void counts(){
        assertThrows(IllegalArgumentException.class,()->Rules.count("5.2",50));
        assertThrows(IllegalArgumentException.class,()->Rules.count("21",20));
        assertThrows(IllegalArgumentException.class,()->Rules.count("-1",20));
        assertEquals(20,Rules.count("20",20));
    }
    @Test public void gates(){
        assertFalse(Rules.supports("https","auth","/callback"));
        assertTrue(Rules.supports("study.ilmai.mobile","auth","/callback"));
        assertNotEquals(Rules.fileName(ID,"tutor"),Rules.fileName("other","tutor"));
    }
    @Test public void progress(){
        assertEquals(0,Rules.percent(0,0));assertEquals(75,Rules.percent(3,4));
        assertEquals(90,Rules.interval(60,true));assertEquals(0,Rules.interval(1,false));
    }
}
