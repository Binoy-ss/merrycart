'use client';

import { useRef, useState } from 'react';

type Props = { name: string; initial: string[]; max?: number; folder?: 'products' | 'branding'; label?: string; onBusyChange?: (busy: boolean) => void };

/** Resize + re-encode in the browser so uploads are small and fast on mobile data. */
async function compress(file: File, maxSide = 1400, quality = 0.82): Promise<Blob> {
  const url = URL.createObjectURL(file);
  try {
    const img = await new Promise<HTMLImageElement>((resolve, reject) => {
      const i = new Image();
      i.onload = () => resolve(i);
      i.onerror = () => reject(new Error('Could not read this image.'));
      i.src = url;
    });
    const scale = Math.min(1, maxSide / Math.max(img.width, img.height));
    const w = Math.round(img.width * scale);
    const h = Math.round(img.height * scale);
    const canvas = document.createElement('canvas');
    canvas.width = w;
    canvas.height = h;
    const ctx = canvas.getContext('2d')!;
    ctx.fillStyle = '#fff';
    ctx.fillRect(0, 0, w, h);
    ctx.drawImage(img, 0, 0, w, h);
    const blob = await new Promise<Blob | null>((res) => canvas.toBlob(res, 'image/jpeg', quality));
    if (!blob) throw new Error('Could not compress this image.');
    return blob;
  } finally {
    URL.revokeObjectURL(url);
  }
}

export default function ImageManager({ name, initial, max = 8, folder = 'products', label = 'Images', onBusyChange }: Props) {
  const [urls, setUrls] = useState<string[]>(initial);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const dragFrom = useRef<number | null>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  async function onFiles(files: FileList | null) {
    if (!files || files.length === 0) return;
    setError('');
    setBusy(true);
    onBusyChange?.(true);
    const room = max - urls.length;
    const added: string[] = [];
    try {
      for (const file of Array.from(files).slice(0, Math.max(room, 0))) {
        const blob = await compress(file);
        const fd = new FormData();
        fd.append('file', new File([blob], 'image.jpg', { type: 'image/jpeg' }));
        fd.append('folder', folder);
        const res = await fetch('/api/admin/upload', { method: 'POST', body: fd });
        const data = await res.json().catch(() => ({}));
        if (!res.ok) throw new Error(data.error || 'Upload failed.');
        added.push(data.url);
      }
      if (files.length > room) setError(`Only ${max} image${max === 1 ? '' : 's'} allowed.`);
      setUrls((u) => [...u, ...added]);
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Upload failed.');
      setUrls((u) => [...u, ...added]);
    } finally {
      setBusy(false);
      onBusyChange?.(false);
      if (inputRef.current) inputRef.current.value = '';
    }
  }

  function move(from: number, to: number) {
    if (from === to || from == null) return;
    setUrls((u) => {
      const next = [...u];
      const [item] = next.splice(from, 1);
      next.splice(to, 0, item);
      return next;
    });
  }

  return (
    <div>
      <p className="label">{label}</p>
      <input type="hidden" name={name} value={JSON.stringify(urls)} />
      <ul className="flex flex-wrap gap-3">
        {urls.map((u, i) => (
          <li
            key={u}
            draggable
            onDragStart={() => (dragFrom.current = i)}
            onDragOver={(e) => e.preventDefault()}
            onDrop={() => {
              if (dragFrom.current != null) move(dragFrom.current, i);
              dragFrom.current = null;
            }}
            className="group relative h-24 w-24 cursor-grab overflow-hidden rounded-xl ring-2 ring-stone-200 active:cursor-grabbing"
          >
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={u} alt="" className="h-full w-full object-cover" />
            {i === 0 && max > 1 && <span className="absolute left-1 top-1 rounded bg-gold-400 px-1.5 text-[10px] font-bold text-wine-950">MAIN</span>}
            <div className="absolute inset-x-0 bottom-0 flex justify-between bg-black/60 px-1 py-0.5 text-white opacity-100 sm:opacity-0 sm:transition sm:group-hover:opacity-100">
              <button type="button" aria-label="Move left" className="px-1 text-xs" disabled={i === 0} onClick={() => move(i, i - 1)}>◀</button>
              <button type="button" aria-label="Remove image" className="px-1 text-xs" onClick={() => setUrls((x) => x.filter((_, j) => j !== i))}>✕</button>
              <button type="button" aria-label="Move right" className="px-1 text-xs" disabled={i === urls.length - 1} onClick={() => move(i, i + 1)}>▶</button>
            </div>
          </li>
        ))}
        {urls.length < max && (
          <li>
            <label className="flex h-24 w-24 cursor-pointer flex-col items-center justify-center rounded-xl border-2 border-dashed border-stone-300 text-xs text-stone-500 hover:border-wine-500 hover:text-wine-700">
              <span className="text-2xl" aria-hidden>{busy ? '⏳' : '＋'}</span>
              {busy ? 'Uploading' : 'Add photo'}
              <input ref={inputRef} type="file" accept="image/jpeg,image/png,image/webp" multiple={max > 1} className="sr-only" disabled={busy} onChange={(e) => onFiles(e.target.files)} />
            </label>
          </li>
        )}
      </ul>
      {max > 1 && urls.length > 1 && <p className="mt-2 text-xs text-stone-500">Drag photos (or use the arrows) to reorder. The first photo is the main image.</p>}
      {error && <p role="alert" className="mt-2 text-sm text-red-600">{error}</p>}
    </div>
  );
}
