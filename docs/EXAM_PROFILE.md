# Exam profile: PyTorch와 CNN 확인 문제

Exam-specific additions to `docs/EXPLANATION_GUIDE.md` and `docs/QUESTION_BANK_RULES.md`. Keep it short; never loosen the shared source, answer or evidence rules here.

- Reader: a college student who knows basic Python (lists, functions, classes) but is new to PyTorch and deep learning.
- One source, not an exam series: the textbook handout `PyTorch_CNN_핵심정리.pdf` (한국폴리텍대학 인공지능애플리케이션, 47 pages). 110 questions: Ⅰ 텐서·자동 미분 Q1–39, Ⅱ 데이터·모델 학습 Q40–76, Ⅲ CNN Q77–110. 34 선다형 (4 options), 34 출력 예측 and 42 계산 (short answers). Answers and one-line explanations are in appendix 2 (pages 42–47); the app shows that explanation verbatim as 교재 해설 next to ours.
- No exam dates, sittings or frequency grades. One cluster per question. Rounds go by chapter (Ⅰ, Ⅱ, Ⅲ).
- Code and small matrices are text in the PDF (no images). Some questions point to code in the summary section (본문); the packet's question has `ref`, and `contexts` in the bank holds that code.
- Source label: `교재 PDF 원문`.

## Short-answer explanations (출력 예측, 계산)

- Same file format as choice (format 2, markdown) with `"options": []` and `"negativeQuestion": false`.
- `summary`: the answer as the textbook writes it, then the one deciding reason.
- `core`: output questions show the printed output in a code block and how to read it; calculations use numbered steps (`1. …`). At most one table.
- Do not repeat the textbook explanation word for word; add the steps it skips.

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
