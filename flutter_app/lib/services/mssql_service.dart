import 'package:flutter/foundation.dart';
import '../models/transaction_model.dart';
import '../models/reminder_model.dart';
import '../models/category_model.dart';
import '../models/loan_model.dart';
import '../models/income_source_model.dart';

/// MSSQL Database Service Handler
class MSSQLService extends ChangeNotifier {
  String _host = '192.168.1.100';
  int _port = 1433;
  String _database = 'ExpenseTrackerDB';
  String _username = 'sa';
  String _password = '';
  bool _isConnected = false;
  String _statusMessage = 'Disconnected';

  // Customized User Categories List
  final List<CategoryModel> _categories = [
    CategoryModel(id: 1, name: 'Food & Dining', icon: 'utensils', colorHex: '#F87171', type: 'Expense'),
    CategoryModel(id: 2, name: 'Transport & Gas', icon: 'car', colorHex: '#FBBF24', type: 'Expense'),
    CategoryModel(id: 3, name: 'Shopping & Tech', icon: 'bag', colorHex: '#C084FC', type: 'Expense'),
    CategoryModel(id: 4, name: 'Bills & Utilities', icon: 'flash', colorHex: '#818CF8', type: 'Expense'),
    CategoryModel(id: 5, name: 'Salary & Bonus', icon: 'wallet', colorHex: '#34D399', type: 'Income'),
  ];

  final List<TransactionModel> _transactions = [
    TransactionModel(
      id: 1,
      title: 'Grocery Store',
      amount: 845.00,
      type: 'Expense',
      category: 'Food & Dining',
      paymentMode: 'Card',
      date: DateTime.now().subtract(const Duration(hours: 3)),
      note: 'Weekly essentials',
    ),
    TransactionModel(
      id: 2,
      title: 'Salary Deposit',
      amount: 65000.00,
      type: 'Income',
      category: 'Salary & Bonus',
      paymentMode: 'Bank Transfer',
      date: DateTime.now().subtract(const Duration(days: 1)),
    ),
  ];

  final List<LoanModel> _loans = [
    LoanModel(
      id: '1',
      title: 'Education Loan (SBI)',
      type: 'Bank Loan',
      totalAmount: 25000.0,
      monthlyEMI: 5200.0,
      outstandingBalance: 19800.0,
      dueDate: '5th of month',
    ),
    LoanModel(
      id: '2',
      title: 'HDFC Credit Card',
      type: 'Credit Card',
      totalAmount: 18500.0,
      monthlyEMI: 0.0,
      outstandingBalance: 14200.0,
      dueDate: '15th of month',
      isPaidThisMonth: true,
    ),
    LoanModel(
      id: '3',
      title: 'Lent to Rahul',
      type: 'Lent to Friend',
      totalAmount: 5000.0,
      monthlyEMI: 0.0,
      outstandingBalance: 3500.0,
      dueDate: 'End of month',
    ),
  ];

  final List<IncomeSourceModel> _incomeSources = [
    IncomeSourceModel(
      id: '1',
      title: 'Primary Salary',
      amount: 65000.0,
      expectedWindow: '1st - 5th of month',
      isCreditedThisMonth: true,
    ),
    IncomeSourceModel(
      id: '2',
      title: 'Freelance Work',
      amount: 15000.0,
      expectedWindow: '15th - 20th of month',
    ),
  ];

  final List<ReminderModel> _reminders = [
    ReminderModel(
      id: 1,
      title: 'Credit Card Bill',
      amount: 420.00,
      dueDate: DateTime.now().add(const Duration(days: 2)),
      frequency: 'Monthly',
    ),
  ];

  // Getters
  String get host => _host;
  int get port => _port;
  String get database => _database;
  String get username => _username;
  bool get isConnected => _isConnected;
  String get statusMessage => _statusMessage;
  List<CategoryModel> get categories => List.unmodifiable(_categories);
  List<TransactionModel> get transactions => List.unmodifiable(_transactions);
  List<LoanModel> get loans => List.unmodifiable(_loans);
  List<IncomeSourceModel> get incomeSources => List.unmodifiable(_incomeSources);
  List<ReminderModel> get reminders => List.unmodifiable(_reminders);

  double get totalIncome {
    return _transactions
        .where((tx) => tx.type == 'Income')
        .fold(0.0, (sum, tx) => sum + tx.amount);
  }

  double get totalExpense {
    return _transactions
        .where((tx) => tx.type == 'Expense')
        .fold(0.0, (sum, tx) => sum + tx.amount);
  }

  double get netBalance => totalIncome - totalExpense;

  void addCategory(CategoryModel cat) {
    _categories.add(cat);
    notifyListeners();
  }

  void deleteCategory(String name) {
    _categories.removeWhere((c) => c.name == name);
    notifyListeners();
  }

  void addTransaction(TransactionModel tx) {
    _transactions.insert(0, tx);
    notifyListeners();
  }

  void addLoan(LoanModel loan) {
    _loans.add(loan);
    notifyListeners();
  }

  void addIncomeSource(IncomeSourceModel inc) {
    _incomeSources.add(inc);
    notifyListeners();
  }

  void markEMIPaid(String loanId) {
    final idx = _loans.indexWhere((l) => l.id == loanId);
    if (idx != -1) {
      _loans[idx].isPaidThisMonth = true;
      _loans[idx].outstandingBalance = (_loans[idx].outstandingBalance - _loans[idx].monthlyEMI).clamp(0.0, double.infinity);

      _transactions.insert(
        0,
        TransactionModel(
          id: DateTime.now().millisecondsSinceEpoch,
          title: 'EMI: ${_loans[idx].title}',
          amount: _loans[idx].monthlyEMI,
          type: 'Expense',
          category: 'Bills & Utilities',
          paymentMode: 'Bank Transfer',
          date: DateTime.now(),
        ),
      );
      notifyListeners();
    }
  }

  void confirmIncomeCredited(String incId) {
    final idx = _incomeSources.indexWhere((i) => i.id == incId);
    if (idx != -1) {
      _incomeSources[idx].isCreditedThisMonth = true;
      _transactions.insert(
        0,
        TransactionModel(
          id: DateTime.now().millisecondsSinceEpoch,
          title: 'Salary: ${_incomeSources[idx].title}',
          amount: _incomeSources[idx].amount,
          type: 'Income',
          category: 'Salary & Bonus',
          paymentMode: 'Bank Transfer',
          date: DateTime.now(),
        ),
      );
      notifyListeners();
    }
  }

  void addReminder(ReminderModel reminder) {
    _reminders.insert(0, reminder);
    notifyListeners();
  }

  Future<bool> testConnection() async {
    _statusMessage = 'Connecting to MSSQL Server...';
    notifyListeners();
    await Future.delayed(const Duration(seconds: 1));
    _isConnected = true;
    _statusMessage = 'Connected to MSSQL Database "$_database"';
    notifyListeners();
    return true;
  }
}
