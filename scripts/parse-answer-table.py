"""Parse the answer/explanation table (appendix 2, pages 42-47) by text position.

Each table row has three cells: number, answer, explanation. Cell text runs are
grouped by x position (column) and assigned to the row whose number is
vertically nearest. Output: source-materials/output-data/answer-table.auto.json
This is an extraction aid; the build input is source-data/answers.json after a
manual check against the PDF.
"""
import json
import re
from pathlib import Path

import pypdf

ROOT = Path(__file__).resolve().parent.parent
PDF = ROOT / "source-materials" / "pdf" / "PyTorch_CNN_핵심정리.pdf"
OUT = ROOT / "source-materials" / "output-data" / "answer-table.auto.json"
PAGES = range(42, 48)
NUMBER_MAX_X = 95.0


def page_runs(page):
    runs = []

    def visit(text, cm, tm, font_dict, font_size):
        if not text:
            return
        m = pypdf.mult(tm, cm)
        runs.append([m[4], m[5], text])

    page.extract_text(visitor_text=visit)
    return runs


def resolve_unpositioned(runs):
    """Runs at (0, 841) start a cell; place them before the next positioned run."""
    fixed = []
    for i, (x, y, text) in enumerate(runs):
        if x == 0.0 and y > 800:
            nxt = next(((nx, ny) for nx, ny, nt in runs[i + 1:] if not (nx == 0.0 and ny > 800)), None)
            if nxt is None:
                continue
            fixed.append([nxt[0] - 0.01, nxt[1], text, True])
        else:
            fixed.append([x, y, text, False])
    return fixed


def main():
    reader = pypdf.PdfReader(str(PDF))
    rows = {}
    for page_no in PAGES:
        runs = resolve_unpositioned(page_runs(reader.pages[page_no - 1]))
        header = [r for r in runs if r[2].strip() in ("정답", "해설")]
        answer_x = next(r[0] for r in runs if r[2].strip() == "정답") - 70
        # explanation column starts at the smallest x of runs right of the answer header area
        body = [r for r in runs if 60 < r[1] < 700 and r[2].strip()]
        numbers = [r for r in body if r[0] < NUMBER_MAX_X and re.fullmatch(r"\d{1,3}", r[2].strip())]
        expl_x = min(r[0] for r in body if r[0] > 200 and not r[3])
        for r in body:
            if r in numbers or r[0] < answer_x:
                continue
            nearest = min(numbers, key=lambda n: abs(n[1] - r[1]))
            num = int(nearest[2].strip())
            column = "explanation" if r[0] >= expl_x - 1 else "answer"
            rows.setdefault(num, {"page": page_no, "answer": [], "explanation": []})
            rows[num][column].append((round(-r[1], 1), r[0], r[2]))
        del header
    result = {}
    for num in sorted(rows):
        cell = rows[num]
        out = {"page": cell["page"]}
        for column in ("answer", "explanation"):
            parts = sorted(cell[column])
            text = "".join(p[2] for p in parts)
            out[column] = re.sub(r"\s+", " ", text).strip()
        result[str(num)] = out
    OUT.write_text(json.dumps(result, ensure_ascii=False, indent=2), encoding="utf-8")
    missing = [n for n in range(1, 111) if str(n) not in result]
    print(f"rows: {len(result)}, missing: {missing}")
    for num, cell in result.items():
        print(f"{num:>3} | {cell['answer']} || {cell['explanation']}")


if __name__ == "__main__":
    main()
