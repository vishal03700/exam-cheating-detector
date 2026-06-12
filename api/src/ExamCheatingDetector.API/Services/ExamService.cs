using ExamCheatingDetector.API.DTOs;
using ExamCheatingDetector.API.Repositories;

namespace ExamCheatingDetector.API.Services;

public class ExamService
{
    private readonly ExamRepository _examRepository;

    public ExamService(ExamRepository examRepository)
    {
        _examRepository = examRepository;
    }

    public async Task<ExamResponse> StartExamAsync(int studentId)
    {
        var exam = await _examRepository.StartExamAsync(studentId);
        return MapExamResponse(exam, exam.Student?.FullName ?? string.Empty);
    }

    public async Task<ExamResponse?> EndExamAsync(int examId, int studentId)
    {
        var exam = await _examRepository.EndExamAsync(examId, studentId);

        if (exam == null) return null;

        return MapExamResponse(exam, exam.Student?.FullName ?? string.Empty);
    }

    public async Task<ExamResponse?> GetExamAsync(int examId)
    {
        var exam = await _examRepository.GetExamByIdAsync(examId);

        if (exam == null) return null;

        return MapExamResponse(exam, exam.Student.FullName);
    }

    public async Task<List<ExamResponse>> GetAllExamsAsync()
    {
        var exams = await _examRepository.GetAllExamsAsync();

        return exams.Select(exam => MapExamResponse(exam, exam.Student.FullName)).ToList();
    }

    public async Task<ExamResponse?> GetActiveExamByStudentAsync(int studentId)
    {
        var exam = await _examRepository.GetActiveExamByStudentAsync(studentId);

        if (exam == null) return null;

        return MapExamResponse(exam, exam.Student.FullName);
    }

    private static ExamResponse MapExamResponse(Models.Exam exam, string studentName)
    {
        var startTime = NormalizeUtc(exam.StartTime);
        var endTime = NormalizeUtc(exam.EndTime);
        var latestActivity = exam.ActivityLogs
            .OrderByDescending(log => log.LoggedAt)
            .FirstOrDefault();
        var latestActivityAt = NormalizeUtc(latestActivity?.LoggedAt);
        var riskScore = exam.RiskScore?.Score ?? 0m;

        return new ExamResponse
        {
            Id = exam.Id,
            StudentId = exam.StudentId,
            StudentName = studentName,
            StartTime = startTime,
            EndTime = endTime,
            DurationSeconds = CalculateDurationSeconds(startTime, endTime),
            RiskScore = riskScore,
            IsFlagged = RiskPolicy.IsFlagged(riskScore),
            LatestActivityType = latestActivity?.EventType,
            LatestActivityDetail = latestActivity?.EventDetail,
            LatestActivityAt = latestActivityAt,
            Status = exam.Status
        };
    }

    private static int? CalculateDurationSeconds(DateTime startTime, DateTime? endTime)
    {
        if (!endTime.HasValue) return null;

        return Math.Max(0, (int)Math.Round((endTime.Value - startTime).TotalSeconds));
    }

    private static DateTime NormalizeUtc(DateTime value)
    {
        return value.Kind == DateTimeKind.Utc
            ? value
            : DateTime.SpecifyKind(value, DateTimeKind.Utc);
    }

    private static DateTime? NormalizeUtc(DateTime? value)
    {
        return value.HasValue ? NormalizeUtc(value.Value) : null;
    }
}
