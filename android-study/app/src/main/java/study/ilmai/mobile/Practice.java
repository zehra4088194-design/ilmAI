package study.ilmai.mobile;

import android.widget.*;
import android.view.*;
import android.graphics.*;
import android.graphics.pdf.PdfDocument;
import android.text.*;
import android.content.Intent;
import android.net.Uri;
import org.json.*;
import java.io.*;
import java.util.*;
import static study.ilmai.mobile.StudyApi.*;
import static study.ilmai.mobile.MainActivity.*;

final class Practice {
    final MainActivity a;
    final StudyApi api;
    final String[] kinds={"mcq","short","long","numerical"};
    final String[] labels={"Multiple choice","Short questions","Long questions","Numericals"};
    final String[] keys={"mcqs","shortQuestions","longQuestions","numericalQuestions"};
    Practice(MainActivity host){a=host;api=a.api;}
    void books(boolean teacher){
        a.page(teacher?"Test Paper Studio":"Smart Syllabus",teacher?"Choose a book for the paper":"Use approved, enabled questions only");
        if(teacher)a.link("Previous papers",()->a.push(this::past));
        else a.pair("Reading material",()->a.push(()->a.vault.subjects()),"My results",()->a.push(this::results));
        EditText filter=a.field("Filter by subject, board or class","",1);
        LinearLayout list=a.col();a.put(list);
        a.task(()->api.get("syllabus?chaptersOnly=1"),j->{
            JSONArray books=array(j,"books");
            Runnable refresh=()->{
                list.removeAllViews();
                String needle=val(filter).toLowerCase(Locale.ROOT);
                for(int i=0;i<books.length();i++){
                    JSONObject b=row(books,i);String title=str(b,"subject_name",b.optString("title"));
                    String meta=b.optString("grade_level").replace('_',' ')+"  ·  "+b.optString("board");
                    if(!(title+" "+meta).toLowerCase(Locale.ROOT).contains(needle))continue;
                    TextView v=a.button(title+"\n"+meta,()->a.push(()->chapters(b,teacher)),false);v.setGravity(Gravity.START);a.add(list,v,9);
                }
                if(list.getChildCount()==0)a.add(list,a.text("No available books match.",15,a.muted,false),8);
            };
            filter.addTextChangedListener(new TextWatcher(){
                public void onTextChanged(CharSequence s,int st,int be,int c){refresh.run();}
                public void beforeTextChanged(CharSequence s,int st,int c,int af){}
                public void afterTextChanged(Editable e){}
            });refresh.run();
        });
    }
    void chapters(JSONObject b,boolean teacher){
        a.page(str(b,"subject_name","Chapters"),"Select chapters or open an enabled branch");
        String book=b.optString("id");
        a.task(()->api.get("syllabus?bookId="+enc(book)),r->{
            JSONArray nodes=array(r,"nodes");JSONObject available=r.optJSONObject("availability");Set<String> selected=new LinkedHashSet<>();
            a.btn(teacher?"Build from selected chapters":"Test selected chapters",()->{
                if(selected.isEmpty()){a.toast("Choose at least one chapter.");return;}
                JSONArray ids=new JSONArray(selected);
                a.push(()->form(b,ids,null,teacher,available));
            });
            for(int i=0;i<nodes.length();i++){
                JSONObject n=row(nodes,i);
                if(!n.isNull("parent_id")||!n.optBoolean("effective_enabled"))continue;
                String id=n.optString("id");JSONObject totals=available==null?null:available.optJSONObject(id);
                if(totals==null)continue;
                CheckBox c=new CheckBox(a);c.setText(n.optString("number")+"  "+n.optString("title"));c.setMinHeight(a.dp(48));c.setTextColor(a.ink);c.setTextSize(16);
                c.setOnCheckedChangeListener((v,yes)->{if(yes)selected.add(id);else selected.remove(id);});a.add(a.body,c,3);
                StringBuilder caption=new StringBuilder();
                for(String k:kinds)if(totals.optInt(k)>0)caption.append(totals.optInt(k)).append(' ').append(k).append("   ");
                if(teacher)a.note(caption.toString());
                else a.card("Topics and exercises",caption.toString(),()->a.push(()->branch(b,n,nodes)));
            }
            if(available==null||available.length()==0)a.note("No approved questions for this book yet.");
        });
    }
    void branch(JSONObject b,JSONObject parent,JSONArray nodes){
        a.page(str(parent,"title","Topic"),"Practice chapters, topics, exercises or parts");
        a.btn("Practice this selection",()->a.push(()->form(b,null,parent,false,null)));
        for(int i=0;i<nodes.length();i++){
            JSONObject n=row(nodes,i);
            if(n.optBoolean("effective_enabled")&&parent.optString("id").equals(n.optString("parent_id")))
                a.card(str(n,"number","")+"  "+n.optString("title"),"Open selection",()->a.push(()->branch(b,n,nodes)));
        }
    }
    void form(JSONObject b,JSONArray chapters,JSONObject n,boolean teacher,JSONObject availability){
        a.page(teacher?"Paper settings":"Practice settings",n==null?chapters.length()+" chapter(s)":n.optString("title"));
        EditText title=teacher?a.field("Title","Subject test",1):null;
        EditText institution=teacher?a.field("Institution (optional)","",1):null;
        EditText duration=teacher?a.number("Time in minutes",45):null;
        EditText[] counts=new EditText[4];int[] limits={50,30,20,20};
        boolean defaultChosen=false;
        for(int i=0;i<4;i++){
            int total=0;
            if(availability!=null)for(int k=0;k<chapters.length();k++){
                JSONObject c=availability.optJSONObject(chapters.optString(k));if(c!=null)total+=c.optInt(kinds[i]);
            }
            int chosen=availability==null?(i==0?1:0):!defaultChosen?Math.min(5,total):0;
            defaultChosen|=chosen>0;
            if(availability!=null)limits[i]=Math.min(limits[i],total);
            counts[i]=a.number(labels[i]+"   ·   up to "+limits[i],chosen);
        }
        if(teacher)a.note("Free teachers can opt in to two rewarded ads when available. Paid teachers skip this step. You can edit the generated paper before printing.");
        a.btn(teacher?"Create editable paper":"Begin test",()->{
            int[] nums=new int[4];int sum=0;
            for(int i=0;i<4;i++){nums[i]=Rules.count(val(counts[i]),limits[i]);sum+=nums[i];}
            if(sum==0){a.toast("Request at least one question.");return;}
            if(teacher){
                int minutes=Rules.count(val(duration),240);if(minutes==0){a.toast("Enter the duration.");return;}
                JSONObject body=obj("title",val(title),"institutionName",val(institution),"timeAllowed",minutes,
                    "subjectId",b.optString("subject_id"),"board",b.optString("board"),"gradeLevel",b.optString("grade_level"),
                    "syllabusBookId",b.optString("id"),"syllabusChapterIds",chapters,
                    "mcqCount",nums[0],"shortCount",nums[1],"longCount",nums[2],"numericalCount",nums[3]);
                a.services.paper(body,p->a.push(()->editor(p)));return;
            }
            JSONObject payload=obj("bookId",b.optString("id"),"chapterIds",chapters,"nodeId",n==null?null:n.optString("id"),
                "counts",obj("mcq",nums[0],"short",nums[1],"long",nums[2],"numerical",nums[3]));
            a.task(()->api.post("syllabus",payload),r->{
                a.save("pending",r.getString("attemptId"));a.replace(()->attempt(r));});
        });
    }
    void resume(String id){a.task(()->api.get("syllabus?attemptId="+enc(id)),r->a.push(()->attempt(r)));}
    void attempt(JSONObject data){
        JSONArray questions=array(data,"questions");String id=data.optString("attemptId");
        a.page("Practice",questions.length()+" questions   ·   Saved when you submit");
        Map<String,View> answers=new LinkedHashMap<>();
        for(int i=0;i<questions.length();i++){
            JSONObject q=row(questions,i);String qid=q.optString("id");String text=q.optString("question_text");
            a.section((i+1)+". "+text);
            a.note(q.optString("question_type")+"    ·    "+q.optInt("marks",1)+" marks");
            if("mcq".equals(q.optString("question_type"))){
                RadioGroup group=new RadioGroup(a);JSONArray choices=array(q,"options");
                for(int k=0;k<choices.length();k++){RadioButton b=new RadioButton(a);b.setId(View.generateViewId());b.setText(choices.optString(k));b.setTextColor(a.ink);b.setMinHeight(a.dp(46));group.addView(b);}
                a.put(group);answers.put(qid,group);
            }else answers.put(qid,a.field("Your answer","",3));
            a.link("Bookmark for revision",()->a.tools.bookmark(text));
        }
        a.btn("Submit for checking",()->{
            JSONObject selected=obj();
            try{for(Map.Entry<String,View> e:answers.entrySet()){
                View v=e.getValue();
                if(v instanceof RadioGroup){RadioGroup g=(RadioGroup)v;if(g.getCheckedRadioButtonId()!=-1)selected.put(e.getKey(),g.indexOfChild(g.findViewById(g.getCheckedRadioButtonId())));}
                else selected.put(e.getKey(),val((EditText)v));
            }}catch(JSONException e){a.error(e);return;}
            a.confirm("Submit this attempt?","Written answers can be compared to the model answer after submission.","Submit",()->
                a.task(()->api.post("syllabus",obj("action","submit","attemptId",id,"answers",selected)),r->{
                    JSONObject result=r.getJSONObject("result");a.save("pending","");
                    JSONObject record=obj("time",new Date().toString(),"score",result.optInt("score"),"total",result.optInt("total"),"count",questions.length());
                    JSONArray old=a.saved("results"),next=new JSONArray().put(record);for(int i=0;i<Math.min(old.length(),99);i++)next.put(old.opt(i));a.save("results",next.toString());
                    a.replace(()->review(result,questions,selected));
                }));
        });
    }
    void review(JSONObject result,JSONArray questions,JSONObject submitted){
        a.page("Review",result.optInt("total")>0?"MCQ score   "+result.optInt("score")+" / "+result.optInt("total"):"Written answers need review");
        JSONArray details=array(result,"details");
        for(int i=0;i<details.length();i++){
            JSONObject d=row(details,i),q=row(questions,i);String id=d.optString("id");
            if(!id.equals(q.optString("id")))continue;
            JSONArray choices=array(q,"options");boolean mcq=!d.isNull("correct");
            String mine=mcq?choices.optString(submitted.optInt(id,-1),"Unanswered"):str(submitted,id,"Unanswered");
            String ref=mcq?choices.optString(d.optInt("correctIndex",-1),""):str(d,"modelAnswer","Review with your teacher");
            a.card((i+1)+". "+q.optString("question_text"),(mcq?(d.optBoolean("correct")?"Correct":"Review this answer"):"Self-check")+"\nYour answer    "+mine+"\nReference    "+ref+"\n"+str(d,"explanation",""),null);
            if(mcq&&!d.optBoolean("correct"))a.link("Save to revision",()->a.tools.bookmark(q.optString("question_text")+"\n"+ref));
        }
        a.btn("Practice again",()->a.root("Study",()->books(false)));
    }
    void results(){
        a.page("Results","Recent attempts on this device");
        String pending=a.read("pending");if(pending!=null&&!pending.isEmpty())a.btn("Resume latest unfinished test",()->resume(pending));
        JSONArray records=a.saved("results");if(records.length()==0)a.note("Submit a test to see your scores.");
        for(int i=0;i<records.length();i++){
            JSONObject r=row(records,i);a.card(r.optInt("count")+" questions",r.optString("time")+"\n"+(r.optInt("total")>0?"Objective marks   "+r.optInt("score")+" / "+r.optInt("total"):"Written practice"),null);
        }
    }
    void past(){
        a.page("Paper history","Reopen an approved paper");
        a.task(()->api.get("papers"),j->{JSONArray rows=array(j,"data");if(rows.length()==0)a.note("No saved papers.");
            for(int i=0;i<rows.length();i++){
                JSONObject test=row(rows,i);a.card(test.optString("title"),test.optString("subjectName")+"   ·   "+test.optInt("totalMarks")+" marks",()->a.task(()->api.get("paper?id="+enc(test.optString("id"))),r->{JSONObject p=r.getJSONObject("data");a.push(()->editor(p));}));
            }
        });
    }

    static class Item {
        String type,q,key;
        String[] options;int marks;
        Item(String type,String q,String[] options,String key,int marks){
            this.type=type;this.q=q;this.options=options;this.key=key;this.marks=marks;
        }
    }
    void editor(JSONObject paper){
        ArrayList<Item> items=new ArrayList<>();
        for(int k=0;k<keys.length;k++){
            JSONArray section=array(paper,keys[k]);
            for(int i=0;i<section.length();i++){
                JSONObject q=row(section,i);JSONArray opts=array(q,"opts");
                String[] choices=new String[opts.length()];for(int j=0;j<choices.length;j++)choices[j]=opts.optString(j);
                items.add(new Item(labels[k],q.optString("q"),choices,k==0?opts.optString(q.optInt("correct",-1)):str(q,"modelAnswer",""),q.optInt("marks",1)));
            }
        }
        display(paper,items);
    }
    void display(JSONObject paper,ArrayList<Item> items){
        a.page("Paper editor","Edits apply to this export. The original stays in history.");
        EditText title=a.field("Paper title",str(paper,"title","Assessment"),1);
        int marks=0;for(Item x:items)marks+=x.marks;
        a.note(items.size()+" questions    ·    "+marks+" marks    ·    "+paper.optInt("timeAllowed")+" minutes");
        Runnable keep=()->{try{paper.put("title",val(title));}catch(JSONException e){a.error(e);}};
        for(int i=0;i<items.size();i++){
            final int index=i;Item x=items.get(i);
            a.card((i+1)+". "+x.q,x.type+"   ·   "+x.marks+" marks   ·   Edit",()->{
                keep.run();a.push(()->modify(x,items,index,paper));
            });
        }
        a.link("Add a question",()->{keep.run();a.push(()->modify(new Item("Custom","",new String[0],"",3),items,-1,paper));});
        if(!items.isEmpty())a.pair("Student PDF",()->{keep.run();export(paper,items,false);},"Answer key",()->{keep.run();a.confirm("Teacher copy","This PDF contains the answers. Keep it separate from student copies.","Save key",()->export(paper,items,true));});
    }
    void modify(Item x,ArrayList<Item> items,int index,JSONObject paper){
        a.page(index<0?"Add question":"Edit question","Use a separate line for each part.");
        EditText question=a.field("Question and parts",x.q,4),options=a.field("Options, one per line (optional)",String.join("\n",x.options),3);
        EditText answer=a.field("Teacher answer only",x.key,3),marks=a.number("Marks",x.marks);
        Runnable done=()->{a.stack.pop();a.replace(()->display(paper,items));};
        a.btn("Save question",()->{
            int n=Rules.count(val(marks),100);if(val(question).isEmpty()||n==0){a.toast("Add text and marks.");return;}
            String[] opts=val(options).isEmpty()?new String[0]:val(options).split("\n");
            if(opts.length==1||opts.length>8){a.toast("Use 2–8 options or leave them blank.");return;}
            x.marks=n;x.q=val(question);x.key=val(answer);x.options=opts;if(index<0)items.add(x);done.run();
        });
        if(index>=0)a.link("Remove question",()->a.confirm("Remove question?","The original saved paper will stay unchanged.","Remove",()->{items.remove(index);done.run();}));
    }
    void export(JSONObject paper,ArrayList<Item> items,boolean key){
        String name=key?"Teacher-key.pdf":"Student-paper.pdf";
        a.createFile("application/pdf",name,uri->{
            String id=paper.optString("testId");
            a.task(()->{
                if(id.isEmpty())throw new IOException("Reload the saved paper before exporting.");
                api.get("paper?id="+enc(id)); // Revalidate the approved original before either export.
                try(OutputStream out=a.getContentResolver().openOutputStream(uri,"wt")){
                    if(out==null)throw new IOException("Cannot open that document.");
                    print(out,paper,items,key);
                }return name;
            },v->a.toast("PDF saved"));
        });
    }
    static void print(OutputStream out,JSONObject paper,List<Item> items,boolean key)throws IOException{
        int marks=0;for(Item x:items)marks+=x.marks;
        StringBuilder body=new StringBuilder();
        if(!key)body.append("Name  ________________________        Roll no.  _______________\n\n");
        body.append(paper.optInt("timeAllowed")).append(" minutes       ·       ").append(marks).append(" marks\n\n");
        int i=1;for(Item x:items)body.append(i++).append(".   ").append(Rules.forPrint(x.q,x.options,x.key,key))
            .append("   [").append(x.marks).append("]\n\n");
        TextPaint p=new TextPaint(Paint.ANTI_ALIAS_FLAG);p.setColor(0xff192035);p.setTextSize(12);
        StaticLayout layout=StaticLayout.Builder.obtain(body,0,body.length(),p,505).setLineSpacing(3,1).setIncludePad(true).build();
        PdfDocument doc=new PdfDocument();try{
            int n=1,first=0;
            while(first<layout.getLineCount()){
                int last=first+1;
                while(last<layout.getLineCount()&&layout.getLineBottom(last)-layout.getLineTop(first)<=654)last++;
                PdfDocument.Page pg=doc.startPage(new PdfDocument.PageInfo.Builder(595,842,n).create());
                Canvas canvas=pg.getCanvas();TextPaint header=new TextPaint(p);
                header.setColor(0xff4033a0);header.setTypeface(Typeface.DEFAULT_BOLD);
                String label=key?"TEACHER KEY":"STUDENT COPY";
                canvas.drawText("ilmAI   /   "+label,45,42,header);
                header.setTextSize(18);canvas.drawText(TextUtils.ellipsize(paper.optString("title"),header,505,TextUtils.TruncateAt.END).toString(),45,70,header);
                header.setTextSize(11);canvas.drawText(TextUtils.ellipsize(str(paper,"institutionName","")+"   "+str(paper,"gradeLevel",""),header,505,TextUtils.TruncateAt.END).toString(),45,91,header);
                canvas.drawLine(45,101,550,101,header);canvas.save();
                canvas.clipRect(45,116,550,116+layout.getLineBottom(last-1)-layout.getLineTop(first));
                canvas.translate(45,116-layout.getLineTop(first));layout.draw(canvas);canvas.restore();
                canvas.drawText("ilmAI Study     •     "+label+"     /     "+n,45,804,header);
                doc.finishPage(pg);first=last;n++;
            }
            doc.writeTo(out);
        }finally{doc.close();}
    }
}

