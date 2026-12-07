import jsPDF from 'jspdf';
import autoTable from 'jspdf-autotable';
import * as XLSX from 'xlsx';
import type { ReportModel } from './donorPeriodReportModel';

/** A4, same order as the screen, nothing under 10pt, table rows never split across pages. */
export function reportPdf(model: ReportModel, orgName: string): jsPDF {
  const doc = new jsPDF('p', 'mm', 'a4');
  const PW = doc.internal.pageSize.getWidth(); const PH = doc.internal.pageSize.getHeight(); const M = 16; const CW = PW - 2 * M;
  const teal: [number, number, number] = [15, 123, 108]; const ink: [number, number, number] = [33, 37, 41]; const grey: [number, number, number] = [100, 100, 100];
  let y = M;
  doc.setFillColor(...teal); doc.rect(M, y, CW, 12, 'F');
  doc.setTextColor(255, 255, 255); doc.setFont('helvetica', 'bold'); doc.setFontSize(12); doc.text(orgName, M + 4, y + 8);
  y += 19;
  doc.setTextColor(...ink); doc.setFontSize(16); const t = doc.splitTextToSize(model.title, CW); doc.text(t, M, y); y += t.length * 7;
  doc.setFont('helvetica', 'normal'); doc.setFontSize(10.5); doc.setTextColor(...grey); doc.text(model.subtitle, M, y); y += 8;
  if (model.tiles.length) {
    const w = (CW - 9) / 4;
    model.tiles.forEach((tile, i) => {
      const x = M + i * (w + 3);
      doc.setFillColor(240, 247, 246); doc.roundedRect(x, y, w, 24, 2, 2, 'F');
      doc.setFont('helvetica', 'bold'); doc.setFontSize(10); doc.setTextColor(...teal); doc.text(tile.label.toUpperCase(), x + 3, y + 6, { maxWidth: w - 6 });
      doc.setFontSize(11); doc.setTextColor(...ink); doc.text(doc.splitTextToSize(tile.value, w - 6).slice(0, 2), x + 3, y + 12);
      doc.setFont('helvetica', 'normal'); doc.setFontSize(10); doc.setTextColor(...grey); doc.text(doc.splitTextToSize(`All time: ${tile.allTime}`, w - 6).slice(0, 1), x + 3, y + 21);
    });
    y += 31;
  }
  for (const s of model.sections) {
    if (y + 22 > PH - M) { doc.addPage(); y = M; }
    doc.setFont('helvetica', 'bold'); doc.setFontSize(12); doc.setTextColor(...teal); doc.text(s.title.toUpperCase(), M, y); y += 2;
    doc.setDrawColor(...teal); doc.setLineWidth(0.3); doc.line(M, y, PW - M, y); y += 5;
    if (s.note) { doc.setFont('helvetica', 'italic'); doc.setFontSize(10); doc.setTextColor(...grey); doc.text(s.note, M, y); y += 5; }
    if (!s.rows.length) { doc.setFont('helvetica', 'normal'); doc.setFontSize(10.5); doc.setTextColor(...grey); doc.text(s.empty, M, y + 1); y += 10; continue; }
    autoTable(doc, {
      startY: y, head: [s.headers], body: s.rows, margin: { left: M, right: M }, rowPageBreak: 'avoid',
      styles: { fontSize: 10, cellPadding: 2, textColor: ink }, headStyles: { fillColor: teal, textColor: 255, fontSize: 10 },
    });
    y = (doc as any).lastAutoTable.finalY + 9;
  }
  if (model.closing) {
    if (y + 10 > PH - M) { doc.addPage(); y = M; }
    doc.setFont('helvetica', 'italic'); doc.setFontSize(10.5); doc.setTextColor(...teal); doc.text(model.closing, M, y);
  }
  return doc;
}

/** One sheet per section, raw values as shown. */
export function reportWorkbook(model: ReportModel): XLSX.WorkBook {
  const wb = XLSX.utils.book_new();
  const safe = (n: string, used: Set<string>) => { let s = n.replace(/[\\/?*[\]:]/g, ' ').slice(0, 28); while (used.has(s)) s = `${s.slice(0, 26)}_`; used.add(s); return s; };
  const used = new Set<string>();
  if (model.tiles.length) XLSX.utils.book_append_sheet(wb, XLSX.utils.aoa_to_sheet([['Measure', 'This period', 'All time'], ...model.tiles.map((t) => [t.label, t.value, t.allTime])]), safe('Summary', used));
  for (const s of model.sections) {
    const esc = (v: string) => (/^[=+\-@]/.test(v) ? `'${v}` : v);
    XLSX.utils.book_append_sheet(wb, XLSX.utils.aoa_to_sheet(s.rows.length ? [s.headers, ...s.rows.map((r) => r.map(esc))] : [[s.empty]]), safe(s.title, used));
  }
  return wb;
}
