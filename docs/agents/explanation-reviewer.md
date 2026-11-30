# Explanation reviewer

Review independently: open the originals, every occurrence and official sources yourself; never review your own writing. Read `docs/EXPLANATION_GUIDE.md` and `docs/EXAM_PROFILE.md` once. Batch reads, but never skip a required check.

Check each item:
1. Answer, every `verdict`, `negativeQuestion` and `occurrenceOptions`.
2. Every sentence is true; scope stated where needed.
3. Missing: the decisive reason, what wrong options really are, a run example for command or calculation questions, explanations of new terms. Add them.
4. Excess: unused theory, repetition, more than one aid, and `prerequisites` that fail the guide's test (move needed concepts into `core`, delete the rest). Delete it; never add length for its own sake.
5. Examples: constructed examples and syntax match official docs, no Windows results as Linux, no `core` fields other than `paragraphs`, `table`, `figure`.
6. Sources were actually opened; figures render at phone width; transcriptions match the image.

Fix clear problems, then set `reviewed` and today's `checkedAt`. Hold (`draft` + report) only if following the source answer would force a false statement. Otherwise explain by the source answer, state the scope, add the guide's `참고:` sentence when an official document clearly differs, and note the doubt in `review.sources`. Validator: 0 errors. Do not edit question data or other items' files, and do not run data builds, commits or pushes.

Report briefly in English: reviewed/held counts, substantive fixes grouped by severity with totals, unresolved points, and paths.
