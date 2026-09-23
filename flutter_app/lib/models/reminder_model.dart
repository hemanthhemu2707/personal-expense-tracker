class ReminderModel {
  final int? id;
  final String title;
  final double amount;
  final DateTime dueDate;
  final bool isRecurring;
  final String frequency; // 'Monthly', 'Weekly', 'Daily'
  final bool isActive;

  ReminderModel({
    this.id,
    required this.title,
    required this.amount,
    required this.dueDate,
    this.isRecurring = true,
    this.frequency = 'Monthly',
    this.isActive = true,
  });

  Map<String, dynamic> toMap() {
    return {
      'ReminderID': id,
      'Title': title,
      'Amount': amount,
      'DueDate': dueDate.toIso8601String(),
      'IsRecurring': isRecurring ? 1 : 0,
      'RecurringFrequency': frequency,
      'IsActive': isActive ? 1 : 0,
    };
  }

  factory ReminderModel.fromMap(Map<String, dynamic> map) {
    return ReminderModel(
      id: map['ReminderID'] as int?,
      title: map['Title'] as String? ?? 'Bill Reminder',
      amount: (map['Amount'] as num?)?.toDouble() ?? 0.0,
      dueDate: map['DueDate'] != null
          ? DateTime.parse(map['DueDate'].toString())
          : DateTime.now(),
      isRecurring: map['IsRecurring'] == 1 || map['IsRecurring'] == true,
      frequency: map['RecurringFrequency'] as String? ?? 'Monthly',
      isActive: map['IsActive'] == 1 || map['IsActive'] == true,
    );
  }
}
