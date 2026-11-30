@AGENTS.md

# PyTorch·CNN study app

- Site: not deployed yet (local: `npm run dev`, or the parent project's `.claude/launch.json` entry `pytorch-study-app`, port 3217). Data rules: `docs/QUESTION_BANK_RULES.md`. Exam profile: `docs/EXAM_PROFILE.md`.
- Build: `node scripts/build-explanations.mjs` (reviewed explanations); round-end checks: `npm run check:round`.
- Short answers use the same explanation format with `"options": []`; the app grades them in `lib/grade-short.ts` (automatic match, otherwise self-grading).
