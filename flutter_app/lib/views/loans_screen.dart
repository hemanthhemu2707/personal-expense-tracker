import 'package:flutter/material.dart';
import 'package:intl/intl.dart';
import 'package:provider/provider.dart';
import '../services/mssql_service.dart';
import '../models/loan_model.dart';
import '../models/income_source_model.dart';

class LoansScreen extends StatefulWidget {
  const LoansScreen({super.key});

  @override
  State<LoansScreen> createState() => _LoansScreenState();
}

class _LoansScreenState extends State<LoansScreen> {
  final currency = NumberFormat.currency(symbol: '₹', locale: 'en_IN');

  void _showAddLoanDialog(BuildContext context, MSSQLService mssql) {
    final titleCtrl = TextEditingController();
    final customCategoryCtrl = TextEditingController();
    final totalCtrl = TextEditingController();
    final emiCtrl = TextEditingController();
    final outCtrl = TextEditingController();
    String selectedType = 'Bank Loan';
    String selectedDueDay = '5th of month';

    showModalBottomSheet(
      context: context,
      isScrollControlled: true,
      backgroundColor: const Color(0xFF0F172A),
      shape: const RoundedRectangleBorder(
        borderRadius: BorderRadius.vertical(top: Radius.circular(28)),
      ),
      builder: (ctx) {
        return StatefulBuilder(
          builder: (context, setModalState) {
            return Padding(
              padding: EdgeInsets.only(
                left: 20, right: 20, top: 20,
                bottom: MediaQuery.of(context).viewInsets.bottom + 20,
              ),
              child: SingleChildScrollView(
                child: Column(
                  mainAxisSize: MainAxisSize.min,
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    const Text('New Loan / Debt Record', style: TextStyle(fontSize: 18, fontWeight: FontWeight.bold)),
                    const SizedBox(height: 14),
                    TextField(
                      controller: titleCtrl,
                      decoration: const InputDecoration(labelText: 'Title / Description (e.g. SBI Loan, Credit Card)'),
                    ),
                    const SizedBox(height: 10),
                    DropdownButtonFormField<String>(
                      value: selectedType,
                      dropdownColor: const Color(0xFF1E293B),
                      items: const [
                        DropdownMenuItem(value: 'Bank Loan', child: Text('Bank Loan / EMI')),
                        DropdownMenuItem(value: 'Credit Card', child: Text('Credit Card Outstanding')),
                        DropdownMenuItem(value: 'Vehicle Loan', child: Text('Vehicle Loan / EMI')),
                        DropdownMenuItem(value: 'Home Loan', child: Text('Home Loan / EMI')),
                        DropdownMenuItem(value: 'Lent to Friend', child: Text('Lent to Friend (Owed To Me)')),
                        DropdownMenuItem(value: 'Borrowed from Friend', child: Text('Borrowed from Friend (I Owe)')),
                        DropdownMenuItem(value: 'OTHER_CUSTOM', child: Text('+ Add Custom Category...')),
                      ],
                      onChanged: (val) {
                        if (val != null) setModalState(() => selectedType = val);
                      },
                      decoration: const InputDecoration(labelText: 'Type / Category'),
                    ),
                    if (selectedType == 'OTHER_CUSTOM') ...[
                      const SizedBox(height: 10),
                      TextField(
                        controller: customCategoryCtrl,
                        decoration: const InputDecoration(
                          labelText: 'Custom Category Name (e.g. Gold Loan)',
                          labelStyle: TextStyle(color: Color(0xFF6366F1)),
                        ),
                      ),
                    ],
                    const SizedBox(height: 10),
                    TextField(
                      controller: totalCtrl,
                      keyboardType: TextInputType.number,
                      decoration: const InputDecoration(labelText: 'Total Amount (₹)'),
                    ),
                    if (selectedType == 'Bank Loan' || selectedType == 'Vehicle Loan' || selectedType == 'Home Loan' || selectedType == 'OTHER_CUSTOM') ...[
                      const SizedBox(height: 10),
                      TextField(
                        controller: emiCtrl,
                        keyboardType: TextInputType.number,
                        decoration: const InputDecoration(labelText: 'Monthly EMI (₹)'),
                      ),
                    ],
                    const SizedBox(height: 10),
                    TextField(
                      controller: outCtrl,
                      keyboardType: TextInputType.number,
                      decoration: const InputDecoration(labelText: 'Current Outstanding Balance (₹)'),
                    ),
                    const SizedBox(height: 10),
                    DropdownButtonFormField<String>(
                      value: selectedDueDay,
                      dropdownColor: const Color(0xFF1E293B),
                      items: const [
                        DropdownMenuItem(value: '1st of month', child: Text('1st of every month')),
                        DropdownMenuItem(value: '5th of month', child: Text('5th of every month')),
                        DropdownMenuItem(value: '10th of month', child: Text('10th of every month')),
                        DropdownMenuItem(value: '15th of month', child: Text('15th of every month')),
                        DropdownMenuItem(value: '20th of month', child: Text('20th of every month')),
                        DropdownMenuItem(value: '25th of month', child: Text('25th of every month')),
                        DropdownMenuItem(value: 'End of month', child: Text('Last day of month')),
                      ],
                      onChanged: (val) {
                        if (val != null) setModalState(() => selectedDueDay = val);
                      },
                      decoration: const InputDecoration(labelText: 'EMI / Credit Due Day'),
                    ),
                    const SizedBox(height: 20),
                    ElevatedButton(
                      onPressed: () {
                        if (titleCtrl.text.isEmpty) return;
                        final String finalType = (selectedType == 'OTHER_CUSTOM' && customCategoryCtrl.text.isNotEmpty)
                            ? customCategoryCtrl.text.trim()
                            : selectedType;

                        final newLoan = LoanModel(
                          id: DateTime.now().millisecondsSinceEpoch.toString(),
                          title: titleCtrl.text.trim(),
                          type: finalType,
                          totalAmount: double.tryParse(totalCtrl.text) ?? 0.0,
                          monthlyEMI: double.tryParse(emiCtrl.text) ?? 0.0,
                          outstandingBalance: double.tryParse(outCtrl.text) ?? (double.tryParse(totalCtrl.text) ?? 0.0),
                          dueDate: selectedDueDay,
                        );
                        mssql.addLoan(newLoan);
                        Navigator.pop(context);
                      },
                      style: ElevatedButton.styleFrom(
                        backgroundColor: const Color(0xFF6366F1),
                        minimumSize: const Size.fromHeight(48),
                      ),
                      child: const Text('Save Record'),
                    ),
                  ],
                ),
              ),
            );
          },
        );
      },
    );
  }

  void _showAddIncomeDialog(BuildContext context, MSSQLService mssql) {
    final titleCtrl = TextEditingController();
    final amountCtrl = TextEditingController();
    final windowCtrl = TextEditingController(text: '1st - 5th of every month');

    showModalBottomSheet(
      context: context,
      isScrollControlled: true,
      backgroundColor: const Color(0xFF0F172A),
      shape: const RoundedRectangleBorder(
        borderRadius: BorderRadius.vertical(top: Radius.circular(28)),
      ),
      builder: (ctx) {
        return Padding(
          padding: EdgeInsets.only(
            left: 20, right: 20, top: 20,
            bottom: MediaQuery.of(context).viewInsets.bottom + 20,
          ),
          child: Column(
            mainAxisSize: MainAxisSize.min,
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              const Text('New Income Source', style: TextStyle(fontSize: 18, fontWeight: FontWeight.bold)),
              const SizedBox(height: 14),
              TextField(
                controller: titleCtrl,
                decoration: const InputDecoration(labelText: 'Income Source Name (e.g. Primary Salary)'),
              ),
              const SizedBox(height: 10),
              TextField(
                controller: amountCtrl,
                keyboardType: TextInputType.number,
                decoration: const InputDecoration(labelText: 'Monthly Amount (₹)'),
              ),
              const SizedBox(height: 10),
              TextField(
                controller: windowCtrl,
                decoration: const InputDecoration(labelText: 'Expected Credit Window'),
              ),
              const SizedBox(height: 20),
              ElevatedButton(
                onPressed: () {
                  if (titleCtrl.text.isEmpty) return;
                  final newInc = IncomeSourceModel(
                    id: DateTime.now().millisecondsSinceEpoch.toString(),
                    title: titleCtrl.text.trim(),
                    amount: double.tryParse(amountCtrl.text) ?? 0.0,
                    expectedWindow: windowCtrl.text,
                  );
                  mssql.addIncomeSource(newInc);
                  Navigator.pop(context);
                },
                style: ElevatedButton.styleFrom(
                  backgroundColor: const Color(0xFF6366F1),
                  minimumSize: const Size.fromHeight(48),
                ),
                child: const Text('Save Income Source'),
              ),
            ],
          ),
        );
      },
    );
  }

  @override
  Widget build(BuildContext context) {
    final mssql = Provider.of<MSSQLService>(context);

    double totalDebt = 0.0;
    double totalLent = 0.0;
    double totalEMI = 0.0;

    for (var loan in mssql.loans) {
      if (loan.type == 'Lent to Friend') {
        totalLent += loan.outstandingBalance;
      } else {
        totalDebt += loan.outstandingBalance;
        totalEMI += loan.monthlyEMI;
      }
    }

    return Scaffold(
      appBar: AppBar(
        title: const Text('Loans, Debts & Income', style: TextStyle(fontWeight: FontWeight.bold)),
        backgroundColor: Colors.transparent,
      ),
      body: SingleChildScrollView(
        padding: const EdgeInsets.all(16),
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            // Mini Stats Overview
            Row(
              children: [
                Expanded(
                  child: Container(
                    padding: const EdgeInsets.all(12),
                    decoration: BoxDecoration(
                      color: const Color(0xFF1E293B),
                      borderRadius: BorderRadius.circular(14),
                    ),
                    child: Column(
                      crossAxisAlignment: CrossAxisAlignment.start,
                      children: [
                        const Text('TOTAL DEBT', style: TextStyle(fontSize: 10, color: Colors.grey)),
                        const SizedBox(height: 4),
                        Text(currency.format(totalDebt), style: const TextStyle(fontSize: 13, fontWeight: FontWeight.bold, color: Colors.redAccent)),
                      ],
                    ),
                  ),
                ),
                const SizedBox(width: 8),
                Expanded(
                  child: Container(
                    padding: const EdgeInsets.all(12),
                    decoration: BoxDecoration(
                      color: const Color(0xFF1E293B),
                      borderRadius: BorderRadius.circular(14),
                    ),
                    child: Column(
                      crossAxisAlignment: CrossAxisAlignment.start,
                      children: [
                        const Text('OWED TO ME', style: TextStyle(fontSize: 10, color: Colors.grey)),
                        const SizedBox(height: 4),
                        Text(currency.format(totalLent), style: const TextStyle(fontSize: 13, fontWeight: FontWeight.bold, color: Colors.greenAccent)),
                      ],
                    ),
                  ),
                ),
                const SizedBox(width: 8),
                Expanded(
                  child: Container(
                    padding: const EdgeInsets.all(12),
                    decoration: BoxDecoration(
                      color: const Color(0xFF1E293B),
                      borderRadius: BorderRadius.circular(14),
                    ),
                    child: Column(
                      crossAxisAlignment: CrossAxisAlignment.start,
                      children: [
                        const Text('MONTHLY EMI', style: TextStyle(fontSize: 10, color: Colors.grey)),
                        const SizedBox(height: 4),
                        Text(currency.format(totalEMI), style: const TextStyle(fontSize: 13, fontWeight: FontWeight.bold, color: Color(0xFF6366F1))),
                      ],
                    ),
                  ),
                ),
              ],
            ),
            const SizedBox(height: 20),

            // Income Sources Section
            Row(
              mainAxisAlignment: MainAxisAlignment.spaceBetween,
              children: [
                const Text('Income Sources (1st-5th)', style: TextStyle(fontSize: 15, fontWeight: FontWeight.bold)),
                TextButton.icon(
                  onPressed: () => _showAddIncomeDialog(context, mssql),
                  icon: const Icon(Icons.add, size: 16),
                  label: const Text('Add Income'),
                ),
              ],
            ),
            ...mssql.incomeSources.map((inc) {
              return Card(
                color: const Color(0xFF1E293B),
                margin: const EdgeInsets.only(bottom: 8),
                shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(16)),
                child: ListTile(
                  leading: const CircleAvatar(
                    backgroundColor: Color(0x3334D399),
                    child: Icon(Icons.work, color: Color(0xFF34D399), size: 20),
                  ),
                  title: Text(inc.title, style: const TextStyle(fontWeight: FontWeight.bold)),
                  subtitle: Text('Expected: ${inc.expectedWindow} • ${currency.format(inc.amount)}'),
                  trailing: inc.isCreditedThisMonth
                      ? const Chip(
                          label: Text('Credited', style: TextStyle(fontSize: 11, color: Colors.greenAccent)),
                          backgroundColor: Color(0x2210B981),
                        )
                      : ElevatedButton(
                          onPressed: () => mssql.confirmIncomeCredited(inc.id),
                          style: ElevatedButton.styleFrom(backgroundColor: const Color(0xFF6366F1)),
                          child: const Text('Confirm', style: TextStyle(fontSize: 12)),
                        ),
                ),
              );
            }),

            const SizedBox(height: 20),

            // Loans & Debts Section
            Row(
              mainAxisAlignment: MainAxisAlignment.spaceBetween,
              children: [
                const Text('Loans, Cards & Friends', style: TextStyle(fontSize: 15, fontWeight: FontWeight.bold)),
                TextButton.icon(
                  onPressed: () => _showAddLoanDialog(context, mssql),
                  icon: const Icon(Icons.add, size: 16),
                  label: const Text('New Loan'),
                ),
              ],
            ),
            ...mssql.loans.map((loan) {
              return Card(
                color: const Color(0xFF1E293B),
                margin: const EdgeInsets.only(bottom: 10),
                shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(16)),
                child: Padding(
                  padding: const EdgeInsets.all(12),
                  child: Column(
                    children: [
                      Row(
                        mainAxisAlignment: MainAxisAlignment.spaceBetween,
                        children: [
                          Row(
                            children: [
                              CircleAvatar(
                                backgroundColor: const Color(0x336366F1),
                                child: Icon(
                                  loan.type == 'Credit Card' ? Icons.credit_card : Icons.account_balance,
                                  color: const Color(0xFF6366F1),
                                  size: 20,
                                ),
                              ),
                              const SizedBox(width: 10),
                              Column(
                                crossAxisAlignment: CrossAxisAlignment.start,
                                children: [
                                  Text(loan.title, style: const TextStyle(fontWeight: FontWeight.bold, fontSize: 14)),
                                  Text('${loan.type} • Due: ${loan.dueDate}', style: const TextStyle(fontSize: 11, color: Colors.grey)),
                                ],
                              ),
                            ],
                          ),
                          Column(
                            crossAxisAlignment: CrossAxisAlignment.end,
                            children: [
                              const Text('Outstanding', style: TextStyle(fontSize: 10, color: Colors.grey)),
                              Text(
                                currency.format(loan.outstandingBalance),
                                style: TextStyle(
                                  fontWeight: FontWeight.bold,
                                  fontSize: 13,
                                  color: loan.type == 'Lent to Friend' ? Colors.greenAccent : Colors.redAccent,
                                ),
                              ),
                            ],
                          ),
                        ],
                      ),
                      const SizedBox(height: 10),
                      Container(
                        padding: const EdgeInsets.symmetric(horizontal: 12, vertical: 8),
                        decoration: BoxDecoration(
                          color: Colors.black26,
                          borderRadius: BorderRadius.circular(10),
                        ),
                        child: Row(
                          mainAxisAlignment: MainAxisAlignment.spaceBetween,
                          children: [
                            Text(
                              loan.monthlyEMI > 0
                                  ? 'EMI: ${currency.format(loan.monthlyEMI)}'
                                  : 'Total: ${currency.format(loan.totalAmount)}',
                              style: const TextStyle(fontSize: 12, color: Colors.white70),
                            ),
                            if (loan.monthlyEMI > 0)
                              loan.isPaidThisMonth
                                  ? const Text('Paid', style: TextStyle(fontSize: 12, color: Colors.greenAccent, fontWeight: FontWeight.bold))
                                  : ElevatedButton(
                                      onPressed: () => mssql.markEMIPaid(loan.id),
                                      style: ElevatedButton.styleFrom(backgroundColor: const Color(0xFF6366F1)),
                                      child: const Text('Pay EMI', style: TextStyle(fontSize: 11)),
                                    ),
                          ],
                        ),
                      ),
                    ],
                  ),
                ),
              );
            }),
          ],
        ),
      ),
    );
  }
}
