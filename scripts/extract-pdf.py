"""Extract per-page text from the source PDF (layout and plain modes).

Output: source-materials/output-data/pages/page-XX.layout.txt / page-XX.plain.txt
The layout text keeps code line breaks and reading order; the plain text keeps
the source's own spacing and is used for word-by-word source comparison.
"""
from pathlib import Path

import pypdf

ROOT = Path(__file__).resolve().parent.parent
PDF = ROOT / "source-materials" / "pdf" / "PyTorch_CNN_핵심정리.pdf"
OUT = ROOT / "source-materials" / "output-data" / "pages"


def main() -> None:
    OUT.mkdir(parents=True, exist_ok=True)
    reader = pypdf.PdfReader(str(PDF))
    for index, page in enumerate(reader.pages, start=1):
        layout = page.extract_text(extraction_mode="layout")
        plain = page.extract_text()
        (OUT / f"page-{index:02d}.layout.txt").write_text(layout, encoding="utf-8")
        (OUT / f"page-{index:02d}.plain.txt").write_text(plain, encoding="utf-8")
    print(f"pages: {len(reader.pages)} -> {OUT}")


if __name__ == "__main__":
    main()
