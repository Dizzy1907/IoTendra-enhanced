namespace IoTendra.Application.Common
{
    public record ReadingBucket(DateTime Timestamp, double Value, double Min, double Max, string Unit);

    public static class ReadingBuckets
    {
        /// <summary>One point per time slot (average, with true low and high), oldest first.</summary>
        public static List<ReadingBucket> Group(IEnumerable<(DateTime Timestamp, double Value, string Unit)> readings, TimeSpan slot) =>
            readings
                .GroupBy(r => r.Timestamp.Ticks / slot.Ticks)
                .OrderBy(g => g.Key)
                .Select(g => new ReadingBucket(
                    new DateTime(g.Key * slot.Ticks, DateTimeKind.Utc),
                    g.Average(r => r.Value),
                    g.Min(r => r.Value),
                    g.Max(r => r.Value),
                    g.First().Unit))
                .ToList();
    }
}
