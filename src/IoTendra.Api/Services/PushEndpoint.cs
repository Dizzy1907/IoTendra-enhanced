namespace IoTendra.Api.Services
{
    public static class PushEndpoint
    {
        // Chrome and Edge, Firefox, Windows, Safari. The server posts to whatever is stored, so nothing else may be.
        private static readonly string[] Hosts = { "fcm.googleapis.com", "push.services.mozilla.com", "notify.windows.com", "push.apple.com" };

        public static bool IsAllowed(string? endpoint)
        {
            if (!Uri.TryCreate(endpoint, UriKind.Absolute, out var uri)) return false;
            if (uri.Scheme != Uri.UriSchemeHttps || uri.HostNameType != UriHostNameType.Dns || uri.UserInfo.Length > 0) return false;
            var host = uri.Host.ToLowerInvariant();
            return Hosts.Any(h => host == h || host.EndsWith("." + h));
        }
    }
}
