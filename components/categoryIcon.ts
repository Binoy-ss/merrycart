export function categoryEmoji(slug?: string | null) {
  if (!slug) return '✨';
  if (slug.includes('cake')) return '🎂';
  if (slug.includes('candle')) return '🕯️';
  if (slug.includes('wine')) return '🍷';
  return '🎁';
}
