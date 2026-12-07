from datetime import date, datetime
from io import BytesIO

from fastapi import APIRouter, Depends, Query
from fastapi.responses import StreamingResponse
from sqlalchemy.orm import Session
from openpyxl import Workbook
from openpyxl.styles import Font, PatternFill
from openpyxl.utils import get_column_letter
from reportlab.lib import colors
from reportlab.lib.pagesizes import A4, landscape
from reportlab.lib.styles import getSampleStyleSheet
from reportlab.platypus import SimpleDocTemplate, Paragraph, Spacer, Table, TableStyle

from app.database.connection import get_db
from app.core.dependencies import get_current_user
from app.models.record import Record
from app.models.user import User


router = APIRouter(prefix="/api/reports", tags=["Reports"])


def report_records(db: Session, record_type: str | None, status: str | None, from_date: date | None, to_date: date | None):
    query = db.query(Record)
    if record_type in {"Task", "Issue"}:
        query = query.filter(Record.type == record_type)
    else:
        query = query.filter(Record.type.in_(["Task", "Issue"]))
    if status:
        query = query.filter(Record.status == status)
    if from_date:
        query = query.filter(Record.due_date >= from_date)
    if to_date:
        query = query.filter(Record.due_date <= to_date)
    return query.order_by(Record.id.asc()).all()


def record_row(record: Record):
    return [
        record.title,
        record.type,
        record.status,
        record.priority,
        record.assigned_to or "",
        record.team or record.department or "",
        record.start_date.strftime("%d/%m/%Y") if record.start_date else "",
        record.due_date.strftime("%d/%m/%Y") if record.due_date else "",
        record.contact_person or "",
        record.contact_email or "",
    ]


@router.get("/export/excel")
def export_excel(
    record_type: str | None = Query(default=None),
    status: str | None = Query(default=None),
    from_date: date | None = Query(default=None),
    to_date: date | None = Query(default=None),
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    records = report_records(db, record_type, status, from_date, to_date)
    workbook = Workbook()
    sheet = workbook.active
    sheet.title = "Records Report"
    sheet.append(["Operations Records Report"])
    sheet.append(["Generation date", datetime.now().strftime("%d/%m/%Y")])
    headers = ["Title", "Type", "Status", "Priority", "Assigned user", "Team/department", "Start date", "Due date", "Contact", "Contact email"]
    sheet.append(headers)
    sheet["A1"].font = Font(size=16, bold=True)
    for cell in sheet[3]:
        cell.font = Font(bold=True, color="FFFFFF")
        cell.fill = PatternFill("solid", fgColor="1F4E78")
    for record in records:
        sheet.append(record_row(record))
    for column in range(1, len(headers) + 1):
        max_length = max(len(str(sheet.cell(row=row, column=column).value or "")) for row in range(1, sheet.max_row + 1))
        sheet.column_dimensions[get_column_letter(column)].width = min(max(max_length + 2, 12), 40)

    output = BytesIO()
    workbook.save(output)
    output.seek(0)
    return StreamingResponse(
        output,
        media_type="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
        headers={"Content-Disposition": "attachment; filename=opstrack-records.xlsx"},
    )


@router.get("/export/pdf")
def export_pdf(
    record_type: str | None = Query(default=None),
    status: str | None = Query(default=None),
    from_date: date | None = Query(default=None),
    to_date: date | None = Query(default=None),
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    records = report_records(db, record_type, status, from_date, to_date)
    output = BytesIO()
    styles = getSampleStyleSheet()
    document = SimpleDocTemplate(output, pagesize=landscape(A4))
    story = [
        Paragraph("Operations Records Report", styles["Title"]),
        Paragraph(f"Generation date: {datetime.now().strftime('%d/%m/%Y')}", styles["Normal"]),
        Paragraph(
            f"Filters: Type={record_type or 'Task/Issue'}; Status={status or 'All'}; "
            f"From={from_date.strftime('%d/%m/%Y') if from_date else 'All'}; "
            f"To={to_date.strftime('%d/%m/%Y') if to_date else 'All'}",
            styles["Normal"],
        ),
        Spacer(1, 12),
        Paragraph(f"Summary: {len(records)} record(s)", styles["Heading2"]),
        Spacer(1, 8),
    ]
    table_data = [["Title", "Type", "Status", "Priority", "Assigned", "Team", "Due", "Contact"]]
    table_data.extend([[r.title, r.type, r.status, r.priority, r.assigned_to or "", r.team or r.department or "", r.due_date.strftime("%d/%m/%Y") if r.due_date else "", r.contact_person or ""] for r in records])
    table = Table(table_data, repeatRows=1)
    table.setStyle(TableStyle([
        ("BACKGROUND", (0, 0), (-1, 0), colors.HexColor("#1F4E78")),
        ("TEXTCOLOR", (0, 0), (-1, 0), colors.white),
        ("FONTNAME", (0, 0), (-1, 0), "Helvetica-Bold"),
        ("GRID", (0, 0), (-1, -1), 0.25, colors.grey),
        ("FONTSIZE", (0, 0), (-1, -1), 7),
        ("VALIGN", (0, 0), (-1, -1), "TOP"),
    ]))
    story.append(table)
    document.build(story)
    output.seek(0)
    return StreamingResponse(output, media_type="application/pdf", headers={"Content-Disposition": "attachment; filename=opstrack-records.pdf"})
