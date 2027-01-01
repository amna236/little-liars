/** Cases saved before the clock changed still hold times like 19:30. */
export const to12h = (text: string) => text.replace(/\b(1[3-9]|2[0-3]):(\d\d)\b/g, (_, h, m) => `${Number(h) - 12}:${m} PM`);

/** What was said before the facts themselves. Each fact in an answer is one sentence, and they come last. */
export function lead(answer: string, facts: number): string {
  const sentences = to12h(answer).split(/(?<=[.?!])\s+/);
  return sentences.slice(0, Math.max(0, sentences.length - facts)).join(" ");
}
