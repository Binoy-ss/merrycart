/** Success / error banners driven by ?saved=… and ?error=… in the URL (set by server actions). */
export default function Flash({ sp }: { sp: { saved?: string; error?: string; denied?: string } }) {
  return (
    <>
      {sp.saved && (
        <p role="status" className="mb-4 rounded-xl bg-emerald-50 px-4 py-3 text-sm text-emerald-800">
          ✓ {sp.saved === '1' ? 'Saved.' : sp.saved.slice(0, 120)}
        </p>
      )}
      {sp.error && (
        <p role="alert" className="mb-4 rounded-xl bg-red-50 px-4 py-3 text-sm text-red-700">{sp.error.slice(0, 200)}</p>
      )}
      {sp.denied && (
        <p role="alert" className="mb-4 rounded-xl bg-amber-50 px-4 py-3 text-sm text-amber-800">
          Your account does not have permission to open that page.
        </p>
      )}
    </>
  );
}
