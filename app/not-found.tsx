import Link from 'next/link';

export default function NotFound() {
  return (
    <div className="container-page flex min-h-[60vh] flex-col items-center justify-center text-center">
      <p className="text-5xl">🎂</p>
      <h1 className="mt-3 text-3xl">We couldn't find that page</h1>
      <p className="mt-2 text-stone-600">The page may have moved, or the product is no longer available.</p>
      <Link href="/shop" className="btn btn-primary mt-6">Browse all products</Link>
    </div>
  );
}
