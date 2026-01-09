# 🔒 IoTendra Security Hardening - Setup Guide

## Quick Start

### 1. Set Environment Variables

**For Development:**
```bash
# Copy the example file
cp .env.local.example .env.local

# Edit .env.local and set your values:
# - JWT__Key: Generate with: openssl rand -base64 32
# - Email__FromPassword: Your Gmail app-specific password
# - Mqtt__Password: Your MQTT broker password
```

**For Production:**
Set these environment variables in your hosting platform:

```bash
JWT__Key=<your-strong-random-key-min-32-chars>
Email__FromPassword=<your-smtp-password>
Mqtt__Password=<your-mqtt-password>
CORS__AllowedOrigins__0=https://your-production-domain.com
ASPNETCORE_ENVIRONMENT=Production
```

### 2. Run the Application

```bash
# Load environment variables (Linux/Mac)
export $(cat .env.local | xargs)

# Or use dotnet user-secrets (recommended for development)
dotnet user-secrets set "Jwt:Key" "your-key-here" --project src/IoTendra.Api
dotnet user-secrets set "Email:FromPassword" "your-password" --project src/IoTendra.Api
dotnet user-secrets set "Mqtt:Password" "your-password" --project src/IoTendra.Api

# Run the application
dotnet run --project src/IoTendra.Api
```

## Security Improvements Implemented

✅ **Password Security**
- Replaced SHA256 with BCrypt for password hashing
- Added password strength validation (8+ chars, uppercase, lowercase, digit, special char)

✅ **Secrets Management**
- Removed all hardcoded secrets from appsettings.json
- Added environment variable validation on startup
- Application fails fast if critical secrets are missing

✅ **JWT Token Security**
- Reduced token lifetime from 24 hours to 1 hour
- Added ClockSkew=Zero (no tolerance for expired tokens)
- Added unique token ID (jti) and issued-at (iat) claims

✅ **Security Headers**
- X-Content-Type-Options: nosniff
- X-Frame-Options: DENY
- X-XSS-Protection: 1; mode=block
- Strict-Transport-Security (HSTS) in production
- Referrer-Policy: strict-origin-when-cross-origin
- Permissions-Policy (restricts geolocation, camera, microphone)
- Content-Security-Policy (CSP)

✅ **CORS Hardening**
- Environment-specific configuration
- Development: Multiple localhost ports allowed
- Production: Strict allowed origins from configuration

✅ **Input Validation**
- Password strength validator (reusable)
- Login request validator
- Enhanced registration validator
- Email format validation
- Username format validation (alphanumeric + underscore only)

## Migration Notes

### Existing Users

Existing users with SHA256-hashed passwords will need to reset their passwords. The system now uses BCrypt for all password operations.

**Migration Strategy:**
1. Admin users should reset passwords via the activation flow
2. Regular users can use the password reset feature (when implemented)

### Testing

After setting up environment variables, test the following:

1. **Application Startup**
   - Application should start without errors
   - Check logs for environment variable warnings

2. **Password Security**
   - Try registering with weak password → Should fail validation
   - Try registering with strong password → Should succeed

3. **JWT Tokens**
   - Login and check token expiry (should be 1 hour)
   - Wait for token to expire and try to use it → Should fail

4. **Security Headers**
   - Check response headers: `curl -I http://localhost:5083/api/health`
   - Verify all security headers are present

## Troubleshooting

### "SECURITY ERROR: Jwt:Key is not configured"

**Solution:** Set the JWT__Key environment variable:
```bash
export JWT__Key="$(openssl rand -base64 32)"
```

### "Email functionality will be disabled"

**Solution:** Set Email__FromPassword if you need email functionality:
```bash
export Email__FromPassword="your-gmail-app-password"
```

### "MQTT connection may fail"

**Solution:** Set Mqtt__Password:
```bash
export Mqtt__Password="your-mqtt-broker-password"
```

## Production Deployment Checklist

- [ ] Set all environment variables in hosting platform
- [ ] Use strong random JWT key (min 32 characters)
- [ ] Configure CORS allowed origins for your domain
- [ ] Enable HTTPS
- [ ] Verify HSTS header is present
- [ ] Test password strength requirements
- [ ] Verify token expiration (1 hour)
- [ ] Check all security headers are present
- [ ] Review and test rate limiting
- [ ] Enable audit logging
- [ ] Set up monitoring and alerts

## Security Best Practices

1. **Never commit secrets to source control**
2. **Use environment variables or secret managers**
3. **Rotate JWT keys periodically**
4. **Monitor failed login attempts**
5. **Review audit logs regularly**
6. **Keep dependencies updated**
7. **Use HTTPS in production**
8. **Implement rate limiting**
9. **Enable audit logging**
10. **Regular security audits**
