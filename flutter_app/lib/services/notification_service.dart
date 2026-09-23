import 'package:flutter/material.dart';
import 'package:flutter_local_notifications/flutter_local_notifications.dart';

/// Hourly Automated & Scheduled Push Notification Manager
class NotificationService extends ChangeNotifier {
  static final NotificationService _instance = NotificationService._internal();
  factory NotificationService() => _instance;
  NotificationService._internal();

  final FlutterLocalNotificationsPlugin _notificationsPlugin =
      FlutterLocalNotificationsPlugin();

  bool _isHourlyPromptEnabled = true;

  bool get isHourlyPromptEnabled => _isHourlyPromptEnabled;

  /// Initialize Push Notification Channels for iOS and Android
  Future<void> init() async {
    const AndroidInitializationSettings initializationSettingsAndroid =
        AndroidInitializationSettings('@mipmap/ic_launcher');

    final DarwinInitializationSettings initializationSettingsDarwin =
        DarwinInitializationSettings(
      requestSoundPermission: true,
      requestBadgePermission: true,
      requestAlertPermission: true,
    );

    final InitializationSettings initializationSettings = InitializationSettings(
      android: initializationSettingsAndroid,
      iOS: initializationSettingsDarwin,
    );

    await _notificationsPlugin.initialize(
      initializationSettings,
      onDidReceiveNotificationResponse: (NotificationResponse response) {
        debugPrint('Notification tapped: ${response.payload}');
      },
    );

    // Schedule hourly notification if enabled
    if (_isHourlyPromptEnabled) {
      await scheduleHourlyNotification(true);
    }
  }

  /// Trigger an instant push notification
  Future<void> showNotification({
    required int id,
    required String title,
    required String body,
    String? payload,
  }) async {
    const AndroidNotificationDetails androidDetails = AndroidNotificationDetails(
      'hourly_expense_channel',
      'Hourly Expense Alerts',
      channelDescription: 'Automated 1-hour notifications to update expense logs',
      importance: Importance.max,
      priority: Priority.high,
      ticker: 'ticker',
    );

    const NotificationDetails platformDetails = NotificationDetails(
      android: androidDetails,
      iOS: DarwinNotificationDetails(
        presentAlert: true,
        presentBadge: true,
        presentSound: true,
      ),
    );

    await _notificationsPlugin.show(
      id,
      title,
      body,
      platformDetails,
      payload: payload,
    );
  }

  /// Schedule periodic 1-hour automated push notifications
  Future<void> scheduleHourlyNotification(bool enabled) async {
    _isHourlyPromptEnabled = enabled;
    notifyListeners();

    if (enabled) {
      const AndroidNotificationDetails androidDetails = AndroidNotificationDetails(
        'hourly_periodic_channel',
        'Hourly Log Prompts',
        channelDescription: 'Reminds you every 1 hour to log recent expenses',
        importance: Importance.max,
        priority: Priority.high,
      );

      const NotificationDetails platformDetails = NotificationDetails(
        android: androidDetails,
        iOS: DarwinNotificationDetails(
          presentAlert: true,
          presentBadge: true,
          presentSound: true,
        ),
      );

      // Repeat notification every hour automatically
      await _notificationsPlugin.periodicallyShow(
        101,
        'Hourly Expense Log Reminder',
        '1 hour has passed! Don\'t forget to update your expense logs.',
        RepeatInterval.hourly,
        platformDetails,
        androidScheduleMode: AndroidScheduleMode.exactAllowWhileIdle,
      );

      debugPrint('Automated 1-hour push notification scheduled.');
    } else {
      await _notificationsPlugin.cancel(101);
      debugPrint('Hourly push notification cancelled.');
    }
  }
}
