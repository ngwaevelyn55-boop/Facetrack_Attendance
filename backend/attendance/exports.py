"""
Attendance export utilities — PDF (ReportLab) and Excel (openpyxl).
"""
import io
from django.http import HttpResponse


def export_attendance_excel(session):
    from openpyxl import Workbook
    from .models import AttendanceRecord

    wb = Workbook()
    ws = wb.active
    ws.title = f"Session {session.id}"
    ws.append(["Matric No", "Name", "Mark", "Override", "Marked At"])

    records = AttendanceRecord.objects.filter(session=session).select_related("student__user")
    for r in records:
        ws.append([
            r.student.matric_number,
            r.student.user.get_full_name(),
            r.mark,
            "Yes" if r.is_override else "No",
            r.marked_at.strftime("%Y-%m-%d %H:%M"),
        ])

    buf = io.BytesIO()
    wb.save(buf)
    buf.seek(0)
    response = HttpResponse(
        buf.read(),
        content_type="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"
    )
    response["Content-Disposition"] = f'attachment; filename="attendance_session_{session.id}.xlsx"'
    return response


def export_attendance_pdf(session):
    from reportlab.lib.pagesizes import A4
    from reportlab.platypus import SimpleDocTemplate, Table, TableStyle, Paragraph
    from reportlab.lib import colors
    from reportlab.lib.styles import getSampleStyleSheet
    from .models import AttendanceRecord

    buf = io.BytesIO()
    doc = SimpleDocTemplate(buf, pagesize=A4)
    styles = getSampleStyleSheet()
    elements = []

    elements.append(Paragraph(f"Attendance Report — {session.course.code}", styles["Title"]))
    elements.append(Paragraph(f"Session #{session.id} | {session.started_at.strftime('%Y-%m-%d %H:%M')}", styles["Normal"]))

    data = [["Matric No", "Name", "Mark", "Override"]]
    records = AttendanceRecord.objects.filter(session=session).select_related("student__user")
    for r in records:
        data.append([
            r.student.matric_number,
            r.student.user.get_full_name(),
            r.mark.upper(),
            "Yes" if r.is_override else "No",
        ])

    table = Table(data, colWidths=[100, 200, 80, 80])
    table.setStyle(TableStyle([
        ("BACKGROUND", (0, 0), (-1, 0), colors.HexColor("#1E293B")),
        ("TEXTCOLOR", (0, 0), (-1, 0), colors.white),
        ("FONTNAME", (0, 0), (-1, 0), "Helvetica-Bold"),
        ("ROWBACKGROUNDS", (0, 1), (-1, -1), [colors.white, colors.HexColor("#F3F4F6")]),
        ("GRID", (0, 0), (-1, -1), 0.5, colors.HexColor("#E5E7EB")),
        ("FONTSIZE", (0, 0), (-1, -1), 9),
    ]))
    elements.append(table)
    doc.build(elements)

    buf.seek(0)
    response = HttpResponse(buf.read(), content_type="application/pdf")
    response["Content-Disposition"] = f'attachment; filename="attendance_session_{session.id}.pdf"'
    return response
