class TransactionModel {
  final int? id;
  final String title;
  final double amount;
  final String type; // 'Expense' or 'Income'
  final String category;
  final String paymentMode;
  final DateTime date;
  final String? note;

  TransactionModel({
    this.id,
    required this.title,
    required this.amount,
    required this.type,
    required this.category,
    this.paymentMode = 'Card',
    required this.date,
    this.note,
  });

  Map<String, dynamic> toMap() {
    return {
      'TransactionID': id,
      'Title': title,
      'Amount': amount,
      'Type': type,
      'Category': category,
      'PaymentMode': paymentMode,
      'TransactionDate': date.toIso8601String(),
      'Note': note,
    };
  }

  factory TransactionModel.fromMap(Map<String, dynamic> map) {
    return TransactionModel(
      id: map['TransactionID'] as int?,
      title: map['Title'] as String? ?? 'Untitled',
      amount: (map['Amount'] as num?)?.toDouble() ?? 0.0,
      type: map['Type'] as String? ?? 'Expense',
      category: map['Category'] as String? ?? 'General',
      paymentMode: map['PaymentMode'] as String? ?? 'Card',
      date: map['TransactionDate'] != null
          ? DateTime.parse(map['TransactionDate'].toString())
          : DateTime.now(),
      note: map['Note'] as String?,
    );
  }
}
