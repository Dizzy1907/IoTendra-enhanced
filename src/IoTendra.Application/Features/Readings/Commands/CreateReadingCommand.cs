using MediatR;
using System;

namespace IoTendra.Application.Features.Readings.Commands
{
    // Bu sınıf, API'den veya MQTT'den gelen veriyi taşır.
    // IRequest<Guid> demek: "Bu komut işlendiğinde geriye oluşan kaydın ID'sini (Guid) döndür" demektir.
    public class CreateReadingCommand : IRequest<Guid>
    {
        public string DeviceName { get; set; } = string.Empty; // Örn: "Salon_Temp_01"
        public double Value { get; set; }      // Örn: 24.5
        public string Unit { get; set; } = string.Empty;      // Örn: "°C"
    }
}