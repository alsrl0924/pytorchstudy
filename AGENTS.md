# Project rules

Question-bank study app for the textbook handout 「PyTorch와 CNN 핵심 정리와 확인 문제」 (110 questions). Explanation work: `docs/AGENT_WORKFLOW.md`; current state: `docs/EXPLANATION_STATUS.md`. History logs are read only when needed.

- Location: this folder lives in `E:\대학교 폴더\최근의\파이토치\.claude\`, whose parent holds the instructor's originals. Never write outside this app folder except the parent project's `.claude/launch.json` (dev server). The source PDF copy is `source-materials/pdf/` (read-only).
- Deploy: GitHub Pages from `https://github.com/alsrl0924/pytorchstudy` (public, branch `main`, `.github/workflows/deploy-pages.yml`); site `https://alsrl0924.github.io/pytorchstudy/` (noindex). `source-materials/pdf/` and `source-materials/output-data/pages/` (the instructor's full text) stay out of git. When a requested site change passes its checks, deploy and verify the live result, unless the user says local only. No redeploy for doc-only changes.
- Never change question text beyond typos, spacing, line breaks and display characters, and never change answers or IDs. Correction notes appear only after grading.
- AI never adds multiple-answer, no-answer or source-error claims the source does not make. The textbook answer (appendix 2) is the grading basis. Documented differences from official sources or real PyTorch runs go in a `참고:` note (`docs/EXPLANATION_GUIDE.md`), never as a dispute.
- Data pipeline: `python scripts/build-question-bank.py` builds `public/data/question-bank.json` from `source-data/` and checks it against the PDF text; `npm run data:verify` reruns the PyTorch answer checks (needs `.venv` with CPU torch and numpy).
- If a specified model is unavailable, report it; never substitute.
- Language: reply to the user in Korean. Write AI-only docs, agent prompts, agent-to-agent messages and internal reasoning in English.
- Shared rules come from the question-bank template; apply rule changes that hold for every exam there too (`npm run check:round` reports drift).
