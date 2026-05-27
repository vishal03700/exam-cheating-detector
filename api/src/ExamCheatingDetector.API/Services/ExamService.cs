using ExamCheatingDetector.API.Data;
using ExamCheatingDetector.API.DTOs;
using ExamCheatingDetector.API.Repositories;
using Microsoft.EntityFrameworkCore;

namespace ExamCheatingDetector.API.Services;

public class ExamService
{
    private readonly ExamRepository _examRepository;
    private readonly AppDbContext _db;

    public ExamService(ExamRepository examRepository, AppDbContext db)
    {
        _examRepository = examRepository;
        _db = db;
    }

    public async Task<ExamResponse> StartExamAsync(int studentId)
    {
        var exam = await _examRepository.StartExamAsync(studentId);
        var student = await _db.Users.FirstOrDefaultAsync(u => u.Id == studentId);
        var startTime = NormalizeUtc(exam.StartTime);
        var endTime = NormalizeUtc(exam.EndTime);

        return new ExamResponse
        {
            Id          = exam.Id,
            StudentId   = exam.StudentId,
            StudentName = student?.FullName ?? string.Empty,
            StartTime   = startTime,
            EndTime     = endTime,
            DurationSeconds = CalculateDurationSeconds(startTime, endTime),
            Status      = exam.Status
        };
    }

    public async Task<ExamResponse?> EndExamAsync(int examId, int studentId)
    {
        var exam = await _examRepository.EndExamAsync(examId, studentId);

        if (exam == null) return null;

        var student = await _db.Users.FirstOrDefaultAsync(u => u.Id == studentId);
        var startTime = NormalizeUtc(exam.StartTime);
        var endTime = NormalizeUtc(exam.EndTime);

        return new ExamResponse
        {
            Id          = exam.Id,
            StudentId   = exam.StudentId,
            StudentName = student?.FullName ?? string.Empty,
            StartTime   = startTime,
            EndTime     = endTime,
            DurationSeconds = CalculateDurationSeconds(startTime, endTime),
            Status      = exam.Status
        };
    }

    public async Task<ExamResponse?> GetExamAsync(int examId)
    {
        var exam = await _examRepository.GetExamByIdAsync(examId);

        if (exam == null) return null;
        var startTime = NormalizeUtc(exam.StartTime);
        var endTime = NormalizeUtc(exam.EndTime);

        return new ExamResponse
        {
            Id          = exam.Id,
            StudentId   = exam.StudentId,
            StudentName = exam.Student.FullName,
            StartTime   = startTime,
            EndTime     = endTime,
            DurationSeconds = CalculateDurationSeconds(startTime, endTime),
            Status      = exam.Status
        };
    }

    public async Task<List<ExamResponse>> GetAllExamsAsync()
    {
        var exams = await _examRepository.GetAllExamsAsync();

        return exams.Select(e =>
        {
            var startTime = NormalizeUtc(e.StartTime);
            var endTime = NormalizeUtc(e.EndTime);

            return new ExamResponse
            {
                Id          = e.Id,
                StudentId   = e.StudentId,
                StudentName = e.Student.FullName,
                StartTime   = startTime,
                EndTime     = endTime,
                DurationSeconds = CalculateDurationSeconds(startTime, endTime),
                Status      = e.Status
            };
        }).ToList();
    }

    public async Task<ExamResponse?> GetActiveExamByStudentAsync(int studentId)
    {
        var exam = await _examRepository.GetActiveExamByStudentAsync(studentId);

        if (exam == null) return null;

        var student = await _db.Users.FirstOrDefaultAsync(u => u.Id == studentId);
        var startTime = NormalizeUtc(exam.StartTime);
        var endTime = NormalizeUtc(exam.EndTime);

        return new ExamResponse
        {
            Id          = exam.Id,
            StudentId   = exam.StudentId,
            StudentName = student?.FullName ?? string.Empty,
            StartTime   = startTime,
            EndTime     = endTime,
            DurationSeconds = CalculateDurationSeconds(startTime, endTime),
            Status      = exam.Status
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
