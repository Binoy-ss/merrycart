'use client';

export default function GlobalError({ error, reset }: { error: Error & { digest?: string }; reset: () => void }) {
  return (
    <div className="container-page flex min-h-[60vh] flex-col items-center justify-center text-center">
      <h1 className="text-3xl">Something went wrong</h1>
      <p className="mt-2 max-w-md text-stone-600">
        We could not load this page. Please try again in a moment. If the problem continues, contact the shop on WhatsApp.
      </p>
      {process.env.NODE_ENV !== 'production' && <pre className="mt-4 max-w-full overflow-auto rounded bg-stone-100 p-3 text-left text-xs">{error.message}</pre>}
      <button onClick={reset} className="btn btn-primary mt-6">Try again</button>
    </div>
  );
}
