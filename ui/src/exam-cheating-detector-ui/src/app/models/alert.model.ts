export type AlertSeverity = 'Standard' | 'High';

export interface AlertResponse {
  id: number;
  examId: number;
  message: string;
  severity: AlertSeverity;
  isAcknowledged: boolean;
  createdAt: string;
}
