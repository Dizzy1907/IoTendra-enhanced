using System;
using System.Collections.Generic;

namespace IoTendra.Domain.Entities
{
    public class SubAccount
    {
        public Guid Id { get; set; } = Guid.NewGuid();

        public string Name { get; set; } = string.Empty; // e.g. "Main House", "Summer House"
        public string? Description { get; set; }
        public string Address { get; set; } = string.Empty;
        
        public DateTime CreatedAt { get; set; } = DateTime.UtcNow;

        // Floor-plan position on a 12x8 grid (null = not placed yet)
        public int? PlanX { get; set; }
        public int? PlanY { get; set; }
        public int? PlanW { get; set; }
        public int? PlanH { get; set; }
        // Room shape inside that box: W*H characters, row by row, '1' = part of the room. Null = the whole box.
        public string? PlanCells { get; set; }

        // Navigation properties
        public virtual ICollection<User> Users { get; set; } = new List<User>();
        // Devices collection to be added later
    }
}
