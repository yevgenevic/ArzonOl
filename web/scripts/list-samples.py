"""Образцы списка для «Поиска по списку»: static/samples/*.xlsx на трёх языках.

    python3 web/scripts/list-samples.py    (нужен openpyxl)
"""
from pathlib import Path

from openpyxl import Workbook
from openpyxl.styles import Alignment, Font, PatternFill

OUT = Path(__file__).resolve().parent.parent / "static" / "samples"
SAMPLES = {
    "arzonol-spisok.xlsx": ("Список", ("Товар", "Количество"), [
        ("Угловой диван", 1), ("Матрас 160×200", 1), ("Стиральная машина 7 кг", 1),
        ("Ламинат дуб, м²", 20), ("Цемент М400, мешок 50 кг", 10), ("Обои виниловые, рулон", 6)]),
    "arzonol-royxat.xlsx": ("Ro‘yxat", ("Tovar", "Miqdori"), [
        ("Burchak divan", 1), ("Matras 160×200", 1), ("Kir yuvish mashinasi 7 kg", 1),
        ("Laminat dub, m²", 20), ("Sement M400, 50 kg qop", 10), ("Vinil oboy, rulon", 6)]),
    "arzonol-list.xlsx": ("List", ("Product", "Quantity"), [
        ("Corner sofa", 1), ("Mattress 160×200", 1), ("Washing machine 7 kg", 1),
        ("Oak laminate, m²", 20), ("Cement M400, 50 kg bag", 10), ("Vinyl wallpaper, roll", 6)]),
}

OUT.mkdir(parents=True, exist_ok=True)
for name, (title, head, rows) in SAMPLES.items():
    book = Workbook()
    sheet = book.active
    sheet.title = title
    sheet.append(head)
    for row in rows:
        sheet.append(row)
    for cell in sheet[1]:
        cell.font = Font(bold=True, color="FFFFFF", size=13)
        cell.fill = PatternFill("solid", fgColor="00717A")
    for row in sheet.iter_rows(min_row=2):
        for cell in row:
            cell.font = Font(size=13)
    for column in sheet.iter_rows(min_col=2, max_col=2):
        column[0].alignment = Alignment(horizontal="center")
    for i in range(1, sheet.max_row + 1):
        sheet.row_dimensions[i].height = 22
    sheet.column_dimensions["A"].width = 42
    sheet.column_dimensions["B"].width = 16
    sheet.freeze_panes = "A2"
    book.save(OUT / name)
