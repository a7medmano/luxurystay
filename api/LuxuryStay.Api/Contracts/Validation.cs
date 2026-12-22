using System.Globalization;
using System.Text.RegularExpressions;

namespace LuxuryStay.Api.Contracts;

/// <summary>Request checks shared by the endpoints. Each one adds a field message and returns the same bag.</summary>
public sealed partial class Check
{
    public Dictionary<string, List<string>> Errors { get; } = [];

    [GeneratedRegex(@"^[^@\s]+@[^@\s]+\.[^@\s]{2,}$")]
    private static partial Regex EmailPattern();

    public bool Ok => Errors.Count == 0;

    public Check Add(string field, string message)
    {
        if (!Errors.TryGetValue(field, out var list)) Errors[field] = list = [];
        list.Add(message);
        return this;
    }

    public Check Required(string field, string? value, int min = 1, int max = 500)
    {
        if (string.IsNullOrWhiteSpace(value)) return Add(field, "This field is required.");
        var v = value.Trim();
        if (v.Length < min) return Add(field, $"Use at least {min} characters.");
        if (v.Length > max) return Add(field, $"Use at most {max} characters.");
        return this;
    }

    public Check Email(string field, string? value)
    {
        if (string.IsNullOrWhiteSpace(value)) return Add(field, "An email address is required.");
        if (!EmailPattern().IsMatch(value.Trim())) return Add(field, "That does not look like an email address.");
        return this;
    }

    public Check Phone(string field, string? value)
    {
        if (string.IsNullOrWhiteSpace(value)) return Add(field, "A phone number is required.");
        var digits = value.Count(char.IsDigit);
        if (digits < 7) return Add(field, "Use a phone number with at least 7 digits.");
        return this;
    }

    public Check Range(string field, int value, int min, int max)
    {
        if (value < min || value > max) return Add(field, $"Use a number from {min} to {max}.");
        return this;
    }

    public Check Date(string field, string? value, out DateOnly parsed)
    {
        parsed = default;
        if (string.IsNullOrWhiteSpace(value)) { Add(field, "Use a date in YYYY-MM-DD form."); return this; }
        if (!DateOnly.TryParseExact(value.Trim(), "yyyy-MM-dd", CultureInfo.InvariantCulture, DateTimeStyles.None, out parsed))
            Add(field, "Use a date in YYYY-MM-DD form.");
        return this;
    }

    public Dictionary<string, string[]> ToDictionary() => Errors.ToDictionary(e => e.Key, e => e.Value.ToArray());
}
