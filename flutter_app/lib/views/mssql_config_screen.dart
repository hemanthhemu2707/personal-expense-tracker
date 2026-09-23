import 'package:flutter/material.dart';
import 'package:provider/provider.dart';
import '../services/mssql_service.dart';

class MSSQLConfigScreen extends StatefulWidget {
  const MSSQLConfigScreen({super.key});

  @override
  State<MSSQLConfigScreen> createState() => _MSSQLConfigScreenState();
}

class _MSSQLConfigScreenState extends State<MSSQLConfigScreen> {
  late TextEditingController _hostController;
  late TextEditingController _portController;
  late TextEditingController _dbController;
  late TextEditingController _userController;
  late TextEditingController _passController;

  @override
  void initState() {
    super.initState();
    final mssql = Provider.of<MSSQLService>(context, listen: false);
    _hostController = TextEditingController(text: mssql.host);
    _portController = TextEditingController(text: mssql.port.toString());
    _dbController = TextEditingController(text: mssql.database);
    _userController = TextEditingController(text: mssql.username);
    _passController = TextEditingController(text: '••••••••');
  }

  void _testConnection() async {
    final mssql = Provider.of<MSSQLService>(context, listen: false);
    mssql.updateCredentials(
      host: _hostController.text,
      port: int.tryParse(_portController.text) ?? 1433,
      database: _dbController.text,
      username: _userController.text,
      password: _passController.text,
    );

    await mssql.testConnection();
  }

  @override
  Widget build(BuildContext context) {
    final mssql = Provider.of<MSSQLService>(context);

    return Scaffold(
      appBar: AppBar(
        backgroundColor: Colors.transparent,
        title: const Text('MSSQL Configuration', style: TextStyle(fontWeight: FontWeight.bold)),
      ),
      body: SingleChildScrollView(
        padding: const EdgeInsets.all(16),
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            Container(
              padding: const EdgeInsets.all(16),
              decoration: BoxDecoration(
                color: const Color(0xFF1E293B),
                borderRadius: BorderRadius.circular(16),
              ),
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  const Text('Microsoft SQL Server Connection', style: TextStyle(fontWeight: FontWeight.bold, fontSize: 14)),
                  const SizedBox(height: 14),

                  TextField(
                    controller: _hostController,
                    decoration: const InputDecoration(labelText: 'Server Host / IP', border: OutlineInputBorder()),
                  ),
                  const SizedBox(height: 10),

                  Row(
                    children: [
                      Expanded(
                        child: TextField(
                          controller: _portController,
                          decoration: const InputDecoration(labelText: 'Port (1433)', border: OutlineInputBorder()),
                        ),
                      ),
                      const SizedBox(width: 10),
                      Expanded(
                        flex: 2,
                        child: TextField(
                          controller: _dbController,
                          decoration: const InputDecoration(labelText: 'Database Name', border: OutlineInputBorder()),
                        ),
                      ),
                    ],
                  ),
                  const SizedBox(height: 10),

                  TextField(
                    controller: _userController,
                    decoration: const InputDecoration(labelText: 'Username', border: OutlineInputBorder()),
                  ),
                  const SizedBox(height: 10),

                  TextField(
                    controller: _passController,
                    obscureText: true,
                    decoration: const InputDecoration(labelText: 'Password', border: OutlineInputBorder()),
                  ),
                  const SizedBox(height: 16),

                  ElevatedButton.icon(
                    onPressed: _testConnection,
                    icon: const Icon(Icons.storage),
                    label: const Text('Test Connection'),
                    style: ElevatedButton.styleFrom(
                      backgroundColor: const Color(0xFF6366F1),
                      minimumSize: const Size(double.infinity, 48),
                    ),
                  ),
                ],
              ),
            ),
            const SizedBox(height: 16),

            Container(
              width: double.infinity,
              padding: const EdgeInsets.all(16),
              decoration: BoxDecoration(
                color: const Color(0xFF020617),
                borderRadius: BorderRadius.circular(12),
                border: Border.all(color: Colors.white10),
              ),
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  const Text('Connection Status Log:', style: TextStyle(fontWeight: FontWeight.bold, fontSize: 12, color: Colors.grey)),
                  const SizedBox(height: 6),
                  Text(
                    mssql.statusMessage,
                    style: TextStyle(
                      fontFamily: 'monospace',
                      fontSize: 12,
                      color: mssql.isConnected ? Colors.emeraldAccent : Colors.lightBlueAccent,
                    ),
                  ),
                ],
              ),
            ),
          ],
        ),
      ),
    );
  }
}
