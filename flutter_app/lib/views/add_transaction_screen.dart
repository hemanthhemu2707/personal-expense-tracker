import 'package:flutter/material.dart';
import 'package:provider/provider.dart';
import '../models/transaction_model.dart';
import '../services/mssql_service.dart';

class AddTransactionScreen extends StatefulWidget {
  final TransactionModel? existingTx;

  const AddTransactionScreen({super.key, this.existingTx});

  @override
  State<AddTransactionScreen> createState() => _AddTransactionScreenState();
}

class _AddTransactionScreenState extends State<AddTransactionScreen> {
  late TextEditingController _titleController;
  late TextEditingController _amountController;
  String _selectedType = 'Expense';
  late String _selectedCategory;

  @override
  void initState() {
    super.initState();
    if (widget.existingTx != null) {
      _titleController = TextEditingController(text: widget.existingTx!.title);
      _amountController = TextEditingController(text: widget.existingTx!.amount.toString());
      _selectedType = widget.existingTx!.type;
      _selectedCategory = widget.existingTx!.category;
    } else {
      _titleController = TextEditingController();
      _amountController = TextEditingController();
      _selectedCategory = 'Food & Dining';
    }
  }

  void _save() {
    final amount = double.tryParse(_amountController.text) ?? 0.0;
    if (amount <= 0) return;

    final mssql = Provider.of<MSSQLService>(context, listen: false);

    if (widget.existingTx != null && widget.existingTx!.id != null) {
      mssql.deleteTransaction(widget.existingTx!.id!);
    }

    final newTx = TransactionModel(
      title: _titleController.text.isEmpty ? _selectedCategory : _titleController.text,
      amount: amount,
      type: _selectedType,
      category: _selectedCategory,
      date: widget.existingTx?.date ?? DateTime.now(),
    );

    mssql.addTransaction(newTx);
    Navigator.pop(context);
  }

  @override
  Widget build(BuildContext context) {
    final mssql = Provider.of<MSSQLService>(context);
    final categories = mssql.categories.map((c) => c.name).toList();

    return Container(
      padding: EdgeInsets.only(
        left: 20,
        right: 20,
        top: 24,
        bottom: MediaQuery.of(context).viewInsets.bottom + 24,
      ),
      decoration: const BoxDecoration(
        color: Color(0xFF0F172A),
        borderRadius: BorderRadius.vertical(top: Radius.circular(28)),
      ),
      child: Column(
        mainAxisSize: MainAxisSize.min,
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Row(
            mainAxisAlignment: MainAxisAlignment.spaceBetween,
            children: [
              Text(
                widget.existingTx != null ? 'Edit Entry' : 'New Entry',
                style: const TextStyle(fontSize: 18, fontWeight: FontWeight.bold),
              ),
              IconButton(icon: const Icon(Icons.close), onPressed: () => Navigator.pop(context)),
            ],
          ),
          const SizedBox(height: 12),

          // Type Toggle
          Row(
            children: [
              Expanded(
                child: GestureDetector(
                  onTap: () => setState(() => _selectedType = 'Expense'),
                  child: Container(
                    padding: const EdgeInsets.symmetric(vertical: 12),
                    decoration: BoxDecoration(
                      color: _selectedType == 'Expense' ? const Color(0x33F43F5E) : Colors.white10,
                      border: Border.all(color: _selectedType == 'Expense' ? const Color(0xFFF43F5E) : Colors.transparent),
                      borderRadius: BorderRadius.circular(12),
                    ),
                    child: const Center(child: Text('Expense', style: TextStyle(color: Color(0xFFFB7185), fontWeight: FontWeight.bold))),
                  ),
                ),
              ),
              const SizedBox(width: 12),
              Expanded(
                child: GestureDetector(
                  onTap: () => setState(() => _selectedType = 'Income'),
                  child: Container(
                    padding: const EdgeInsets.symmetric(vertical: 12),
                    decoration: BoxDecoration(
                      color: _selectedType == 'Income' ? const Color(0x3310B981) : Colors.white10,
                      border: Border.all(color: _selectedType == 'Income' ? const Color(0xFF10B981) : Colors.transparent),
                      borderRadius: BorderRadius.circular(12),
                    ),
                    child: const Center(child: Text('Income', style: TextStyle(color: Color(0xFF34D399), fontWeight: FontWeight.bold))),
                  ),
                ),
              ),
            ],
          ),
          const SizedBox(height: 14),

          // Amount Field with System Native Numeric Keyboard
          TextField(
            controller: _amountController,
            keyboardType: const TextInputType.numberWithOptions(decimal: true),
            style: const TextStyle(fontSize: 22, fontWeight: FontWeight.bold),
            decoration: InputDecoration(
              labelText: 'Amount (₹)',
              hintText: '0.00',
              prefixText: '₹ ',
              filled: true,
              fillColor: const Color(0xFF1E293B),
              border: OutlineInputBorder(borderRadius: BorderRadius.circular(14), borderSide: BorderSide.none),
            ),
          ),
          const SizedBox(height: 14),

          // Category Dropdown
          DropdownButtonFormField<String>(
            value: categories.contains(_selectedCategory) ? _selectedCategory : categories.first,
            items: categories.map((c) => DropdownMenuItem(value: c, child: Text(c))).toList(),
            onChanged: (val) => setState(() => _selectedCategory = val!),
            decoration: InputDecoration(
              labelText: 'Category',
              filled: true,
              fillColor: const Color(0xFF1E293B),
              border: OutlineInputBorder(borderRadius: BorderRadius.circular(14), borderSide: BorderSide.none),
            ),
          ),
          const SizedBox(height: 14),

          // Title / Note
          TextField(
            controller: _titleController,
            decoration: InputDecoration(
              labelText: 'Title / Note (e.g. Starbucks)',
              filled: true,
              fillColor: const Color(0xFF1E293B),
              border: OutlineInputBorder(borderRadius: BorderRadius.circular(14), borderSide: BorderSide.none),
            ),
          ),
          const SizedBox(height: 20),

          ElevatedButton(
            onPressed: _save,
            style: ElevatedButton.styleFrom(
              backgroundColor: const Color(0xFF6366F1),
              minimumSize: const Size(double.infinity, 50),
              shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(14)),
            ),
            child: const Text('Save Entry', style: TextStyle(color: Colors.white, fontSize: 16, fontWeight: FontWeight.bold)),
          ),
        ],
      ),
    );
  }
}
