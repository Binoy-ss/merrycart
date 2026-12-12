'use client';

import { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import DirectSignup from '@/components/DirectSignup';

export default function FirstVisitGate({ loggedIn }: { loggedIn: boolean }) {
  const [mounted, setMounted] = useState(false);

  useEffect(() => setMounted(true), []);

  if (loggedIn || !mounted) return null;

  return createPortal(
    <div className="fixed inset-0 z-[10000] flex h-dvh items-center justify-center overflow-y-auto bg-wine-950/95 p-3 sm:p-6" role="dialog" aria-modal="true" aria-label="Sign up">
      <div className="w-full max-w-md">
        <DirectSignup />
      </div>
    </div>,
    document.body,
  );
}
