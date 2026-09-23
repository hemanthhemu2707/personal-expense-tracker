class VaultModel {
  final int? id;
  final String keyName;
  final String keyValue;

  VaultModel({
    this.id,
    required this.keyName,
    required this.keyValue,
  });

  Map<String, dynamic> toMap() {
    return {
      'VaultID': id,
      'KeyName': keyName,
      'KeyValue': keyValue,
    };
  }

  factory VaultModel.fromMap(Map<String, dynamic> map) {
    return VaultModel(
      id: map['VaultID'] as int?,
      keyName: map['KeyName'] as String? ?? 'Key',
      keyValue: map['KeyValue'] as String? ?? '',
    );
  }
}
