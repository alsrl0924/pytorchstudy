// Mixed grading for short-answer questions.
// A normalized exact match is graded correct automatically. Anything else is shown
// next to the source answer and the learner decides (self-grading). The source
// answer text itself is never changed.

const NUMBER = /-?\d+(?:\.\d*)?(?:e-?\d+)?/g;

/**
 * Canonical form: spacing, separators, number formatting, units and wrappers do not matter.
 * `thousands` drops "1,520"-style separators; partMatches also tries the reading without it,
 * so "100,200,300,400" can still be a list.
 */
export function normalizeAnswer(value: string, thousands = true): string {
  let text = value.normalize("NFKC").trim();
  text = text.replace(/\s*(→|->|=>)\s*/g, ", ");
  text = text.replace(/[−–]/g, "-").replace(/[×✕*]/g, "x").replace(/’|‘/g, "'");
  // thousands separators (1,520개) only outside tuples, where "1,128" is two numbers
  if (thousands && !/[([]/.test(text)) text = text.replace(/(?<=\d),(?=\d{3}(?!\d))/g, "");
  // torch.Size([2, 4]) == (2, 4) == [2, 4]
  text = text.replace(/torch\.Size\(\s*\[(.*?)\]\s*\)/g, "($1)");
  // tensor([...]) without dtype or other arguments == [...]
  text = text.replace(/^tensor\(\s*(\[[\s\S]*\])\s*\)$/, "$1");
  // a leading "values =" / "chunk:" style label is optional on both sides
  text = text.replace(/^[A-Za-z_가-힣]+\s*[:=]\s*/, "");
  // numbers first, while spaces still separate "2. 2. 2."
  text = text.replace(NUMBER, (match) => String(Number(match)));
  // a space between two values is a separator: "[2 2 2]", "100 200 300", "(1, 6) (1, 3)"
  text = text.replace(/(?<=[\d)\]])\s+(?=[-\d([])/g, ",");
  text = text.replace(/\s+/g, "").toLowerCase();
  text = text.replace(/,\)/g, ")").replace(/,\]/g, "]").replace(/(개|장|번)(?=$|[/,)\]])/g, "");
  // (2, 4) and [2, 4] are the same answer here
  text = text.replace(/\[/g, "(").replace(/\]/g, ")");
  // one flat tuple may be written without its outer brackets: (20) == 20, (2,4) == 2,4
  const flat = text.match(/^\(([^()]+)\)$/);
  return flat ? flat[1] : text;
}

function readings(value: string): string[] {
  return [...new Set([normalizeAnswer(value), normalizeAnswer(value, false)])];
}

/** Accepted forms of one expected part: the whole text, and for "0.5 (tensor(...))" also each side. */
function alternatives(expected: string): string[] {
  const forms = [expected];
  const paren = expected.match(/^(.+?)\s*\((.+)\)$/);
  if (paren && !/^[([]/.test(expected) && !/^tensor/.test(expected)) forms.push(paren[1], paren[2]);
  return forms.flatMap(readings);
}

export function partMatches(input: string, expected: string): boolean {
  if (!input.trim()) return false;
  const accepted = alternatives(expected);
  return readings(input).some((given) => given !== "" && accepted.includes(given));
}

export type ShortGrade = { auto: boolean; parts: boolean[] };

/** auto=true when every part matches; otherwise the learner self-grades. */
export function gradeShort(inputs: string[], expected: { text: string }[]): ShortGrade {
  const parts = expected.map((part, index) => partMatches(inputs[index] ?? "", part.text));
  return { auto: parts.every(Boolean), parts };
}
