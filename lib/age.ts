/** Legal drinking age. Kerala = 23. Override with LEGAL_DRINKING_AGE. */
export function legalAge() {
  const n = Number(process.env.LEGAL_DRINKING_AGE);
  return Number.isFinite(n) && n >= 18 ? n : 23;
}
