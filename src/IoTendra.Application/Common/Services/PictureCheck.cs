namespace IoTendra.Application.Common.Services
{
    public static class PictureCheck
    {
        /// <summary>True when the first 12 bytes are a JPEG, PNG or WEBP header. The file name can lie; the bytes cannot.</summary>
        public static bool IsPicture(byte[] head) =>
            head.Length >= 12 &&
            ((head[0] == 0xFF && head[1] == 0xD8) ||
             (head[0] == 0x89 && head[1] == 0x50 && head[2] == 0x4E && head[3] == 0x47) ||
             (head[0] == 0x52 && head[1] == 0x49 && head[2] == 0x46 && head[3] == 0x46 && head[8] == 0x57 && head[9] == 0x45 && head[10] == 0x42 && head[11] == 0x50));
    }
}
