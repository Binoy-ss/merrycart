'use client';

import { useEffect, useRef, useState } from 'react';
import { useRouter } from 'next/navigation';

type Props = { purpose: 'customer' | 'admin'; next: string };

export default function OtpLogin({ purpose, next }: Props) {
  const router = useRouter();
  const [step, setStep] = useState<'phone' | 'otp' | 'profile'>('phone');
  const [phone, setPhone] = useState('');
  const [code, setCode] = useState('');
  const [name, setName] = useState('');
  const [address, setAddress] = useState('');
  const [error, setError] = useState('');
  const [info, setInfo] = useState('');
  const [busy, setBusy] = useState(false);
  const [timer, setTimer] = useState(0);
  const codeRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (timer <= 0) return;
    const t = setTimeout(() => setTimer((s) => s - 1), 1000);
    return () => clearTimeout(t);
  }, [timer]);

  useEffect(() => {
    if (step === 'otp') codeRef.current?.focus();
  }, [step]);

  const cleanPhone = phone.replace(/\D/g, '').slice(-10);
  const phoneOk = /^[6-9]\d{9}$/.test(cleanPhone);

  async function post(url: string, body: unknown) {
    const res = await fetch(url, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify(body),
    });
    const data = await res.json().catch(() => ({}));
    return { ok: res.ok, data };
  }

  async function sendOtp() {
    setError('');
    setInfo('');
    if (!phoneOk) return setError('Enter a valid 10-digit mobile number.');
    setBusy(true);
    const { ok, data } = await post('/api/auth/send-otp', { phone: cleanPhone, purpose });
    setBusy(false);
    if (!ok) return setError(data.error || 'Could not send OTP.');
    setStep('otp');
    setCode('');
    setTimer(30);
    setInfo(`We sent a 6-digit code to +91 ${cleanPhone}.` + (data.devCode ? ` (dev code: ${data.devCode})` : ''));
  }

  async function verify() {
    setError('');
    if (!/^\d{6}$/.test(code)) return setError('Enter the 6-digit code.');
    setBusy(true);
    const { ok, data } = await post('/api/auth/verify-otp', { phone: cleanPhone, code, purpose });
    if (!ok) {
      setBusy(false);
      return setError(data.error || 'Could not verify the code.');
    }
    if (purpose === 'customer' && data.needsProfile) {
      setBusy(false);
      setStep('profile');
      return;
    }
    router.replace(next);
    router.refresh();
  }

  async function saveProfile(skip: boolean) {
    setError('');
    setBusy(true);
    if (!skip && (name.trim() || address.trim())) {
      const { ok, data } = await post('/api/profile', { name, address });
      if (!ok) {
        setBusy(false);
        return setError(data.error || 'Could not save your details.');
      }
    }
    router.replace(next);
    router.refresh();
  }

  return (
    <div className="card mx-auto w-full max-w-md p-6 sm:p-8">
      <h1 className="text-2xl">{purpose === 'admin' ? 'Admin sign in' : 'Login with your mobile'}</h1>
      <p className="mt-1 text-sm text-stone-600">
        {step === 'profile'
          ? 'Welcome! Add your details so we can fill them in on your orders (optional).'
          : 'No password needed. We will send a one-time code by SMS.'}
      </p>

      {step === 'phone' && (
        <form
          className="mt-6 space-y-4"
          onSubmit={(e) => {
            e.preventDefault();
            sendOtp();
          }}
        >
          <div>
            <label htmlFor="phone" className="label">Mobile number</label>
            <div className="flex gap-2">
              <span className="flex items-center rounded-xl border border-stone-300 bg-stone-50 px-3 text-sm text-stone-600">+91</span>
              <input
                id="phone"
                className="input"
                inputMode="numeric"
                autoComplete="tel-national"
                placeholder="98765 43210"
                maxLength={14}
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
              />
            </div>
          </div>
          <button className="btn btn-primary w-full" disabled={busy || !phoneOk}>
            {busy ? 'Sending…' : 'Send OTP'}
          </button>
        </form>
      )}

      {step === 'otp' && (
        <form
          className="mt-6 space-y-4"
          onSubmit={(e) => {
            e.preventDefault();
            verify();
          }}
        >
          <div>
            <label htmlFor="code" className="label">6-digit OTP</label>
            <input
              id="code"
              ref={codeRef}
              className="input text-center text-xl tracking-[0.5em]"
              inputMode="numeric"
              autoComplete="one-time-code"
              maxLength={6}
              value={code}
              onChange={(e) => setCode(e.target.value.replace(/\D/g, ''))}
            />
          </div>
          <button className="btn btn-primary w-full" disabled={busy || code.length !== 6}>
            {busy ? 'Verifying…' : 'Verify & continue'}
          </button>
          <div className="flex items-center justify-between text-sm">
            <button type="button" className="text-wine-700 underline" onClick={() => { setStep('phone'); setError(''); setInfo(''); }}>
              Change number
            </button>
            <button type="button" className="text-wine-700 underline disabled:text-stone-400 disabled:no-underline" disabled={timer > 0 || busy} onClick={sendOtp}>
              {timer > 0 ? `Resend in ${timer}s` : 'Resend OTP'}
            </button>
          </div>
        </form>
      )}

      {step === 'profile' && (
        <form
          className="mt-6 space-y-4"
          onSubmit={(e) => {
            e.preventDefault();
            saveProfile(false);
          }}
        >
          <div>
            <label htmlFor="name" className="label">Your name</label>
            <input id="name" className="input" autoComplete="name" maxLength={80} value={name} onChange={(e) => setName(e.target.value)} />
          </div>
          <div>
            <label htmlFor="address" className="label">Delivery address</label>
            <textarea id="address" className="input" rows={3} maxLength={500} autoComplete="street-address" value={address} onChange={(e) => setAddress(e.target.value)} />
          </div>
          <div className="flex gap-3">
            <button className="btn btn-primary flex-1" disabled={busy}>Save & continue</button>
            <button type="button" className="btn btn-outline" disabled={busy} onClick={() => saveProfile(true)}>Skip</button>
          </div>
        </form>
      )}

      {info && step === 'otp' && <p className="mt-4 rounded-lg bg-emerald-50 px-3 py-2 text-sm text-emerald-800" role="status">{info}</p>}
      {error && <p className="mt-4 rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700" role="alert">{error}</p>}
    </div>
  );
}
