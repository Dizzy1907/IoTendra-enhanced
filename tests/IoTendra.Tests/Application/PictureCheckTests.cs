using System.Text;
using FluentAssertions;
using IoTendra.Application.Common.Services;
using Xunit;

namespace IoTendra.Tests.Application
{
    public class PictureCheckTests
    {
        static byte[] Pad(params byte[] b) { var h = new byte[12]; b.CopyTo(h, 0); return h; }

        [Fact] public void Accepts_jpeg() => PictureCheck.IsPicture(Pad(0xFF, 0xD8, 0xFF)).Should().BeTrue();
        [Fact] public void Accepts_png() => PictureCheck.IsPicture(Pad(0x89, 0x50, 0x4E, 0x47)).Should().BeTrue();
        [Fact] public void Accepts_webp() => PictureCheck.IsPicture(Encoding.ASCII.GetBytes("RIFF1234WEBP")).Should().BeTrue();
        [Fact] public void Refuses_html() => PictureCheck.IsPicture(Encoding.ASCII.GetBytes("<html><body>")).Should().BeFalse();
        [Fact] public void Refuses_riff_that_is_not_webp() => PictureCheck.IsPicture(Encoding.ASCII.GetBytes("RIFF1234WAVE")).Should().BeFalse();
        [Fact] public void Refuses_short_file() => PictureCheck.IsPicture(new byte[] { 0xFF, 0xD8 }).Should().BeFalse();
    }
}
