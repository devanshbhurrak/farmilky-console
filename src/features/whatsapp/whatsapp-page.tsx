import { useEffect, useState } from 'react';
import { MessageCircle, Send, CheckCircle2, AlertTriangle } from 'lucide-react';
import {
  useSendCustomWhatsApp,
  useSendTestWhatsApp,
  useUpdateWhatsAppSettings,
  useWhatsAppHistory,
  useWhatsAppSettings,
} from './whatsapp-api';

const EVENT_LABELS: Record<string, string> = {
  customer_welcome: 'Customer Onboarding (Welcome)',
  supplier_welcome: 'Supplier Onboarding (Welcome)',
  payment_received: 'Payment Received',
  payment_reminder: 'Payment Reminder (Overdue)',
  monthly_invoice_generated: 'Monthly Invoice Generated',
  subscription_activated: 'Subscription Activated',
  subscription_paused: 'Subscription Paused',
  subscription_resumed: 'Subscription Resumed',
};

const HISTORY_EVENT_LABELS: Record<string, string> = {
  ...EVENT_LABELS,
  custom_message: 'Custom Instant Message',
};

const STATUS_BADGE_CLASSES: Record<string, string> = {
  queued: 'bg-slate-100 text-slate-700',
  sent: 'bg-blue-100 text-blue-700',
  delivered: 'bg-emerald-100 text-emerald-700',
  read: 'bg-green-100 text-green-800',
  failed: 'bg-red-100 text-red-700',
  skipped: 'bg-amber-100 text-amber-700',
};

export default function WhatsAppPage() {
  const {
    data: settingsData,
    isLoading: settingsLoading,
    isError: settingsError,
    error: settingsErrObj,
  } = useWhatsAppSettings();
  const updateSettings = useUpdateWhatsAppSettings();
  const sendTest = useSendTestWhatsApp();
  const sendCustom = useSendCustomWhatsApp();

  const [masterEnabled, setMasterEnabled] = useState(true);
  const [events, setEvents] = useState<Record<string, boolean>>({});
  const [templates, setTemplates] = useState<Record<string, string>>({});
  const [savedNotice, setSavedNotice] = useState(false);

  const [testPhone, setTestPhone] = useState('');
  const [testEvent, setTestEvent] = useState('customer_welcome');
  const [testResult, setTestResult] = useState<string | null>(null);

  const [customPhone, setCustomPhone] = useState('');
  const [customName, setCustomName] = useState('');
  const [customMessage, setCustomMessage] = useState('');
  const [customResult, setCustomResult] = useState<{ ok: boolean; text: string } | null>(null);

  const [statusFilter, setStatusFilter] = useState('');
  const [eventFilter, setEventFilter] = useState('');
  const [page, setPage] = useState(1);

  const {
    data: historyData,
    isLoading: historyLoading,
    isError: historyError,
    error: historyErrObj,
  } = useWhatsAppHistory({
    page,
    limit: 20,
    status: statusFilter || undefined,
    eventType: eventFilter || undefined,
  });

  useEffect(() => {
    if (settingsData?.settings) {
      setMasterEnabled(settingsData.settings.whatsappNotificationsEnabled);
      setEvents(settingsData.settings.whatsappEvents);
      setTemplates(settingsData.settings.whatsappTemplates);
    }
  }, [settingsData]);

  const handleSaveSettings = async () => {
    await updateSettings.mutateAsync({
      whatsappNotificationsEnabled: masterEnabled,
      whatsappEvents: events,
      whatsappTemplates: templates,
    });
    setSavedNotice(true);
    setTimeout(() => setSavedNotice(false), 3000);
  };

  const handleSendTest = async (e: React.FormEvent) => {
    e.preventDefault();
    setTestResult(null);
    if (!testPhone.trim()) return;
    const res = await sendTest.mutateAsync({
      phone: testPhone.trim(),
      eventType: testEvent,
    });
    setTestResult(
      res.queued
        ? 'Test notification queued successfully.'
        : `Not queued (${res.reason ?? 'unknown reason'}).`,
    );
  };

  const handleSendCustom = async (e: React.FormEvent) => {
    e.preventDefault();
    setCustomResult(null);
    if (!customPhone.trim() || !customMessage.trim()) return;
    try {
      const res = await sendCustom.mutateAsync({
        phone: customPhone.trim(),
        recipientName: customName.trim() || undefined,
        message: customMessage.trim(),
      });
      if (res.ok) {
        setCustomResult({ ok: true, text: 'Instant message sent successfully.' });
        setCustomMessage('');
      } else {
        setCustomResult({
          ok: false,
          text: res.errorMessage ?? 'Failed to send instant message.',
        });
      }
    } catch (err) {
      setCustomResult({
        ok: false,
        text: err instanceof Error ? err.message : 'Failed to send instant message.',
      });
    }
  };

  const status = settingsData?.status;

  return (
    <div className="space-y-6 p-4 md:p-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight flex items-center gap-2">
            <MessageCircle className="h-6 w-6 text-emerald-600" />
            WhatsApp Notifications
          </h1>
          <p className="text-sm text-muted-foreground mt-1">
            Configure Meta WhatsApp Cloud API notification preferences and inspect delivery history.
          </p>
        </div>
      </div>

      {/* Global Configuration Status */}
      {status && (
        <div
          className={`rounded-lg border p-4 flex items-start gap-3 ${
            status.configured
              ? 'border-emerald-200 bg-emerald-50 text-emerald-900'
              : 'border-amber-200 bg-amber-50 text-amber-900'
          }`}
        >
          {status.configured ? (
            <CheckCircle2 className="h-5 w-5 text-emerald-600 mt-0.5 shrink-0" />
          ) : (
            <AlertTriangle className="h-5 w-5 text-amber-600 mt-0.5 shrink-0" />
          )}
          <div className="text-sm">
            <div className="font-medium">
              {status.configured
                ? `Meta WhatsApp Cloud API Connected (${status.apiVersion})`
                : 'Meta WhatsApp Cloud API Not Configured'}
            </div>
            <div className="mt-1 opacity-80">
              {status.configured
                ? 'Global credentials are active. Notifications will be dispatched via the background queue.'
                : 'Set WHATSAPP_ENABLED=true, WHATSAPP_ACCESS_TOKEN, and WHATSAPP_PHONE_NUMBER_ID in backend environment variables to enable live delivery.'}
            </div>
          </div>
        </div>
      )}

      {/* Settings Card */}
      <div className="rounded-lg border bg-card p-5 space-y-4">
        <div className="flex items-center justify-between border-b pb-3">
          <div>
            <h2 className="text-lg font-medium">Notification Preferences</h2>
            <p className="text-xs text-muted-foreground">
              Enable or disable automatic WhatsApp notifications and map approved Meta template names.
            </p>
          </div>
          <label className="flex items-center gap-2 text-sm font-medium cursor-pointer">
            <input
              type="checkbox"
              checked={masterEnabled}
              onChange={(e) => setMasterEnabled(e.target.checked)}
              className="h-4 w-4 rounded border-gray-300"
            />
            Master Enabled
          </label>
        </div>

        {settingsLoading ? (
          <div className="text-sm text-muted-foreground py-4">Loading settings...</div>
        ) : (
          <div className="grid gap-3">
            {Object.entries(EVENT_LABELS).map(([key, label]) => (
              <div
                key={key}
                className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 rounded-md border p-3"
              >
                <label className="flex items-center gap-2.5 text-sm font-medium cursor-pointer">
                  <input
                    type="checkbox"
                    checked={events[key] ?? true}
                    onChange={(e) =>
                      setEvents((prev) => ({ ...prev, [key]: e.target.checked }))
                    }
                    className="h-4 w-4 rounded border-gray-300"
                  />
                  {label}
                </label>
                <div className="flex items-center gap-2">
                  <span className="text-xs text-muted-foreground">Template:</span>
                  <input
                    type="text"
                    value={templates[key] ?? ''}
                    onChange={(e) =>
                      setTemplates((prev) => ({ ...prev, [key]: e.target.value }))
                    }
                    placeholder={settingsData?.defaultTemplates?.[key] ?? key}
                    className="h-8 rounded-md border bg-background px-2.5 text-xs w-56"
                  />
                </div>
              </div>
            ))}
          </div>
        )}

        <div className="flex items-center gap-3 pt-2">
          <button
            type="button"
            onClick={handleSaveSettings}
            disabled={updateSettings.isPending}
            className="inline-flex items-center justify-center rounded-md bg-primary px-4 py-2 text-sm font-medium text-primary-foreground hover:bg-primary/90 disabled:opacity-50"
          >
            {updateSettings.isPending ? 'Saving...' : 'Save Preferences'}
          </button>
          {savedNotice && (
            <span className="text-sm text-emerald-600 font-medium">Preferences saved.</span>
          )}
        </div>
      </div>

      {/* Test Notification Card */}
      <div className="rounded-lg border bg-card p-5 space-y-3">
        <h2 className="text-lg font-medium">Send Test Notification</h2>
        <form onSubmit={handleSendTest} className="flex flex-col sm:flex-row gap-3">
          <input
            type="text"
            value={testPhone}
            onChange={(e) => setTestPhone(e.target.value)}
            placeholder="Phone number (e.g. 9876543210 or 919876543210)"
            className="h-9 rounded-md border bg-background px-3 text-sm flex-1"
          />
          <select
            value={testEvent}
            onChange={(e) => setTestEvent(e.target.value)}
            className="h-9 rounded-md border bg-background px-3 text-sm"
          >
            {Object.entries(EVENT_LABELS).map(([key, label]) => (
              <option key={key} value={key}>
                {label}
              </option>
            ))}
          </select>
          <button
            type="submit"
            disabled={sendTest.isPending || !testPhone.trim()}
            className="inline-flex items-center justify-center gap-1.5 rounded-md bg-emerald-600 px-4 py-2 text-sm font-medium text-white hover:bg-emerald-700 disabled:opacity-50"
          >
            <Send className="h-4 w-4" />
            {sendTest.isPending ? 'Sending...' : 'Send Test'}
          </button>
        </form>
        {testResult && <p className="text-sm text-muted-foreground">{testResult}</p>}
      </div>

      {/* Send Custom Instant Message Card */}
      <div className="rounded-lg border bg-card p-5 space-y-3">
        <div>
          <h2 className="text-lg font-medium">Send Custom Instant Message</h2>
          <p className="text-xs text-muted-foreground">
            Send a free-form WhatsApp text message immediately (requires an active 24-hour customer service window with the recipient).
          </p>
        </div>
        <form onSubmit={handleSendCustom} className="space-y-3">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <input
              type="text"
              value={customPhone}
              onChange={(e) => setCustomPhone(e.target.value)}
              placeholder="Phone number (e.g. 9876543210 or 919876543210)"
              className="h-9 rounded-md border bg-background px-3 text-sm"
            />
            <input
              type="text"
              value={customName}
              onChange={(e) => setCustomName(e.target.value)}
              placeholder="Recipient name (optional)"
              className="h-9 rounded-md border bg-background px-3 text-sm"
            />
          </div>
          <textarea
            value={customMessage}
            onChange={(e) => setCustomMessage(e.target.value)}
            placeholder="Type your custom WhatsApp message..."
            rows={3}
            className="w-full rounded-md border bg-background p-3 text-sm"
          />
          <div className="flex items-center gap-3">
            <button
              type="submit"
              disabled={sendCustom.isPending || !customPhone.trim() || !customMessage.trim()}
              className="inline-flex items-center justify-center gap-1.5 rounded-md bg-emerald-600 px-4 py-2 text-sm font-medium text-white hover:bg-emerald-700 disabled:opacity-50"
            >
              <Send className="h-4 w-4" />
              {sendCustom.isPending ? 'Sending...' : 'Send Instant Message'}
            </button>
            {customResult && (
              <span
                className={`text-sm font-medium ${
                  customResult.ok ? 'text-emerald-600' : 'text-red-600'
                }`}
              >
                {customResult.text}
              </span>
            )}
          </div>
        </form>
      </div>

      {/* Notification History Table */}
      <div className="rounded-lg border bg-card p-5 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <h2 className="text-lg font-medium">Notification History</h2>
          <div className="flex items-center gap-2">
            <select
              value={eventFilter}
              onChange={(e) => {
                setEventFilter(e.target.value);
                setPage(1);
              }}
              className="h-8 rounded-md border bg-background px-2.5 text-xs"
            >
              <option value="">All Events</option>
              {Object.entries(HISTORY_EVENT_LABELS).map(([key, label]) => (
                <option key={key} value={key}>
                  {label}
                </option>
              ))}
            </select>
            <select
              value={statusFilter}
              onChange={(e) => {
                setStatusFilter(e.target.value);
                setPage(1);
              }}
              className="h-8 rounded-md border bg-background px-2.5 text-xs"
            >
              <option value="">All Statuses</option>
              <option value="queued">Queued</option>
              <option value="sent">Sent</option>
              <option value="delivered">Delivered</option>
              <option value="read">Read</option>
              <option value="failed">Failed</option>
              <option value="skipped">Skipped</option>
            </select>
          </div>
        </div>

        {historyLoading ? (
          <div className="text-sm text-muted-foreground py-6">Loading history...</div>
        ) : !historyData?.items?.length ? (
          <div className="text-sm text-muted-foreground py-6 text-center">
            No WhatsApp notifications recorded yet.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b text-left text-xs text-muted-foreground">
                  <th className="pb-2 pr-4 font-medium">Recipient</th>
                  <th className="pb-2 pr-4 font-medium">Event</th>
                  <th className="pb-2 pr-4 font-medium">Template</th>
                  <th className="pb-2 pr-4 font-medium">Status</th>
                  <th className="pb-2 pr-4 font-medium">Created</th>
                  <th className="pb-2 font-medium">Details</th>
                </tr>
              </thead>
              <tbody className="divide-y">
                {historyData.items.map((item) => (
                  <tr key={item.id}>
                    <td className="py-2.5 pr-4">
                      <div className="font-medium">{item.recipientName ?? '—'}</div>
                      <div className="text-xs text-muted-foreground">{item.recipientPhone}</div>
                    </td>
                    <td className="py-2.5 pr-4 text-xs">
                      {HISTORY_EVENT_LABELS[item.eventType] ?? item.eventType}
                    </td>
                    <td className="py-2.5 pr-4 font-mono text-xs">{item.templateName}</td>
                    <td className="py-2.5 pr-4">
                      <span
                        className={`inline-flex items-center rounded-full px-2 py-0.5 text-xs font-medium ${
                          STATUS_BADGE_CLASSES[item.status] ?? 'bg-gray-100 text-gray-700'
                        }`}
                      >
                        {item.status}
                      </span>
                    </td>
                    <td className="py-2.5 pr-4 text-xs text-muted-foreground">
                      {new Date(item.createdAt).toLocaleString()}
                    </td>
                    <td className="py-2.5 text-xs text-muted-foreground max-w-xs truncate">
                      {item.errorMessage ?? item.metaMessageId ?? '—'}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}

        {historyData && historyData.total > historyData.limit && (
          <div className="flex items-center justify-between pt-2 text-xs text-muted-foreground">
            <span>
              Page {historyData.page} of {Math.ceil(historyData.total / historyData.limit)} (
              {historyData.total} total)
            </span>
            <div className="flex gap-2">
              <button
                type="button"
                disabled={page <= 1}
                onClick={() => setPage((p) => Math.max(1, p - 1))}
                className="rounded border px-2.5 py-1 disabled:opacity-50"
              >
                Previous
              </button>
              <button
                type="button"
                disabled={page * historyData.limit >= historyData.total}
                onClick={() => setPage((p) => p + 1)}
                className="rounded border px-2.5 py-1 disabled:opacity-50"
              >
                Next
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
