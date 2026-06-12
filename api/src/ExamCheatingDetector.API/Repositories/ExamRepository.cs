using ExamCheatingDetector.API.Data;
using ExamCheatingDetector.API.Models;
using Microsoft.EntityFrameworkCore;

namespace ExamCheatingDetector.API.Repositories;

public class ExamRepository
{
    private readonly AppDbContext _db;

    public ExamRepository(AppDbContext db)
    {
        _db = db;
    }

    public async Task<Exam> StartExamAsync(int studentId)
    {
        var existingActiveExam = await _db.Exams
            .FirstOrDefaultAsync(e => e.StudentId == studentId && e.Status == "Active");
        if (existingActiveExam != null)
            throw new InvalidOperationException("Student already has an active exam.");

        var exam = new Exam
        {
            StudentId = studentId,
            StartTime = DateTime.UtcNow,
            Status    = "Active"
        };

        _db.Exams.Add(exam);
        await _db.SaveChangesAsync();

        var riskScore = new RiskScore
        {
            ExamId    = exam.Id,
            Score     = 0,
            UpdatedAt = DateTime.UtcNow
        };

        _db.RiskScores.Add(riskScore);
        await _db.SaveChangesAsync();

        return await GetExamByIdAsync(exam.Id)
            ?? throw new InvalidOperationException("Unable to load the started exam.");
    }

    public async Task<Exam?> EndExamAsync(int examId, int studentId)
    {
        var exam = await _db.Exams
            .FirstOrDefaultAsync(e => e.Id == examId
                                   && e.StudentId == studentId
                                   && e.Status == "Active");

        if (exam == null) return null;

        exam.EndTime = DateTime.UtcNow;
        exam.Status  = "Completed";

        await _db.SaveChangesAsync();
        return await GetExamByIdAsync(examId);
    }

    public async Task<Exam?> GetExamByIdAsync(int examId)
    {
        return await _db.Exams
            .Include(e => e.Student)
            .Include(e => e.RiskScore)
            .Include(e => e.ActivityLogs)
            .FirstOrDefaultAsync(e => e.Id == examId);
    }

    public async Task<List<Exam>> GetAllExamsAsync()
    {
        return await _db.Exams
            .Include(e => e.Student)
            .Include(e => e.RiskScore)
            .Include(e => e.ActivityLogs)
            .OrderByDescending(e => e.StartTime)
            .ToListAsync();
    }

    public async Task<Exam?> GetActiveExamByStudentAsync(int studentId)
    {
        return await _db.Exams
            .Include(e => e.Student)
            .Include(e => e.RiskScore)
            .Include(e => e.ActivityLogs)
            .FirstOrDefaultAsync(e => e.StudentId == studentId && e.Status == "Active");
    }
}
