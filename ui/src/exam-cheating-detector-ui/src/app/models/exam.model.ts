export type ExamStatus = 'Active' | 'Completed';

export interface ExamResponse {
  id: number;
  studentId: number;
  studentName: string;
  startTime: string;
  endTime: string | null;
  durationSeconds: number | null;
  riskScore: number;
  isFlagged: boolean;
  latestActivityType: string | null;
  latestActivityDetail: string | null;
  latestActivityAt: string | null;
  status: ExamStatus;
}

export interface ExamListResponse {
  id: number;
  studentId: number;
  studentName: string;
  status: ExamStatus;
  startTime: string;
  endTime: string | null;
  durationSeconds: number | null;
  riskScore: number;
  isFlagged: boolean;
  latestActivityType: string | null;
  latestActivityDetail: string | null;
  latestActivityAt: string | null;
}
