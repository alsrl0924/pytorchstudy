# Explanation status (current only)

Read this at the start of a round instead of the history log. Overwrite it at the end of each round; keep it short. Full history: `docs/EXPLANATION_PROGRESS.md` (append-only, do not read it for routine work).

- Updated: 2026-12-04
- Chapters with every question explained: Ⅰ (39), Ⅱ (37), Ⅲ (34): all 110 of 110 questions, all `reviewed`, published (`public/data/explanations.json`).
- Next: rewrite round Ⅲ (`node scripts/select-round.mjs --part 3 --rewrite --list`, 34 left), per "Rewrite round" in `docs/AGENT_WORKFLOW.md`. One round at a time in this checkout; Ⅰ and Ⅱ deployed 2026-12-04.
- Checks: `npm run check:round` passes all 7 checks (validator 110/0, template sync 4/4). Deployed 2026-12-01 to GitHub Pages (`alsrl0924/pytorchstudy`, see `AGENTS.md`).
- Setup: see `docs/AGENT_WORKFLOW.md`. Project agent types `explanation-writer` / `explanation-reviewer` may not be registered in a session; then use `general-purpose` with the role files as instructions and say so in the round record.
- Open points: answer-key doubts stay in `review.sources` (Ⅰ: 0, Ⅱ: 0, Ⅲ: 0). Evidence limits: some concept questions have no PyTorch run; MNIST/CIFAR-10 image facts rest on the textbook. `tmp/` holds reviewer scratch scripts (safe to delete).
- Rewritten (beginner depth, `docs/EXAM_PROFILE.md`): pilot Q34, Q60, Q69 (2026-12-03); chapter Ⅰ all 39 and chapter Ⅱ all 37 (rounds 2026-12-04, answer-key doubts 0 each). Still on the concise guide: Ⅲ (34) (`select-round.mjs --status`). Write scratch scripts as `.mjs`/`.py` outside `tmp/` or lint-clean (`.cjs` in `tmp/` fails `npm run lint`).
