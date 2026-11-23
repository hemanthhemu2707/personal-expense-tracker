import React, { useState, useEffect } from 'react';
import {
  EmailNotificationConfig,
  EmailLogEntry,
  EmailTriggerType,
  User,
  formatDateIndian
} from '@expense-tracker/shared';
import { api } from '../../services/api';
import {
  X,
  Mail,
  Bell,
  Check,
  AlertCircle,
  Send,
  Eye,
  Server,
  Clock,
  Shield,
  FileText,
  RefreshCw,
  ExternalLink,
  Smartphone,
  Monitor
} from 'lucide-react';
import confetti from 'canvas-confetti';

interface Props {
  isOpen: boolean;
  onClose: () => void;
  user: User;
}

export const EmailConfigModal: React.FC<Props> = ({ isOpen, onClose, user }) => {
  const accountEmail = (user?.email || '').trim();
  const [activeTab, setActiveTab] = useState<'triggers' | 'smtp' | 'preview' | 'logs'>('triggers');
  const [config, setConfig] = useState<EmailNotificationConfig>({
    enabled: true,
    recipientEmail: accountEmail || '',
    dailyDigestEnabled: true,
    dailyDigestTime: '21:00',
    budgetBreachAlert: true,
    emiReminders: true,
    emiDaysBefore: 2,
    lentDueReminders: true,
    paymentAcknowledgements: true,
    senderName: 'FinTracker Alerts'
  });

  const [logs, setLogs] = useState<EmailLogEntry[]>([]);
  const [loadingConfig, setLoadingConfig] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const [saveSuccess, setSaveSuccess] = useState(false);

  // Test & Preview state
  const [selectedTrigger, setSelectedTrigger] = useState<EmailTriggerType>('DAILY_DIGEST');
  const [testTargetEmail, setTestTargetEmail] = useState(accountEmail || '');
  const [isTesting, setIsTesting] = useState(false);
  const [testResult, setTestResult] = useState<{ type: 'success' | 'error'; message: string } | null>(null);

  // Live preview HTML & Subject
  const [previewData, setPreviewData] = useState<{ subject: string; html: string } | null>(null);
  const [loadingPreview, setLoadingPreview] = useState(false);
  const [previewViewport, setPreviewViewport] = useState<'mobile' | 'desktop'>('mobile');

  // Modal for viewing historical log email
  const [activeLogPreview, setActiveLogPreview] = useState<EmailLogEntry | null>(null);

  // Auto-dismiss testResult notification banner after 7 seconds
  useEffect(() => {
    if (testResult) {
      const timer = setTimeout(() => {
        setTestResult(null);
      }, 7000);
      return () => clearTimeout(timer);
    }
  }, [testResult]);

  // Load config and logs on open
  useEffect(() => {
    if (isOpen) {
      loadConfig();
      loadLogs();
      loadPreview(selectedTrigger);
      const initialEmail = (config.recipientEmail && !config.recipientEmail.includes('.local'))
        ? config.recipientEmail
        : (accountEmail || '');
      setTestTargetEmail(initialEmail);
      setTestResult(null);
      setSaveSuccess(false);
    }
  }, [isOpen]);

  // Automatically synchronize accountEmail if config or testTarget is empty or local
  useEffect(() => {
    if (accountEmail) {
      if (!config.recipientEmail || config.recipientEmail.includes('.local')) {
        setConfig(prev => ({ ...prev, recipientEmail: accountEmail }));
      }
      if (!testTargetEmail || testTargetEmail.includes('.local')) {
        setTestTargetEmail(accountEmail);
      }
    }
  }, [accountEmail]);

  const loadConfig = async () => {
    setLoadingConfig(true);
    try {
      const data = await api.getNotificationConfig();
      if (data) {
        let recEmail = (data.recipientEmail || '').trim();
        if (!recEmail || recEmail.includes('.local')) {
          recEmail = accountEmail;
        }
        setConfig({
          ...data,
          recipientEmail: recEmail
        });
        setTestTargetEmail(prev => (prev && !prev.includes('.local') ? prev : (recEmail || accountEmail)));
      }
    } catch (err) {
      console.warn('Failed to load email config:', err);
    } finally {
      setLoadingConfig(false);
    }
  };

  const loadLogs = async () => {
    try {
      const data = await api.getNotificationLogs();
      if (Array.isArray(data)) {
        setLogs(data);
      }
    } catch (err) {
      console.warn('Failed to load email logs:', err);
    }
  };

  const loadPreview = async (type: EmailTriggerType) => {
    setLoadingPreview(true);
    try {
      const res = await api.getTemplatePreview(type);
      setPreviewData(res);
    } catch (err) {
      console.warn('Failed to load template preview:', err);
    } finally {
      setLoadingPreview(false);
    }
  };

  const handleTriggerSelect = (type: EmailTriggerType) => {
    setSelectedTrigger(type);
    loadPreview(type);
  };

  const handleSaveConfig = async (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    const cleanEmail = (config.recipientEmail || '').trim();
    if (!cleanEmail) {
      setActiveTab('triggers');
      setTestResult({
        type: 'error',
        message: 'Email address is mandatory! Please enter your recipient email address before saving.'
      });
      return;
    }
    setIsSaving(true);
    try {
      const res = await api.updateNotificationConfig({
        ...config,
        recipientEmail: cleanEmail
      });
      if (res && res.config) {
        setConfig(res.config);
      }
      setSaveSuccess(true);
      try {
        confetti({ particleCount: 25, spread: 50, origin: { y: 0.6 } });
      } catch (e) {}
      setTimeout(() => setSaveSuccess(false), 3500);
    } catch (err: any) {
      alert('Failed to save notification configuration: ' + err.message);
    } finally {
      setIsSaving(false);
    }
  };

  const handleSendTest = async () => {
    const cleanTarget = (testTargetEmail || config.recipientEmail || accountEmail || '').trim();
    if (!cleanTarget) {
      setTestResult({
        type: 'error',
        message: 'Email address is mandatory! Please enter a recipient email address before sending test.'
      });
      return;
    }
    setIsTesting(true);
    setTestResult(null);
    try {
      const res = await api.sendTestNotification({
        triggerType: selectedTrigger,
        targetEmail: cleanTarget
      });
      setTestResult({
        type: 'success',
        message: res.message || `Test notification sent successfully to ${cleanTarget}!`
      });
      try {
        confetti({ particleCount: 40, spread: 60, origin: { y: 0.6 } });
      } catch (e) {}
      loadLogs();
    } catch (err: any) {
      setTestResult({
        type: 'error',
        message: err.message || 'Failed to trigger test email.'
      });
    } finally {
      setIsTesting(false);
    }
  };

  const handleTriggerDigestNow = async () => {
    const cleanTarget = (config.recipientEmail || accountEmail || '').trim();
    if (!cleanTarget) {
      setTestResult({
        type: 'error',
        message: 'Email address is mandatory! Please enter a recipient email before sending.'
      });
      return;
    }
    setIsTesting(true);
    try {
      const res = await api.triggerDailyDigest();
      setTestResult({
        type: 'success',
        message: `Daily Financial Digest dispatched successfully to ${cleanTarget}!`
      });
      loadLogs();
    } catch (err: any) {
      setTestResult({
        type: 'error',
        message: err.message || 'Failed to dispatch daily digest.'
      });
    } finally {
      setIsTesting(false);
    }
  };

  const isEmailMissing = !config.recipientEmail?.trim();

  if (!isOpen) return null;

  return (
    <div className="ios-modal-backdrop" onClick={onClose}>
      <div
        className="ios-modal-sheet d-flex flex-column"
        style={{ maxWidth: '640px', maxHeight: 'min(90vh, 760px)', height: 'auto', display: 'flex', flexDirection: 'column' }}
        onClick={e => e.stopPropagation()}
      >
        <div className="ios-grab-handle flex-shrink-0" />

        {/* Header */}
        <div className="d-flex justify-content-between align-items-center mb-3">
          <div className="d-flex align-items-center gap-2">
            <div
              className="d-flex align-items-center justify-content-center text-white fw-bold rounded-4 shadow-sm"
              style={{
                width: '40px',
                height: '40px',
                background: 'linear-gradient(135deg, #6366f1 0%, #4f46e5 100%)'
              }}
            >
              <Bell size={20} />
            </div>
            <div>
              <h5 className="text-white fw-bold mb-0">Email Notifications & Alerts</h5>
              <span className="text-dim fs-8">Automated digests, breach alerts, and receipts</span>
            </div>
          </div>
          <button className="btn btn-sm btn-link text-dim p-0" onClick={onClose}>
            <X size={22} />
          </button>
        </div>

        {/* Master Active Status Card */}
        <div className="glass-card p-3 mb-3 d-flex justify-content-between align-items-center">
          <div className="d-flex align-items-center gap-2">
            <div
              style={{
                width: '10px',
                height: '10px',
                borderRadius: '50%',
                backgroundColor: config.enabled ? '#30d158' : '#ef4444'
              }}
            />
            <div>
              <span className="fw-bold text-white fs-7 d-block">
                Automated Email Triggers: {config.enabled ? 'ACTIVE' : 'PAUSED'}
              </span>
              <span className="text-dim fs-8">
                {config.enabled ? 'System dispatches alerts based on triggers below' : 'All automatic email sending is silenced'}
              </span>
            </div>
          </div>
          <div className="form-check form-switch m-0">
            <input
              type="checkbox"
              className="form-check-input"
              role="switch"
              style={{ cursor: 'pointer', transform: 'scale(1.2)' }}
              checked={config.enabled}
              onChange={e => {
                const updated = { ...config, enabled: e.target.checked };
                setConfig(updated);
                api.updateNotificationConfig(updated);
              }}
            />
          </div>
        </div>

        {/* iOS Segmented Tabs */}
        <div
          className="d-flex p-1 mb-3 rounded-4"
          style={{ background: 'rgba(255, 255, 255, 0.05)', border: '1px solid rgba(255, 255, 255, 0.08)' }}
        >
          <button
            type="button"
            className={`btn btn-sm flex-fill rounded-3 fw-bold fs-8 py-2 ${
              activeTab === 'triggers' ? 'btn-light text-dark shadow-sm' : 'text-dim'
            }`}
            onClick={() => setActiveTab('triggers')}
          >
            Alert Triggers
          </button>
          <button
            type="button"
            className={`btn btn-sm flex-fill rounded-3 fw-bold fs-8 py-2 ${
              activeTab === 'preview' ? 'btn-light text-dark shadow-sm' : 'text-dim'
            }`}
            onClick={() => {
              setActiveTab('preview');
              loadPreview(selectedTrigger);
            }}
          >
            Test & Live Preview
          </button>
          <button
            type="button"
            className={`btn btn-sm flex-fill rounded-3 fw-bold fs-8 py-2 ${
              activeTab === 'smtp' ? 'btn-light text-dark shadow-sm' : 'text-dim'
            }`}
            onClick={() => setActiveTab('smtp')}
          >
            Custom SMTP
          </button>
          <button
            type="button"
            className={`btn btn-sm flex-fill rounded-3 fw-bold fs-8 py-2 ${
              activeTab === 'logs' ? 'btn-light text-dark shadow-sm' : 'text-dim'
            }`}
            onClick={() => {
              setActiveTab('logs');
              loadLogs();
            }}
          >
            Logs ({logs.length})
          </button>
        </div>

        {saveSuccess && (
          <div
            className="p-3 mb-3 rounded-4 d-flex align-items-center justify-content-between gap-3 flex-shrink-0 shadow-lg"
            style={{
              background: 'linear-gradient(135deg, rgba(16, 185, 129, 0.22) 0%, rgba(5, 150, 105, 0.28) 100%)',
              border: '1px solid rgba(52, 211, 153, 0.65)',
              backdropFilter: 'blur(12px)',
              boxShadow: '0 4px 20px rgba(16, 185, 129, 0.25)'
            }}
          >
            <div className="d-flex align-items-center gap-2">
              <div
                style={{
                  width: '28px',
                  height: '28px',
                  borderRadius: '50%',
                  background: '#10b981',
                  color: '#ffffff',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  flexShrink: 0
                }}
              >
                <Check size={16} strokeWidth={3} />
              </div>
              <div>
                <span className="text-white fw-bold fs-7 d-block">Preferences Saved!</span>
                <span className="fs-8 fw-semibold" style={{ color: '#ecfdf5' }}>
                  Email notification settings and triggers have been updated successfully.
                </span>
              </div>
            </div>
            <button
              type="button"
              className="btn btn-sm btn-link text-white p-1"
              style={{ opacity: 0.8 }}
              onClick={() => setSaveSuccess(false)}
              title="Dismiss"
            >
              <X size={18} />
            </button>
          </div>
        )}

        {isEmailMissing && (
          <div
            className="p-3 mb-3 rounded-4 d-flex align-items-center gap-3 flex-shrink-0 shadow-lg"
            style={{
              background: 'linear-gradient(135deg, rgba(239, 68, 68, 0.20) 0%, rgba(185, 28, 28, 0.26) 100%)',
              border: '1px solid rgba(248, 113, 113, 0.65)',
              backdropFilter: 'blur(12px)',
              boxShadow: '0 4px 20px rgba(239, 68, 68, 0.22)'
            }}
          >
            <div
              style={{
                width: '32px',
                height: '32px',
                borderRadius: '50%',
                background: '#ef4444',
                color: '#ffffff',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                flexShrink: 0
              }}
            >
              <AlertCircle size={18} strokeWidth={2.5} />
            </div>
            <div className="flex-grow-1">
              <div className="text-white fw-bold fs-7">Email Address is Mandatory</div>
              <div className="fs-8 fw-semibold" style={{ color: '#fee2e2' }}>
                FinTracker requires an email address to dispatch financial digests, debt reminders, and receipts. Please enter your email address below.
              </div>
            </div>
          </div>
        )}

        {/* Scrollable Tab Content Body */}
        <div className="overflow-y-auto pe-1 flex-grow-1" style={{ paddingBottom: '16px', minHeight: 0 }}>
        {/* TAB 1: ALERT TRIGGERS */}
        {activeTab === 'triggers' && (
          <form onSubmit={handleSaveConfig} className="d-flex flex-column gap-3">
            {/* Target Recipient Email Input */}
            <div className="glass-card p-3">
              <div className="d-flex justify-content-between align-items-center mb-1">
                <label className="text-dim fs-8 fw-bold text-uppercase d-flex align-items-center gap-1 mb-0">
                  <Mail size={13} className="text-primary" /> Recipient Email Address
                </label>
                {isEmailMissing ? (
                  <span className="badge rounded-pill bg-danger px-2 py-1 fs-8 fw-bold">
                    * Mandatory Required
                  </span>
                ) : (
                  <span
                    className="badge rounded-pill px-2 py-1 fs-8 fw-semibold"
                    style={{
                      background: 'rgba(16, 185, 129, 0.2)',
                      color: '#34d399',
                      border: '1px solid rgba(16, 185, 129, 0.35)'
                    }}
                  >
                    ✓ Account Synced
                  </span>
                )}
              </div>
              <div className="ios-input-group d-flex align-items-center mt-1">
                <input
                  type="email"
                  className="ios-input fs-7"
                  style={isEmailMissing ? { border: '1px solid #ef4444', boxShadow: '0 0 0 2px rgba(239, 68, 68, 0.25)' } : {}}
                  placeholder="your.email@gmail.com (Mandatory)"
                  value={config.recipientEmail}
                  onChange={e => {
                    const val = e.target.value;
                    setConfig({ ...config, recipientEmail: val });
                    if (!testTargetEmail || testTargetEmail === config.recipientEmail) {
                      setTestTargetEmail(val);
                    }
                  }}
                  required
                />
              </div>
              {isEmailMissing ? (
                <span className="text-danger fs-8 mt-1 d-block fw-semibold">
                  ⚠️ Email address is required. Automated notifications and loan alerts cannot be sent without it.
                </span>
              ) : (
                <span className="text-dim fs-8 mt-1 d-block">
                  All scheduled summaries, breach notifications, and loan receipts are sent here.
                </span>
              )}
            </div>

            {/* Trigger 1: Daily Digest */}
            <div className="glass-card p-3">
              <div className="d-flex justify-content-between align-items-center mb-1">
                <div className="d-flex align-items-center gap-2">
                  <span className="fs-6">📊</span>
                  <div>
                    <span className="fw-bold text-white fs-7 d-block">Daily Financial Digest</span>
                    <span className="text-dim fs-8">Evening summary of spends, target benchmark & vibe</span>
                  </div>
                </div>
                <div className="form-check form-switch m-0">
                  <input
                    type="checkbox"
                    className="form-check-input"
                    role="switch"
                    checked={config.dailyDigestEnabled}
                    onChange={e => setConfig({ ...config, dailyDigestEnabled: e.target.checked })}
                  />
                </div>
              </div>

              {config.dailyDigestEnabled && (
                <div className="mt-3 pt-2 border-top border-white border-opacity-10 d-flex align-items-center justify-content-between">
                  <div className="d-flex align-items-center gap-2">
                    <Clock size={14} className="text-info" />
                    <span className="text-dim fs-8">Preferred Delivery Time:</span>
                    <input
                      type="time"
                      className="ios-input py-1 px-2 fs-8 rounded-3"
                      style={{ width: '100px' }}
                      value={config.dailyDigestTime || '21:00'}
                      onChange={e => setConfig({ ...config, dailyDigestTime: e.target.value })}
                    />
                  </div>
                  <button
                    type="button"
                    className="btn btn-sm btn-outline-info rounded-3 py-1 px-2 fs-8 d-flex align-items-center gap-1"
                    onClick={handleTriggerDigestNow}
                    disabled={isTesting}
                  >
                    <Send size={11} /> Send Now
                  </button>
                </div>
              )}
            </div>

            {/* Trigger 2: Budget Breach Warning */}
            <div className="glass-card p-3">
              <div className="d-flex justify-content-between align-items-center">
                <div className="d-flex align-items-center gap-2">
                  <span className="fs-6">🚨</span>
                  <div>
                    <span className="fw-bold text-white fs-7 d-block">Budget Breach Reality-Check Alert</span>
                    <span className="text-dim fs-8">Instant crimson alert when daily variable cap is crossed</span>
                  </div>
                </div>
                <div className="form-check form-switch m-0">
                  <input
                    type="checkbox"
                    className="form-check-input"
                    role="switch"
                    checked={config.budgetBreachAlert}
                    onChange={e => setConfig({ ...config, budgetBreachAlert: e.target.checked })}
                  />
                </div>
              </div>
            </div>

            {/* Trigger 3: EMI Auto-Debit Reminders */}
            <div className="glass-card p-3">
              <div className="d-flex justify-content-between align-items-center mb-1">
                <div className="d-flex align-items-center gap-2">
                  <span className="fs-6">📅</span>
                  <div>
                    <span className="fw-bold text-white fs-7 d-block">EMI & Debt Due Date Reminders</span>
                    <span className="text-dim fs-8">Advance auto-debit alerts for bank loans, cards & debts</span>
                  </div>
                </div>
                <div className="form-check form-switch m-0">
                  <input
                    type="checkbox"
                    className="form-check-input"
                    role="switch"
                    checked={config.emiReminders}
                    onChange={e => setConfig({ ...config, emiReminders: e.target.checked })}
                  />
                </div>
              </div>

              {config.emiReminders && (
                <div className="mt-3 pt-2 border-top border-white border-opacity-10 d-flex align-items-center justify-content-between">
                  <span className="text-dim fs-8">Send notice before due date:</span>
                  <div className="d-flex gap-1">
                    {[1, 2, 3, 5].map(days => (
                      <button
                        key={days}
                        type="button"
                        className={`btn btn-sm py-1 px-2 rounded-3 fs-8 fw-semibold ${
                          (config.emiDaysBefore || 2) === days
                            ? 'btn-warning text-dark'
                            : 'btn-outline-secondary'
                        }`}
                        onClick={() => setConfig({ ...config, emiDaysBefore: days })}
                      >
                        {days} {days === 1 ? 'day' : 'days'}
                      </button>
                    ))}
                  </div>
                </div>
              )}
            </div>

            {/* Trigger 4: Payment Received Digital Receipts */}
            <div className="glass-card p-3">
              <div className="d-flex justify-content-between align-items-center">
                <div className="d-flex align-items-center gap-2">
                  <span className="fs-6">🧾</span>
                  <div>
                    <span className="fw-bold text-white fs-7 d-block">Received Payment Acknowledgement Receipts</span>
                    <span className="text-dim fs-8">Auto-generates official #ACK- receipts when money is returned</span>
                  </div>
                </div>
                <div className="form-check form-switch m-0">
                  <input
                    type="checkbox"
                    className="form-check-input"
                    role="switch"
                    checked={config.paymentAcknowledgements}
                    onChange={e => setConfig({ ...config, paymentAcknowledgements: e.target.checked })}
                  />
                </div>
              </div>
            </div>

            {/* Action Buttons */}
            <div className="d-flex gap-2 mt-2">
              <button
                type="button"
                className="btn btn-outline-secondary flex-1 py-2 rounded-4 fs-7"
                onClick={onClose}
              >
                Close
              </button>
              <button
                type="submit"
                className="btn btn-success flex-2 py-2 rounded-4 fw-bold fs-7 d-flex align-items-center justify-content-center gap-2"
                disabled={isSaving}
              >
                {isSaving ? <RefreshCw size={16} className="spin-animation" /> : <Check size={16} />}
                Save Preferences
              </button>
            </div>
          </form>
        )}

        {/* TAB 2: LIVE PREVIEW & TEST */}
        {activeTab === 'preview' && (
          <div>
            {/* Template Selector Pills */}
            <div className="d-flex gap-1 overflow-auto pb-2 mb-2 no-scrollbar">
              {[
                { type: 'DAILY_DIGEST', icon: '📊', label: 'Daily Digest' },
                { type: 'BUDGET_BREACH', icon: '🚨', label: 'Breach Alert' },
                { type: 'EMI_REMINDER', icon: '📅', label: 'EMI Reminder' },
                { type: 'PAYMENT_ACKNOWLEDGEMENT', icon: '🧾', label: 'Payment Receipt' }
              ].map(item => (
                <button
                  key={item.type}
                  type="button"
                  className={`btn btn-sm text-nowrap rounded-4 px-3 py-1 fs-8 fw-semibold d-flex align-items-center gap-1 ${
                    selectedTrigger === item.type
                      ? 'btn-primary'
                      : 'btn-outline-secondary'
                  }`}
                  onClick={() => handleTriggerSelect(item.type as EmailTriggerType)}
                >
                  <span>{item.icon}</span> {item.label}
                </button>
              ))}
            </div>

            {/* Test Trigger Control Bar */}
            <div className="glass-card p-3 mb-3">
              <div className="row g-2 align-items-center">
                <div className="col-12 col-sm-7">
                  <div className="ios-input-group d-flex align-items-center">
                    <Mail size={14} className="text-dim me-2" />
                    <input
                      type="email"
                      className="ios-input fs-8 py-1"
                      style={!testTargetEmail?.trim() ? { border: '1px solid #ef4444', boxShadow: '0 0 0 1px #ef4444' } : {}}
                      placeholder="Recipient Email (Mandatory)"
                      value={testTargetEmail}
                      onChange={e => setTestTargetEmail(e.target.value)}
                      required
                    />
                  </div>
                  {!testTargetEmail?.trim() && (
                    <span className="text-danger fs-8 mt-1 d-block fw-semibold" style={{ fontSize: '11px' }}>
                      * Email address is mandatory to send a test
                    </span>
                  )}
                </div>
                <div className="col-12 col-sm-5 d-flex gap-2">
                  <button
                    type="button"
                    className="btn btn-sm btn-success fw-bold w-100 py-2 rounded-3 fs-8 d-flex align-items-center justify-content-center gap-1 shadow-sm"
                    onClick={handleSendTest}
                    disabled={isTesting}
                  >
                    {isTesting ? (
                      <RefreshCw size={13} className="spin-animation" />
                    ) : (
                      <Send size={13} />
                    )}
                    Send / Test Email
                  </button>
                </div>
              </div>

              {testResult && (
                <div
                  className="p-3 mt-3 rounded-3 d-flex align-items-center justify-content-between gap-3 shadow-lg"
                  style={{
                    background:
                      testResult.type === 'success'
                        ? 'linear-gradient(135deg, rgba(16, 185, 129, 0.22) 0%, rgba(5, 150, 105, 0.28) 100%)'
                        : 'linear-gradient(135deg, rgba(239, 68, 68, 0.22) 0%, rgba(185, 28, 28, 0.28) 100%)',
                    border:
                      testResult.type === 'success'
                        ? '1px solid rgba(52, 211, 153, 0.65)'
                        : '1px solid rgba(248, 113, 113, 0.65)',
                    backdropFilter: 'blur(12px)',
                    boxShadow:
                      testResult.type === 'success'
                        ? '0 4px 20px rgba(16, 185, 129, 0.25)'
                        : '0 4px 20px rgba(239, 68, 68, 0.25)'
                  }}
                >
                  <div className="d-flex align-items-center gap-2 flex-grow-1">
                    <div
                      style={{
                        width: '28px',
                        height: '28px',
                        borderRadius: '50%',
                        background: testResult.type === 'success' ? '#10b981' : '#ef4444',
                        color: '#ffffff',
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                        flexShrink: 0,
                        boxShadow:
                          testResult.type === 'success'
                            ? '0 2px 8px rgba(16, 185, 129, 0.5)'
                            : '0 2px 8px rgba(239, 68, 68, 0.5)'
                      }}
                    >
                      {testResult.type === 'success' ? (
                        <Check size={16} strokeWidth={3} />
                      ) : (
                        <AlertCircle size={16} strokeWidth={2.5} />
                      )}
                    </div>
                    <div>
                      <div className="text-white fw-bold fs-7">
                        {testResult.type === 'success' ? 'Notification Sent Successfully!' : 'Action Notice'}
                      </div>
                      <div
                        className="fs-8 fw-semibold"
                        style={{ color: testResult.type === 'success' ? '#ecfdf5' : '#fee2e2' }}
                      >
                        {testResult.message}
                      </div>
                    </div>
                  </div>
                  <button
                    type="button"
                    className="btn btn-sm btn-link text-white p-1"
                    style={{ opacity: 0.8 }}
                    onClick={() => setTestResult(null)}
                    title="Dismiss notification"
                  >
                    <X size={18} />
                  </button>
                </div>
              )}
            </div>

            {/* Email Canvas Preview */}
            <div className="glass-card p-3">
              <div className="d-flex justify-content-between align-items-center mb-2">
                <div className="d-flex align-items-center gap-2">
                  <Eye size={15} className="text-info" />
                  <span className="fs-8 fw-bold text-white text-uppercase">Live Template Preview</span>
                </div>
                <div className="d-flex gap-1">
                  <button
                    type="button"
                    className={`btn btn-sm p-1 rounded-2 ${
                      previewViewport === 'mobile' ? 'btn-light text-dark' : 'text-dim'
                    }`}
                    onClick={() => setPreviewViewport('mobile')}
                    title="Mobile View (375px)"
                  >
                    <Smartphone size={14} />
                  </button>
                  <button
                    type="button"
                    className={`btn btn-sm p-1 rounded-2 ${
                      previewViewport === 'desktop' ? 'btn-light text-dark' : 'text-dim'
                    }`}
                    onClick={() => setPreviewViewport('desktop')}
                    title="Desktop View (Full Width)"
                  >
                    <Monitor size={14} />
                  </button>
                </div>
              </div>

              {previewData && (
                <div className="mb-2 p-2 rounded-3 bg-black bg-opacity-40 border border-white border-opacity-10 fs-8">
                  <span className="text-dim">Subject: </span>
                  <strong className="text-white">{previewData.subject}</strong>
                </div>
              )}

              <div
                className="d-flex justify-content-center p-2 rounded-4"
                style={{
                  background: '#070a13',
                  border: '1px solid rgba(255, 255, 255, 0.08)',
                  minHeight: '380px',
                  maxHeight: '440px',
                  overflowY: 'auto'
                }}
              >
                {loadingPreview ? (
                  <div className="d-flex align-items-center justify-content-center p-5 text-dim">
                    <RefreshCw size={24} className="spin-animation me-2" />
                    <span>Rendering Responsive Template...</span>
                  </div>
                ) : previewData ? (
                  <iframe
                    title="Email Preview"
                    srcDoc={previewData.html}
                    style={{
                      width: previewViewport === 'mobile' ? '375px' : '100%',
                      height: '420px',
                      border: 'none',
                      borderRadius: '12px',
                      backgroundColor: '#0b0f19',
                      transition: 'width 0.25s ease'
                    }}
                  />
                ) : (
                  <div className="text-dim fs-8 p-4">No preview available</div>
                )}
              </div>
            </div>
          </div>
        )}

        {/* TAB 3: CUSTOM SMTP SETTINGS */}
        {activeTab === 'smtp' && (
          <form onSubmit={handleSaveConfig} className="d-flex flex-column gap-3">
            <div className="p-3 rounded-4 bg-info bg-opacity-10 border border-info border-opacity-20 text-info fs-8 d-flex gap-2">
              <Server size={18} className="flex-shrink-0 mt-1" />
              <div>
                <strong>Simulated vs Real Email Delivery:</strong> FinTracker includes an instant fallback simulator so you can preview all rendered templates inside the app without setup. To send real emails directly to your Gmail, Yahoo, or Outlook inbox, enter your SMTP credentials below.
              </div>
            </div>

            <div className="glass-card p-3">
              <div className="row g-2">
                <div className="col-12 col-md-8">
                  <label className="text-dim fs-8 fw-bold text-uppercase mb-1">SMTP Host</label>
                  <input
                    type="text"
                    className="ios-input fs-7"
                    placeholder="e.g. smtp.gmail.com"
                    value={config.smtpHost || ''}
                    onChange={e => setConfig({ ...config, smtpHost: e.target.value })}
                  />
                </div>
                <div className="col-12 col-md-4">
                  <label className="text-dim fs-8 fw-bold text-uppercase mb-1">Port</label>
                  <input
                    type="number"
                    className="ios-input fs-7 mono-font"
                    placeholder="587"
                    value={config.smtpPort || ''}
                    onChange={e => setConfig({ ...config, smtpPort: parseInt(e.target.value, 10) || 587 })}
                  />
                </div>

                <div className="col-12 col-md-6">
                  <label className="text-dim fs-8 fw-bold text-uppercase mb-1">Username / Email</label>
                  <input
                    type="text"
                    className="ios-input fs-7"
                    placeholder="your.email@gmail.com"
                    value={config.smtpUser || ''}
                    onChange={e => setConfig({ ...config, smtpUser: e.target.value })}
                  />
                </div>
                <div className="col-12 col-md-6">
                  <label className="text-dim fs-8 fw-bold text-uppercase mb-1">Password / App Password</label>
                  <input
                    type="password"
                    className="ios-input fs-7"
                    placeholder="••••••••••••"
                    value={config.smtpPassword || ''}
                    onChange={e => setConfig({ ...config, smtpPassword: e.target.value })}
                  />
                </div>

                <div className="col-12">
                  <label className="text-dim fs-8 fw-bold text-uppercase mb-1">Sender Display Name</label>
                  <input
                    type="text"
                    className="ios-input fs-7"
                    placeholder="FinTracker Alerts"
                    value={config.senderName || 'FinTracker Alerts'}
                    onChange={e => setConfig({ ...config, senderName: e.target.value })}
                  />
                </div>
              </div>
            </div>

            <div className="d-flex gap-2">
              <button
                type="button"
                className="btn btn-outline-secondary flex-1 py-2 rounded-4 fs-7"
                onClick={onClose}
              >
                Cancel
              </button>
              <button
                type="submit"
                className="btn btn-success flex-2 py-2 rounded-4 fw-bold fs-7 d-flex align-items-center justify-content-center gap-2"
                disabled={isSaving}
              >
                {isSaving ? <RefreshCw size={16} className="spin-animation" /> : <Check size={16} />}
                Save SMTP Configuration
              </button>
            </div>
          </form>
        )}

        {/* TAB 4: DISPATCH LOGS */}
        {activeTab === 'logs' && (
          <div>
            <div className="d-flex justify-content-between align-items-center mb-2">
              <span className="text-dim fs-8 fw-bold text-uppercase">Email Dispatch History</span>
              <button
                className="btn btn-sm btn-link text-dim p-0 fs-8 d-flex align-items-center gap-1"
                onClick={loadLogs}
              >
                <RefreshCw size={12} /> Refresh
              </button>
            </div>

            {logs.length === 0 ? (
              <div className="glass-card p-4 text-center text-dim fs-8">
                No notification emails dispatched yet. Trigger a test email in the Preview tab to see logs!
              </div>
            ) : (
              <div className="d-flex flex-column gap-2" style={{ maxHeight: '420px', overflowY: 'auto' }}>
                {logs.map(log => (
                  <div
                    key={log.id}
                    className="glass-card p-3 d-flex flex-column gap-2"
                    style={{ borderLeft: log.status === 'SENT' ? '3px solid #30d158' : '3px solid #38bdf8' }}
                  >
                    <div className="d-flex justify-content-between align-items-center">
                      <div className="d-flex align-items-center gap-2">
                        <span
                          className={`badge-soft ${
                            log.status === 'SENT' ? 'badge-soft-success' : 'badge-soft-info'
                          }`}
                        >
                          {log.status === 'SENT' ? '✓ SENT' : '⚡ SIMULATED'}
                        </span>
                        <span className="badge-soft badge-soft-warning py-0 px-2" style={{ fontSize: '9px' }}>
                          {log.triggerType}
                        </span>
                      </div>
                      <span className="text-dim fs-8 mono-font">
                        {new Date(log.sentAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                      </span>
                    </div>

                    <div>
                      <span className="text-white fw-bold fs-8 d-block text-truncate">
                        {log.subject}
                      </span>
                      <span className="text-dim fs-8">To: {log.recipient}</span>
                    </div>

                    {log.previewHtml && (
                      <div className="d-flex justify-content-end">
                        <button
                          type="button"
                          className="btn btn-sm btn-outline-light rounded-3 py-1 px-2 fs-8 d-flex align-items-center gap-1"
                          onClick={() => setActiveLogPreview(log)}
                        >
                          <Eye size={12} /> View Rendered HTML
                        </button>
                      </div>
                    )}
                  </div>
                ))}
              </div>
            )}
          </div>
        )}
        </div>

        {/* Child Sub-Modal for Viewing Historical HTML Email */}
        {activeLogPreview && (
          <div
            className="ios-modal-backdrop"
            style={{ zIndex: 1080 }}
            onClick={() => setActiveLogPreview(null)}
          >
            <div
              className="ios-modal-sheet"
              style={{ maxWidth: '580px' }}
              onClick={e => e.stopPropagation()}
            >
              <div className="ios-grab-handle" />
              <div className="d-flex justify-content-between align-items-center mb-3">
                <div>
                  <h6 className="text-white fw-bold mb-0 text-truncate" style={{ maxWidth: '380px' }}>
                    {activeLogPreview.subject}
                  </h6>
                  <span className="text-dim fs-8">
                    Sent to: {activeLogPreview.recipient} • {formatDateIndian(activeLogPreview.sentAt)}
                  </span>
                </div>
                <button
                  className="btn btn-sm btn-link text-dim p-0"
                  onClick={() => setActiveLogPreview(null)}
                >
                  <X size={20} />
                </button>
              </div>

              <div
                className="rounded-4 p-2"
                style={{
                  background: '#070a13',
                  border: '1px solid rgba(255,255,255,0.08)',
                  height: '420px',
                  overflow: 'hidden'
                }}
              >
                <iframe
                  title="Log Preview"
                  srcDoc={activeLogPreview.previewHtml || ''}
                  style={{ width: '100%', height: '100%', border: 'none', borderRadius: '8px' }}
                />
              </div>

              <div className="mt-3 text-end">
                <button
                  className="btn btn-light rounded-4 px-3 py-1 fs-8 fw-bold"
                  onClick={() => setActiveLogPreview(null)}
                >
                  Close Preview
                </button>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
