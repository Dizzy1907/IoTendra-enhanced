
using System;
using System.Collections.Generic;

namespace IoTendra.Domain.Common
{
    public abstract class BaseEntity
    {
        // Every entity has a unique ID.
        public Guid Id { get; set; } = Guid.NewGuid();
        
    }
}