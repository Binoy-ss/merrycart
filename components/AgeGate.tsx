'use client';

import { useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';

export default function AgeGate({ legalAge }: { legalAge: number }) {
  const router = useRouter();
  const [dob, setDob] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setError('');
    if (!dob) return setError('Please enter your date of birth.');
    setBusy(true);
    const res = await fetch('/api/age-verify', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ dob }),
    });
    const data = await res.json().catch(() => ({}));
    setBusy(false);
    if (!res.ok) return setError(data.error || 'Could not verify your age.');
    router.refresh();
  }

  return (
    <div className="container-page flex min-h-[60vh] items-center justify-center py-12">
      <form onSubmit={submit} className="card w-full max-w-md p-8 text-center">
        <p className="text-5xl" aria-hidden>🍷</p>
        <h1 className="mt-3 text-2xl">Age verification</h1>
        <p className="mt-2 text-sm text-stone-600">
          Wine can only be viewed and ordered by customers aged <strong>{legalAge}+</strong>. Please enter your date of birth to continue.
        </p>
        <div className="mt-5 text-left">
          <label htmlFor="dob" className="label">Date of birth</label>
          <input id="dob" type="date" className="input" required max={new Date().toISOString().slice(0, 10)} value={dob} onChange={(e) => setDob(e.target.value)} />
        </div>
        {error && <p role="alert" className="mt-3 rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700">{error}</p>}
        <button className="btn btn-primary mt-5 w-full" disabled={busy}>{busy ? 'Checking…' : `I am ${legalAge} or older`}</button>
        <Link href="/" className="mt-3 inline-block text-sm text-stone-500 underline">No, take me back</Link>
        <p className="mt-4 text-xs text-stone-500">We do not store your date of birth. Subject to local licensing laws.</p>
      </form>
    </div>
  );
}
