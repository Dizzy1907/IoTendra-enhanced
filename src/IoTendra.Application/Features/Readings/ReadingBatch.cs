namespace IoTendra.Application.Features.Readings
{
    public static class ReadingBatch
    {
        /// <summary>Sends the readings of one board message, smoke and leak last. One that fails is reported and skipped: the rest still go.</summary>
        public static async Task SendAllAsync<T>(IEnumerable<Commands.CreateReadingCommand> fromOneMessage, Func<Commands.CreateReadingCommand, Task<T>> send,
            Action<Commands.CreateReadingCommand, Exception> failed)
        {
            foreach (var command in SafetyReadings.NonSafetyFirst(fromOneMessage))
            {
                try { await send(command); }
                catch (Exception ex) { failed(command, ex); }
            }
        }
    }
}
