'use client';

import { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import TermsContent from '@/components/TermsContent';

export default function TermsDialog({ onCancel, onAgree }: { onCancel: () => void; onAgree: () => void }) {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const [agreed, setAgreed] = useState(false);

  useEffect(() => {
    const dialog = dialogRef.current;
    dialog?.showModal();
    return () => dialog?.close();
  }, []);

  return createPortal(
    <dialog
      ref={dialogRef}
      aria-labelledby="terms-dialog-title"
      onCancel={(event) => {
        event.preventDefault();
        onCancel();
      }}
      onKeyDown={(event) => {
        if (event.key === 'Escape') event.stopPropagation();
      }}
      className="m-auto max-h-[90vh] w-[calc(100%-2rem)] max-w-2xl rounded-lg bg-white p-0 shadow-xl backdrop:bg-wine-950/60"
    >
      <div className="sticky top-0 z-10 flex items-center justify-between border-b border-stone-200 bg-white px-5 py-4">
        <h2 id="terms-dialog-title" className="text-lg font-extrabold text-wine-900">നിബന്ധനകളും വ്യവസ്ഥകളും (Terms &amp; Conditions)</h2>
        <button type="button" aria-label="Close terms" onClick={onCancel} className="ml-3 flex h-9 w-9 shrink-0 items-center justify-center rounded-full text-xl text-stone-500 hover:bg-stone-100">×</button>
      </div>
      <div className="p-5">
        <TermsContent />
        <label className="mt-6 flex items-start gap-3 text-sm font-semibold text-stone-800">
          <input type="checkbox" checked={agreed} onChange={(event) => setAgreed(event.target.checked)} className="mt-1 h-4 w-4 shrink-0" />
          <span>ഞാൻ നിബന്ധനകളും വ്യവസ്ഥകളും വായിക്കുകയും അംഗീകരിക്കുകയും ചെയ്യുന്നു. (I have read and agree to the Terms &amp; Conditions.)</span>
        </label>
        <div className="mt-5 flex flex-col gap-2 sm:flex-row">
          <button type="button" onClick={onCancel} className="btn btn-outline flex-1">Cancel</button>
          <button type="button" onClick={onAgree} disabled={!agreed} className="btn btn-primary flex-1">Agree &amp; continue</button>
        </div>
      </div>
    </dialog>,
    document.body,
  );
}
