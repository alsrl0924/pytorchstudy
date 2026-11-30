"""First-pass question parser over the layout text of pages 3-40.

Output: source-materials/output-data/questions.auto.json (extraction aid only).
The reviewed, hand-corrected build input is source-data/questions.json.
"""
import json
import re
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
PAGES = ROOT / "source-materials" / "output-data" / "pages"
OUT = ROOT / "source-materials" / "output-data" / "questions.auto.json"

PART_RE = re.compile(r"^(Ⅰ|Ⅱ|Ⅲ)\.\s+(.+)$")
SECTION_RE = re.compile(r"^(\d{1,2})\.\s+([^\[]+)$")
QUESTION_RE = re.compile(r"^(\d{1,3})\.\s*\[(선다형|출력\s*예측|계산)\]\s*(.*)$")
OPTION_RE = re.compile(r"^([①②③④⑤])\s*(.*)$")
ANSWER_RE = re.compile(r"^답\s*:")
KIND = {"선다형": "선다형", "출력예측": "출력 예측", "계산": "계산"}


def collapse(text: str) -> str:
    return re.sub(r"\s+", " ", text).strip()


def lines():
    for page in range(3, 41):
        raw = (PAGES / f"page-{page:02d}.layout.txt").read_text(encoding="utf-8").splitlines()
        content = [l.rstrip() for l in raw if l.strip()]
        if content and "확인" in content[0] and "핵심" in content[0]:
            content = content[1:]
        if content and content[-1].strip().isdigit():
            content = content[:-1]
        for line in content:
            yield page, line


def main():
    questions = []
    part = section = None
    current = None
    in_code = False

    def finish():
        nonlocal current, in_code
        if current:
            current["stem"] = collapse(" ".join(current["stem"]))
            current["code"] = "\n".join(current["code"]).rstrip() or None
            questions.append(current)
        current = None
        in_code = False

    for page, line in lines():
        stripped = line.strip()
        indent = len(line) - len(line.lstrip(" "))
        flat = collapse(stripped)
        if indent == 0 and PART_RE.match(flat):
            finish()
            part = collapse(flat)
            continue
        if indent == 0 and SECTION_RE.match(flat) and not flat.startswith("※"):
            finish()
            section = flat
            continue
        if flat.startswith("■"):
            finish()
            continue
        match = QUESTION_RE.match(flat)
        if match:
            finish()
            current = {
                "number": int(match.group(1)),
                "kind": KIND[re.sub(r"\s+", "", match.group(2))],
                "part": part,
                "section": section,
                "page": page,
                "stem": [match.group(3)],
                "code": [],
                "options": [],
                "answerLine": False,
                "_indent": indent,
                "_codeBase": None,
            }
            continue
        if current is None:
            continue
        if ANSWER_RE.match(flat):
            current["answerLine"] = True
            finish()
            continue
        option = OPTION_RE.match(flat)
        if option and not in_code:
            current["options"].append(collapse(option.group(2)))
            if len(current["options"]) == 4:
                finish()
            continue
        if indent < current["_indent"] or in_code:
            in_code = True
            if current["_codeBase"] is None:
                current["_codeBase"] = indent
            base = min(current["_codeBase"], indent)
            current["code"].append(line[base:])
            continue
        if current["options"]:
            current["options"][-1] += " " + flat
        else:
            current["stem"].append(flat)
    finish()

    OUT.write_text(json.dumps(questions, ensure_ascii=False, indent=2), encoding="utf-8")
    numbers = [q["number"] for q in questions]
    print("count", len(questions), "missing", sorted(set(range(1, 111)) - set(numbers)),
          "dupes", sorted({n for n in numbers if numbers.count(n) > 1}))


if __name__ == "__main__":
    main()
