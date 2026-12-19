export function percent(part: number, total: number) {
  if (!total) return 0;
  return Math.round((part * 100) / total);
}
