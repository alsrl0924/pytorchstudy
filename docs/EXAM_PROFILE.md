# Exam profile: PyTorch와 CNN 확인 문제

Exam-specific additions to `docs/EXPLANATION_GUIDE.md` and `docs/QUESTION_BANK_RULES.md`. Keep it short; never loosen the shared source, answer or evidence rules here.

- Reader: a college student who knows basic Python (lists, functions, classes) but no PyTorch at all and cannot yet read PyTorch code; math beyond arithmetic (derivatives, matrix product) needs a plain-word reminder. Write to the depth in "Beginner depth" below.
- One source, not an exam series: the textbook handout `PyTorch_CNN_핵심정리.pdf` (한국폴리텍대학 인공지능애플리케이션, 47 pages). 110 questions: Ⅰ 텐서·자동 미분 Q1–39, Ⅱ 데이터·모델 학습 Q40–76, Ⅲ CNN Q77–110. 34 선다형 (4 options), 34 출력 예측 and 42 계산 (short answers). Answers and one-line explanations are in appendix 2 (pages 42–47); the app shows that explanation verbatim as 교재 해설 next to ours.
- No exam dates, sittings or frequency grades. One cluster per question. Rounds go by chapter (Ⅰ, Ⅱ, Ⅲ).
- Code and small matrices are text in the PDF (no images). Some questions point to code in the summary section (본문); the packet's question has `ref`, and `contexts` in the bank holds that code.
- Source label: `교재 PDF 원문`.

## Short-answer explanations (출력 예측, 계산)

- Same file format as choice (format 2, markdown) with `"options": []` and `"negativeQuestion": false`.
- `summary`: the answer as the textbook writes it, then the one deciding reason.
- `core`: output questions show the printed output in a code block and how to read it; calculations use numbered steps (`1. …`). At most one table.
- Do not repeat the textbook explanation word for word; add the steps it skips.

## Beginner depth (user request 2026-12-03)

The user could not follow the concise explanations. For this exam the guide's length targets (`core` 2–4 sentences) and the validator's conciseness warnings (`structured-concise-*`, 1200 characters) do not apply; validator errors must still be 0 (each paragraph or numbered item at most 3 sentences, `prerequisites` at most 3, `core` at most 6 paragraphs via `maxCoreParagraphs` in `exam.config.json`). Still no filler, no repetition, short sentences.

- `summary`: 1–2 sentences, the answer and the deciding reason in plain words.
- `core`: separate paragraphs, each starting with a bold label, in this order. In a numbered-list paragraph put the label alone on the first line (`**코드 읽기**
1. …
2. …`); in a prose paragraph start the first sentence with it (`**기억할 점** …`).
  1. `**코드 읽기**` when the question or its 본문 context has code: a numbered list, one item per code line or call. Each item says in everyday words what it does and what value or shape it leaves, e.g. "`x`는 1로 채운 2×2 텐서 `[[1, 1], [1, 1]]`입니다." Explain every PyTorch function, method, attribute and argument at its first use in the explanation: what it takes and what it gives back.
  2. `**원리**`: the concept in plain words. Add one everyday comparison or a tiny numeric try-out when it helps (e.g. raise one `x` by 0.01 and see how much `out` changes), and make sure its numbers are right.
  3. `**단계별 풀이**` for calculation and output questions: numbered steps that show every intermediate number or shape. Skip no arithmetic.
  4. `**기억할 점**`: 1–2 sentences with the rule to remember and the trap (e.g. `mean()` divides by the element count; `sum()` would give 2).
  5. A `참고:` paragraph, if any, stays last.
  Concept-only choice questions skip 1 and 3; a worked numeric example may follow 원리 as its own numbered paragraph labelled `**숫자로 확인**`.
- Choice `options`: say in plain words what each option's function or term really does, 1–3 sentences each.
- `prerequisites`: at most 3, only background ideas the reader needs but `core` cannot carry (텐서, 기울기, 배치, …); never repeat `core`.
- Reviewers also check: every PyTorch name is explained at first use, no calculation step is skipped, and every numeric try-out matches the real arithmetic.
- Reference examples (reviewed pilot; the user approved this depth on 2026-12-04 and asked to keep it, not go simpler): `source-data/explanations/79eccd1916855085.json` (Q34, calculation), `dbdb9e2bc90d656f.json` (Q69, shape tracing with 본문 code), `7384feebfb384feb.json` (Q60, choice).

## Evidence

- `source-materials/output-data/answer-verification.json` holds real PyTorch runs (torch CPU, see `summary.torch`) for 92 questions. Cite it in `review.sources` as `PyTorch 실행 확인: answer-verification.json <id> (torch <version>)` when it confirms the answer. A run that differs from the source answer, or prints a warning (e.g. q036), becomes a `참고:` sentence; never change the answer.
- Random values (`randn`, `rand`) differ per run; explain by shape, dtype or the rule, never by printed random numbers.

## Spelling

텐서, 기울기 (gradient), 역전파, 순전파, 합성곱, 풀링, 패딩, 스트라이드, 확장(dilation), 배치, 에포크, 레이어, 파라미터, 옵티마이저, 손실 함수. Use the textbook's (N, C, H, W) order. Code, shapes and dtypes in backticks: `torch.Size([2, 4])`, `torch.float32`.

## Sources

docs.pytorch.org (torch, torch.nn, torch.optim, torch.utils.data, autograd notes), pytorch.org tutorials, docs.pytorch.org/vision for torchvision.

## Cautions

- Behavior that depends on the PyTorch version or device (GPU): state the scope; the verification ran on CPU only.
- Old backend names (TH, THC, THNN): explain as the textbook does, then note in a `참고:` sentence that current PyTorch uses ATen only if an official page confirms it.
