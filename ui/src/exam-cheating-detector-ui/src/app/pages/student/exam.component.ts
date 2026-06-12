import { Component, ElementRef, OnDestroy, OnInit, ViewChild, computed, inject, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { Subscription } from 'rxjs';
import { ExamService } from '../../services/exam.service';
import { ActivityMonitorService } from '../../services/activity-monitor.service';
import { AuthService } from '../../services/auth.service';
import { ThemeService } from '../../services/theme.service';
import { ToastService } from '../../services/toast.service';
import { SampleTestService } from '../../services/sample-test.service';
import { VisionAnalysisResult, VisionService } from '../../services/vision.service';
import { ExamResponse } from '../../models/exam.model';
import { SampleQuestion, SampleTestResponse, SampleTestResultResponse } from '../../models/sample-test.model';
import { getApiErrorMessage } from '../../utils/api-error';

type ExamState = 'idle' | 'active' | 'completed';
type CameraStatus = 'idle' | 'starting' | 'active' | 'denied' | 'unavailable';

@Component({
  selector: 'app-student-exam',
  standalone: true,
  imports: [CommonModule],
  templateUrl: './exam.component.html',
  styleUrl: './exam.component.scss'
})
export class StudentExamComponent implements OnInit, OnDestroy {
  private examService = inject(ExamService);
  private sampleTestService = inject(SampleTestService);
  private activityMonitor = inject(ActivityMonitorService);
  private authService = inject(AuthService);
  themeService = inject(ThemeService);
  private toastService = inject(ToastService);
  private visionService = inject(VisionService);

  @ViewChild('cameraPreview')
  set cameraPreview(element: ElementRef<HTMLVideoElement> | undefined) {
    this.cameraVideo = element;
    this.attachCameraStream();
  }

  examState = signal<ExamState>('idle');
  exam = signal<ExamResponse | null>(null);
  loading = signal(false);
  sampleLoading = signal(false);
  submitLoading = signal(false);
  error = signal('');
  sampleError = signal('');
  studentName = signal('');
  now = signal(Date.now());

  sampleTest = signal<SampleTestResponse | null>(null);
  currentQuestionIndex = signal(0);
  answers = signal<Record<number, string>>({});
  result = signal<SampleTestResultResponse | null>(null);
  testStartedAt = signal<number | null>(null);
  cameraStatus = signal<CameraStatus>('idle');
  cameraMessage = signal('');
  visionWarnings = signal<string[]>([]);

  monitoredEvents = [
    'Tab switching',
    'Window focus',
    'Copy and paste blocking',
    'Keyboard shortcuts',
    'Right click',
    'Idle timeout',
    'Fullscreen exit'
  ];

  questions = computed(() => this.sampleTest()?.questions ?? []);

  currentQuestion = computed(() => this.questions()[this.currentQuestionIndex()] ?? null);

  answeredCount = computed(() => {
    const answers = this.answers();
    return this.questions().filter((question) => !!answers[question.id]).length;
  });

  allAnswered = computed(() => this.questions().length > 0 && this.answeredCount() === this.questions().length);

  elapsedLabel = computed(() => {
    const startedAt = this.testStartedAt();
    if (!startedAt || this.examState() !== 'active') {
      return '00:00';
    }

    const elapsedSeconds = Math.max(0, Math.floor((this.now() - startedAt) / 1000));
    return this.formatDuration(elapsedSeconds);
  });

  remainingSeconds = computed(() => {
    const test = this.sampleTest();
    if (!test) {
      return 0;
    }

    const durationSeconds = test.durationMinutes * 60;
    const startedAt = this.testStartedAt();
    if (!startedAt || this.examState() !== 'active') {
      return durationSeconds;
    }

    const elapsedSeconds = Math.max(0, Math.floor((this.now() - startedAt) / 1000));
    return Math.max(0, durationSeconds - elapsedSeconds);
  });

  remainingLabel = computed(() => this.formatDuration(this.remainingSeconds()));

  attemptedDurationLabel = computed(() => {
    const exam = this.exam();
    if (exam?.durationSeconds !== null && exam?.durationSeconds !== undefined) {
      return this.formatDuration(exam.durationSeconds);
    }

    const startedAt = this.testStartedAt();
    if (!startedAt) {
      return '00:00';
    }

    const endedAt = exam?.endTime ? this.parseDateMs(exam.endTime) ?? this.now() : this.now();
    return this.formatDuration(Math.max(0, Math.floor((endedAt - startedAt) / 1000)));
  });

  cameraStatusLabel = computed(() => {
    const status = this.cameraStatus();
    if (status === 'active') return 'Camera Active';
    if (status === 'starting') return 'Starting camera';
    if (status === 'denied') return 'Camera permission denied';
    if (status === 'unavailable') return 'Camera unavailable';
    return 'Camera inactive';
  });

  scorePercent = computed(() => {
    const result = this.result();
    return result ? Math.round((result.score / result.totalQuestions) * 100) : 0;
  });

  private pollInterval: ReturnType<typeof setInterval> | null = null;
  private clockInterval: ReturnType<typeof setInterval> | null = null;
  private visionInterval: ReturnType<typeof setInterval> | null = null;
  private cameraStream: MediaStream | null = null;
  private cameraVideo?: ElementRef<HTMLVideoElement>;
  private frameCaptureCanvas: HTMLCanvasElement | null = null;
  private visionAnalysisSubscription: Subscription | null = null;
  private autoSubmitInFlight = false;
  private readonly answerStoragePrefix = 'ecd_sample_test_answers_';
  private readonly visionAlertCooldownMs = 15000;
  private readonly visionCheckIntervalMs = 5000;
  private visionAnalysisInFlight = false;
  private visionAlertTimestamps = new Map<string, number>();

  ngOnInit(): void {
    this.studentName.set(this.authService.getFullName() || 'Student');
    this.clockInterval = setInterval(() => {
      this.now.set(Date.now());
      this.autoSubmitIfExpired();
    }, 1000);
    this.checkActiveExam();
  }

  ngOnDestroy(): void {
    this.clearPolling();
    if (this.clockInterval) clearInterval(this.clockInterval);
    this.activityMonitor.stopMonitoring();
    this.stopWebcam();
  }

  checkActiveExam(): void {
    this.loading.set(true);
    this.error.set('');

    this.examService.getActiveExam().subscribe({
      next: (exam) => {
        this.exam.set(exam);
        this.examState.set('active');
        this.setTestStartFromExam(exam);
        this.loading.set(false);
        this.activityMonitor.startMonitoring(exam.id);
        this.startPolling();
        this.loadSampleTest(exam.id);
        void this.startWebcam();
      },
      error: (err) => {
        this.loading.set(false);
        this.examState.set('idle');
        this.exam.set(null);
        this.resetSampleTestState();

        if (err.status && err.status !== 404) {
          this.error.set(getApiErrorMessage(err, 'Unable to check the current exam session.'));
        }
      }
    });
  }

  async onStartExam(): Promise<void> {
    this.error.set('');
    this.resetSampleTestState();

    const fullscreenReady = await this.ensureFullscreenForStart();
    if (!fullscreenReady) {
      this.error.set('Fullscreen is required before the test can start.');
      this.toastService.warning('Fullscreen required', 'Start the test again and allow fullscreen.');
      return;
    }

    this.loading.set(true);

    this.examService.startExam().subscribe({
      next: (exam) => {
        this.exam.set(exam);
        this.examState.set('active');
        this.setTestStartFromExam(exam);
        this.loading.set(false);
        this.activityMonitor.startMonitoring(exam.id);
        this.startPolling();
        this.loadSampleTest(exam.id);
        void this.startWebcam();
        this.toastService.success('Sample test started', 'Monitoring and camera preview are now active.');
      },
      error: (err) => {
        this.loading.set(false);
        if (err.status === 409) {
          this.error.set('You already have an active exam. Please end it before starting a new one.');
        } else {
          this.error.set(getApiErrorMessage(err, 'Failed to start exam. Please try again.'));
        }
      }
    });
  }

  onSubmitTest(autoSubmitted = false): void {
    const examId = this.exam()?.id ?? null;
    const test = this.sampleTest();

    if (!test || this.result() || this.submitLoading()) {
      return;
    }

    this.submitLoading.set(true);
    this.error.set('');

    this.sampleTestService.submitAnswers({
      examId,
      answers: test.questions.map((question) => ({
        questionId: question.id,
        selectedOption: this.answers()[question.id] ?? null
      }))
    }).subscribe({
      next: (result) => {
        this.result.set(result);
        this.submitLoading.set(false);
        if (examId) {
          this.clearSavedAnswers(examId);
          this.completeExamAfterSubmission(examId);
        } else {
          this.finishLocalSession();
        }
        this.toastService.success(
          autoSubmitted ? 'Test auto-submitted' : 'Test submitted',
          `Score: ${result.score}/${result.totalQuestions}`
        );
      },
      error: (err) => {
        this.autoSubmitInFlight = false;
        this.submitLoading.set(false);
        this.error.set(getApiErrorMessage(err, 'Failed to submit the sample test. Please try again.'));
      }
    });
  }

  requestFullscreen(): void {
    const root = document.documentElement;
    if (!document.fullscreenElement && root.requestFullscreen) {
      root.requestFullscreen().catch(() => {
        this.toastService.warning('Fullscreen unavailable', 'Your browser blocked the fullscreen request.');
      });
    }
  }

  retry(): void {
    if (this.examState() === 'active' && this.exam()?.id && !this.sampleTest()) {
      this.loadSampleTest(this.exam()?.id ?? 0);
      return;
    }

    this.checkActiveExam();
  }

  onLogout(): void {
    this.activityMonitor.stopMonitoring();
    this.stopWebcam();
    this.exitFullscreenIfNeeded();
    this.authService.logout();
  }

  selectOption(questionId: number, optionKey: string): void {
    if (this.result()) {
      return;
    }

    this.answers.update((answers) => ({
      ...answers,
      [questionId]: optionKey
    }));
    this.saveAnswers();
  }

  goToQuestion(index: number): void {
    const clampedIndex = Math.min(Math.max(index, 0), this.questions().length - 1);
    this.currentQuestionIndex.set(clampedIndex);
  }

  goToPreviousQuestion(): void {
    this.goToQuestion(this.currentQuestionIndex() - 1);
  }

  goToNextQuestion(): void {
    this.goToQuestion(this.currentQuestionIndex() + 1);
  }

  isAnswered(question: SampleQuestion): boolean {
    return !!this.answers()[question.id];
  }

  selectedOption(questionId: number): string | null {
    return this.answers()[questionId] ?? null;
  }

  resultClass(isCorrect: boolean): string {
    return isCorrect ? 'badge--success' : 'badge--danger';
  }

  trackByQuestionId(_: number, question: SampleQuestion): number {
    return question.id;
  }

  trackByResultId(_: number, question: { questionId: number }): number {
    return question.questionId;
  }

  private loadSampleTest(examId: number): void {
    if (!examId) {
      return;
    }

    this.sampleLoading.set(true);
    this.sampleError.set('');

    this.sampleTestService.getQuestions().subscribe({
      next: (test) => {
        this.sampleTest.set(test);
        this.currentQuestionIndex.set(0);
        this.restoreAnswers(examId);
        this.sampleLoading.set(false);
        this.autoSubmitIfExpired();
      },
      error: (err) => {
        this.sampleLoading.set(false);
        this.sampleError.set(getApiErrorMessage(err, 'Unable to load sample test questions.'));
      }
    });
  }

  private completeExamAfterSubmission(examId: number): void {
    this.activityMonitor.stopMonitoring();
    this.stopWebcam();
    this.clearPolling();
    this.exitFullscreenIfNeeded();

    this.examService.endExam(examId).subscribe({
      next: (exam) => {
        this.exam.set(exam);
        this.examState.set('completed');
      },
      error: (err) => {
        this.examState.set('completed');
        this.toastService.warning('Result saved, session end failed', getApiErrorMessage(err, 'Please contact an administrator.'));
      }
    });
  }

  private finishLocalSession(): void {
    this.activityMonitor.stopMonitoring();
    this.stopWebcam();
    this.clearPolling();
    this.exitFullscreenIfNeeded();
    this.examState.set('completed');
  }

  private startPolling(): void {
    this.clearPolling();
    this.pollInterval = setInterval(() => {
      if (this.exam()?.id) {
        this.examService.getActiveExam().subscribe({
          next: (exam) => this.exam.set(exam),
          error: (err) => {
            if (err.status === 404) {
              this.activityMonitor.stopMonitoring();
              this.stopWebcam();
              this.clearPolling();
            }
            if (!this.result()) {
              this.examState.set('idle');
            }
          }
        });
      }
    }, 30000);
  }

  private clearPolling(): void {
    if (this.pollInterval) {
      clearInterval(this.pollInterval);
      this.pollInterval = null;
    }
  }

  private async startWebcam(): Promise<void> {
    this.stopWebcam(false);

    if (!navigator.mediaDevices?.getUserMedia) {
      this.cameraStatus.set('unavailable');
      this.cameraMessage.set('Camera preview is not available in this browser.');
      return;
    }

    this.cameraStatus.set('starting');
    this.cameraMessage.set('Requesting camera permission.');

    try {
      this.cameraStream = await navigator.mediaDevices.getUserMedia({ video: true, audio: false });
      this.cameraStatus.set('active');
      this.cameraMessage.set('Camera Active');
      this.attachCameraStream();
      this.startVisionMonitoring();
    } catch {
      this.cameraStatus.set('denied');
      this.cameraMessage.set('Camera permission denied. The test can continue without video upload.');
      this.stopVisionMonitoring();
    }
  }

  private attachCameraStream(): void {
    if (this.cameraVideo?.nativeElement && this.cameraStream) {
      this.cameraVideo.nativeElement.srcObject = this.cameraStream;
    }
  }

  private stopWebcam(resetStatus = true): void {
    this.stopVisionMonitoring();

    if (this.cameraStream) {
      this.cameraStream.getTracks().forEach((track) => track.stop());
      this.cameraStream = null;
    }

    if (this.cameraVideo?.nativeElement) {
      this.cameraVideo.nativeElement.srcObject = null;
    }

    if (resetStatus) {
      this.cameraStatus.set('idle');
      this.cameraMessage.set('');
    }
  }

  private startVisionMonitoring(): void {
    this.stopVisionMonitoring();

    if (!this.visionService.hasConfiguredApiKey()) {
      return;
    }

    this.captureAndAnalyzeFrame();
    this.visionInterval = setInterval(() => {
      this.captureAndAnalyzeFrame();
    }, this.visionCheckIntervalMs);
  }

  private stopVisionMonitoring(): void {
    if (this.visionInterval) {
      clearInterval(this.visionInterval);
      this.visionInterval = null;
    }

    this.visionAnalysisSubscription?.unsubscribe();
    this.visionAnalysisSubscription = null;
    this.visionAnalysisInFlight = false;
    this.visionWarnings.set([]);
    this.visionAlertTimestamps.clear();
  }

  private captureAndAnalyzeFrame(): void {
    if (this.visionAnalysisInFlight || this.cameraStatus() !== 'active' || !this.cameraStream) {
      return;
    }

    const base64Image = this.captureFrameAsBase64();
    if (!base64Image) {
      return;
    }

    this.visionAnalysisInFlight = true;
    this.visionAnalysisSubscription?.unsubscribe();
    this.visionAnalysisSubscription = this.visionService.analyzeImage(base64Image).subscribe({
      next: (analysis) => {
        this.applyVisionAnalysis(analysis);
        this.visionAnalysisInFlight = false;
      },
      error: () => {
        this.visionAnalysisInFlight = false;
      }
    });
  }

  private captureFrameAsBase64(): string | null {
    const video = this.cameraVideo?.nativeElement;
    if (!video || video.readyState < HTMLMediaElement.HAVE_CURRENT_DATA || !video.videoWidth || !video.videoHeight) {
      return null;
    }

    const canvas = this.frameCaptureCanvas ?? document.createElement('canvas');
    this.frameCaptureCanvas = canvas;

    const scale = Math.min(1, 640 / video.videoWidth);
    canvas.width = Math.max(1, Math.round(video.videoWidth * scale));
    canvas.height = Math.max(1, Math.round(video.videoHeight * scale));

    const context = canvas.getContext('2d');
    if (!context) {
      return null;
    }

    context.drawImage(video, 0, 0, canvas.width, canvas.height);
    const dataUrl = canvas.toDataURL('image/jpeg', 0.72);
    return dataUrl.split(',')[1] ?? null;
  }

  private applyVisionAnalysis(analysis: VisionAnalysisResult): void {
    const warnings: string[] = [];

    if (analysis.multipleFacesDetected) {
      warnings.push('Multiple faces detected');
      this.reportVisionViolation('VISION_MULTIPLE_FACES', 'Multiple faces detected in webcam frame.');
      this.showVisionWarning(
        'multiple-faces',
        'Multiple faces detected',
        'Please ensure only the candidate is visible in the webcam frame.'
      );
    }

    if (analysis.mobilePhoneDetected) {
      warnings.push('Mobile phone detected');
      this.reportVisionViolation('VISION_MOBILE_PHONE', 'Mobile phone detected in webcam frame.');
      this.showVisionWarning(
        'mobile-phone',
        'Mobile phone detected',
        'Remove the phone from view to continue the test.'
      );
    }

    if (analysis.errorMessage) {
      this.showVisionWarning('vision-error', 'Vision analysis unavailable', analysis.errorMessage);
    }

    this.visionWarnings.set(warnings);
  }

  private showVisionWarning(key: string, title: string, message: string): void {
    const now = Date.now();
    const previous = this.visionAlertTimestamps.get(key) ?? 0;

    if (now - previous < this.visionAlertCooldownMs) {
      return;
    }

    this.visionAlertTimestamps.set(key, now);
    this.toastService.warning(title, message);
  }

  private reportVisionViolation(eventType: 'VISION_MULTIPLE_FACES' | 'VISION_MOBILE_PHONE', detail: string): void {
    this.activityMonitor.recordEvent(eventType, detail, false);
  }

  private autoSubmitIfExpired(): void {
    if (
      this.autoSubmitInFlight ||
      this.examState() !== 'active' ||
      !this.sampleTest() ||
      !this.testStartedAt() ||
      this.result() ||
      this.submitLoading() ||
      this.remainingSeconds() > 0
    ) {
      return;
    }

    this.autoSubmitInFlight = true;
    this.onSubmitTest(true);
  }

  private async ensureFullscreenForStart(): Promise<boolean> {
    if (document.fullscreenElement) {
      return true;
    }

    const root = document.documentElement;
    if (!root.requestFullscreen) {
      return false;
    }

    try {
      await root.requestFullscreen();
      return !!document.fullscreenElement;
    } catch {
      return false;
    }
  }

  private saveAnswers(): void {
    const examId = this.exam()?.id;
    if (!examId) {
      return;
    }

    localStorage.setItem(this.answerStorageKey(examId), JSON.stringify(this.answers()));
  }

  private restoreAnswers(examId: number): void {
    const stored = localStorage.getItem(this.answerStorageKey(examId));
    if (!stored) {
      this.answers.set({});
      return;
    }

    try {
      const parsed = JSON.parse(stored) as Record<string, string>;
      const allowedQuestionIds = new Set(this.questions().map((question) => question.id));
      const restoredAnswers = Object.entries(parsed).reduce<Record<number, string>>((answers, [questionId, optionKey]) => {
        const numericQuestionId = Number(questionId);
        if (allowedQuestionIds.has(numericQuestionId) && typeof optionKey === 'string') {
          answers[numericQuestionId] = optionKey;
        }
        return answers;
      }, {});
      this.answers.set(restoredAnswers);
    } catch {
      this.answers.set({});
    }
  }

  private clearSavedAnswers(examId: number): void {
    localStorage.removeItem(this.answerStorageKey(examId));
  }

  private setTestStartFromExam(exam: ExamResponse): void {
    const backendStart = this.parseDateMs(exam.startTime);
    this.testStartedAt.set(backendStart ?? Date.now());
  }

  private answerStorageKey(examId: number): string {
    return `${this.answerStoragePrefix}${examId}`;
  }

  private resetSampleTestState(): void {
    this.sampleTest.set(null);
    this.currentQuestionIndex.set(0);
    this.answers.set({});
    this.result.set(null);
    this.testStartedAt.set(null);
    this.sampleError.set('');
    this.autoSubmitInFlight = false;
  }

  private parseDateMs(value: string): number | null {
    const parsed = new Date(value).getTime();
    return Number.isFinite(parsed) ? parsed : null;
  }

  private formatDuration(totalSeconds: number): string {
    const minutes = Math.floor(totalSeconds / 60).toString().padStart(2, '0');
    const seconds = (totalSeconds % 60).toString().padStart(2, '0');
    return `${minutes}:${seconds}`;
  }

  private exitFullscreenIfNeeded(): void {
    if (document.fullscreenElement && document.exitFullscreen) {
      document.exitFullscreen().catch(() => undefined);
    }
  }
}
