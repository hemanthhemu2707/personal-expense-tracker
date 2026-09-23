import 'package:flutter/material.dart';
import 'package:provider/provider.dart';
import '../main.dart';
import 'login_screen.dart';

class ProfileScreen extends StatelessWidget {
  const ProfileScreen({super.key});

  @override
  Widget build(BuildContext context) {
    final themeProvider = Provider.of<ThemeProvider>(context);

    return Scaffold(
      appBar: AppBar(
        backgroundColor: Colors.transparent,
        title: const Text('Profile & Settings', style: TextStyle(fontWeight: FontWeight.bold)),
      ),
      body: SingleChildScrollView(
        padding: const EdgeInsets.all(16),
        child: Column(
          children: [
            // User Avatar Card
            Container(
              width: double.infinity,
              padding: const EdgeInsets.all(20),
              decoration: BoxDecoration(
                color: const Color(0xFF1E293B),
                borderRadius: BorderRadius.circular(20),
              ),
              child: const Column(
                children: [
                  CircleAvatar(
                    radius: 32,
                    backgroundColor: Color(0xFF6366F1),
                    child: Icon(Icons.person, size: 36, color: Colors.white),
                  ),
                  SizedBox(height: 12),
                  Text(
                    '+1 9876543210',
                    style: TextStyle(fontSize: 18, fontWeight: FontWeight.bold),
                  ),
                  Text(
                    'Individual Account',
                    style: TextStyle(fontSize: 12, color: Colors.grey),
                  ),
                ],
              ),
            ),
            const SizedBox(height: 20),

            // Theme Switcher Card
            Container(
              padding: const EdgeInsets.all(16),
              decoration: BoxDecoration(
                color: const Color(0xFF1E293B),
                borderRadius: BorderRadius.circular(16),
              ),
              child: SwitchListTile(
                title: const Text('Theme Mode', style: TextStyle(fontWeight: FontWeight.bold)),
                subtitle: Text(
                  themeProvider.themeMode == ThemeMode.dark ? 'Dark Theme' : 'Light / White Theme',
                  style: const TextStyle(fontSize: 11, color: Colors.grey),
                ),
                value: themeProvider.themeMode == ThemeMode.light,
                activeColor: const Color(0xFF6366F1),
                secondary: Icon(
                  themeProvider.themeMode == ThemeMode.dark ? Icons.dark_mode : Icons.light_mode,
                ),
                onChanged: (_) {
                  themeProvider.toggleTheme();
                },
              ),
            ),
            const SizedBox(height: 16),

            // Notification Frequency Selector Card
            Container(
              padding: const EdgeInsets.all(16),
              decoration: BoxDecoration(
                color: const Color(0xFF1E293B),
                borderRadius: BorderRadius.circular(16),
              ),
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  const Text('Push Notification Frequency', style: TextStyle(fontWeight: FontWeight.bold, fontSize: 14)),
                  const SizedBox(height: 8),
                  DropdownButtonFormField<int>(
                    value: 60,
                    dropdownColor: const Color(0xFF1E293B),
                    items: const [
                      DropdownMenuItem(value: 1, child: Text('Every 1 Minute (Testing)')),
                      DropdownMenuItem(value: 5, child: Text('Every 5 Minutes')),
                      DropdownMenuItem(value: 15, child: Text('Every 15 Minutes')),
                      DropdownMenuItem(value: 60, child: Text('Every 1 Hour')),
                      DropdownMenuItem(value: 1440, child: Text('Daily (9:00 PM)')),
                    ],
                    onChanged: (val) {
                      ScaffoldMessenger.of(context).showSnackBar(
                        const SnackBar(content: Text('Push notification frequency updated')),
                      );
                    },
                    decoration: InputDecoration(
                      filled: true,
                      fillColor: const Color(0xFF090D16),
                      border: OutlineInputBorder(borderRadius: BorderRadius.circular(12), borderSide: BorderSide.none),
                    ),
                  ),
                ],
              ),
            ),
            const SizedBox(height: 24),

            // LOGOUT BUTTON
            ElevatedButton.icon(
              style: ElevatedButton.styleFrom(
                backgroundColor: const Color(0x22F43F5E),
                foregroundColor: const Color(0xFFFB7185),
                minimumSize: const Size(double.infinity, 50),
                shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(16)),
              ),
              icon: const Icon(Icons.logout),
              label: const Text('Logout', style: TextStyle(fontSize: 16, fontWeight: FontWeight.bold)),
              onPressed: () {
                Navigator.pushAndRemoveUntil(
                  context,
                  MaterialPageRoute(builder: (_) => const LoginScreen()),
                  (route) => false,
                );
              },
            ),
          ],
        ),
      ),
    );
  }
}
