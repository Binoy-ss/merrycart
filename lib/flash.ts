import { redirect } from 'next/navigation';

/** Redirect back to a page with a success banner. */
export function done(path: string, message = '1'): never {
  const sep = path.includes('?') ? '&' : '?';
  redirect(`${path}${sep}saved=${encodeURIComponent(message)}`);
}

/** Redirect back to a page with an error banner. */
export function fail(path: string, message: string): never {
  const sep = path.includes('?') ? '&' : '?';
  redirect(`${path}${sep}error=${encodeURIComponent(message)}`);
}
