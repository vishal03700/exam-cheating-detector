namespace ExamCheatingDetector.API.DTOs;

public class SampleTestResponse
{
    public string TestId { get; set; } = string.Empty;
    public string Title { get; set; } = string.Empty;
    public int DurationMinutes { get; set; }
    public List<SampleQuestionResponse> Questions { get; set; } = new();
}

public class SampleQuestionResponse
{
    public int Id { get; set; }
    public string Text { get; set; } = string.Empty;
    public List<SampleOptionResponse> Options { get; set; } = new();
}

public class SampleOptionResponse
{
    public string Key { get; set; } = string.Empty;
    public string Text { get; set; } = string.Empty;
}

public class SampleAnswerRequest
{
    public int QuestionId { get; set; }
    public string? SelectedOption { get; set; }
}

public class SampleTestSubmitRequest
{
    public int? ExamId { get; set; }
    public List<SampleAnswerRequest> Answers { get; set; } = new();
}

public class SampleTestResultResponse
{
    public int Score { get; set; }
    public int TotalQuestions { get; set; }
    public int CorrectAnswers { get; set; }
    public int IncorrectAnswers { get; set; }
    public DateTime SubmittedAt { get; set; }
    public List<SampleQuestionResultResponse> Questions { get; set; } = new();
}

public class SampleQuestionResultResponse
{
    public int QuestionId { get; set; }
    public string QuestionText { get; set; } = string.Empty;
    public string CorrectOption { get; set; } = string.Empty;
    public string? SelectedOption { get; set; }
    public bool IsCorrect { get; set; }
}
