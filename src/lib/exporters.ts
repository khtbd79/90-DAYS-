import jsPDF from 'jspdf';
import autoTable from 'jspdf-autotable';
import type {
  AppSettings,
  CalculatedEntry,
  DailyProgressRow,
  OverallSummary,
  ReportTab,
  WeeklyProgressRow,
} from '../types/progression';
import { formatAmount, formatBlockRange, formatTireTitle } from './calculator';

function addPdfHeader(doc: jsPDF, title: string, subtitle: string, settings: AppSettings): number {
  doc.setFillColor(142, 19, 55);
  doc.rect(0, 0, doc.internal.pageSize.getWidth(), 34, 'F');
  doc.setFillColor(15, 23, 42);
  doc.rect(0, 31, doc.internal.pageSize.getWidth(), 3, 'F');

  doc.setTextColor(255, 255, 255);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(16);
  doc.text('90 DAYS', 14, 14);

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(11);
  doc.setTextColor(241, 245, 249);
  doc.text(title, 14, 22);

  doc.setFontSize(8.5);
  doc.setTextColor(254, 202, 202);
  const rightX = doc.internal.pageSize.getWidth() - 14;
  doc.text(
    `Rate: ${settings.percentageRate}% · Unit: ${settings.roundingUnit} · Generated: ${new Date().toISOString().slice(0, 10)}`,
    rightX,
    14,
    { align: 'right' }
  );
  doc.setTextColor(241, 245, 249);
  doc.text(subtitle, rightX, 22, { align: 'right' });

  doc.setTextColor(15, 23, 42);
  return 42;
}

export function exportReportToPdf(
  reportTab: ReportTab,
  settings: AppSettings,
  entries: CalculatedEntry[],
  summary: OverallSummary,
  dailyRows: DailyProgressRow[],
  weeklyRows: WeeklyProgressRow[],
  selectedTireNumber?: number
): void {
  const isWide = reportTab === 'all-entries' || reportTab === 'blocks';
  const doc = new jsPDF({
    orientation: isWide ? 'landscape' : 'portrait',
    unit: 'mm',
    format: 'a4',
  });

  const cur = settings.currencySymbol === '৳' ? 'BDT ' : settings.currencySymbol;
  const formulaLabel = `ROUND(Current * ${settings.percentageRate}% / ${settings.roundingUnit}, 0) * ${settings.roundingUnit}`;

  const startY = addPdfHeader(
    doc,
    reportTab === 'overall'
      ? 'Overall Progression Report'
      : reportTab === 'blocks'
      ? selectedTireNumber
        ? `${formatTireTitle(selectedTireNumber)} Report`
        : 'All TIRE Summary Report'
      : reportTab === 'all-entries'
      ? `All ${entries.length} Entries Ledger`
      : reportTab === 'daily'
      ? 'Daily Progress Report'
      : reportTab === 'weekly'
      ? 'Weekly Progress Report'
      : 'Target Completion Report',
    `Formula: ${formulaLabel}`,
    settings
  );

  if (reportTab === 'overall' || reportTab === 'completion') {
    autoTable(doc, {
      startY,
      head: [['Metric', 'Value']],
      body: [
        ['Starting Amount', formatAmount(summary.initialAmount, cur, 0)],
        [
          'Current Calculated Amount',
          `${formatAmount(summary.currentCalculatedAmount, cur, 0)} (${
            summary.currentCalculatedSerial > 0 ? `Entry #${summary.currentCalculatedSerial}` : 'Start'
          })`,
        ],
        ['Final Projected Amount', formatAmount(summary.finalProjectedAmount, cur, 0)],
        ['Total Additional Amount', formatAmount(summary.totalAdditionalAmount, cur, 0)],
        ['Completed Additional Amount', formatAmount(summary.completedAdditionalAmount, cur, 0)],
        ['Completed Entries', `${summary.completedCount} of ${entries.length}`],
        ['Pending Entries', `${summary.pendingCount}`],
        ['Skipped Entries', `${summary.skippedCount}`],
        ['Overall Progress', `${summary.overallProgressPercent}%`],
        ['Target Duration', `${settings.targetDurationDays} Days (Starts ${settings.startDate})`],
      ],
      theme: 'striped',
      headStyles: { fillColor: [30, 64, 175] },
      styles: { fontSize: 9.5, cellPadding: 3 },
    });

    const lastY =
      (doc as unknown as { lastAutoTable?: { finalY: number } }).lastAutoTable?.finalY ?? 110;

    autoTable(doc, {
      startY: lastY + 10,
      head: [['Tier', 'Range', 'Starting Amount', 'Ending Amount', 'Total Additional', 'Completed', 'Progress']],
      body: summary.blocks.map((b) => [
        b.title,
        formatBlockRange(b.startSerial, b.endSerial),
        formatAmount(b.startingAmount, cur, 0),
        formatAmount(b.endingAmount, cur, 0),
        formatAmount(b.totalAdditional, cur, 0),
        `${b.completedCount}/${b.totalEntries}`,
        `${b.progressPercent}%`,
      ]),
      theme: 'striped',
      headStyles: { fillColor: [14, 23, 41] },
      styles: { fontSize: 8.5, cellPadding: 2.5 },
    });
  } else if (reportTab === 'blocks') {
    if (selectedTireNumber) {
      const list = entries.filter((e) => e.blockNumber === selectedTireNumber);
      autoTable(doc, {
        startY,
        head: [['#', 'Previous', 'Current', 'Rounded', 'Additional', 'New Amount', 'Status', 'Date']],
        body: list.map((e) => [
          e.serialNumber,
          e.serialNumber === 1 ? '-' : formatAmount(e.previousAmount, cur, 0),
          formatAmount(e.currentAmount, cur, 0),
          formatAmount(e.roundedAmount, cur, 0),
          formatAmount(e.additionalAmount, cur, 0),
          formatAmount(e.newAmount, cur, 0),
          e.status,
          e.scheduledDate,
        ]),
        theme: 'striped',
        headStyles: { fillColor: [14, 23, 41] },
        styles: { fontSize: 8, cellPadding: 2 },
      });
    } else {
      autoTable(doc, {
        startY,
        head: [['Tier', 'Range', 'Linked From', 'Starting', 'Ending', 'Total Additional', 'Done', 'Pending', 'Skipped', 'Progress']],
        body: summary.blocks.map((b) => [
          b.title,
          formatBlockRange(b.startSerial, b.endSerial),
          b.linkedFromBlock ? formatTireTitle(b.linkedFromBlock) : 'Starting Amount',
          formatAmount(b.startingAmount, cur, 0),
          formatAmount(b.endingAmount, cur, 0),
          formatAmount(b.totalAdditional, cur, 0),
          b.completedCount,
          b.pendingCount,
          b.skippedCount,
          `${b.progressPercent}%`,
        ]),
        theme: 'striped',
        headStyles: { fillColor: [14, 23, 41] },
        styles: { fontSize: 8.5, cellPadding: 2.5 },
      });
    }
  } else if (reportTab === 'all-entries') {
    autoTable(doc, {
      startY,
      head: [['#', 'Tier', 'Previous', 'Current', 'Rounded', 'Additional', 'New Amount', 'Status', 'Date']],
      body: entries.map((e) => [
        e.serialNumber,
        formatTireTitle(e.blockNumber),
        e.serialNumber === 1 ? '-' : formatAmount(e.previousAmount, cur, 0),
        formatAmount(e.currentAmount, cur, 0),
        formatAmount(e.roundedAmount, cur, 0),
        formatAmount(e.additionalAmount, cur, 0),
        formatAmount(e.newAmount, cur, 0),
        e.status,
        e.scheduledDate,
      ]),
      theme: 'striped',
      headStyles: { fillColor: [14, 23, 41] },
      styles: { fontSize: 7.5, cellPadding: 1.8 },
    });
  } else if (reportTab === 'daily') {
    autoTable(doc, {
      startY,
      head: [['Day', 'Date', 'Entries', 'Start Amount', 'End Amount', 'Additional', 'Done', 'Progress']],
      body: dailyRows.map((d) => [
        `Day ${d.dayNumber}`,
        d.date,
        `${d.startSerial}-${d.endSerial}`,
        formatAmount(d.startAmount, cur, 0),
        formatAmount(d.endAmount, cur, 0),
        formatAmount(d.totalAdditional, cur, 0),
        `${d.completedCount}/${d.entryCount}`,
        `${d.completionPercent}%`,
      ]),
      theme: 'striped',
      headStyles: { fillColor: [14, 23, 41] },
      styles: { fontSize: 8, cellPadding: 2 },
    });
  } else if (reportTab === 'weekly') {
    autoTable(doc, {
      startY,
      head: [['Week', 'Days', 'Dates', 'Start Amount', 'End Amount', 'Additional', 'Done', 'Progress']],
      body: weeklyRows.map((w) => [
        `Week ${w.weekNumber}`,
        `${w.startDay}-${w.endDay}`,
        `${w.startDate} to ${w.endDate}`,
        formatAmount(w.startAmount, cur, 0),
        formatAmount(w.endAmount, cur, 0),
        formatAmount(w.totalAdditional, cur, 0),
        `${w.completedCount}/${w.entryCount}`,
        `${w.completionPercent}%`,
      ]),
      theme: 'striped',
      headStyles: { fillColor: [14, 23, 41] },
      styles: { fontSize: 8, cellPadding: 2.2 },
    });
  }

  const totalPages = doc.getNumberOfPages();
  for (let i = 1; i <= totalPages; i++) {
    doc.setPage(i);
    doc.setFontSize(8);
    doc.setTextColor(100, 116, 139);
    doc.text(
      `90 DAYS — Page ${i} of ${totalPages}`,
      doc.internal.pageSize.getWidth() / 2,
      doc.internal.pageSize.getHeight() - 8,
      { align: 'center' }
    );
  }

  const stamp = new Date().toISOString().slice(0, 10);
  doc.save(`90-DAYS-${reportTab}-${stamp}.pdf`);
}
