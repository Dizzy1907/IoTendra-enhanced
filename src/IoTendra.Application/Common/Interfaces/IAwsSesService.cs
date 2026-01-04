namespace IoTendra.Application.Common.Interfaces
{
    public interface IAwsSesService
    {
        Task SendOtpEmailAsync(string email, string userName, string otp);
    }
}