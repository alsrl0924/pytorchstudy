# Explanation progress (append-only history; not read routinely)

## Round 1: Chapter Ⅰ PyTorch 기초와 텐서 (`--part 1`) — 2026-12-01

- Scope: 39 clusters (12 선다형, 27 short). Result: 39 explanation files, all `reviewed`, published (`public/data/explanations.json`: 39 of 110 clusters, 35.5%).
- Agents: the project types `explanation-writer` / `explanation-reviewer` were not registered in the session (agent list is fixed at session start), so `general-purpose` was used with the role files `.claude/agents/*.md` and `docs/agents/*.md` as instructions. Writers: Sonnet 5.5 medium (5 agents: Q1–8, Q9–16, Q17–24, Q25–32, Q33–39). Reviewers: Sonnet 5.5 high (5 agents, same IDs, complete first review). Reviewer 5 was interrupted once by a 5-hour rate limit and resumed via SendMessage. One extra Sonnet 5.5 high re-reviewer re-checked the 16 clusters the reviewers changed substantively.
- Review findings: First review (reported per reviewer): Q1–8 Medium 3/Low 8; Q9–16 Medium 3/Low 4; Q17–24 Medium 4/Low 5; Q25–32 Major 1/Moderate 2/Minor 6; Q33–39 Medium 4/Low 5; no other High (e.g. Q26 option wording with a false element count, Q20/Q21 참고 output, Q38 no_grad scope, Q34/Q37 one-aid rule); re-review fixed 4 Minor (Q8, Q20, Q21, Q39).
- Answer-key doubts: 0 (none recorded in `review.sources`). `참고:` notes: Q18, Q19 (repr spacing), Q20/Q21 initially (then relabelled as plain output text), Q25 (`(20)` vs `torch.Size([20])`), Q36 (non-leaf `.grad` UserWarning, `retain_grad()`).
- Evidence limits: Q13 (GPU) and Q5 (`torch.empty`, uninitialized) have no run; Q3 THNN/JIT claims rest on the textbook.
- Checks: `node scripts/build-explanations.mjs` OK; `npm run check:round`: validator pass 39/fail 0, unit tests, question bank build, lint, type check, site build all OK; template sync FAIL 3/4: `docs/EXPLANATION_GUIDE.md` differs from the shared template (template copy is newer, 2026-11-30 23:02; it replaces the table rule with "table only to compare options or for 4+ rows"). The template was not edited per instructions; the project guide was not changed either. Q17 (`9710b934fbe6e0bc`) has a 3-row table that the newer template rule would turn into sentences (not re-reviewed, per "a guideline change does not re-review existing explanations").
- Tokens (`subagent_tokens`): writers 113,264 / 112,286 / 116,217 / 106,579 / 110,061 (sum 558,407); reviewers 127,539 / 123,982 / 112,141 / 117,642 / 114,406 (sum 595,710; the interrupted first run of reviewer 5 is not reported separately); re-reviewer 124,263. Total 1,278,380.
- Step 6: no commit, no deploy (folder is not a git repo; user chose local only).

## Round 2: Chapter Ⅱ (`--part 2`, Q40–Q76) — 2026-12-01

- Scope: 37 clusters (Q40–76; choice: Q40, 44, 50–52, 56–58, 60, 64–66, 74, 76; the rest short). Result: 37 new files, all `reviewed`; 76 explanation files in total, all published (`public/data/explanations.json`: 76 of 110 clusters, 69.1%). Chapter Ⅰ was not rewritten.
- Guide: `docs/EXPLANATION_GUIDE.md` from template 2.1.0 (table only for option comparison or 4+ rows); no chapter Ⅱ explanation uses a table.
- Agents: `general-purpose` with the role files as instructions (project agent types not registered in the session), same as round 1. Writers Sonnet 5.5 medium (5: Q40–47, Q48–55, Q56–62, Q63–69, Q70–76); reviewers Sonnet 5.5 high (5, same IDs, complete first review); one Sonnet 5.5 high re-reviewer for the 25 clusters the reviewers changed substantively. Two spawn calls were denied once by the auto-mode classifier and went through unchanged on a single retry.
- Review findings (first review, per reviewer): Q40–47 0 substantive/7 minor; Q48–55 Major 1 (Q50 "softmax always > 0" false in float32)/Minor 13; Q56–62 Low 6; Q63–69 Medium 1 (Q68 `:3d` padding)/Low 6; Q70–76 Medium 2 (Q73 Loss also changes, Q74 option scope)/Low 5. Re-review: Low 5 (Q41, Q50, Q56 `layer1`/`layer2` names, Q60, Q74); no High.
- Answer-key doubts: 0. `참고:` notes: Q60 (CrossEntropyLoss also accepts class-probability targets), Q64 (official tutorial puts `zero_grad()` after `step()`). 
- Evidence limits: Q52, Q58, Q64 concept items have no run; Q57 has no official doc page; torchvision is not installed in `.venv` (Normalize/ToTensor from docs); Q42 run used a stand-in dataset.
- Checks: `node scripts/build-explanations.mjs` OK; `npm run check:round` passed all 7 checks (validator pass 76/fail 0, tests, question bank build, lint, type check, site build, template sync 4/4).
- Tokens (`subagent_tokens`): writers 103,413 / 111,506 / 110,490 / 105,834 / 108,744 (sum 539,987); reviewers 130,213 / 122,199 / 112,341 / 113,007 / 114,410 (sum 592,170); re-reviewer 148,570. Total 1,280,727.
- Step 6: no commit, no deploy (not a git repo, local only).

## Round 3: Chapter Ⅲ (`--part 3`, Q77–Q110) — 2026-12-01

- Scope: 34 clusters (choice: Q77, 79, 84, 87, 95, 105, 109, 110; the rest short, mostly 계산). Result: 34 new files, all `reviewed`; 110 of 110 explanation files, all published (`public/data/explanations.json`: 100%). Chapters Ⅰ and Ⅱ were not rewritten.
- Guide: template 2.1.0 table rule; no chapter Ⅲ explanation uses a table.
- Agents: `general-purpose` with the role files as instructions (project agent types not registered). Writers Sonnet 5.5 medium (5: Q77–83, Q84–90, Q91–97, Q98–104, Q105–110); reviewers Sonnet 5.5 high (5, same IDs, complete first review); one Sonnet 5.5 high re-reviewer for the 23 clusters the reviewers changed. Exception to record: once, 4 agents ran at the same time (2 writers/reviewers overlap: writer 4 and writer 5 still running when reviewers 1 and 2 were started) instead of the maximum of 3; no conflicts resulted (disjoint file scopes). Shared-scratchpad name collision (`w.py`) between writers cost one failed run, fixed by separate subfolders; later briefs told agents to use their own subfolder. Reviewer scratch scripts are in `tmp/` (rev-b8, rev-c105, rev-q98-104, review-q77-83, reviewer-q91-97, rerev); safe to delete.
- Review findings (first review, per reviewer): Q77–83 Medium 3/Low 6; Q84–90 Medium 3/Low 6; Q91–97 Medium 4/Low 6; Q98–104 Low 8; Q105–110 Medium 3/Low 7; no High (e.g. Q80 Conv2d bias is per output channel, Q82 cell-by-cell steps, Q91/Q94/Q96 scope and (세로, 가로) order, Q108 32×32 input source). Re-review: Low 8 (Q87, Q94, Q97, Q98, Q100, Q102, Q107, Q110).
- Answer-key doubts: 0. `참고:` notes: none in this chapter.
- Evidence limits: Q77/Q79/Q87/Q109/Q110 concept items have no run (Q87/Q79/Q110 checked by reviewer reruns); MNIST/CIFAR-10 image sizes rest on the textbook (torchvision docs do not state them); Q107 refers to Q106's output (no `contexts` entry).
- Checks: `node scripts/build-explanations.mjs` OK (110/110); `npm run check:round` passed all 7 checks (validator pass 110/fail 0, tests, question bank build, lint, type check, site build, template sync 4/4).
- Tokens (`subagent_tokens`): writers 108,956 / 105,287 / 103,126 / 98,984 / 103,392 (sum 519,745); reviewers 118,476 / 111,397 / 115,492 / 111,239 / 115,840 (sum 572,444); re-reviewer 156,961. Total 1,249,150.
- Step 6: no commit, no deploy (not a git repo, local only).

## Rewrite pilot: beginner depth (Q34, Q60, Q69) — 2026-12-03

- Why: the user knows no PyTorch, cannot read PyTorch code yet, and could not follow Q34's concise explanation; asked for easier, more detailed explanations (exam in two days). Plan: a 3-question pilot, then rewrite rounds by chapter Ⅰ → Ⅱ → Ⅲ.
- Rules: `docs/EXAM_PROFILE.md` "Beginner depth" (labelled `core` paragraphs: 코드 읽기, 원리, 단계별 풀이, 기억할 점; every PyTorch name explained at first use; no skipped arithmetic). Template 2.2.0 → 2.3.0: the validator now ignores one bold label line heading a numbered list, and `maxCoreParagraphs` (exam.config.json, default 4) caps `core` paragraphs; this project sets 6. `currentGuideSince` = 2026-12-03; `scripts/select-round.mjs --part <n> --rewrite` lists the rest.
- Agents: `general-purpose` with the role files (project types not registered). Writer Sonnet 5.5 medium (3 items); reviewer Sonnet 5.5 high (complete first review). Between them the main session moved each section label onto its own line (mechanical, after the validator change) and renamed Q60's example label to `**숫자로 확인**`.
- Review findings: High 1 (Q60 option ④ said the target "must be a class number", contradicting its own 참고 on probability targets; rewritten and run-verified), Medium 6 (Q60 skipped softmax arithmetic, undefined `log`, unexplained 0.8021; Q60 원리 order; Q60 참고 one-hot; Q69 undefined `F`, `relu`, `max_pool2d`), Low 3. All numbers re-run in torch 2.15.0+cpu.
- Length (visible characters): Q34 433 → 1,526; Q60 751 → 1,770; Q69 673 → 2,041 (about 3×).
- Checks: build 110/110 published; `npm run check:round` all 7 OK (validator pass 110/fail 0, unit tests 11, template sync 4/4).
- Tokens (`subagent_tokens`): writer 120,871; reviewer 121,367. Total 242,238.

## Rewrite round: Chapter Ⅰ (`--part 1 --rewrite`, 38 clusters) — 2026-12-04

- Scope: 38 clusters (Q1–Q33, Q35–Q39; Q34 was rewritten in the pilot), all rewritten to beginner depth (`docs/EXAM_PROFILE.md`), all `reviewed` (checkedAt 2026-12-04). Published: 110 of 110.
- Agents: `general-purpose` with `docs/agents/` role files as instructions (project agent types `explanation-writer`/`explanation-reviewer` not registered in this session). Writers Sonnet 5.5 medium (5: 8/8/8/7/7 IDs); reviewers Sonnet 5.5 high (5, same ID batches, complete first review). Never more than 3 agents at a time. Shared scratchpad name collision risk (`gen.py`) noticed after batches 1–4 started; no file mix-up found (answers, verdicts, IDs identical to HEAD for all 38 files).
- Review findings (first review, per reviewer): Q1–8 High 0 / Medium 3 / Low 8; Q9–16 High 0 / Medium 4 / Low 7; Q17–24 High 0 / Medium 5 / Low 11 (major 0); Q25–31 High 0 / Medium 3 / Low 6; Q32–39 High 0 / Medium 6 / Low 4. Total: High 0, Medium 21, Low 36. Typical fixes: unexplained names at first use (`mean()`, `zero_()`, `retain_grad()`, `x.device`, NumPy), a skipped step (Q16 `64-3+1=62`, Q35 chain rule), scope statements (Q13 CPU/GPU mixing, Q5 uninitialized memory, Q39 `zero_grad()` sets grads to `None` by default), missing printed-output blocks (Q18, Q19, Q23, Q24).
- Answer-key doubts: 0. `참고:` notes: Q18/Q19 (output spacing), Q25 (`(20)` vs `torch.Size([20])`), Q31 (NumPy memory sharing scope), Q36 (UserWarning on `b.grad`).
- Evidence limits: Q13 cannot run on CUDA here (meta-device analogy for the 0-dim CPU exception); Q3 THNN rests on the textbook (no official page found); Q1–Q5 concept items have no `answer-verification.json` run (reviewer reruns cover them).
- Format note: short-answer items with numbered steps keep the printed output in a separate labelled paragraph (`**출력**`, `**실제 출력**`, `**출력 결과**`, `**오류 메시지**`) because a code fence inside a numbered list made the validator count lines as sentences.
- Length (visible characters of summary + core + options + prerequisites): average 452 → 1,111 per explanation (2.5×).
- Checks: validator 0 errors on all 38 (concise-length/option warnings allowed); `node scripts/build-explanations.mjs` OK (110/110); `npm run check:round` passed all 7 (validator pass 110/fail 0, unit tests 11, question bank build, lint, type check, site build, template sync 4/4). `question-bank.json` changed only in `generatedAt`; restored.
- Tokens (`subagent_tokens`): writers 120,299 / 135,567 / 128,541 / 120,054 / 128,421 (sum 632,882); reviewers 128,013 / 138,702 / 153,120 / 132,275 / 122,504 (sum 674,614). Total 1,307,496.
