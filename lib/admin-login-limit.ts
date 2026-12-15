import { z } from 'zod';
import { db } from '@/lib/supabase/admin';

const KEY = 'admin_login_limit';
const WINDOW_MS = 15 * 60 * 1000;
const MAX_ATTEMPTS = 5;
const stateSchema = z.object({
  startedAt: z.number().int().nonnegative(),
  attempts: z.number().int().nonnegative(),
}).strict();

/** Counts attempts across all server instances using an atomic compare-and-swap. */
export async function allowAdminLogin(): Promise<boolean> {
  const supabase = db();
  for (let retry = 0; retry < 10; retry++) {
    const { data, error } = await supabase.from('settings').select('value').eq('key', KEY).maybeSingle();
    if (error) throw error;

    const now = Date.now();
    if (!data) {
      const { error: insertError } = await supabase.from('settings').insert({
        key: KEY,
        value: { startedAt: now, attempts: 1 },
      });
      if (!insertError) return true;
      if (insertError.code === '23505') continue;
      throw insertError;
    }

    const parsed = stateSchema.safeParse(data.value);
    if (!parsed.success) throw new Error('Invalid admin login limit state.');
    const current = parsed.data;
    if (current.startedAt > now + WINDOW_MS) throw new Error('Invalid admin login limit time.');
    const expired = now - current.startedAt >= WINDOW_MS;
    if (!expired && current.attempts >= MAX_ATTEMPTS) return false;
    const next = expired ? { startedAt: now, attempts: 1 } : { ...current, attempts: current.attempts + 1 };
    const { data: updated, error: updateError } = await supabase.from('settings')
      .update({ value: next })
      .eq('key', KEY)
      .eq('value', JSON.stringify(data.value))
      .select('key')
      .maybeSingle();
    if (updateError) throw updateError;
    if (updated) return true;
  }
  throw new Error('Could not update the admin login limit.');
}
