# Explanation Guide

Explanations are Korean, for beginners (`docs/EXAM_PROFILE.md`). Write only what solves this question and its rewordings. Say nothing twice. Explain each term where you use it, or use a simpler word.

## Structure

File `source-data/explanations/<clusterId>.json`, `"format": 2`, `"textFormat": "markdown"`.

| Section | Job | Length |
|---|---|---|
| `summary` | Answer number and content, then one decisive reason | 1–2 sentences |
| `core` | The one concept needed: what it is, how it works, which clue it matches | 2–4 sentences + at most one table, code block or figure |
| `options` | Wrong option: what it really is. Answer: short link to `core` | 1–2 sentences each |
| `prerequisites` | Only terms without which the explanation or question cannot be understood, each `{term, description, relation}`: one-line meaning, then how it is used in this question (no dictionary definitions) | 0–3, usually `[]` |

- `core` has only `paragraphs` plus an optional `table` or `figure`. Put a code block (``` fence) or numbered steps (`1.`) inside a paragraph as markdown; any other field is not shown on screen and fails the validator.
- A concept needed to solve the question goes in `core`, not `prerequisites`. Never list everyday computer words (file, folder, program, operating system, mode) or terms the question does not need (e.g. "유닉스" in a vi question).
- `negativeQuestion`: read the question yourself (틀린·아닌·거리가 먼 → true). `verdict`: only the answer is O in a positive question, only the answer is X in a negative one.
- Command questions: show one run (input and result). Calculations: numbered steps. Output questions: the output in a code block and how to read it.
- Three or more symbols, options or fields in one sentence: split them by part instead, only the parts the question asks about or the options differ on.
- `table` only to compare options side by side or for 4+ rows. With 3 rows or fewer, or when `core` already has a code block or figure, use sentences or a bullet list. Never repeat a paragraph or code block in a table. Prefer two columns (item | meaning); on narrow screens each column becomes a separate card.
- For combined options (㉠/㉡, ㄱ·ㄷ), say which part is wrong.
- Leave out: unrelated options, history, intros, arrow (→) chains in sentences, long option names or etymology unless it helps memorize.

## Examples

- Quote the question's output verbatim. A constructed example must match the official docs; introduce it in plain words (e.g. "예를 들어") with no fixed label. Never present a Windows or Git Bash result as Linux behavior. Never run destructive commands.

```jsonc
{
  "summary": ["정답은 ④ `chmod -R 755 data`입니다. 하위 파일과 디렉터리까지 한 번에 바꾸는 옵션은 대문자 `-R`(recursive)입니다."],
  "core": {
    "paragraphs": ["`chmod`는 파일과 디렉터리의 권한을 바꾸는 명령입니다. 기본으로는 지정한 대상 하나만 바꾸고, `-R`을 붙이면 그 안에 든 내용까지 모두 바꿉니다."],
    "table": { "caption": "-R 유무에 따른 차이", "columns": ["명령", "바뀌는 대상"],
      "rows": [["`chmod 755 data`", "`data` 디렉터리 하나"], ["`chmod -R 755 data`", "`data`와 그 안의 모든 파일·디렉터리"]] }
  },
  "options": [
    { "verdict": "X", "text": "`-v`는 처리한 파일마다 결과를 출력하는 옵션입니다. 바꾸는 범위를 하위 내용까지 넓히지는 않습니다." },
    { "verdict": "X", "text": "`-c`는 권한이 실제로 바뀐 파일만 출력하는 옵션입니다. 이것도 바꾸는 범위와는 관계가 없습니다." },
    { "verdict": "X", "text": "소문자 `-r`은 옵션이 아니라 읽기 권한을 빼라는 권한 지정으로 해석됩니다." },
    { "verdict": "O", "text": "`-R`은 지정한 디렉터리부터 그 안의 모든 하위 항목까지 같은 권한을 적용합니다." }
  ],
  "prerequisites": []
}
```

## Style

Polite `~입니다`. Short sentences, at most 3 per paragraph. Backticks for commands, options, paths and output; code blocks for multi-line. Bold 1–2 key words. Follow the profile's spelling.

## Source and answers

- Never edit stems, options or answers. Never add multiple-answer or exam-error claims the source does not make; if something is unclear, explain by the source answer and state the scope.
- If an official document you opened clearly differs from the source answer or its wording (newer behavior, changed standard, manual syntax), add one sentence `참고: …` as the last `core` paragraph: state the documented fact, and a cause (e.g. a changed standard) only if a source shows it. Never call the answer wrong, never suggest picking another option, and skip mere interpretation differences.
- Explain with facts, not with who says so. Never give the source or a manual as the reason an option is right or wrong: no "원문은 이 보기를 틀린 설명으로 봅니다", "원문은 …으로 분류합니다", and no argument from what a document leaves out ("fstab(5)는 …으로만 설명하며 …은 정의하지 않습니다"). Say what the thing actually does and where the option differs, in words a beginner can picture (a short example line helps). Document names belong in `review.sources`; the text may mention the source only for typos, `acceptedAnswers` and `참고:` notes.
- Open every source image yourself. Keep source typos and name the correct form once.
- Check every occurrence. If options differ by occurrence (`sameOptionsAcrossOccurrences: false`), write `occurrenceOptions` in that occurrence's order.
- If the packet has `acceptedAnswers` or `answerCorrectionNote`, explain it in `summary`.

## Evidence

`review.sources`: every occurrence as `<sourceLabel>: <file> Q<n>`, plus official documents you actually opened in this task, each with what it confirmed. Memory is not evidence. `checkedOccurrences`: all occurrence IDs.

## Rare cases

- Figure: hand-written SVG `public/explanation-figures/<clusterId>-<topic>.svg` (or reuse `availableFigures`), viewBox width about 340, text ≥13px, white background, `<title>` and `<desc>`, steps numbered `1.` not ①.
- Hard-to-read image: transcribe verbatim to the packet's `transcriptionFile`; report unreadable characters instead of guessing.

## Validator

`node scripts/validate-structured-explanation.mjs <clusterId|path>` must show 0 errors. It checks format only, not content.
