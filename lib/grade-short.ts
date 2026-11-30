// Mixed grading for short-answer questions.
// A normalized exact match is graded correct automatically. Anything else is shown
// next to the source answer and the learner decides (self-grading). The source
// answer text itself is never changed.

const NUMBER = /-?\d+(?:\.\d*)?(?:e-?\d+)?/g;

/** Canonical form: spacing, number formatting, units and wrappers do not matter. */
export function normalizeAnswer(value: string): string {
  let text = value.normalize("NFKC").trim();
  text = text.replace(/\s*(→|->|=>)\s*/g, ", ");
  text = text.replace(/[−–]/g, "-").replace(/[×✕*]/g, "x").replace(/’|‘/g, "'");
  // thousands separators (1,520개) only outside tuples, where "1,128" is two numbers
  if (!/[([]/.test(text)) text = text.replace(/(?<=\d),(?=\d{3}(?!\d))/g, "");
  // torch.Size([2, 4]) == (2, 4) == [2, 4]
  text = text.replace(/torch\.Size\(\s*\[(.*?)\]\s*\)/g, "($1)");
  // a leading "values =" / "chunk:" style label is optional on both sides
  text = text.replace(/^[A-Za-z_가-힣]+\s*[:=]\s*/, "");
  // numbers first, while spaces still separate "2. 2. 2."
  text = text.replace(NUMBER, (match) => String(Number(match)));
  text = text.replace(/\s+/g, "").toLowerCase();
  text = text.replace(/,\)/g, ")").replace(/(개|장|번)(?=$|[/,)])/g, "");
  // (2, 4) and [2, 4] are the same answer here
  return text.replace(/\[/g, "(").replace(/\]/g, ")");
}

/** Accepted forms of one expected part: the whole text, and for "0.5 (tensor(...))" also each side. */
function alternatives(expected: string): string[] {
  const forms = [expected];
  const paren = expected.match(/^(.+?)\s*\((.+)\)$/);
  if (paren && !/^[([]/.test(expected) && !/^tensor/.test(expected)) forms.push(paren[1], paren[2]);
  return forms.map(normalizeAnswer);
}

export function partMatches(input: string, expected: string): boolean {
  const given = normalizeAnswer(input);
  if (!given) return false;
  return alternatives(expected).includes(given);
}

export type ShortGrade = { auto: boolean; parts: boolean[] };

/** auto=true when every part matches; otherwise the learner self-grades. */
export function gradeShort(inputs: string[], expected: { text: string }[]): ShortGrade {
  const parts = expected.map((part, index) => partMatches(inputs[index] ?? "", part.text));
  return { auto: parts.every(Boolean), parts };
}
