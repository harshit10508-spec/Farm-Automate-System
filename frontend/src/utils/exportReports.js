import { jsPDF } from 'jspdf';
import autoTable from 'jspdf-autotable';

export function downloadCsvFromRows(filename, headers, rows) {
  const escapeCell = (val) => {
    const str = val === null || val === undefined ? '' : String(val);
    return `"${str.replace(/"/g, '""')}"`;
  };

  const csvContent = [
    headers.map(escapeCell).join(','),
    ...rows.map((row) => row.map(escapeCell).join(',')),
  ].join('\n');

  const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.setAttribute('download', filename);
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}

export function downloadPdfReport({
  filename,
  title,
  subtitle,
  summaryItems = [],
  columns = [],
  rows = [],
}) {
  const doc = new jsPDF({ orientation: 'portrait', unit: 'pt', format: 'a4' });

  doc.setFontSize(16);
  doc.setTextColor(15, 23, 42);
  doc.text(`Farm Automate System – ${title}`, 40, 44);

  doc.setFontSize(10);
  doc.setTextColor(100, 116, 139);
  doc.text(subtitle || `Generated on ${new Date().toLocaleString()}`, 40, 62);

  let yPos = 84;
  if (summaryItems.length > 0) {
    doc.setFontSize(10);
    doc.setTextColor(30, 41, 59);
    summaryItems.forEach((item, idx) => {
      const colX = 40 + (idx % 2) * 260;
      const rowY = yPos + Math.floor(idx / 2) * 18;
      doc.text(`${item.label}: ${item.value}`, colX, rowY);
    });
    yPos += Math.ceil(summaryItems.length / 2) * 18 + 12;
  }

  autoTable(doc, {
    startY: yPos,
    head: [columns],
    body: rows,
    styles: { fontSize: 8.5, cellPadding: 5 },
    headStyles: { fillColor: [22, 163, 74], textColor: 255 },
    alternateRowStyles: { fillColor: [248, 250, 252] },
    margin: { left: 40, right: 40 },
  });

  doc.save(filename);
}

