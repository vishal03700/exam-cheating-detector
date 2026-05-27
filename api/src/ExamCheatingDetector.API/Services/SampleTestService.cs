using ExamCheatingDetector.API.DTOs;

namespace ExamCheatingDetector.API.Services;

public class SampleTestService
{
    private const string TestId = "computer-science-sample";
    private const string Title = "Computer Science MCQ Sample Test";
    private const int DurationMinutes = 10;

    private static readonly List<SampleQuestion> Questions = new()
    {
        new(
            1,
            "What is .NET mainly used for?",
            "C",
            new List<SampleOptionResponse>
            {
                new() { Key = "A", Text = "Mobile apps" },
                new() { Key = "B", Text = "Web only" },
                new() { Key = "C", Text = "Windows apps in many languages" },
                new() { Key = "D", Text = "Games only" }
            }),
        new(
            2,
            "Which is a part of .NET?",
            "A",
            new List<SampleOptionResponse>
            {
                new() { Key = "A", Text = "CLR" },
                new() { Key = "B", Text = "JRE" },
                new() { Key = "C", Text = "Python" },
                new() { Key = "D", Text = "Linux" }
            }),
        new(
            3,
            "MSIL stands for?",
            "B",
            new List<SampleOptionResponse>
            {
                new() { Key = "A", Text = "Machine language" },
                new() { Key = "B", Text = "Microsoft Intermediate Language" },
                new() { Key = "C", Text = "Main Source Language" },
                new() { Key = "D", Text = "Managed System Language" }
            }),
        new(
            4,
            "Which is used to print in C#?",
            "C",
            new List<SampleOptionResponse>
            {
                new() { Key = "A", Text = "Console.Print()" },
                new() { Key = "B", Text = "Console.Show()" },
                new() { Key = "C", Text = "Console.WriteLine()" },
                new() { Key = "D", Text = "Print.Text()" }
            }),
        new(
            5,
            "CLR is used for?",
            "B",
            new List<SampleOptionResponse>
            {
                new() { Key = "A", Text = "Internet browsing" },
                new() { Key = "B", Text = "Running code and memory management" },
                new() { Key = "C", Text = "Designing apps" },
                new() { Key = "D", Text = "Storing files" }
            })
    };

    public SampleTestResponse GetSampleTest()
    {
        return new SampleTestResponse
        {
            TestId = TestId,
            Title = Title,
            DurationMinutes = DurationMinutes,
            Questions = Questions.Select(q => new SampleQuestionResponse
            {
                Id = q.Id,
                Text = q.Text,
                Options = q.Options.Select(o => new SampleOptionResponse
                {
                    Key = o.Key,
                    Text = o.Text
                }).ToList()
            }).ToList()
        };
    }

    public SampleTestResultResponse SubmitAnswers(SampleTestSubmitRequest request)
    {
        var submittedAnswers = request.Answers ?? new List<SampleAnswerRequest>();
        var answersByQuestion = submittedAnswers
            .GroupBy(a => a.QuestionId)
            .ToDictionary(
                g => g.Key,
                g => NormalizeOption(g.Last().SelectedOption));

        var questionResults = Questions.Select(question =>
        {
            answersByQuestion.TryGetValue(question.Id, out var selectedOption);
            var isCorrect = string.Equals(selectedOption, question.CorrectOption, StringComparison.OrdinalIgnoreCase);

            return new SampleQuestionResultResponse
            {
                QuestionId = question.Id,
                QuestionText = question.Text,
                CorrectOption = question.CorrectOption,
                SelectedOption = selectedOption,
                IsCorrect = isCorrect
            };
        }).ToList();

        var score = questionResults.Count(q => q.IsCorrect);

        return new SampleTestResultResponse
        {
            Score = score,
            TotalQuestions = Questions.Count,
            CorrectAnswers = score,
            IncorrectAnswers = Questions.Count - score,
            SubmittedAt = DateTime.UtcNow,
            Questions = questionResults
        };
    }

    private static string? NormalizeOption(string? option)
    {
        var normalized = option?.Trim().ToUpperInvariant();
        return string.IsNullOrWhiteSpace(normalized) ? null : normalized;
    }

    private sealed record SampleQuestion(
        int Id,
        string Text,
        string CorrectOption,
        List<SampleOptionResponse> Options);
}
