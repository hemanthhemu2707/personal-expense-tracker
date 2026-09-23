class IncomeSourceModel {
  final String id;
  final String title;
  final double amount;
  final String expectedWindow;
  bool isCreditedThisMonth;

  IncomeSourceModel({
    required this.id,
    required this.title,
    required this.amount,
    required this.expectedWindow,
    this.isCreditedThisMonth = false,
  });

  Map<String, dynamic> toMap() => {
        'id': id,
        'title': title,
        'amount': amount,
        'expectedWindow': expectedWindow,
        'isCreditedThisMonth': isCreditedThisMonth ? 1 : 0,
      };

  factory IncomeSourceModel.fromMap(Map<String, dynamic> map) => IncomeSourceModel(
        id: map['id']?.toString() ?? '',
        title: map['title'] ?? '',
        amount: (map['amount'] ?? 0.0).toDouble(),
        expectedWindow: map['expectedWindow'] ?? '',
        isCreditedThisMonth: map['isCreditedThisMonth'] == 1 || map['isCreditedThisMonth'] == true,
      );
}
