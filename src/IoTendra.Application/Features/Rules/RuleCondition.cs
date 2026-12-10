using System.Text.RegularExpressions;
using IoTendra.Application.Common.Exceptions;

namespace IoTendra.Application.Features.Rules
{
    public static class RuleCondition
    {
        // The only shapes the app writes. The text is run as an expression, so nothing else is let in.
        private static readonly Regex Allowed = new(@"^(Value (>=|<=|==|=|>|<)|NoData >) -?\d+(\.\d+)?([eE][+-]?\d+)?$", RegexOptions.CultureInvariant);

        private static readonly Regex NoData = new(@"^NoData > (\d+(\.\d+)?)$", RegexOptions.CultureInvariant);

        /// <summary>The minutes of a "NoData > 5" condition, or null for any other condition.</summary>
        public static double? NoDataMinutes(string? condition) =>
            condition != null && NoData.Match(condition.Trim()) is { Success: true } m
                ? double.Parse(m.Groups[1].Value, System.Globalization.CultureInfo.InvariantCulture) : null;

        public static bool IsValid(string? condition) => condition != null && Allowed.IsMatch(condition.Trim());

        public static void Ensure(string? condition)
        {
            if (!IsValid(condition)) throw new ValidationException("The condition must be like 'Value > 30' or 'NoData > 5'.");
        }
    }
}
