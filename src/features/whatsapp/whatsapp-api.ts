import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { api } from '@/lib/api-client';

export interface WhatsAppStatus {
  enabled: boolean;
  configured: boolean;
  apiVersion: string;
  hasPhoneNumberId: boolean;
  hasAccessToken: boolean;
  hasAppSecret: boolean;
  hasWebhookVerifyToken: boolean;
}

export interface WhatsAppSettingsResponse {
  status: WhatsAppStatus;
  settings: {
    whatsappNotificationsEnabled: boolean;
    whatsappEvents: Record<string, boolean>;
    whatsappTemplates: Record<string, string>;
  };
  defaultTemplates: Record<string, string>;
}

export interface WhatsAppNotificationItem {
  id: string;
  tenantId: string;
  recipientPhone: string;
  recipientName: string | null;
  recipientType: string;
  eventType: string;
  templateName: string;
  templateParams: string[];
  status: 'queued' | 'sent' | 'delivered' | 'read' | 'failed' | 'skipped';
  metaMessageId: string | null;
  errorCode: string | null;
  errorMessage: string | null;
  sentAt: string | null;
  deliveredAt: string | null;
  readAt: string | null;
  failedAt: string | null;
  createdAt: string;
}

export interface WhatsAppHistoryResponse {
  items: WhatsAppNotificationItem[];
  total: number;
  page: number;
  limit: number;
}

export function useWhatsAppSettings() {
  return useQuery({
    queryKey: ['whatsapp', 'settings'],
    queryFn: () => api.get<WhatsAppSettingsResponse>('/api/whatsapp/settings'),
  });
}

export function useUpdateWhatsAppSettings() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (payload: {
      whatsappNotificationsEnabled?: boolean;
      whatsappEvents?: Record<string, boolean>;
      whatsappTemplates?: Record<string, string>;
    }) => api.patch('/api/whatsapp/settings', payload),
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: ['whatsapp', 'settings'] });
    },
  });
}

export function useWhatsAppHistory(params: {
  page?: number;
  limit?: number;
  status?: string;
  eventType?: string;
  search?: string;
}) {
  return useQuery({
    queryKey: ['whatsapp', 'history', params],
    queryFn: () =>
      api.get<WhatsAppHistoryResponse>('/api/whatsapp/history', {
        params,
      }),
  });
}

export function useSendTestWhatsApp() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (payload: { phone: string; eventType?: string; params?: string[] }) =>
      api.post<{ queued: boolean; notificationId?: string; reason?: string }>(
        '/api/whatsapp/test',
        payload,
      ),
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: ['whatsapp', 'history'] });
    },
  });
}

export function useSendCustomWhatsApp() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (payload: { phone: string; recipientName?: string; message: string }) =>
      api.post<{
        ok: boolean;
        notificationId?: string;
        status?: string;
        metaMessageId?: string;
        errorMessage?: string;
      }>('/api/whatsapp/send-custom', payload),
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: ['whatsapp', 'history'] });
    },
  });
}
