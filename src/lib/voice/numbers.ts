// Guards translated speech: every number in the English line must appear
// unchanged in the translation, or we speak English instead.

const NUM = /\d+(?:[.,]\d+)?/g;

export const numbersIn = (s: string) => (s.match(NUM) ?? []).map((n) => n.replace(",", "."));

export function numbersPreserved(source: string, translated: string): boolean {
  const want = numbersIn(source);
  const have = numbersIn(translated);
  const pool = [...have];
  for (const n of want) {
    const i = pool.indexOf(n);
    if (i === -1) return false;
    pool.splice(i, 1);
  }
  return true;
}
