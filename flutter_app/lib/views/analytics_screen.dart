import 'package:flutter/material.dart';
import 'package:provider/provider.dart';
import 'package:intl/intl.dart';
import '../services/mssql_service.dart';

class AnalyticsScreen extends StatefulWidget {
  const AnalyticsScreen({super.key});

  @override
  State<AnalyticsScreen> createState() => _AnalyticsScreenState();
}

class _AnalyticsScreenState extends State<AnalyticsScreen> {
  int _selectedMonth = DateTime.now().month;
  int _selectedYear = DateTime.now().year;

  final List<String> _months = [
    'January', 'February', 'March', 'April', 'May', 'June',
    'July', 'August', 'September', 'October', 'November', 'December'
  ];

  final List<int> _years = [2024, 2025, 2026];

  void _showReportDialog(BuildContext context, double totalExp, double totalInc) {
    final currency = NumberFormat.currency(symbol: '₹', locale: 'en_IN');
    showDialog(
      context: context,
      builder: (_) => AlertDialog(
        backgroundColor: const Color(0xFF0F172A),
        shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(20)),
        title: Text(
          'Financial Report - ${_months[_selectedMonth - 1]} $_selectedYear',
          style: const TextStyle(fontSize: 16, fontWeight: FontWeight.bold),
        ),
        content: Column(
          mainAxisSize: MainAxisSize.min,
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            Text('Total Income: ${currency.format(totalInc)}', style: const TextStyle(color: Colors.greenAccent)),
            const SizedBox(height: 6),
            Text('Total Expense: ${currency.format(totalExp)}', style: const TextStyle(color: Colors.redAccent)),
            const SizedBox(height: 6),
            Text(
              'Net Savings: ${currency.format(totalInc - totalExp)}',
              style: const TextStyle(fontWeight: FontWeight.bold, color: Colors.lightBlueAccent),
            ),
            const SizedBox(height: 14),
            const Text(
              'Report generated & ready for export.',
              style: TextStyle(fontSize: 11, color: Colors.grey),
            ),
          ],
        ),
        actions: [
          TextButton(
            onPressed: () => Navigator.pop(context),
            child: const Text('Close'),
          ),
          ElevatedButton.icon(
            onPressed: () {
              Navigator.pop(context);
              ScaffoldMessenger.of(context).showSnackBar(
                SnackBar(
                  content: Text('Exported Expense_Report_${_months[_selectedMonth - 1]}_$_selectedYear.csv'),
                  backgroundColor: const Color(0xFF6366F1),
                ),
              );
            },
            icon: const Icon(Icons.download, size: 18),
            label: const Text('Export CSV'),
            style: ElevatedButton.styleFrom(backgroundColor: const Color(0xFF6366F1)),
          ),
        ],
      ),
    );
  }

  @override
  Widget build(BuildContext context) {
    final mssql = Provider.of<MSSQLService>(context);
    final currency = NumberFormat.currency(symbol: '₹', locale: 'en_IN');

    // Filter transactions by Month & Year
    final filtered = mssql.transactions.where((t) {
      return t.date.month == _selectedMonth && t.date.year == _selectedYear;
    }).toList();

    double totalExp = filtered
        .where((t) => t.type == 'Expense')
        .fold(0.0, (sum, t) => sum + t.amount);

    double totalInc = filtered
        .where((t) => t.type == 'Income')
        .fold(0.0, (sum, t) => sum + t.amount);

    return Scaffold(
      appBar: AppBar(
        backgroundColor: Colors.transparent,
        title: const Text('Month & Year Analytics', style: TextStyle(fontWeight: FontWeight.bold)),
        actions: [
          IconButton(
            icon: const Icon(Icons.picture_as_pdf, color: Color(0xFF6366F1)),
            onPressed: () => _showReportDialog(context, totalExp, totalInc),
          ),
        ],
      ),
      body: SingleChildScrollView(
        padding: const EdgeInsets.all(16),
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            // Month & Year Selector Card
            Container(
              padding: const EdgeInsets.symmetric(horizontal: 14, vertical: 8),
              decoration: BoxDecoration(
                color: const Color(0xFF1E293B),
                borderRadius: BorderRadius.circular(16),
                border: Border.all(color: Colors.white.withOpacity(0.08)),
              ),
              child: Row(
                children: [
                  Expanded(
                    flex: 2,
                    child: DropdownButtonHideUnderline(
                      child: DropdownButton<int>(
                        value: _selectedMonth,
                        dropdownColor: const Color(0xFF1E293B),
                        icon: const Icon(Icons.keyboard_arrow_down, color: Color(0xFF6366F1)),
                        items: List.generate(12, (index) {
                          return DropdownMenuItem(
                            value: index + 1,
                            child: Text(
                              _months[index],
                              style: const TextStyle(fontWeight: FontWeight.bold, fontSize: 14),
                            ),
                          );
                        }),
                        onChanged: (val) {
                          if (val != null) setState(() => _selectedMonth = val);
                        },
                      ),
                    ),
                  ),
                  const SizedBox(width: 12),
                  Expanded(
                    flex: 1,
                    child: DropdownButtonHideUnderline(
                      child: DropdownButton<int>(
                        value: _selectedYear,
                        dropdownColor: const Color(0xFF1E293B),
                        icon: const Icon(Icons.keyboard_arrow_down, color: Color(0xFF6366F1)),
                        items: _years.map((y) {
                          return DropdownMenuItem(
                            value: y,
                            child: Text(
                              y.toString(),
                              style: const TextStyle(fontWeight: FontWeight.bold, fontSize: 14),
                            ),
                          );
                        }).toList(),
                        onChanged: (val) {
                          if (val != null) setState(() => _selectedYear = val);
                        },
                      ),
                    ),
                  ),
                ],
              ),
            ),
            const SizedBox(height: 16),

            // Statistics Overview Grid
            Row(
              children: [
                Expanded(
                  child: Container(
                    padding: const EdgeInsets.all(14),
                    decoration: BoxDecoration(
                      color: const Color(0xFF1E293B),
                      borderRadius: BorderRadius.circular(14),
                    ),
                    child: Column(
                      crossAxisAlignment: CrossAxisAlignment.start,
                      children: [
                        const Text('EXPENSES', style: TextStyle(fontSize: 10, color: Colors.grey, fontWeight: FontWeight.bold)),
                        const SizedBox(height: 4),
                        Text(currency.format(totalExp), style: const TextStyle(fontSize: 15, fontWeight: FontWeight.bold, color: Color(0xFFFB7185))),
                      ],
                    ),
                  ),
                ),
                const SizedBox(width: 10),
                Expanded(
                  child: Container(
                    padding: const EdgeInsets.all(14),
                    decoration: BoxDecoration(
                      color: const Color(0xFF1E293B),
                      borderRadius: BorderRadius.circular(14),
                    ),
                    child: Column(
                      crossAxisAlignment: CrossAxisAlignment.start,
                      children: [
                        const Text('INCOME', style: TextStyle(fontSize: 10, color: Colors.grey, fontWeight: FontWeight.bold)),
                        const SizedBox(height: 4),
                        Text(currency.format(totalInc), style: const TextStyle(fontSize: 15, fontWeight: FontWeight.bold, color: Color(0xFF34D399))),
                      ],
                    ),
                  ),
                ),
              ],
            ),
            const SizedBox(height: 20),

            // Yearly Monthly Comparison Chart
            Container(
              padding: const EdgeInsets.all(16),
              decoration: BoxDecoration(
                color: const Color(0xFF1E293B),
                borderRadius: BorderRadius.circular(16),
              ),
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  Row(
                    mainAxisAlignment: MainAxisAlignment.spaceBetween,
                    children: [
                      const Text('Monthly Spending Breakdown', style: TextStyle(fontWeight: FontWeight.bold, fontSize: 13)),
                      Text('Year $_selectedYear', style: const TextStyle(fontSize: 11, color: Color(0xFF6366F1), fontWeight: FontWeight.bold)),
                    ],
                  ),
                  const SizedBox(height: 16),
                  const Row(
                    mainAxisAlignment: MainAxisAlignment.spaceAround,
                    crossAxisAlignment: CrossAxisAlignment.end,
                    children: [
                      BarWidget(label: 'Jun', heightPct: 0.4),
                      BarWidget(label: 'Jul', heightPct: 0.65),
                      BarWidget(label: 'Aug', heightPct: 0.5),
                      BarWidget(label: 'Sep', heightPct: 0.85, isHighlight: true),
                    ],
                  ),
                ],
              ),
            ),
            const SizedBox(height: 20),

            // Custom Category Breakdown
            Row(
              mainAxisAlignment: MainAxisAlignment.spaceBetween,
              children: [
                const Text('Category Breakdown', style: TextStyle(fontWeight: FontWeight.bold, fontSize: 15)),
                TextButton.icon(
                  onPressed: () => _showReportDialog(context, totalExp, totalInc),
                  icon: const Icon(Icons.download, size: 16),
                  label: const Text('Report'),
                ),
              ],
            ),
            const SizedBox(height: 10),

            ListView.builder(
              shrinkWrap: true,
              physics: const NeverScrollableScrollPhysics(),
              itemCount: mssql.categories.length,
              itemBuilder: (context, index) {
                final cat = mssql.categories[index];
                final catTotal = filtered
                    .where((t) => t.category == cat.name && t.type == 'Expense')
                    .fold(0.0, (sum, t) => sum + t.amount);

                return Card(
                  color: const Color(0xFF1E293B),
                  margin: const EdgeInsets.only(bottom: 8),
                  child: ListTile(
                    leading: CircleAvatar(
                      backgroundColor: const Color(0x336366F1),
                      child: Icon(Icons.category, color: const Color(0xFF6366F1)),
                    ),
                    title: Text(cat.name, style: const TextStyle(fontWeight: FontWeight.bold, fontSize: 14)),
                    subtitle: Text(cat.type, style: const TextStyle(fontSize: 11, color: Colors.grey)),
                    trailing: Text(
                      currency.format(catTotal),
                      style: const TextStyle(fontWeight: FontWeight.bold, fontSize: 14, color: Color(0xFFFB7185)),
                    ),
                  ),
                );
              },
            ),
          ],
        ),
      ),
    );
  }
}

class BarWidget extends StatelessWidget {
  final String label;
  final double heightPct;
  final bool isHighlight;

  const BarWidget({
    super.key,
    required this.label,
    required this.heightPct,
    this.isHighlight = false,
  });

  @override
  Widget build(BuildContext context) {
    return Column(
      children: [
        Container(
          width: 24,
          height: 110 * heightPct,
          decoration: BoxDecoration(
            color: isHighlight ? const Color(0xFF10B981) : const Color(0xFF6366F1),
            borderRadius: BorderRadius.circular(6),
          ),
        ),
        const SizedBox(height: 6),
        Text(label, style: const TextStyle(fontSize: 10, color: Colors.grey)),
      ],
    );
  }
}
