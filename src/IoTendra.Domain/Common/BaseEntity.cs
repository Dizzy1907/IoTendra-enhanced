// Dosya: src/IoTendra.Domain/Common/BaseEntity.cs

using System;
using System.Collections.Generic;

namespace IoTendra.Domain.Common
{
    public abstract class BaseEntity
    {
        // Her varlık benzersiz bir kimliğe sahip olmalıdır.
        public Guid Id { get; set; } = Guid.NewGuid();
        
        // Domain Events: Bir varlıkta bir durum değiştiğinde (örn: sıcaklık eşiği aşıldı),
        // bu durumu sisteme bildirmek için kullanılan olaylar listesi.
        // Bu liste veritabanına kaydedilmez, sadece çalışma anında işlenir.
        private readonly List<BaseEvent> _domainEvents = new();
        public IReadOnlyCollection<BaseEvent> DomainEvents => _domainEvents.AsReadOnly();

        public void AddDomainEvent(BaseEvent domainEvent)
        {
            _domainEvents.Add(domainEvent);
        }

        public void ClearDomainEvents()
        {
            _domainEvents.Clear();
        }
    }

    // Tüm olaylar için temel sınıf
    public abstract class BaseEvent 
    { 
        public DateTime DateOccurred { get; protected set; } = DateTime.UtcNow; 
    }
}