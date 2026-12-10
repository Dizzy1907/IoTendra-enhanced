namespace IoTendra.Application.Common.PlanLayout
{
    public record RoomPlacement(Guid Id, int X, int Y, int W, int H, string? Cells = null)
    {
        /// <summary>The grid squares the room covers (column + row * 12).</summary>
        public HashSet<int> Squares()
        {
            var set = new HashSet<int>();
            for (var i = 0; i < W * H; i++)
                if (Cells == null || Cells[i] == '1') set.Add(X + i % W + (Y + i / W) * PlanLayoutValidator.Cols);
            return set;
        }
    }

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
                var bad = ShapeProblem(r);
                if (bad != null) return $"Room {r.Id}: {bad}";
            }

            for (var i = 0; i < rooms.Count; i++)
                for (var j = i + 1; j < rooms.Count; j++)
                {
                    var a = rooms[i];
                    var b = rooms[j];
                    if (a.X < b.X + b.W && b.X < a.X + a.W && a.Y < b.Y + b.H && b.Y < a.Y + a.H
                        && a.Squares().Overlaps(b.Squares()))
                        return $"Rooms {a.Id} and {b.Id} overlap.";
                }

            return null;
        }

        // A shape is one connected piece that touches all four sides of its box.
        private static string? ShapeProblem(RoomPlacement r)
        {
            if (r.Cells == null) return null;
            if (r.Cells.Length != r.W * r.H || r.Cells.Any(c => c != '0' && c != '1')) return "the shape does not fit its box.";
            var squares = r.Squares();
            if (squares.Count == 0) return "a room needs at least one square.";
            if (squares.All(s => s % Cols != r.X) || squares.All(s => s % Cols != r.X + r.W - 1)
                || squares.All(s => s / Cols != r.Y) || squares.All(s => s / Cols != r.Y + r.H - 1))
                return "the box is larger than the shape.";
            var seen = new HashSet<int> { squares.First() };
            var todo = new Stack<int>(seen);
            while (todo.Count > 0)
            {
                var s = todo.Pop();
                foreach (var n in new[] { s - 1, s + 1, s - Cols, s + Cols })
                    if (squares.Contains(n) && Math.Abs(n % Cols - s % Cols) <= 1 && seen.Add(n)) todo.Push(n);
            }
            return seen.Count == squares.Count ? null : "the squares must touch each other.";
        }
    }
}
