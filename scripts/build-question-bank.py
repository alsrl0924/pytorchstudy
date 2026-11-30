"""Build public/data/question-bank.json from the PDF and source-data inputs.

Inputs:
  source-data/questions.json   stems, options, code (verbatim, checked here)
  source-data/answer-keys.json answer cell boundaries (answers come from the PDF)
  source-data/contexts.json    본문 blocks that questions refer to
Checks (the build fails on any error):
  - 110 questions, 34 with four options, 110 answers and explanations
  - every stem, option and code block occurs in the PDF plain text of its page
    (whitespace-insensitive); stems and options take the PDF's own spacing
  - clusterIds are unique
Report: source-materials/output-data/build-report.json
"""
import hashlib
import json
import re
import sys
from datetime import datetime, timezone
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
PAGES = ROOT / "source-materials" / "output-data" / "pages"
SOURCE = ROOT / "source-data"
OUT = ROOT / "public" / "data" / "question-bank.json"
REPORT = ROOT / "source-materials" / "output-data" / "build-report.json"
PDF_NAME = "PyTorch_CNN_핵심정리.pdf"
CIRCLED = "①②③④⑤"
HEADER_RE = re.compile(r"^PyTorch와\s*CNN\s*핵심\s*정리와\s*&\s*확인\s*문제\s*$")

errors: list[str] = []
warnings: list[str] = []


def read_json(name):
    return json.loads((SOURCE / name).read_text(encoding="utf-8"))


def page_text(page: int, mode: str) -> str:
    return (PAGES / f"page-{page:02d}.{mode}.txt").read_text(encoding="utf-8")


def plain_body(page: int) -> str:
    lines = page_text(page, "plain").splitlines()
    kept = [l for l in lines if not HEADER_RE.match(l.strip()) and not re.fullmatch(r"\s*\d+\s*", l)]
    return "\n".join(kept)


def squeeze(text: str) -> tuple[str, list[int]]:
    """Text without whitespace, plus a map from each kept char to its source index."""
    chars, index = [], []
    for i, ch in enumerate(text):
        if not ch.isspace():
            chars.append(ch)
            index.append(i)
    return "".join(chars), index


def collapse(text: str) -> str:
    return re.sub(r"\s+", " ", text).strip()


def find_in_pages(fragment: str, pages: list[int]):
    """Locate fragment (ignoring whitespace) in the plain text of pages; return source-spaced text."""
    target, _ = squeeze(fragment)
    for page in pages:
        body = plain_body(page)
        flat, index = squeeze(body)
        pos = flat.find(target)
        if pos >= 0:
            start, end = index[pos], index[pos + len(target) - 1] + 1
            return page, body[start:end]
    return None, None


def cut_context(spec) -> str:
    lines = page_text(spec["page"], "layout").splitlines()
    seen, start = 0, None
    for i, line in enumerate(lines):
        if spec["start"] in line:
            seen += 1
            if seen == spec.get("occurrence", 1):
                start = i
                break
    if start is None:
        raise ValueError(f"context start not found: {spec}")
    end = next(i for i in range(start, len(lines)) if spec["end"] in lines[i])
    block = [l for l in lines[start:end + 1] if l.strip()]
    if spec.get("table"):
        return "\n".join(collapse(l) for l in block)
    base = min(len(l) - len(l.lstrip(" ")) for l in block)
    return "\n".join(l[base:].rstrip() for l in block)


def answer_rows(keys: dict) -> dict:
    """Split the appendix table (plain text, pages 42-47) into answer and explanation per row."""
    text = "\n".join(plain_body(p) for p in range(42, 48))
    text = re.sub(r"부록\s*2\.\s*정답과\s*해설", " ", text)
    text = re.sub(r"(Ⅰ|Ⅱ|Ⅲ)\.[^\n]*?번호\s*정답\s*해설", " ", text)
    text = re.sub(r"번호\s*정답\s*해설", " ", text)
    flat, index = squeeze(text)
    spans, pos = {}, 0
    for n in range(1, 111):
        marker = squeeze(f"{n}{keys[str(n)]}")[0]
        found = flat.find(marker, pos)
        if found < 0:
            errors.append(f"answer row {n} not found in appendix")
            return {}
        spans[n] = (found, found + len(str(n)), found + len(marker))
        pos = found + len(marker)
    rows = {}
    for n in range(1, 111):
        _, answer_start, answer_end = spans[n]
        expl_end = spans[n + 1][0] if n < 110 else len(flat)
        answer = text[index[answer_start]:index[answer_end - 1] + 1]
        explanation = text[index[answer_end]:index[expl_end - 1] + 1]
        rows[n] = {"answer": collapse(answer), "explanation": collapse(explanation)}
    return rows


def split_answer(answer: str) -> list[dict]:
    labelled = re.findall(r"\((가|나|다|라)\)\s*([^()]+?)(?=\s*\((?:가|나|다|라)\)|$)", answer)
    if labelled:
        return [{"label": f"({l})", "text": t.strip()} for l, t in labelled]
    parts = [p.strip() for p in answer.split(" / ")]
    if len(parts) == 1:
        return [{"label": None, "text": answer}]
    return [{"label": str(i + 1), "text": p} for i, p in enumerate(parts)]


def cluster_id(stem: str, code: str | None, options: list[str]) -> str:
    normalized = squeeze(" ".join([stem, code or "", *options]))[0]
    return hashlib.sha1(normalized.encode("utf-8")).hexdigest()[:16]


def main():
    questions_doc = read_json("questions.json")
    keys = read_json("answer-keys.json")
    contexts_doc = read_json("contexts.json")["contexts"]

    contexts = {}
    for key, spec in contexts_doc.items():
        try:
            contexts[key] = {"id": key, "label": spec["label"], "page": spec["page"],
                             "kind": "table" if spec.get("table") else "code", "text": cut_context(spec)}
        except (ValueError, StopIteration) as exc:
            errors.append(f"context {key}: {exc}")

    rows = answer_rows(keys)
    parts = questions_doc["parts"]
    sections, section_ids = [], {}
    out = []
    spacing_fixes = []
    for q in questions_doc["questions"]:
        n = q["number"]
        qid = f"q{n:03d}"
        pages = [q["page"], q["page"] + 1]
        _, stem = find_in_pages(q["stem"], pages)
        if stem is None:
            errors.append(f"{qid}: stem not found in PDF")
            stem = q["stem"]
        stem = collapse(stem)
        if stem != q["stem"]:
            spacing_fixes.append({"id": qid, "field": "stem", "input": q["stem"], "pdf": stem})
        options = []
        for i, option in enumerate(q.get("options", [])):
            _, found = find_in_pages(CIRCLED[i] + option, pages)
            if found is None:
                errors.append(f"{qid}: option {i + 1} not found in PDF")
                options.append(option)
            else:
                options.append(collapse(found)[1:].strip())
        if q.get("code"):
            page, found = find_in_pages(q["code"], pages)
            if found is None:
                errors.append(f"{qid}: code block not found in PDF")

        section_key = (q["part"], q["section"])
        if section_key not in section_ids:
            index_in_part = sum(1 for s in sections if s["part"] == q["part"]) + 1
            section_ids[section_key] = f"{q['part']}-{index_in_part}"
            sections.append({"id": section_ids[section_key], "part": q["part"], "title": q["section"]})

        row = rows.get(n, {"answer": keys[str(n)], "explanation": ""})
        if not row["explanation"]:
            errors.append(f"{qid}: empty source explanation")
        is_choice = q["kind"] == "선다형"
        item = {
            "id": qid,
            "clusterId": cluster_id(stem, q.get("code"), options),
            "number": n,
            "part": q["part"],
            "section": section_ids[section_key],
            "kind": q["kind"],
            "type": "choice" if is_choice else "short",
            "stem": stem,
            "code": q.get("code"),
            "ref": q.get("ref"),
            "sourceExplanation": row["explanation"],
            "sourceFile": PDF_NAME,
            "page": q["page"],
        }
        if is_choice:
            if len(options) != 4:
                errors.append(f"{qid}: expected 4 options, got {len(options)}")
            mark = row["answer"].strip()
            if mark not in CIRCLED:
                errors.append(f"{qid}: choice answer is not a circled number: {mark}")
            item["options"] = options
            item["answer"] = CIRCLED.index(mark) + 1 if mark in CIRCLED else 0
        else:
            if q.get("options"):
                errors.append(f"{qid}: short question has options")
            # Empty options let the shared template tools (packet, validator, build-explanations)
            # handle short questions: the explanation then has `"options": []`.
            item["options"] = []
            item["answerText"] = row["answer"]
            item["answerParts"] = split_answer(row["answer"])
        item["subject"] = parts[q["part"] - 1]["title"]
        out.append({k: v for k, v in item.items() if v is not None})

    ids = [q["clusterId"] for q in out]
    if len(set(ids)) != len(ids):
        errors.append("duplicate clusterIds")
    for q in out:
        ref = q.get("ref", {})
        if "context" in ref and ref["context"] not in contexts:
            errors.append(f"{q['id']}: unknown context {ref['context']}")
        if "question" in ref:
            ref["question"] = f"q{ref['question']:03d}"

    choice = sum(1 for q in out if q["type"] == "choice")
    counts = {"questions": len(out), "choice": choice, "short": len(out) - choice,
              "outputPrediction": sum(1 for q in out if q["kind"] == "출력 예측"),
              "calculation": sum(1 for q in out if q["kind"] == "계산")}
    if counts["questions"] != 110 or choice != 34:
        errors.append(f"unexpected counts: {counts}")

    bank = {
        "meta": {
            "examId": "pytorch-cnn",
            "examName": "PyTorch와 CNN 확인 문제",
            "generatedAt": datetime.now(timezone.utc).isoformat(timespec="seconds"),
            "sourceFile": PDF_NAME,
            "sourceLabel": "교재 PDF 원문",
            **counts,
        },
        "parts": parts,
        "sections": sections,
        "contexts": list(contexts.values()),
        # Template compatibility: one cluster per question, no exam sittings or frequency grades.
        "exams": [],
        "clusters": [
            {"id": q["clusterId"], "subject": q["subject"], "representativeId": q["id"], "occurrenceIds": [q["id"]]}
            for q in out
        ],
        "questions": out,
    }
    report = {"counts": counts, "errors": errors, "warnings": warnings, "spacingFromPdf": spacing_fixes}
    REPORT.write_text(json.dumps(report, ensure_ascii=False, indent=2), encoding="utf-8")
    if errors:
        print("BUILD FAILED")
        for e in errors:
            print(" -", e)
        sys.exit(1)
    OUT.parent.mkdir(parents=True, exist_ok=True)
    OUT.write_text(json.dumps(bank, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
    print(f"ok: {counts}; sections {len(sections)}; contexts {len(contexts)}; spacing taken from PDF: {len(spacing_fixes)}")


if __name__ == "__main__":
    main()
