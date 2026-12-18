export type NotificationChannel = 'SMS' | 'PUSH' | 'EMAIL';

export type NotificationStatus = 'PENDING' | 'SENT' | 'UNDELIVERED';

export interface NotificationView {
  id: string;
  userId: string;
  paymentReference: string;
  eventType: string;
  channel: NotificationChannel;
  status: NotificationStatus;
  attemptCount: number;
  nextRetryAt: string | null;
  lastError: string | null;
  payload: string;
  createdAt: string;
  updatedAt: string;
}
