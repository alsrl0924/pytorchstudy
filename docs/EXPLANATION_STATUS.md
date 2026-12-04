# Explanation status (current only)

Read this at the start of a round instead of the history log. Overwrite it at the end of each round; keep it short. Full history: `docs/EXPLANATION_PROGRESS.md` (append-only, do not read it for routine work).

- Updated: 2026-12-04
- Chapters with every question explained: Ⅰ (39), Ⅱ (37), Ⅲ (34): all 110 of 110 questions, all `reviewed`, published (`public/data/explanations.json`).
- Rewrite to beginner depth (`docs/EXAM_PROFILE.md`) is complete: all 110 rewritten (pilot Q34, Q60, Q69 on 2026-12-03; chapters Ⅰ, Ⅱ, Ⅲ on 2026-12-04, answer-key doubts 0 each). No rewrite round is left (`select-round.mjs --status`: 0 still on the guide before 2026-12-03). Next work comes only from a new user request.
- Checks: `npm run check:round` passes all 7 checks (validator 110/0, unit tests 11, template sync 4/4). Deployed to GitHub Pages (`alsrl0924/pytorchstudy`, see `AGENTS.md`).
- Setup: see `docs/AGENT_WORKFLOW.md`. Project agent types `explanation-writer` / `explanation-reviewer` may not be registered in a session; then use `general-purpose` with the role files as instructions and say so in the round record.
- Open points: answer-key doubts stay in `review.sources` (Ⅰ: 0, Ⅱ: 0, Ⅲ: 0). Evidence limits: some concept questions have no PyTorch run; MNIST/CIFAR-10 image facts rest on the textbook. `tmp/` holds reviewer scratch scripts (safe to delete). Write scratch scripts as `.mjs`/`.py` outside `tmp/` or lint-clean (`.cjs` in `tmp/` fails `npm run lint`). If an agent's write into `source-data/explanations/` is refused by a hook, stop and ask the user; do not copy around it.
