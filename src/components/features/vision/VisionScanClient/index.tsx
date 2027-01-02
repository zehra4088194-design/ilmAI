'use client';

import { useEffect, useRef, useState } from 'react';
import { useRouter } from 'next/navigation';
import { Camera, Check, FileImage, ListChecks, Loader2, ScanLine, Sparkles, Trash2, X } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { AiAnswerRenderer } from '@/components/features/ai/AiAnswerRenderer';
import { toast } from 'sonner';
import { scanFailureMessage } from './scan-feedback';

const SCAN_TYPES = [
  { value: 'textbook_page', label: 'Textbook page' },
  { value: 'handwritten', label: 'Handwritten' },
  { value: 'diagram', label: 'Diagram' },
  { value: 'math', label: 'Math' },
  { value: 'chemistry', label: 'Chemistry (printed)' },
  { value: 'biology', label: 'Biology (printed)' },
];

const MAX_FILES = 30;
const MAX_IMAGE_BYTES = 4 * 1024 * 1024;

type ScanItem = {
  key: string;
  file: File;
  preview: string;
  status: 'queued' | 'scanning' | 'done' | 'failed';
  scanId?: string;
  noText?: boolean;
  error?: string;
};

// Each page is its own /api/vision/scan request — that is the whole point of the queue — but two
// at a time keeps a 30-page upload from tripping the gateway's rate limit or exhausting the
// browser's connections to our own origin.
async function scanEach<T>(items: T[], run: (item: T) => Promise<void>) {
  const queue = items.slice();
  await Promise.all(
    Array.from({ length: Math.min(2, queue.length) }, async () => {
      let next = queue.shift();
      while (next !== undefined) {
        await run(next);
        next = queue.shift();
      }
    })
  );
}

export function VisionScanClient() {
  const router = useRouter();
  const [items, setItems] = useState<ScanItem[]>([]);
  const [scanType, setScanType] = useState('textbook_page');
  const [language, setLanguage] = useState('en');
  const [scanning, setScanning] = useState(false);
  const [cloudConsent,setCloudConsent]=useState(false);
  const visual=['handwritten','diagram','math'].includes(scanType);
  const [result, setResult] = useState<{
    ocr_text: string;
    ai_explanation: string;
    explanation_status?: 'complete'|'unavailable'|'not_requested';
    remaining_credits?: number;
    credit_cost?: number;
    history_available?: boolean;
    pageKey:string;
    pageName:string;
    scanType:string;
  } | null>(null);
  const [buildingTest, setBuildingTest] = useState(false);
  // How many of each question type to ask for — matches /api/vision/test-generate's own
  // defaults/caps (8/4/2, max 30/15/8) so the numbers here stay meaningful even before the user
  // touches them.
  const [mcqCount, setMcqCount] = useState(8);
  const [shortCount, setShortCount] = useState(4);
  const [longCount, setLongCount] = useState(2);

  // Object URLs outlive the component unless revoked, and a phone camera photo is a few MB each.
  const itemsRef = useRef<ScanItem[]>(items);
  itemsRef.current = items;
  useEffect(() => () => itemsRef.current.forEach((item) => URL.revokeObjectURL(item.preview)), []);

  const patch = (key: string, changes: Partial<ScanItem>) =>
    setItems((prev) => prev.map((item) => (item.key === key ? { ...item, ...changes } : item)));

  const addFiles = (files: FileList | null) => {
    if (!files?.length) return;
    const accepted: ScanItem[] = [];
    for (const file of Array.from(files)) {
      if (!file.type.startsWith('image/')) {
        toast.error(`${file.name} is not an image.`);
        continue;
      }
      if (file.size > MAX_IMAGE_BYTES) {
        toast.error(`${file.name} is larger than 4MB.`);
        continue;
      }
      accepted.push({
        key: `${file.name}-${file.size}-${accepted.length}-${Date.now()}`,
        file,
        preview: URL.createObjectURL(file),
        status: 'queued',
      });
    }
    if (!accepted.length) return;
    setCloudConsent(false);
    setItems((prev) => {
      const merged = [...prev, ...accepted];
      if (merged.length > MAX_FILES) toast.error(`Only the first ${MAX_FILES} pages can be scanned at once.`);
      const dropped = merged.slice(MAX_FILES);
      dropped.forEach((item) => URL.revokeObjectURL(item.preview));
      return merged.slice(0, MAX_FILES);
    });
  };

  const removeItem = (key: string) => {
    setResult(prev=>prev?.pageKey===key?null:prev);
    setItems((prev) => {
      const target = prev.find((item) => item.key === key);
      if (target) URL.revokeObjectURL(target.preview);
      return prev.filter((item) => item.key !== key);
    });
  };

  const clearAll = () => {
    items.forEach((item) => URL.revokeObjectURL(item.preview));
    setItems([]);
    setCloudConsent(false);
    setResult(null);
  };

  const pending = items.filter((item) => item.status === 'queued' || item.status === 'failed');
  const scanned = items.filter((item) => item.status === 'done' && item.scanId && !item.noText);

  const scanAll = async () => {
    if (!pending.length || (visual&&!cloudConsent)) return;
    setScanning(true);
    setResult(null);
    const failures: string[] = [];
    await scanEach(pending, async (item) => {
      patch(item.key, { status: 'scanning', error: undefined });
      try {
        const form = new FormData();
        form.append('file', item.file);
        form.append('scan_type', scanType);
        form.append('language', language);
        if(visual&&cloudConsent)form.append('cloud_ocr_consent','true');
        const res = await fetch('/api/vision/scan', { method: 'POST', body: form });
        const json = await res.json();
        if (!res.ok||json.status!=='success'||!String(json.data?.ocr_text||'').trim()) {
          const message=scanFailureMessage(res.ok && json.status==='success' ? 422 : res.status,json.code);
          failures.push(message);
          patch(item.key, { status: 'failed', error: message });
          return;
        }
        // A scan can succeed and still yield nothing readable; the row exists, it just contributes
        // no text to the test.
        patch(item.key, { status: 'done', scanId: json.data?.id, noText: !String(json.data?.ocr_text || '').trim() });
        setResult({...json.data,pageKey:item.key,pageName:item.file.name,scanType});
      } catch {
        const message=scanFailureMessage(0,undefined);
        failures.push(message);
        patch(item.key, { status: 'failed', error: message });
      }
    });
    setScanning(false);
    if (failures.length === 1) toast.error(failures[0]!);
    else if (failures.length > 1) toast.error(`${failures.length} pages could not be scanned. See each page for the reason.`);
  };

  // Only here — not at upload time — are the pages gathered together: the request carries the ids of
  // the scans already stored by their own calls, and the route reads their text back.
  const buildTest = async () => {
    const scanIds = scanned.reduce<string[]>((ids, item) => (item.scanId ? [...ids, item.scanId] : ids), []);
    if (!scanIds.length) return;
    if (mcqCount + shortCount + longCount === 0) {
      toast.error('Pick at least one question to generate.');
      return;
    }
    setBuildingTest(true);
    try {
      const res = await fetch('/api/vision/test-generate', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          scanIds,
          title: scanIds.length > 1 ? `Scanned Pages Test (${scanIds.length} pages)` : 'Scanned Page Test',
          mcqCount,
          shortCount,
          longCount,
        }),
      });
      const json = await res.json();
      if (json.status === 'error') {
        toast.error(json.error);
        return;
      }
      if (json.data?.skippedPages) {
        toast.error(`${json.data.skippedPages} scanned page(s) were beyond what one test can hold.`);
      }
      window.sessionStorage.setItem(
        'ilm-ai-resource-test',
        JSON.stringify({ paper: json.data.paper, resourceTitle: json.data.paper.title })
      );
      toast.success('Test ready — opening it now.');
      router.push('/full-test');
    } catch {
      toast.error('The test could not be generated.');
    } finally {
      setBuildingTest(false);
    }
  };

  return (
    <div className="mx-auto max-w-6xl space-y-6">
      <div>
        <Badge variant="secondary" className="mb-3">
          AI Vision
        </Badge>
        <h1 className="text-2xl font-bold">Scan & Solve</h1>
        <p className="text-muted-foreground">
          Scan any number of textbook pages, handwritten answers, formulas, or diagrams and get a step-by-step
          explanation for each.
        </p>
      </div>

      <div className="grid gap-5 lg:grid-cols-[420px_1fr]">
        <Card>
          <CardContent className="space-y-4 p-5">
            <label className="bg-muted/20 hover:bg-muted/30 flex min-h-72 cursor-pointer flex-col items-center justify-center rounded-xl border border-dashed p-5 text-center">
              <input
                type="file"
                accept="image/*"
                multiple
                className="hidden"
                onChange={(event) => {
                  addFiles(event.target.files);
                  event.target.value = '';
                }}
              />
              {items.length ? (
                <>
                  <p className="mb-2 font-semibold">
                    {items.length} page{items.length > 1 ? 's' : ''} selected
                  </p>
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src={items[items.length - 1].preview}
                    alt="Latest scan preview"
                    className="max-h-44 rounded-lg object-contain"
                  />
                  <p className="text-muted-foreground mt-2 text-xs">Pick more images to add them to this batch.</p>
                </>
              ) : (
                <>
                  <Camera className="mb-3 h-10 w-10 text-violet-400" />
                  <p className="font-semibold">Take or upload one page — or as many as you need</p>
                  <p className="text-muted-foreground mt-1 text-sm">
                    Select several photos at once on mobile or desktop.
                  </p>
                  <p className="text-muted-foreground mt-1 text-xs">Maximum 30 pages, 4MB each.</p>
                </>
              )}
            </label>

            {!!items.length && (
              <ul className="divide-border max-h-56 space-y-1 overflow-y-auto border-y py-1">
                {items.map((item, index) => (
                  <li key={item.key} className="flex flex-wrap items-center gap-2 py-1 text-sm">
                    <span className="text-muted-foreground w-5 shrink-0 text-right text-xs">{index + 1}</span>
                    <span className="truncate">{item.file.name}</span>
                    {item.status === 'queued' && (
                      <span className="text-muted-foreground ml-auto shrink-0 text-xs">queued</span>
                    )}
                    {item.status === 'scanning' && (
                      <Loader2 className="ml-auto h-4 w-4 shrink-0 animate-spin text-violet-400" />
                    )}
                    {item.status === 'done' &&
                      (item.noText ? (
                        <span className="text-muted-foreground ml-auto shrink-0 text-xs">no text found</span>
                      ) : (
                        <Check className="ml-auto h-4 w-4 shrink-0 text-emerald-500" />
                      ))}
                    {item.status === 'failed' && (
                      <span className="ml-auto shrink-0 text-xs text-red-500" title={item.error}>
                        failed
                      </span>
                    )}
                    <button
                      type="button"
                      disabled={scanning}
                      onClick={() => removeItem(item.key)}
                      aria-label={`Remove ${item.file.name}`}
                      className="text-muted-foreground hover:text-foreground shrink-0"
                    >
                      <X className="h-4 w-4" />
                    </button>
                    {item.status === 'failed' && item.error && <p role="status" className="w-full pl-7 text-xs text-red-500 break-words">{item.error}</p>}
                  </li>
                ))}
              </ul>
            )}

            <div className="grid gap-3 sm:grid-cols-2">
              <div>
                <label className="text-muted-foreground mb-1 block text-xs font-bold uppercase">Scan type</label>
                <select
                  value={scanType}
                  disabled={scanning}
                  onChange={(event) => {setScanType(event.target.value);setCloudConsent(false);setResult(null);}}
                  className="bg-background h-10 w-full rounded-lg border px-3 text-sm"
                >
                  {SCAN_TYPES.map((item) => (
                    <option key={item.value} value={item.value}>
                      {item.label}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="text-muted-foreground mb-1 block text-xs font-bold uppercase">Language</label>
                <select
                  value={language}
                  disabled={scanning}
                  onChange={(event) => {setLanguage(event.target.value);setCloudConsent(false);setResult(null);}}
                  className="bg-background h-10 w-full rounded-lg border px-3 text-sm"
                >
                  <option value="en">English</option>
                  <option value="ur">Urdu</option>
                  <option value="hi">Hindi</option>
                </select>
              </div>
            </div>

            {visual&&<label className="flex items-start gap-2 text-xs text-muted-foreground"><input type="checkbox" checked={cloudConsent} onChange={e=>setCloudConsent(e.target.checked)} disabled={scanning}/>I agree to send the selected educational image to Gemini for OCR and explanation. Google may use free-tier requests and responses to improve its products. Do not upload identity documents, names, personal numbers, contact details or sensitive information. Credits are temporarily reserved; only verified actual usage is charged.</label>}
            <Button
              variant="gradient"
              className="w-full"
              onClick={scanAll}
              disabled={!pending.length || scanning || buildingTest || (visual&&!cloudConsent)}
            >
              {scanning ? <Loader2 className="h-4 w-4 animate-spin" /> : <ScanLine className="h-4 w-4" />}
              {scanning
                ? `Scanning ${scanned.length}/${items.length}`
                : `Scan${pending.length > 1 ? ` all ${pending.length} pages` : ' page'}`}
            </Button>
            {!!items.length && (
              <Button variant="ghost" className="w-full" onClick={clearAll} disabled={scanning || buildingTest}>
                <Trash2 className="h-4 w-4" />
                Clear pages
              </Button>
            )}
          </CardContent>
        </Card>

        <div className="space-y-4">
          {!result && (
            <Card className="min-h-72">
              <CardContent className="flex min-h-72 flex-col items-center justify-center p-8 text-center">
                <FileImage className="text-muted-foreground/50 mb-3 h-10 w-10" />
                <p className="font-semibold">Your result will appear here</p>
                <p className="text-muted-foreground mt-1 text-sm">
                  Each page is scanned on its own. Printed extraction uses configured per-page credits; AI explanations use verified token credits. Visual scans require verified Gemini access and a separately configured token tariff.
                </p>
              </CardContent>
            </Card>
          )}
          {result && (
            <>
              <Card>
                <CardContent className="p-5">
                  <div className="mb-2 flex items-center gap-2 text-sm font-semibold">
                    <Sparkles className="h-4 w-4 text-violet-400" /> Extracted Text
                  </div>
                  <p className="text-muted-foreground text-xs mb-2 break-all">Result for {result.pageName} · {SCAN_TYPES.find(t=>t.value===result.scanType)?.label}</p>
                  {['handwritten','diagram','math'].includes(result.scanType)&&<p className="text-muted-foreground text-xs mb-2">Check extracted equations, words and labels against your photo before using the explanation or test.</p>}
                  {result.history_available===false&&<p role="status" className="text-xs mb-2">Result is ready but could not be saved to scan history. Copy the text now.</p>}
                  <p className="text-muted-foreground text-sm leading-6 whitespace-pre-wrap">
                    {result.ocr_text || 'Text could not be extracted clearly.'}
                  </p>
                  {typeof result.credit_cost==='number'&&(
                    <p className="text-muted-foreground mt-2 text-xs">
                      {result.credit_cost} credits used. {typeof result.remaining_credits==='number'&&result.remaining_credits>=0?`${result.remaining_credits} credits remaining.`:''}
                    </p>
                  )}
                </CardContent>
              </Card>
              {result.explanation_status === 'unavailable' ? <p role="status" className="rounded-lg border p-3 text-sm text-muted-foreground">Text extracted successfully. The AI explanation service is temporarily unavailable; you can still use the text to prepare a test.</p> : result.ai_explanation ? <AiAnswerRenderer content={result.ai_explanation} label="AI Vision Explanation" /> : null}
            </>
          )}

          {!!scanned.length && (
            <Card className="border-emerald-500/40 bg-emerald-500/5">
              <CardContent className="space-y-3 p-5">
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2 text-sm font-semibold">
                    <ListChecks className="h-4 w-4 text-emerald-500" />
                    {scanned.length} page{scanned.length > 1 ? 's' : ''} ready for a test
                  </div>
                </div>
                <p className="text-muted-foreground text-xs">
                  Add more pages above and scan them, or pick how many of each question type you want and the test will
                  be built from every scanned page at once.
                </p>
                <div className="grid grid-cols-3 gap-2">
                  {(
                    [
                      { label: 'MCQs', value: mcqCount, setValue: setMcqCount, max: 30 },
                      { label: 'Short Qs', value: shortCount, setValue: setShortCount, max: 15 },
                      { label: 'Long Qs', value: longCount, setValue: setLongCount, max: 8 },
                    ] as const
                  ).map(({ label, value, setValue, max }) => (
                    <label key={label} className="space-y-1">
                      <span className="text-muted-foreground block text-center text-[11px] font-semibold uppercase">
                        {label}
                      </span>
                      <input
                        type="number"
                        min={0}
                        max={max}
                        value={value}
                        onChange={(event) =>
                          setValue(Math.min(max, Math.max(0, Math.floor(Number(event.target.value) || 0))))
                        }
                        className="bg-background h-9 w-full rounded-lg border px-2 text-center text-sm"
                      />
                    </label>
                  ))}
                </div>
                <Button variant="gradient" className="w-full" onClick={buildTest} disabled={buildingTest || scanning}>
                  {buildingTest ? <Loader2 className="h-4 w-4 animate-spin" /> : <Sparkles className="h-4 w-4" />}
                  Generate test from {scanned.length > 1 ? `${scanned.length} scans` : 'scan'}
                </Button>
              </CardContent>
            </Card>
          )}
        </div>
      </div>
    </div>
  );
}
