'use client';

import { useRouter } from 'next/navigation';
import { useState } from 'react';

export default function DirectSignup() {
  const router = useRouter();
  const [name, setName] = useState('');
  const [phone, setPhone] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  const cleanPhone = phone.replace(/\D/g, '').slice(-10);
  const phoneOk = /^[6-9]\d{9}$/.test(cleanPhone);

  async function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError('');
    if (!phoneOk) {
      setError('Enter a valid 10-digit mobile number.');
      return;
    }

    setBusy(true);
    try {
      const response = await fetch('/api/auth/signup', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ phone: cleanPhone, name }),
      });
      const data = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(data.error || 'Could not create your account.');
      router.replace('/');
      router.refresh();
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : 'Could not create your account.');
      setBusy(false);
    }
  }

  return (
    <div className="card mx-auto w-full max-w-md p-6 sm:p-8">
      <h1 className="text-2xl">Welcome to Merry Cart</h1>
      <p className="mt-1 text-sm text-stone-600">Enter your details to continue shopping.</p>

      <form className="mt-6 space-y-4" onSubmit={submit}>
        <div>
          <label htmlFor="signup-name" className="label">Name</label>
          <input
            id="signup-name"
            className="input"
            autoComplete="name"
            maxLength={80}
            value={name}
            onChange={(event) => setName(event.target.value)}
            placeholder="Your name"
          />
        </div>
        <div>
          <label htmlFor="signup-phone" className="label">Mobile number *</label>
          <div className="flex gap-2">
            <span className="flex items-center rounded-xl border border-stone-300 bg-stone-50 px-3 text-sm text-stone-600">+91</span>
            <input
              id="signup-phone"
              className="input"
              inputMode="numeric"
              autoComplete="tel-national"
              maxLength={14}
              value={phone}
              onChange={(event) => setPhone(event.target.value)}
              placeholder="98765 43210"
            />
          </div>
        </div>

        {error && <p role="alert" className="rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700">{error}</p>}

        <button type="submit" className="btn btn-primary w-full" disabled={busy || !phoneOk}>
          {busy ? 'Signing in…' : 'Continue'}
        </button>
      </form>
    </div>
  );
}
