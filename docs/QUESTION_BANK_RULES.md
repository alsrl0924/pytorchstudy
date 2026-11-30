# Question bank data rules

Shared rules for building `public/data/question-bank.json` from source files (PDF, HWP). Exact format: `schemas/question-bank.schema.json`. Exam-specific values (subjects, source paths, exam range) are in `docs/EXAM_PROFILE.md` and `exam.config.json`. Korean archive: `docs/archive/QUESTION_BANK_RULES.ko-2026-11-25.md`.

## This project (PyTorch·CNN handout)

Where the shared rules below assume an exam series, this project differs as follows (decided with the user on 2026-11-30):

- One source PDF, no exam dates, sittings, clusters across exams or frequency grades (§4 IDs and §6 do not apply). Question IDs are `q001`–`q110` (textbook number); `clusterId` is the sha1 rule of §4 over stem, code and options, with one cluster per question. The bank keeps `exams: []` and one-question `clusters` only so the template tools run.
- Format: `schemas/pytorch-question-bank.schema.json` (project schema). `schemas/question-bank.schema.json` is the template's and is not used for this bank.
- Build inputs: `source-data/questions.json` (stems, options, code; checked word by word against the PDF text on every build), `source-data/answer-keys.json` (answer cell boundaries; the answer and explanation text come from the PDF), `source-data/contexts.json` (본문 code that questions refer to).
- Short answers (출력 예측, 계산): `options: []`, `answerText` verbatim, `answerParts` split only for grading. The app grades an exact normalized match automatically and lets the learner self-grade anything else; it never rewrites the answer.
- App defaults in §8 that do not apply: periods, high-frequency mode, Google login, cloud sync. Records stay in the browser.

## 1. Source files

- Keep sources in `source-materials/`, never in `public/`. Files such as `source-materials/pdf/` stay exactly as received. `source-materials/output-data/` holds extraction results, clusters, manual duplicate reviews and comparison reports.
- Never edit generated output (`public/data/`). Put corrections in the correction input files and the build scripts so they survive regeneration.

## 2. Preserving the source text (overrides earlier correction permissions)

- Never shorten, paraphrase or rewrite stems, options, text boxes or tables.
- Keep small print, formulas and table structure. A text box that exists only as an image is saved as `public/question-assets/<questionId>-<n>.png`; its transcription goes in `sourceAssetTexts` and never replaces the image.
- Only typos, spacing, line breaks and display characters may be corrected. Never add or change conditions, versions, scope, numbers, options, output order or option content to make a question technically correct; earlier rewrite approvals never extend to content changes.
- Explain unclear conditions and source errors in the explanation, separating the source from real behavior. Never present an explanation's assumption as a condition of the question.
- A source typo that is not corrected (e.g. "과정이❸") stays as is, is recorded in the extraction report, and the explanation names the correct form.

## 3. Spacing (user decision 2026-10-10)

- Fix spacing even where the source itself is wrong, including words split by source line breaks.
- Corrected text lives in `source-data/question-text-spacing.json` per question ID. The build applies it only when the text without spaces is identical before and after, and fails otherwise.
- The source comparison check compares words without spaces, so spacing fixes do not conflict with it.

### Confirmed typos (user instruction 2026-11-02)

- Fix only characters that are wrong in both PDF and HWP and have a single clear meaning (e.g. 프롬포트 → 프롬프트). Input: `source-data/question-typo-corrections.json` with field (`stem` or `options[n]`), before, after, kind (`typo`/`formatting`) and evidence, plus an image of the source location.
- Corrections apply after cluster IDs are set, so IDs and duplicate decisions do not change. The "before" text must occur exactly once in that field. Applied fixes are recorded in the question's `sourceTextCorrections`.
- Changing answers, conditions, numbers, command options, output order or option content is not a typo fix. Rewording (e.g. removing duplicated phrases) also does not go through this path; ask the user first. Typos inside images are not edited; the explanation names them.
- Explanations affected by a correction get an independent re-review.

## 4. Question IDs and clusters

- Occurrence ID: `<exam date YYYYMMDD>-q<two-digit number>`, e.g. `20231209-q03`.
- Cluster ID (`clusterId`): 16 lowercase hex characters, the first 16 of the sha1 of the normalized stem and options at creation time. Never change it afterwards; study records, wrong-answer notes and memos are linked to it. If it must change, ship a migration for existing records.
- Merge into one cluster: occurrences that ask the same thing with the same answer content despite reordered options or minor wording, name or scenario changes. Do not list such differences as variant options.
- Keep separate, or handle per occurrence inside a cluster: different numbers, required conditions, positive versus negative direction, or answer content. Grade and explain each such occurrence on its own; never copy the representative answer number to other occurrences.
- Ambiguous pairs are decided in a manual review CSV, and those decisions are build input.
- Text-box images are re-rendered per document with different resolution and line breaks, so image hashes or similarity cannot decide whether two boxes are the same. A person compares them side by side.
- "다음 설명에 해당하는 것은?" questions are judged by whether the text box states the same facts (decided 2026-10-18).
  - Merge: the same facts shortened or reworded; the same kind of config file, command output or screen differing only in versions or values; a description form and a "( ) 안에 들어갈" blank form.
  - Split: different facts with the same answer (advantages versus disadvantages, background versus features), different scenarios, a description versus an execution screen, different required numbers.
- Answer comparison ignores case, except when options within one question differ only by case (e.g. `tar Jxvf` vs `jxvf`, `df -T` vs `-t`).

## 5. Answers

- The answer follows the teacher source (answer marks or answer table).
- Never overwrite a source answer with AI judgment, even if it looks technically wrong. Only a correction the source itself confirmed (an official notice, the original author's confirmed correction) can change the graded answer, with that evidence recorded and a separate review; the question then keeps `answer` (graded answer), `sourceAnswer` (source answer) and `answerCorrectionNote` (reason).
- Differences between the source answer and technical behavior go in a `참고:` note (`docs/EXPLANATION_GUIDE.md`). Keep the original answer and the source's real correction history. AI explanations never make another option count as correct.
- Questions where the real exam accepted several answers or all options are listed in `source-data/official-answer-notices.json`. A site note appended to the stem ("문제 오류로 … 여기서는 1번을 누르면 …") is not exam text: move it to `sourceStemNote` and put the accepted answers in `acceptedAnswers` (user decision 2026-10-18).
  - Screen: while solving, show under the stem "정답이 n개 인정되었습니다. 그중 하나를 고르면 정답입니다." (no numbers) or "모든 선지가 정답 처리되었습니다." After grading, show every accepted number.
  - Grading: any one accepted answer is correct.

## 6. Frequency grade

- `frequencyScore = total occurrences + occurrences in the last 5 years × 2` (the 5 years include the newest year in the data).
- Grades: S ≥ 8, A ≥ 4, B ≥ 2, C otherwise. `representativeId` is the newest occurrence.

## 7. Checks after extraction

- Each exam's question count and answer count match the profile.
- Source comparison: re-compare extracted stems and options word by word with the source text.
- Images: compare saved image sha256 with the source objects.
- Record automated check passes separately from human source comparisons.

## 8. Study app defaults (from netstudy)

Use these unless the user asks otherwise.

- Guests can start immediately; Google login is optional. Records are stored locally with optional cloud sync.
- Exam mode by sitting shows the original order and all questions. Other modes (random, high-frequency, wrong answers, clips) pick a period, subject and count, and draw the newest occurrence of each cluster at random.
- Periods: last year (newest year plus the previous one), last 3 years (default), 5 years, all. Not applied to the by-sitting mode.
- Study mode grades and explains one question at a time; exam mode grades all at once. After grading, clicking an option does not change the choice.
- Questions left without an answer do not count as solved or wrong. "모르겠어요" skips are recorded separately.
- Wrong-answer notes are a separate tab. My study and weak concepts show accuracy (low red, high blue).
- Source images must not be cut off on mobile and must allow zoom and horizontal panning; the default PC preview must not be oversized.
