namespace IoTendra.Application.Common.PlanLayout
{
    public record RoomPlacement(Guid Id, int X, int Y, int W, int H);

    public static class PlanLayoutValidator
    {
        public const int Cols = 12, Rows = 8;

        /// <summary>Returns null when the layout is valid, otherwise a message naming the room and problem.</summary>
        public static string? Validate(IReadOnlyList<RoomPlacement> rooms)
        {
            var dup = rooms.GroupBy(r => r.Id).FirstOrDefault(g => g.Count() > 1);
            if (dup != null)
                return $"Room {dup.Key} appears more than once.";

            foreach (var r in rooms)
            {
                if (r.W < 1 || r.H < 1)
                    return $"Room {r.Id}: width and height must be at least 1.";
                if (r.X < 0 || r.Y < 0 || r.W > Cols - r.X || r.H > Rows - r.Y)
                    return $"Room {r.Id} is outside the {Cols}x{Rows} grid.";
            }

            for (var i = 0; i < rooms.Count; i++)
                for (var j = i + 1; j < rooms.Count; j++)
                {
                    var a = rooms[i];
                    var b = rooms[j];
                    if (a.X < b.X + b.W && b.X < a.X + a.W && a.Y < b.Y + b.H && b.Y < a.Y + a.H)
                        return $"Rooms {a.Id} and {b.Id} overlap.";
                }

            return null;
        }
    }
}
