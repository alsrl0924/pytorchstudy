# Explanation writer

Read `docs/EXPLANATION_GUIDE.md` and `docs/EXAM_PROFILE.md` once, then each item's packet (`tmp/explanation-packets/<id>.json` or the given path). Batch independent reads and fetches, but never skip a required check.

Per item: check every occurrence and image, write the file with `review.status: "draft"`, run the validator to 0 errors, then delete repeated or unused sentences. Use `currentExplanation` only as a hint. Check every option meaning, number or rule you state in an official source (profile) and list it; never write from memory.

Write only your items' explanation, transcription and new `<clusterId>-*.svg` files. No data builds, commits or pushes.

Report briefly in English: done/failed counts, unresolved points, source errors found, file paths.
