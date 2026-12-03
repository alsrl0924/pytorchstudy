# Explanation workflow (main session)

Installed from the question-bank template. After install this file belongs to the project: record its own model decisions, baselines and exceptions here.

## Models (defaults from the user's decisions, 2026-11-25/26)

- Claude: writer Sonnet 5.5 medium, reviewer Sonnet 5.5 high. Codex: writer gpt-6.1-terra medium, reviewer gpt-6.2-sol medium.
- Main session: one fresh session per exam round. Claude: Sonnet 5.5, effort high (start it on Sonnet; a model switch only applies from the next turn). Codex: gpt-6.2-sol medium.
- A Haiku 5.5 high writer was tried on the same items and needed more review than Sonnet, so the whole round cost about the same with lower quality; keep Sonnet as writer.
- Set model and effort on every spawn; if unavailable, hold and report, never substitute. Writer and reviewer are different agents (cross-review of another batch is fine). At most 3 at a time. Ask the user before re-running at higher effort.
- Briefs: `docs/agents/`. Claude: spawn `subagent_type` `explanation-writer` / `explanation-reviewer` (`.claude/agents/`; they carry only file, shell and web tools, which keeps each request small). Use `general-purpose` only if these types are not listed, and say so in the round record. Codex: use the project roles in `.codex/agents/` with fresh, non-forked subagents.
- Agent prompts: only the brief path, cluster IDs, packet paths, exact write scope and open points; copy file paths exactly (non-ASCII folder names included). On a Windows PC, never run Linux commands there and present the output as Linux behavior.
- Reporting: no user-facing progress updates while batches run; while waiting for agents, end turns without status text. Send no progress or FYI messages to other sessions either (including the main session); message another session only for a decision you need or a blocker it must act on. When the app asks for a status line during a long wait, give one short line and nothing more. Report once at the end of the round in the user's language, or report a blocker that needs the user's decision. Never ask the user to judge answer keys; report only the count of answer-key doubts (details stay in `review.sources`, documented differences in `참고:` notes). Write AI-only docs, prompts and agent messages in English.

## Procedure

1. Select (this project: rounds go by chapter, there are no exam dates): `node scripts/select-round.mjs --part <n> --list` for the chapter named in `docs/EXPLANATION_STATUS.md` (`--status` shows progress per chapter). `explanation-packet.mjs --select recent` does not apply here.
   - Short-answer questions (출력 예측, 계산) have `"options": []` in the packet; write `"options": []` and `"negativeQuestion": false` (`docs/EXAM_PROFILE.md`). Give writers `source-materials/output-data/answer-verification.json` as evidence for runnable questions, and the packet question's `ref` context from `public/data/question-bank.json` `contexts` when it points to 본문 code.
2. Packets in one call: `node scripts/explanation-packet.mjs --compact <ids>` (same data, smaller; files in `tmp/explanation-packets/compact/`).
3. Writers get 5–10 IDs each, with the brief path, write scope and packet paths only.
4. A reviewer takes the same IDs. The first review is complete, never sampled; after later fixes, re-review the diff and what it affects.
5. `node scripts/build-explanations.mjs` (only `reviewed`/`pilot` are published; `--include-draft` is preview only), then `npm run check:round` (validator, tests, project checks from `exam.config.json` `roundChecks`, type check, build, template sync). If template sync fails, apply the same change to the template file it names, or record why this project differs.
6. Append the round's record to `docs/EXPLANATION_PROGRESS.md` (history, not read routinely), overwrite `docs/EXPLANATION_STATUS.md` with the current state and next exam, commit, and deploy per the project's `AGENTS.md`. Start a round by reading `docs/EXPLANATION_STATUS.md` only. After the final report, archive the round session if the app offers a tool for it; otherwise say in the report that it can be archived.

- Never bulk-change review status or dates. A guideline change does not re-review existing explanations, except in a rewrite round the user asked for (below).
- Reuse a reviewed explanation for a new occurrence only after comparing stem, options, answer and images.

## Rewrite round (only when the user asks for one)

Same models, procedure and checks as a normal round, with these changes. The user asked on 2026-12-03 to rewrite all 110 explanations to the beginner depth in `docs/EXAM_PROFILE.md`, one chapter per round in the order Ⅰ, Ⅱ, Ⅲ, after a 3-question pilot (Q34, Q60, Q69).

1. Select: `node scripts/select-round.mjs --part <n> --rewrite --list` (explanations of that chapter reviewed before `currentGuideSince` in `exam.config.json`; rewritten ones drop out, so a stopped round resumes with the same command; never use `--offset` here).
2. Writers rewrite each existing file in `source-data/explanations/` to the current guide and profile with `review.status: "draft"`. Brief them: the old file is a hint only; keep facts only after re-opening the source; start from the old `review.sources` URLs before searching anew; never change question text, answers or IDs. Point them to the profile's reference explanation.
3. The reviewer does a complete first review as in a new round.
4. Do not build, commit or deploy until every rewritten file in the round is `reviewed`, so the site never loses an explanation; run no other round in this checkout meanwhile. If the round stops early, restore unfinished files with `git checkout -- <file>`.
5. In the final report, show the user two or three before/after examples (`git diff` of the old file) and the average length change. Record the rewrite in `docs/EXPLANATION_STATUS.md` under "Rewritten".

## Tokens

Record the per-agent totals the tool reports (Claude: `subagent_tokens`) in the round record. Split cached/uncached input and output only when the user asks for a comparison. Claim a saving only from a same-target, same-model comparison; never convert character counts into token savings. If an optimization drops source data or causes errors, stop it and re-review.
