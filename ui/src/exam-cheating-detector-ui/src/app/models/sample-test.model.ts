export interface SampleTestResponse {
  testId: string;
  title: string;
  durationMinutes: number;
  questions: SampleQuestion[];
}

export interface SampleQuestion {
  id: number;
  text: string;
  options: SampleOption[];
}

export interface SampleOption {
  key: string;
  text: string;
}

export interface SampleAnswer {
  questionId: number;
  selectedOption: string | null;
}

export interface SampleTestSubmitRequest {
  examId: number | null;
  answers: SampleAnswer[];
}

export interface SampleTestResultResponse {
  score: number;
  totalQuestions: number;
  correctAnswers: number;
  incorrectAnswers: number;
  submittedAt: string;
  questions: SampleQuestionResult[];
}

export interface SampleQuestionResult {
  questionId: number;
  questionText: string;
  correctOption: string;
  selectedOption: string | null;
  isCorrect: boolean;
}
