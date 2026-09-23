class CategoryModel {
  final int? id;
  final String name;
  final String icon;
  final String colorHex;
  final String type; // 'Expense', 'Income', or 'Both'

  CategoryModel({
    this.id,
    required this.name,
    required this.icon,
    required this.colorHex,
    required this.type,
  });

  Map<String, dynamic> toMap() {
    return {
      'CategoryID': id,
      'Name': name,
      'Icon': icon,
      'ColorHex': colorHex,
      'Type': type,
    };
  }

  factory CategoryModel.fromMap(Map<String, dynamic> map) {
    return CategoryModel(
      id: map['CategoryID'] as int?,
      name: map['Name'] as String? ?? 'General',
      icon: map['Icon'] as String? ?? 'utensils',
      colorHex: map['ColorHex'] as String? ?? '#6366F1',
      type: map['Type'] as String? ?? 'Expense',
    );
  }
}
