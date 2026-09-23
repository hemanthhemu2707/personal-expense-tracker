import 'package:flutter/material.dart';
import 'package:flutter/services.dart';
import '../models/vault_model.dart';

class PersonalVaultScreen extends StatefulWidget {
  const PersonalVaultScreen({super.key});

  @override
  State<PersonalVaultScreen> createState() => _PersonalVaultScreenState();
}

class _PersonalVaultScreenState extends State<PersonalVaultScreen> {
  final List<VaultModel> _vaultItems = [
    VaultModel(id: 1, keyName: 'Aadhaar Number', keyValue: '5432-8765-1092'),
    VaultModel(id: 2, keyName: 'PAN Card Number', keyValue: 'ABCDE1234F'),
    VaultModel(id: 3, keyName: 'Emergency Contact', keyValue: '+1 9876543210'),
    VaultModel(id: 4, keyName: 'Blood Group', keyValue: 'O Positive (O+)'),
  ];

  void _openAddVaultModal() {
    final keyController = TextEditingController();
    final valController = TextEditingController();

    showModalBottomSheet(
      context: context,
      isScrollControlled: true,
      backgroundColor: Colors.transparent,
      builder: (_) {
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
                  const Text('New Personal Detail', style: TextStyle(fontSize: 18, fontWeight: FontWeight.bold)),
                  IconButton(icon: const Icon(Icons.close), onPressed: () => Navigator.pop(context)),
                ],
              ),
              const SizedBox(height: 16),

              TextField(
                controller: keyController,
                decoration: InputDecoration(
                  labelText: 'Detail Name / Key (e.g. Aadhaar)',
                  filled: true,
                  fillColor: const Color(0xFF1E293B),
                  border: OutlineInputBorder(borderRadius: BorderRadius.circular(14), borderSide: BorderSide.none),
                ),
              ),
              const SizedBox(height: 12),

              TextField(
                controller: valController,
                decoration: InputDecoration(
                  labelText: 'Detail Value',
                  filled: true,
                  fillColor: const Color(0xFF1E293B),
                  border: OutlineInputBorder(borderRadius: BorderRadius.circular(14), borderSide: BorderSide.none),
                ),
              ),
              const SizedBox(height: 20),

              ElevatedButton(
                style: ElevatedButton.styleFrom(
                  backgroundColor: const Color(0xFF6366F1),
                  minimumSize: const Size(double.infinity, 50),
                  shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(14)),
                ),
                onPressed: () {
                  if (keyController.text.trim().isNotEmpty && valController.text.trim().isNotEmpty) {
                    setState(() {
                      _vaultItems.add(
                        VaultModel(
                          id: DateTime.now().millisecondsSinceEpoch,
                          keyName: keyController.text.trim(),
                          keyValue: valController.text.trim(),
                        ),
                      );
                    });
                    Navigator.pop(context);
                  }
                },
                child: const Text('Save to Vault', style: TextStyle(color: Colors.white, fontWeight: FontWeight.bold)),
              ),
            ],
          ),
        );
      },
    );
  }

  @override
  Widget build(BuildContext context) {
    return Scaffold(
      appBar: AppBar(
        backgroundColor: Colors.transparent,
        title: const Text('Personal Details Vault', style: TextStyle(fontWeight: FontWeight.bold)),
        actions: [
          IconButton(
            icon: const Icon(Icons.add_circle_outline, color: Color(0xFF6366F1)),
            onPressed: _openAddVaultModal,
          ),
        ],
      ),
      body: SingleChildScrollView(
        padding: const EdgeInsets.all(16),
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            const Text(
              'Securely store identity and personal details on a Key-Value basis.',
              style: TextStyle(fontSize: 12, color: Colors.grey),
            ),
            const SizedBox(height: 16),

            ListView.builder(
              shrinkWrap: true,
              physics: const NeverScrollableScrollPhysics(),
              itemCount: _vaultItems.length,
              itemBuilder: (context, idx) {
                final item = _vaultItems[idx];
                return Card(
                  color: const Color(0xFF1E293B),
                  margin: const EdgeInsets.only(bottom: 10),
                  shape: RoundedRectangleBorder(
                    borderRadius: BorderRadius.circular(16),
                    side: BorderSide(color: Colors.white.withOpacity(0.05)),
                  ),
                  child: ListTile(
                    title: Text(
                      item.keyName.toUpperCase(),
                      style: const TextStyle(fontSize: 11, fontWeight: FontWeight.bold, color: Colors.grey),
                    ),
                    subtitle: Text(
                      item.keyValue,
                      style: const TextStyle(fontSize: 16, fontWeight: FontWeight.bold, fontFamily: 'monospace'),
                    ),
                    trailing: Row(
                      mainAxisSize: MainAxisSize.min,
                      children: [
                        IconButton(
                          icon: const Icon(Icons.copy, size: 18, color: Colors.lightBlueAccent),
                          onPressed: () {
                            Clipboard.setData(ClipboardData(text: item.keyValue));
                            ScaffoldMessenger.of(context).showSnackBar(
                              SnackBar(content: Text('Copied "${item.keyValue}" to clipboard')),
                            );
                          },
                        ),
                        IconButton(
                          icon: const Icon(Icons.delete_outline, size: 18, color: Colors.redAccent),
                          onPressed: () {
                            setState(() {
                              _vaultItems.removeAt(idx);
                            });
                          },
                        ),
                      ],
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
