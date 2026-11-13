// ============================================================================
// EXPORT SERVICE
// Generates CSV, Excel (.xlsx) and printable PDF documents
// Heavy engines (XLSX, jsPDF) are dynamically loaded on-demand to optimize bundle size!
// ============================================================================

import { Expense, formatINR, formatDateIndian } from '@expense-tracker/shared';

export function exportToCSV(expenses: Expense[], filename = 'Expenses_Ledger.csv') {
  const headers = ['Date', 'Category', 'Payment Mode', 'Amount', 'Description'];
  const rows = expenses.map(e => [
    e.expenseDate,
    e.categoryName || 'Other',
    e.paymentMethodName || 'UPI',
    e.amount,
    `"${(e.description || '').replace(/"/g, '""')}"`
  ]);

  const csvContent = [headers.join(','), ...rows.map(r => r.join(','))].join('\n');
  const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.setAttribute('href', url);
  link.setAttribute('download', filename);
  link.click();
}

export async function exportToExcel(expenses: Expense[], filename = 'Expenses_Ledger.xlsx') {
  const XLSX = await import('xlsx');
  const data = expenses.map(e => ({
    'Date': e.expenseDate,
    'Category': e.categoryName || 'Other',
    'Payment Method': e.paymentMethodName || 'UPI',
    'Amount (₹)': e.amount,
    'Description': e.description || ''
  }));

  const worksheet = XLSX.utils.json_to_sheet(data);
  const workbook = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(workbook, worksheet, 'Expenses');
  XLSX.writeFile(workbook, filename);
}

export async function exportToPDF(expenses: Expense[], filename = 'Expenses_Ledger.pdf') {
  const [{ default: jsPDF }, { default: autoTable }] = await Promise.all([
    import('jspdf'),
    import('jspdf-autotable')
  ]);

  const doc = new jsPDF();

  // Header Title
  doc.setFontSize(18);
  doc.setTextColor(16, 185, 129); // Emerald
  doc.text('Personal Expense Ledger & Summary', 14, 20);

  doc.setFontSize(10);
  doc.setTextColor(100, 116, 139);
  doc.text(`Generated on: ${new Date().toLocaleString('en-IN')}`, 14, 28);

  const totalAmount = expenses.reduce((sum, e) => sum + Number(e.amount), 0);
  doc.setFontSize(12);
  doc.setTextColor(30, 41, 59);
  doc.text(`Total Filtered Expenses: ${formatINR(totalAmount)} (${expenses.length} records)`, 14, 36);

  const tableData = expenses.map(e => [
    formatDateIndian(e.expenseDate),
    e.categoryName || 'Other',
    e.paymentMethodName || 'UPI',
    formatINR(e.amount),
    e.description || '-'
  ]);

  autoTable(doc, {
    startY: 42,
    head: [['Date', 'Category', 'Mode', 'Amount', 'Description']],
    body: tableData,
    theme: 'striped',
    headStyles: {
      fillColor: [16, 185, 129],
      textColor: 255,
      fontStyle: 'bold'
    },
    alternateRowStyles: {
      fillColor: [248, 250, 252]
    },
    styles: {
      fontSize: 9,
      cellPadding: 4
    }
  });

  doc.save(filename);
}
