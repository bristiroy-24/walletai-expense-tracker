import { useEffect, useRef, useState } from 'react';
import { FileText, ImageUp, Loader2, ReceiptText, RotateCcw, Sparkles } from 'lucide-react';
import { parseReceiptText, scanReceiptWithOCR } from '../services/aiService';
import { makeSampleBill } from '../utils/sampleBill';
import { inr } from '../utils/format';
import type { ReceiptScan } from '../types';

interface Props { onResult: (scan: ReceiptScan | null) => void }

/**
 * Bill OCR panel: upload / drop / paste an image → real OCR → categorised items.
 * The recognised text stays editable; edits are re-parsed instantly (no new OCR pass).
 */
export function BillScanner({ onResult }: Props) {
  const [preview, setPreview] = useState<string | null>(null);
  const [progress, setProgress] = useState<{ stage: string; pct: number } | null>(null);
  const [scan, setScan] = useState<ReceiptScan | null>(null);
  const [error, setError] = useState('');
  const [drag, setDrag] = useState(false);
  const fileRef = useRef<HTMLInputElement>(null);
  const cb = useRef(onResult);
  cb.current = onResult;

  useEffect(() => () => { if (preview) URL.revokeObjectURL(preview); }, [preview]);

  const run = async (file: Blob) => {
    if (!file.type.startsWith('image/')) return setError('Please choose an image of the bill (JPG, PNG or WebP).');
    setError(''); setScan(null); cb.current(null);
    setPreview(URL.createObjectURL(file));
    setProgress({ stage: 'Preparing image…', pct: 2 });
    const res = await scanReceiptWithOCR(file, (stage, pct) => setProgress({ stage, pct }));
    setProgress(null);
    if (!res.ok || !res.data) return setError(res.error ?? 'Scan failed');
    if (!res.data.items.length && !res.data.total) setError('No prices found on this bill. Check the text below or try a clearer photo.');
    setScan(res.data); cb.current(res.data);
  };

  // Paste a screenshot straight into the dialog
  useEffect(() => {
    const onPaste = (e: ClipboardEvent) => {
      const f = [...(e.clipboardData?.files ?? [])].find((x) => x.type.startsWith('image/'));
      if (f) run(f);
    };
    window.addEventListener('paste', onPaste);
    return () => window.removeEventListener('paste', onPaste);
  }, []);

  const editText = (text: string) => {
    if (!scan) return;
    const next = { ...scan, ...parseReceiptText(text) };
    setScan(next); cb.current(next);
  };

  const reset = () => { setScan(null); setPreview(null); setError(''); cb.current(null); };
  const busy = !!progress;

  return (
    <div className="rounded-xl border border-violet-500/30 bg-violet-500/5 p-3">
      <div className="mb-2 flex items-center justify-between">
        <span className="flex items-center gap-1.5 text-xs font-medium text-violet-700"><ReceiptText size={14} /> Scan a bill (OCR)</span>
        {(scan || preview) && !busy && (
          <button type="button" onClick={reset} className="flex items-center gap-1 text-[11px] text-slate-500 hover:text-violet-700"><RotateCcw size={12} />Scan another</button>
        )}
      </div>

      {!preview ? (
        <div
          onDragOver={(e) => { e.preventDefault(); setDrag(true); }}
          onDragLeave={() => setDrag(false)}
          onDrop={(e) => { e.preventDefault(); setDrag(false); const f = e.dataTransfer.files[0]; if (f) run(f); }}
          className={`flex flex-col items-center gap-2 rounded-xl border-2 border-dashed px-4 py-6 text-center transition ${drag ? 'border-violet-500 bg-violet-100/60' : 'border-violet-300 bg-white/60'}`}
        >
          <ImageUp size={28} className="text-violet-500" />
          <p className="text-sm font-medium text-slate-700">Drop a photo of your bill here</p>
          <p className="text-xs text-slate-500">or paste a screenshot (Ctrl/⌘ + V)</p>
          <div className="mt-1 flex flex-wrap justify-center gap-2">
            <button type="button" onClick={() => fileRef.current?.click()} className="btn bg-violet-600 text-white hover:bg-violet-500"><ImageUp size={16} />Upload bill</button>
            <button type="button" onClick={async () => run(await makeSampleBill())} className="btn border border-violet-300 bg-white text-violet-700 hover:bg-violet-50"><Sparkles size={16} />Try a sample bill</button>
          </div>
          <input ref={fileRef} type="file" accept="image/*" hidden onChange={(e) => { const f = e.target.files?.[0]; if (f) run(f); e.target.value = ''; }} />
        </div>
      ) : (
        <div className="flex gap-3">
          <img src={preview} alt="Scanned bill" className="h-36 w-28 shrink-0 rounded-lg border border-slate-200 bg-white object-cover object-top" />
          <div className="min-w-0 flex-1">
            {busy ? (
              <div className="pt-2">
                <div className="mb-1 flex items-center gap-1.5 text-xs text-slate-600"><Loader2 size={12} className="animate-spin" />{progress.stage}</div>
                <div className="h-1.5 overflow-hidden rounded-full bg-slate-200"><div className="h-full bg-gradient-to-r from-violet-500 via-fuchsia-500 to-orange-400 transition-all" style={{ width: `${progress.pct}%` }} /></div>
                <p className="mt-2 text-[11px] text-slate-500">First scan downloads the OCR engine (~3 MB); later scans are faster.</p>
              </div>
            ) : scan ? (
              <>
                <div className="text-sm font-semibold text-slate-800">{scan.merchant ?? 'Bill'}</div>
                <div className="mt-0.5 flex flex-wrap gap-x-3 text-xs text-slate-500">
                  {scan.total != null && <span>Total <b className="text-slate-700">{inr(scan.total)}</b></span>}
                  <span>{scan.items.length} item{scan.items.length === 1 ? '' : 's'}</span>
                  {scan.category && <span>Looks like: {scan.category}</span>}
                  <span>{scan.engine === 'tesseract' ? 'On-device OCR' : 'Gemini Vision'} · {scan.confidence}%</span>
                </div>
                <details className="mt-2">
                  <summary className="flex cursor-pointer items-center gap-1 text-[11px] text-violet-700"><FileText size={12} />Recognised text (edit to fix mistakes)</summary>
                  <textarea value={scan.text} onChange={(e) => editText(e.target.value)} rows={6} className="input mt-1 font-mono text-[11px]" aria-label="Recognised bill text" />
                </details>
              </>
            ) : null}
          </div>
        </div>
      )}
      {error && <p className="mt-2 text-xs text-rose-600">{error}</p>}
    </div>
  );
}
