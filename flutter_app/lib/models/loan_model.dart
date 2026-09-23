class LoanModel {
  final String id;
  final String title;
  final String type; // 'Bank Loan', 'Credit Card', 'Lent to Friend', 'Borrowed from Friend'
  final double totalAmount;
  final double monthlyEMI;
  double outstandingBalance;
  final String dueDate;
  bool isPaidThisMonth;

  LoanModel({
    required this.id,
    required this.title,
    required this.type,
    required this.totalAmount,
    required this.monthlyEMI,
    required this.outstandingBalance,
    required this.dueDate,
    this.isPaidThisMonth = false,
  });

  Map<String, dynamic> toMap() => {
        'id': id,
        'title': title,
        'type': type,
        'totalAmount': totalAmount,
        'monthlyEMI': monthlyEMI,
        'outstandingBalance': outstandingBalance,
        'dueDate': dueDate,
        'isPaidThisMonth': isPaidThisMonth ? 1 : 0,
      };

  factory LoanModel.fromMap(Map<String, dynamic> map) => LoanModel(
        id: map['id']?.toString() ?? '',
        title: map['title'] ?? '',
        type: map['type'] ?? 'Bank Loan',
        totalAmount: (map['totalAmount'] ?? 0.0).toDouble(),
        monthlyEMI: (map['monthlyEMI'] ?? 0.0).toDouble(),
        outstandingBalance: (map['outstandingBalance'] ?? 0.0).toDouble(),
        dueDate: map['dueDate'] ?? '',
        isPaidThisMonth: map['isPaidThisMonth'] == 1 || map['isPaidThisMonth'] == true,
      );
}
