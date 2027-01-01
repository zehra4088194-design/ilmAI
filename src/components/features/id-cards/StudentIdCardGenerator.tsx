'use client';

import { useMemo, useState } from 'react';
import { PersonSearchInput } from '@/components/features/school-erp/PersonSearchInput';
import { useNameSearch } from '@/lib/hooks/useNameSearch';
import { StudentIdCard, type IdCardBranding, type IdCardStudent } from './StudentIdCard';

type SectionOption = { id: string; label: string };

// Pick a class/section (or search a student), tick who needs a card, print/save-as-PDF the
// selected batch — same flow as School Markaz's ID card generator, in Ilm AI's own card design.
export function StudentIdCardGenerator({
  students,
  sections,
  branding, institutionType, organizationId,
}: {
  students: IdCardStudent[];
  sections: SectionOption[];
  branding: IdCardBranding;
  institutionType: 'school'|'college';
  organizationId: string;
}) {
  const [sectionId, setSectionId] = useState('');
  const { query, setQuery, filtered } = useNameSearch(students, (s) => `${s.fullName} ${s.idNumber}`);
  const [selected, setSelected] = useState<Record<string, boolean>>({});
  const [qr,setQr] = useState<Record<string,string|null>>({});
  const [busy,setBusy] = useState(false);
  const [message,setMessage] = useState('');


  const visible = useMemo(
    () => (sectionId ? filtered.filter((s) => s.sectionId === sectionId) : filtered),
    [filtered, sectionId]
  );

  const selectedStudents = students.filter((s) => selected[s.enrollmentId]);

  const ready = selectedStudents.length>0 && selectedStudents.every(s=>Boolean(qr[s.enrollmentId]));
  async function prepare(action:'issue'|'rotate'|'revoke',ids:string[]){
    if (busy || !ids.length) return;
    if(action !== 'issue' && !window.confirm(action==='rotate'
      ?'Replace this QR? All previously printed copies of this card will stop resolving.'
      :'Revoke this QR? Previously printed copies will stop resolving.')) return;
    setBusy(true);setMessage('');
    // Prevent printing stale tokens if any attempt fails or is still in flight.
    setQr(old=>({...old,...Object.fromEntries(ids.map(id=>[id,null]))}));
    try {
      for(let i=0;i<ids.length;i+=50){
        const response=await fetch('/api/student-card',{method:'POST',headers:{'Content-Type':'application/json'},
          body:JSON.stringify({kind:institutionType,org:organizationId,action,enrollmentIds:ids.slice(i,i+50)})});
        const result=await response.json();
        if(!response.ok)throw new Error(result.error||'Card preparation unavailable.');
        const updates:Record<string,string|null>={};
        for(const card of result.cards||[]) if(ids.includes(card.enrollmentId)) updates[card.enrollmentId]=card.qrUrl||null;
        setQr(old=>({...old,...updates}));
      }
      setMessage(action==='revoke'?'QR revoked.':action==='rotate'?'Replacement QR ready.':'Selected QR cards prepared; revoked cards need an explicit rotation.');
    }catch(error){setMessage(error instanceof Error?error.message:'Card preparation failed.');}
    finally{setBusy(false);}
  }

  async function printCurrent(){
    if(!ready||busy)return;
    setBusy(true);setMessage('');
    try{
      const ids=selectedStudents.map(s=>s.enrollmentId);
      const latest:Record<string,string|null>={};
      for(let i=0;i<ids.length;i+=50){
        const res=await fetch('/api/student-card',{method:'POST',headers:{'Content-Type':'application/json'},
          body:JSON.stringify({kind:institutionType,org:organizationId,action:'issue',enrollmentIds:ids.slice(i,i+50)})});
        const data=await res.json();if(!res.ok)throw new Error(data.error||'Card verification unavailable.');
        for(const c of data.cards||[]) if(ids.includes(c.enrollmentId))latest[c.enrollmentId]=c.qrUrl||null;
      }
      if(ids.some(id=>latest[id]!==qr[id])){
        setQr(old=>({...old,...Object.fromEntries(ids.map(id=>[id,latest[id]||null]))}));
        setMessage('A card changed or was revoked. Review the updated cards before printing.');
        return;
      }
      // Flush busy state (print-only styling hides cards while verification is underway).
      setBusy(false);
      requestAnimationFrame(()=>window.print());
    }catch(error){
      setQr(old=>({...old,...Object.fromEntries(selectedStudents.map(s=>[s.enrollmentId,null]))}));
      setMessage(error instanceof Error?error.message:'Card verification unavailable.');
    }finally{setBusy(false);}
  }

  function toggleAll(checked: boolean) {
    setSelected((current) => {
      const next = { ...current };
      for (const student of visible) next[student.enrollmentId] = checked;
      return next;
    });
  }

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center gap-3 print:hidden">
        <select
          value={sectionId}
          disabled={busy}
          onChange={(event) => setSectionId(event.target.value)}
          className="border-input bg-background h-10 rounded-lg border px-3 text-sm"
        >
          <option value="">All classes / sections</option>
          {sections.map((section) => (
            <option key={section.id} value={section.id}>{section.label}</option>
          ))}
        </select>
        <PersonSearchInput
          value={query}
          onChange={setQuery}
          placeholder="Search student by name..."
          resultCount={query ? visible.length : undefined}
        />
        <label className="text-muted-foreground flex items-center gap-1.5 text-xs">
          <input
            type="checkbox"
            disabled={busy}
            checked={visible.length > 0 && visible.every((s) => selected[s.enrollmentId])}
            onChange={(event) => toggleAll(event.target.checked)}
            className="h-4 w-4"
          />
          Select all shown ({visible.length})
        </label>
        {selectedStudents.length>0 && <button type="button" disabled={busy} className="border-input rounded-lg border px-3 py-2 text-sm" onClick={()=>void prepare('issue',selectedStudents.map(s=>s.enrollmentId))}>{busy?'Preparing…':'Prepare QR cards'}</button>}
        {ready&&!busy && <button type="button" className="border-input rounded-lg border px-3 py-2 text-sm" onClick={()=>void printCurrent()}>Print or save PDF</button>}

      </div>

      <p role="status" className="text-sm print:hidden">{message}</p>
      {selectedStudents.length > 0 && (
        <div className={!ready||busy?'print:hidden':undefined}>
          <p className="text-muted-foreground mb-2 text-xs print:hidden">
            {selectedStudents.length} card{selectedStudents.length === 1 ? '' : 's'} selected. {ready?'Ready to print.':'Prepare an active locator for each card.'}
          </p>
          <div className="flex flex-wrap gap-3">
            {selectedStudents.map((student) => (
              <div key={student.enrollmentId} className="print:break-inside-avoid">
                <StudentIdCard student={{...student,qrUrl:qr[student.enrollmentId]}} branding={branding} />
                <div className="flex gap-3 print:hidden">
                  {qr[student.enrollmentId]&&<a href={qr[student.enrollmentId]!} target="_blank" rel="noreferrer" className="text-xs underline">View profile</a>}
                  <button type="button" disabled={busy} className="text-xs underline" onClick={()=>void prepare('rotate',[student.enrollmentId])}>Rotate QR</button>
                  <button type="button" disabled={busy} className="text-xs underline" onClick={()=>void prepare('revoke',[student.enrollmentId])}>Revoke QR</button>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      <div className="print:hidden">
        <p className="text-muted-foreground mb-2 text-xs">Tick the students who need a card:</p>
        <div className="border-border divide-border max-h-96 divide-y overflow-y-auto rounded-lg border">
          {visible.map((student) => (
            <label key={student.enrollmentId} className="flex items-center gap-3 px-3 py-2 text-sm">
              <input
                type="checkbox"
                disabled={busy}
                checked={!!selected[student.enrollmentId]}
                onChange={(event) => setSelected((current) => ({ ...current, [student.enrollmentId]: event.target.checked }))}
                className="h-4 w-4"
              />
              <span className="flex-1 truncate font-medium">{student.fullName}</span>
              <span className="text-muted-foreground text-xs">{student.idNumber}</span>
              <span className="text-muted-foreground text-xs">{student.classLabel}</span>
            </label>
          ))}
          {!visible.length && <p className="text-muted-foreground p-6 text-center text-sm">No students match.</p>}
        </div>
      </div>
    </div>
  );
}
