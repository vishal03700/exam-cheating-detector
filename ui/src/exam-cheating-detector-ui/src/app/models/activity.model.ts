export type ActivityEventType =
  | 'TAB_SWITCH'
  | 'WINDOW_BLUR'
  | 'COPY'
  | 'PASTE'
  | 'RIGHT_CLICK'
  | 'IDLE_TIMEOUT'
  | 'FULLSCREEN_EXIT'
  | 'KEYBOARD_SHORTCUT'
  | string;

export interface ActivityLogRequest {
  examId: number;
  eventType: ActivityEventType;
  eventDetail?: string;
}

export interface ActivityLogResponse {
  id: number;
  examId: number;
  eventType: ActivityEventType;
  eventDetail: string | null;
  loggedAt: string;
}
