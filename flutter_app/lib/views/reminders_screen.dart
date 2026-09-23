import 'package:flutter/material.dart';
import 'package:provider/provider.dart';
import '../services/notification_service.dart';

class RemindersScreen extends StatelessWidget {
  const RemindersScreen({super.key});

  @override
  Widget build(BuildContext context) {
    final notif = Provider.of<NotificationService>(context);

    return Scaffold(
      appBar: AppBar(
        backgroundColor: Colors.transparent,
        title: const Text('Reminders & Alerts', style: TextStyle(fontWeight: FontWeight.bold)),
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
                children: [
                  SwitchListTile(
                    title: const Text('Daily Expense Logging Prompt', style: TextStyle(fontWeight: FontWeight.bold)),
                    subtitle: const Text('Receive push alert every evening at 9:00 PM', style: TextStyle(fontSize: 11, color: Colors.grey)),
                    value: notif.isDailyPromptEnabled,
                    onChanged: (val) {
                      notif.setDailyReminder(val, notif.dailyPromptTime);
                    },
                    activeColor: const Color(0xFF6366F1),
                  ),
                ],
              ),
            ),
            const SizedBox(height: 20),

            Row(
              mainAxisAlignment: MainAxisAlignment.spaceBetween,
              children: [
                const Text('Bill Payment Reminders', style: TextStyle(fontSize: 16, fontWeight: FontWeight.bold)),
                TextButton(
                  onPressed: () {
                    notif.showNotification(
                      id: 1,
                      title: 'Bill Due Alert',
                      body: 'Credit Card Bill of \$420.00 is due in 2 days.',
                    );
                  },
                  child: const Text('+ Test Alert'),
                ),
              ],
            ),
            const SizedBox(height: 12),

            Card(
              color: const Color(0xFF1E293B),
              child: ListTile(
                leading: const CircleAvatar(
                  backgroundColor: Color(0x33F59E0B),
                  child: Icon(Icons.credit_card, color: Color(0xFFF59E0B)),
                ),
                title: const Text('Credit Card Bill Due', style: TextStyle(fontWeight: FontWeight.bold)),
                subtitle: const Text('Due on 25th Sept • Push alert active', style: TextStyle(fontSize: 11, color: Colors.grey)),
                trailing: const Text('\$420.00', style: TextStyle(fontWeight: FontWeight.bold)),
              ),
            ),
            Card(
              color: const Color(0xFF1E293B),
              child: ListTile(
                leading: const CircleAvatar(
                  backgroundColor: Color(0x336366F1),
                  child: Icon(Icons.house, color: Color(0xFF818CF8)),
                ),
                title: const Text('House Rent', style: TextStyle(fontWeight: FontWeight.bold)),
                subtitle: const Text('Due on 1st Oct • Remind 2 days prior', style: TextStyle(fontSize: 11, color: Colors.grey)),
                trailing: const Text('\$1,200.00', style: TextStyle(fontWeight: FontWeight.bold)),
              ),
            ),
          ],
        ),
      ),
    );
  }
}
