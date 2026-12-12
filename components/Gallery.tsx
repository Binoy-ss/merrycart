'use client';

import { useState } from 'react';

export default function Gallery({ images, name, fallback }: { images: string[]; name: string; fallback: string }) {
  const [idx, setIdx] = useState(0);
  if (images.length === 0) {
    return (
      <div className="flex aspect-square w-full items-center justify-center rounded-3xl bg-gradient-to-br from-cream-100 to-wine-50 text-8xl" aria-hidden>
        {fallback}
      </div>
    );
  }
  return (
    <div>
      <div className="aspect-square overflow-hidden rounded-3xl bg-cream-100 ring-1 ring-stone-200/70">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={images[idx]} alt={name} className="h-full w-full object-cover" />
      </div>
      {images.length > 1 && (
        <div className="mt-3 flex gap-2 overflow-x-auto pb-1" role="tablist" aria-label="Product photos">
          {images.map((src, i) => (
            <button
              key={src + i}
              role="tab"
              aria-selected={i === idx}
              aria-label={`Show photo ${i + 1}`}
              onClick={() => setIdx(i)}
              className={`h-16 w-16 shrink-0 overflow-hidden rounded-xl ring-2 ${i === idx ? 'ring-wine-700' : 'ring-transparent'}`}
            >
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={src} alt="" loading="lazy" className="h-full w-full object-cover" />
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
