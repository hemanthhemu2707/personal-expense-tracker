// ============================================================================
// EXPORT SERVICE
// Generates CSV, Excel (.xlsx) and printable PDF documents
// Heavy engines (XLSX, jsPDF) are dynamically loaded on-demand to optimize bundle size!
// ============================================================================

import {
  Expense,
  User,
  TargetMetrics,
  BankAccount,
  CategoryDistribution,
  Loan,
  CashflowTraceReport,
  ErpStageSnapshot,
  formatINR,
  formatDateIndian
} from '@expense-tracker/shared';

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

export interface MonthlyDigestData {
  user: User;
  metrics: TargetMetrics;
  bankAccounts: BankAccount[];
  categoryDistribution: CategoryDistribution[];
  expenses: Expense[];
  loans?: Loan[];
}

export async function exportMonthlyFinancialDigestPDF(data: MonthlyDigestData, filename?: string) {
  const [{ default: jsPDF }, { default: autoTable }] = await Promise.all([
    import('jspdf'),
    import('jspdf-autotable')
  ]);

  const doc = new jsPDF();
  const today = new Date();
  const monthName = today.toLocaleString('default', { month: 'long', year: 'numeric' });
  const actualFilename = filename || `Financial_Digest_${monthName.replace(/\s+/g, '_')}.pdf`;

  // 1. BRAND HEADER
  doc.setFillColor(15, 23, 42); // Dark Navy Slate
  doc.rect(0, 0, 210, 36, 'F');

  doc.setFontSize(16);
  doc.setTextColor(16, 185, 129); // Emerald
  doc.text('EXECUTIVE FINANCIAL DIGEST', 14, 15);

  doc.setFontSize(10);
  doc.setTextColor(241, 245, 249);
  doc.text(`Monthly Performance & Cashflow Statement • ${monthName}`, 14, 22);

  doc.setFontSize(8);
  doc.setTextColor(148, 163, 184);
  const userName = data.user.name || data.user.email || 'Personal Account';
  doc.text(`Prepared for: ${userName} | Generated: ${new Date().toLocaleDateString('en-IN')}`, 14, 29);

  let currentY = 44;

  // 2. CASHFLOW & KPI METRICS SUMMARY
  doc.setFontSize(11);
  doc.setTextColor(15, 23, 42);
  doc.text('1. Cashflow & Savings Overview', 14, currentY);

  const monthlyInflow = Number(data.metrics.monthlyIncome || data.user.monthlyIncome || 0);
  const spentThisMonth = Number(data.metrics.spentThisMonth || 0);
  const netSavings = Math.max(0, monthlyInflow - spentThisMonth);
  const savingsRate = monthlyInflow > 0 ? Math.round((netSavings / monthlyInflow) * 100) : 0;
  const totalLiquid = (data.bankAccounts || []).reduce((s, a) => s + Number(a.currentBalance || 0), 0);
  const totalDebt = (data.loans || []).filter(l => l.direction !== 'LENT').reduce((s, l) => s + Number(l.currentOutstanding || 0), 0);

  const kpiRows = [
    ['Monthly Inflow (Salary/Earnings)', formatINR(monthlyInflow), 'Total Spends Logged', formatINR(spentThisMonth)],
    ['Net Monthly Savings', formatINR(netSavings), 'Savings Rate', `${savingsRate}% of income`],
    ['Total Liquid Bank Balance', formatINR(totalLiquid), 'Active Debt Outstanding', formatINR(totalDebt)],
    ['Daily Spend Target', formatINR(data.metrics.dailyTarget), 'Remaining Spend Runway', `${data.metrics.remainingDaysInMonth || 0} days remaining`]
  ];

  autoTable(doc, {
    startY: currentY + 3,
    head: [['Cashflow Metric', 'Amount / Value', 'Position Metric', 'Amount / Value']],
    body: kpiRows,
    theme: 'grid',
    headStyles: { fillColor: [15, 23, 42], textColor: 255, fontStyle: 'bold', fontSize: 8 },
    bodyStyles: { fontSize: 8, cellPadding: 3 },
    alternateRowStyles: { fillColor: [248, 250, 252] }
  });

  currentY = (doc as any).lastAutoTable.finalY + 10;

  // 3. LIQUID ASSETS & BANK ACCOUNTS
  doc.setFontSize(11);
  doc.setTextColor(15, 23, 42);
  doc.text('2. Liquid Accounts Breakdown', 14, currentY);

  const bankRows = (data.bankAccounts || []).map(b => [
    b.bankName,
    b.accountType || 'Savings',
    b.accountNumberMasked || 'Active',
    formatINR(b.currentBalance)
  ]);

  if (bankRows.length > 0) {
    autoTable(doc, {
      startY: currentY + 3,
      head: [['Bank / Institution', 'Account Type', 'Identifier', 'Current Balance']],
      body: bankRows,
      theme: 'striped',
      headStyles: { fillColor: [16, 185, 129], textColor: 255, fontStyle: 'bold', fontSize: 8 },
      bodyStyles: { fontSize: 8, cellPadding: 2.5 }
    });
    currentY = (doc as any).lastAutoTable.finalY + 10;
  }

  // 4. CATEGORY BREAKDOWN
  doc.setFontSize(11);
  doc.setTextColor(15, 23, 42);
  doc.text('3. Category Spending Distribution', 14, currentY);

  const catRows = (data.categoryDistribution || []).slice(0, 8).map(c => [
    c.categoryName,
    formatINR(c.totalAmount),
    `${c.percentage || 0}%`,
    spentThisMonth > 0 ? (c.totalAmount > spentThisMonth * 0.35 ? 'High Concentration' : 'Healthy') : '-'
  ]);

  if (catRows.length > 0) {
    autoTable(doc, {
      startY: currentY + 3,
      head: [['Category', 'Total Spent', '% of Outflow', 'Assessment']],
      body: catRows,
      theme: 'striped',
      headStyles: { fillColor: [59, 130, 246], textColor: 255, fontStyle: 'bold', fontSize: 8 },
      bodyStyles: { fontSize: 8, cellPadding: 2.5 }
    });
    currentY = (doc as any).lastAutoTable.finalY + 10;
  }

  // 5. TOP NOTABLE EXPENSES (Add new page if needed)
  if (currentY > 210) {
    doc.addPage();
    currentY = 20;
  }

  doc.setFontSize(11);
  doc.setTextColor(15, 23, 42);
  doc.text('4. Notable Transactions (Top Outflows)', 14, currentY);

  const sortedExpenses = [...(data.expenses || [])]
    .sort((a, b) => Number(b.amount) - Number(a.amount))
    .slice(0, 10);

  const expenseRows = sortedExpenses.map(e => [
    formatDateIndian(e.expenseDate),
    e.categoryName || 'General',
    e.paymentMethodName || 'UPI',
    formatINR(e.amount),
    (e.description || '-').slice(0, 35)
  ]);

  if (expenseRows.length > 0) {
    autoTable(doc, {
      startY: currentY + 3,
      head: [['Date', 'Category', 'Mode', 'Amount', 'Description']],
      body: expenseRows,
      theme: 'striped',
      headStyles: { fillColor: [15, 23, 42], textColor: 255, fontStyle: 'bold', fontSize: 8 },
      bodyStyles: { fontSize: 8, cellPadding: 2.5 }
    });
  }

  // Footer Note
  const pageCount = (doc as any).internal.getNumberOfPages();
  for (let i = 1; i <= pageCount; i++) {
    doc.setPage(i);
    doc.setFontSize(7);
    doc.setTextColor(148, 163, 184);
    doc.text(
      `Personal Expense Tracker • Generated securely • Page ${i} of ${pageCount}`,
      14,
      290
    );
  }

  doc.save(actualFilename);
}

export function exportTraceToCSV(
  trace: CashflowTraceReport,
  categoryFilter = 'all',
  filename?: string
) {
  const esc = (val: string | number) => `"${String(val ?? '').replace(/"/g, '""')}"`;
  const lines: string[] = [
    ['Cashflow Trace Report', `${trace.fromDate} to ${trace.toDate}`, `Category: ${categoryFilter}`].map(esc).join(','),
    ['Summary', 'Salary / Inflow', 'Loans Paid', 'Other Expenses', 'Total Outflow', 'Net Saved', 'Savings Rate %'].map(esc).join(','),
    ['Totals', trace.totalSalaryInflow, trace.totalLoansPaid, trace.totalOtherExpenses, trace.totalSpentAll, trace.netSaved, `${trace.savingsRatePct.toFixed(1)}%`].map(esc).join(','),
    '',
    ['Date', 'Salary Inflow', 'Loans Paid', 'Other Expenses', 'Top Category', 'Top Item', 'Top Item Amount', 'Day Net Saved', 'Cumulative Saved', 'Notes'].map(esc).join(',')
  ];

  for (const r of trace.dailyRows) {
    const notes = [r.salaryNote, r.loanNote].filter(Boolean).join(' | ');
    lines.push([
      r.date,
      r.salaryInflow,
      r.loansPaid,
      r.otherExpenses,
      r.topCategory || '',
      r.topItemDesc || '',
      r.topItemAmount || 0,
      r.dayNetSaved,
      r.cumulativeSaved,
      notes
    ].map(esc).join(','));
  }

  const blob = new Blob([lines.join('\n')], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename || `Cashflow_Trace_${trace.fromDate}_to_${trace.toDate}.csv`;
  link.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export async function exportTraceStatementPDF(
  trace: CashflowTraceReport,
  erp?: ErpStageSnapshot,
  categoryFilter = 'all'
) {
  const [{ default: jsPDF }, { default: autoTable }] = await Promise.all([
    import('jspdf'),
    import('jspdf-autotable')
  ]);

  const doc = new jsPDF();
  doc.setFontSize(17);
  doc.setTextColor(15, 23, 42);
  doc.text('Date-Wise Cashflow & ERP Trace Statement', 14, 18);

  doc.setFontSize(9.5);
  doc.setTextColor(100, 116, 139);
  doc.text(
    `Range: ${formatDateIndian(trace.fromDate)} - ${formatDateIndian(trace.toDate)}  |  Filter: ${
      categoryFilter === 'all' ? 'All Other Categories' : categoryFilter
    }`,
    14,
    25
  );

  autoTable(doc, {
    startY: 31,
    head: [['Metric', 'Amount', 'Notes']],
    body: [
      ['Salary / Inflows', formatINR(trace.totalSalaryInflow), trace.usedSalaryFallback ? 'Configured salary baseline' : 'Bank credit inflows'],
      ['Loans / EMIs Paid', formatINR(trace.totalLoansPaid), 'Repayments & debt categories'],
      ['Other Variable Expenses', formatINR(trace.totalOtherExpenses), `${trace.otherCategoryBreakdown.length} active categories`],
      ['Total Spent', formatINR(trace.totalSpentAll), 'Loans + Other'],
      ['Net Retained / Saved', formatINR(trace.netSaved), `${trace.savingsRatePct.toFixed(1)}% savings rate`],
      ...(erp
        ? [[
            'ERP Stage Projection',
            formatINR(erp.projectedCycleSaved),
            `${erp.stageLabel} (Day ${erp.dayInCycle}/${erp.totalCycleDays})`
          ]]
        : [])
    ],
    theme: 'grid',
    headStyles: { fillColor: [16, 185, 129], textColor: 255, fontSize: 8.5 },
    bodyStyles: { fontSize: 8.5, cellPadding: 2.5 }
  });

  let nextY = (doc as any).lastAutoTable.finalY + 8;

  if (trace.otherCategoryBreakdown.length > 0) {
    doc.setFontSize(11);
    doc.setTextColor(15, 23, 42);
    doc.text('Ranked Other Expenses Breakdown', 14, nextY);
    autoTable(doc, {
      startY: nextY + 3,
      head: [['Rank', 'Category', 'Amount', 'Share', 'Txns', 'Top Item']],
      body: trace.otherCategoryBreakdown.map((c, idx) => [
        `#${idx + 1}`,
        c.categoryName,
        formatINR(c.totalAmount),
        `${c.sharePct.toFixed(1)}%`,
        String(c.count),
        `${c.topItemDesc} (${formatINR(c.topItemAmount)})`
      ]),
      theme: 'striped',
      headStyles: { fillColor: [99, 102, 241], textColor: 255, fontSize: 8 },
      bodyStyles: { fontSize: 8, cellPadding: 2 }
    });
    nextY = (doc as any).lastAutoTable.finalY + 8;
  }

  if (trace.dailyRows.length > 0) {
    if (nextY > 230) {
      doc.addPage();
      nextY = 18;
    }
    doc.setFontSize(11);
    doc.setTextColor(15, 23, 42);
    doc.text('Date-Wise Cashflow Ledger', 14, nextY);
    autoTable(doc, {
      startY: nextY + 3,
      head: [['Date', 'Inflow', 'Loans', 'Other', 'Top Spend / Note', 'Day Net', 'Cum. Saved']],
      body: trace.dailyRows.map(r => [
        formatDateIndian(r.date),
        r.salaryInflow > 0 ? formatINR(r.salaryInflow) : '-',
        r.loansPaid > 0 ? formatINR(r.loansPaid) : '-',
        r.otherExpenses > 0 ? formatINR(r.otherExpenses) : '-',
        r.topCategory ? `${r.topCategory} (${formatINR(r.topItemAmount)})` : r.loanNote || r.salaryNote || '-',
        formatINR(r.dayNetSaved),
        formatINR(r.cumulativeSaved)
      ]),
      theme: 'striped',
      headStyles: { fillColor: [15, 23, 42], textColor: 255, fontSize: 7.5 },
      bodyStyles: { fontSize: 7.5, cellPadding: 2 }
    });
  }

  doc.save(`Cashflow_Trace_${trace.fromDate}_to_${trace.toDate}.pdf`);
}
