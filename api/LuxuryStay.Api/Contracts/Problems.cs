using System.Diagnostics;

namespace LuxuryStay.Api.Contracts;

/// <summary>Every failure leaves as an RFC 9457 problem document, with the trace id attached.</summary>
public static class Problems
{
    private static Dictionary<string, object?> Extensions() => new()
    {
        ["traceId"] = Activity.Current?.Id ?? Guid.NewGuid().ToString("N"),
    };

    public static IResult NotFound(string detail) =>
        Results.Problem(detail: detail, statusCode: StatusCodes.Status404NotFound, title: "Not found", extensions: Extensions());

    public static IResult Conflict(string detail, Dictionary<string, object?>? extra = null)
    {
        var ext = Extensions();
        if (extra is not null) foreach (var kv in extra) ext[kv.Key] = kv.Value;
        return Results.Problem(detail: detail, statusCode: StatusCodes.Status409Conflict, title: "Conflict", extensions: ext);
    }

    public static IResult Invalid(Dictionary<string, string[]> errors) =>
        Results.ValidationProblem(errors, title: "The request is not valid", extensions: Extensions());

    public static IResult Invalid(string field, string message) =>
        Invalid(new Dictionary<string, string[]> { [field] = [message] });

    public static IResult TooMany(string detail) =>
        Results.Problem(detail: detail, statusCode: StatusCodes.Status429TooManyRequests, title: "Too many requests", extensions: Extensions());

    public static IResult BadRequest(string detail) =>
        Results.Problem(detail: detail, statusCode: StatusCodes.Status400BadRequest, title: "Bad request", extensions: Extensions());
}
