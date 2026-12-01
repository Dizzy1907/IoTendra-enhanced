// Dosya: src/IoTendra.Api/Program.cs
using IoTendra.Application.Common.Services;
using System.Security.Claims;
using IoTendra.Infrastructure.Persistence;
using Microsoft.EntityFrameworkCore;
using IoTendra.Application.Common.Interfaces;
using System.Reflection; // Assembly için gerekli
using IoTendra.Api.Hubs;
using IoTendra.Api.Services;
using IoTendra.Infrastructure.Services.PayloadProcessors;
using Microsoft.AspNetCore.Authentication.JwtBearer;
using Microsoft.IdentityModel.Tokens;
using System.Text;
using Serilog;
using FluentValidation;
using MongoDB.Driver;
using IoTendra.Infrastructure.Persistence.Mongo;
using IoTendra.Api.Middleware;
using IoTendra.Domain.Entities;
using AspNetCoreRateLimit;
using IoTendra.Infrastructure.Utils;
using MediatR;

// Serilog Yapılandırması
Log.Logger = new LoggerConfiguration()
    .WriteTo.Console()
    .WriteTo.File("logs/iotendra-.txt", rollingInterval: RollingInterval.Day)
    .CreateLogger();

var builder = WebApplication.CreateBuilder(args);
builder.Host.UseSerilog();

// --- RATE LIMITING ---
builder.Services.AddMemoryCache();
builder.Services.Configure<IpRateLimitOptions>(builder.Configuration.GetSection("IpRateLimiting"));
builder.Services.AddInMemoryRateLimiting();
builder.Services.AddSingleton<IRateLimitConfiguration, RateLimitConfiguration>();

// --- 1. CORS Ayarı (Frontend Erişimi İçin) ---
builder.Services.AddCors(options =>
{
    options.AddPolicy("AllowAngularApp",
        corsBuilder =>
        {
            if (builder.Environment.IsDevelopment())
            {
                // Development: Allow multiple localhost ports for testing
                corsBuilder.WithOrigins(
                    "http://localhost:4200", 
                    "http://localhost:4201", 
                    "http://localhost:4202", 
                    "http://localhost:41103",
                    "http://localhost:49672",
                    "http://127.0.0.1:5500"
                )
                .AllowAnyHeader()
                .AllowAnyMethod()
                .AllowCredentials();
            }
            else
            {
                // Production: Strict CORS - only allow configured origins
                var allowedOrigins = builder.Configuration.GetSection("CORS:AllowedOrigins").Get<string[]>() 
                    ?? new[] { "https://your-production-domain.com" };
                
                corsBuilder.WithOrigins(allowedOrigins)
                    .AllowAnyHeader()
                    .AllowAnyMethod()
                    .AllowCredentials();
                    
                Log.Information("CORS configured for production origins: {Origins}", string.Join(", ", allowedOrigins));
            }
        });
});


// --- 1. Altyapı Servislerinin Kaydı ---

// SQLite Veritabanı Bağlantısı (Reference Data: Device, User, AutomationRule)
// Bağlantı dizesi appsettings.json dosyasından okunmalıdır.
var connectionString = builder.Configuration.GetConnectionString("DefaultConnection") 
                      ?? "Data Source=IoTendra_Local.db";

builder.Services.AddDbContext<ApplicationDbContext>(options =>
    options.UseSqlite(connectionString,
        b => b.MigrationsAssembly("IoTendra.Infrastructure")));

// --- MongoDB Configuration (High-Frequency Data: SensorReading, AuditLog) ---
builder.Services.Configure<MongoDbSettings>(
    builder.Configuration.GetSection(MongoDbSettings.SectionName));

builder.Services.AddSingleton<IMongoClient>(sp =>
{
    var settings = builder.Configuration.GetSection(MongoDbSettings.SectionName).Get<MongoDbSettings>();
    return new MongoClient(settings?.ConnectionString ?? "mongodb://localhost:27017");
});

// MongoDB Repositories for high-frequency data
builder.Services.AddScoped<ISensorReadingRepository, MongoSensorReadingRepository>();
builder.Services.AddScoped<IAuditLogRepository, MongoAuditLogRepository>();

// Arayüzü somut sınıfa bağla (Dependency Injection)
builder.Services.AddScoped<IApplicationDbContext>(provider => provider.GetRequiredService<ApplicationDbContext>());
builder.Services.AddHttpContextAccessor();
builder.Services.AddScoped<IoTendra.Application.Interfaces.ICurrentUserService, IoTendra.Infrastructure.Services.CurrentUserService>();
builder.Services.AddScoped<ISubAccountService, SubAccountService>();

// Role-based authorization services
builder.Services.AddScoped<IoTendra.Application.Common.Interfaces.IAuthorizationService, IoTendra.Infrastructure.Services.AuthorizationService>();
builder.Services.AddScoped<IRoleService, IoTendra.Infrastructure.Services.RoleService>();
builder.Services.AddScoped<IPermissionService, IoTendra.Infrastructure.Services.PermissionService>();

// ==== SENSOR PAYLOAD PROCESSORS - Tüm sensör tipleri için ====
builder.Services.AddScoped<ISensorPayloadProcessor, TemperatureProcessor>();
builder.Services.AddScoped<ISensorPayloadProcessor, HumidityProcessor>();
builder.Services.AddScoped<ISensorPayloadProcessor, IoTendra.Infrastructure.Services.PayloadProcessors.MotionProcessor>();
builder.Services.AddScoped<ISensorPayloadProcessor, IoTendra.Infrastructure.Services.PayloadProcessors.SmokeProcessor>();
builder.Services.AddScoped<ISensorPayloadProcessor, IoTendra.Infrastructure.Services.PayloadProcessors.CO2Processor>();
builder.Services.AddScoped<ISensorPayloadProcessor, IoTendra.Infrastructure.Services.PayloadProcessors.DoorProcessor>();
builder.Services.AddScoped<ISensorPayloadProcessor, IoTendra.Infrastructure.Services.PayloadProcessors.LightProcessor>();
builder.Services.AddScoped<ISensorPayloadProcessor, IoTendra.Infrastructure.Services.PayloadProcessors.WaterLeakProcessor>();
builder.Services.AddScoped<ISensorPayloadProcessor, IoTendra.Infrastructure.Services.PayloadProcessors.CurtainProcessor>();
builder.Services.AddScoped<ISensorPayloadProcessor, IoTendra.Infrastructure.Services.PayloadProcessors.DistanceProcessor>();


// MQTT Arka Plan Servisi - Fiziksel sensör bağlantısı için
builder.Services.AddSingleton<IoTendra.Application.Common.Interfaces.IDeviceCommands, IoTendra.Infrastructure.Services.DeviceCommandService>();
builder.Services.AddHostedService<IoTendra.Infrastructure.Services.MqttWorkerService>();
builder.Services.AddHostedService<IoTendra.Infrastructure.Services.SceneSchedulerService>();

// MQTT Publisher Service - For sending commands to physical devices (Arduino, ESP32)
builder.Services.AddSingleton<IoTendra.Application.Common.Interfaces.IMqttPublisher, IoTendra.Infrastructure.Services.MqttPublisherService>();

// MediatR servisini kaydet (Application katmanındaki tüm Handler'ları bulur)
builder.Services.AddMediatR(cfg =>
{
    cfg.RegisterServicesFromAssembly(typeof(IoTendra.Application.Features.Readings.Commands.CreateReadingCommand).Assembly);
    
    // Register pipeline behaviors (order matters - they execute in registration order)
    cfg.AddBehavior(typeof(IPipelineBehavior<,>), typeof(IoTendra.Application.Common.Behaviors.PerformanceBehavior<,>));
    cfg.AddBehavior(typeof(IPipelineBehavior<,>), typeof(IoTendra.Application.Common.Behaviors.ValidationBehavior<,>));
    cfg.AddBehavior(typeof(IPipelineBehavior<,>), typeof(IoTendra.Application.Common.Behaviors.ExceptionHandlingBehavior<,>));
});
builder.Services.AddScoped<RuleEngineService>();
builder.Services.AddScoped<IoTendra.Application.Services.IDeviceHealthRuleService, IoTendra.Application.Services.DeviceHealthRuleService>();

// FluentValidation
builder.Services.AddValidatorsFromAssemblyContaining<IoTendra.Application.Features.Auth.Validators.RegisterRequestValidator>();


// --- 2. JWT Authentication ---
builder.Services.AddScoped<ISecurityService, SecurityService>();
builder.Services.AddScoped<JwtService>();

// Email Service
builder.Services.AddScoped<IEmailService, IoTendra.Infrastructure.Services.EmailService>();
builder.Services.AddScoped<ISmsService, IoTendra.Infrastructure.Services.TwilioSmsService>();
builder.Services.AddScoped<IWebPushService, IoTendra.Infrastructure.Services.WebPushService>();
builder.Services.AddScoped<IoTendra.Infrastructure.Services.UserManagementService>();

// Security Services
builder.Services.AddScoped<IoTendra.Application.Common.Interfaces.IPasswordHasher, IoTendra.Infrastructure.Services.BcryptPasswordHasher>();
builder.Services.AddScoped<IoTendra.Application.Common.Interfaces.IPasswordValidator, IoTendra.Infrastructure.Services.PasswordValidator>();
builder.Services.AddScoped<IoTendra.Application.Common.Interfaces.IJwtTokenGenerator, JwtService>();
builder.Services.AddScoped<IoTendra.Application.Common.Services.ISecureTokenGenerator, IoTendra.Application.Common.Services.SecureTokenGenerator>();
builder.Services.AddScoped<IoTendra.Infrastructure.Services.IEmailTemplateRenderer, IoTendra.Infrastructure.Services.EmailTemplateRenderer>();

// --- SECURITY: Validate Critical Environment Variables ---
var jwtKey = builder.Configuration["Jwt:Key"];
var emailPassword = builder.Configuration["Email:FromPassword"];
var mqttPassword = builder.Configuration["Mqtt:Password"];

if (string.IsNullOrWhiteSpace(jwtKey) || jwtKey.Length < 32)
{
    throw new InvalidOperationException(
        "SECURITY ERROR: Jwt:Key is not configured or is too short (minimum 32 characters). " +
        "Set the JWT__Key environment variable. Generate with: openssl rand -base64 32");
}

if (string.IsNullOrWhiteSpace(emailPassword))
{
    Log.Warning("Email:FromPassword is not configured. Email functionality will be disabled.");
}

if (string.IsNullOrWhiteSpace(mqttPassword))
{
    Log.Warning("Mqtt:Password is not configured. MQTT connection may fail.");
}

builder.Services.AddAuthentication(JwtBearerDefaults.AuthenticationScheme)
    .AddJwtBearer(options =>
    {
        options.TokenValidationParameters = new TokenValidationParameters
        {
            ValidateIssuer = true,
            ValidateAudience = true,
            ValidateLifetime = true,
            ValidateIssuerSigningKey = true,
            ValidIssuer = builder.Configuration["Jwt:Issuer"],
            ValidAudience = builder.Configuration["Jwt:Audience"],
            IssuerSigningKey = new SymmetricSecurityKey(Encoding.UTF8.GetBytes(builder.Configuration["Jwt:Key"]!)),
            ClockSkew = TimeSpan.Zero, // No tolerance for expired tokens
            RequireExpirationTime = true,
            RequireSignedTokens = true
        };
        // A browser cannot set headers on a WebSocket, so the live channel sends its token in the query.
        options.Events = new JwtBearerEvents
        {
            OnMessageReceived = context =>
            {
                var token = context.Request.Query["access_token"];
                if (!string.IsNullOrEmpty(token) && context.HttpContext.Request.Path.StartsWithSegments("/hubs"))
                    context.Token = token;
                return Task.CompletedTask;
            }
        };
    });

// --- 3. SignalR ve Notification Service Kaydı ---
builder.Services.AddSignalR();
builder.Services.AddScoped<INotificationService, SignalRNotificationService>();


// --- 2. API Servislerinin Kaydı ---
builder.Services.AddControllers();
builder.Services.AddEndpointsApiExplorer();
builder.Services.AddSwaggerGen(options =>
{
    options.AddSecurityDefinition("Bearer", new Microsoft.OpenApi.Models.OpenApiSecurityScheme
    {
        Name = "Authorization",
        Type = Microsoft.OpenApi.Models.SecuritySchemeType.Http,
        Scheme = "Bearer",
        BearerFormat = "JWT",
        In = Microsoft.OpenApi.Models.ParameterLocation.Header,
        Description = "JWT Authorization header. Example: 'Bearer {token}'"
    });
    options.AddSecurityRequirement(new Microsoft.OpenApi.Models.OpenApiSecurityRequirement
    {
        {
            new Microsoft.OpenApi.Models.OpenApiSecurityScheme
            {
                Reference = new Microsoft.OpenApi.Models.OpenApiReference
                {
                    Type = Microsoft.OpenApi.Models.ReferenceType.SecurityScheme,
                    Id = "Bearer"
                }
            },
            new string[] {}
        }
    });
});

// Health Checks
builder.Services.AddHealthChecks()
    .AddSqlite(connectionString, name: "database");

var app = builder.Build();

// --- 3. Başlangıç İşlemleri (Initialization) ---
using (var scope = app.Services.CreateScope())
{
    var services = scope.ServiceProvider;
    try 
    {
        var context = services.GetRequiredService<ApplicationDbContext>();

        // Create database schema (EnsureCreated for fresh setup)
        context.Database.EnsureCreated();

        // 0. Cleanup Legacy Rooms
        
        // Seed Permissions (Critical for Role Editing)

        var logger = services.GetRequiredService<ILogger<Program>>();

        // Seed system roles if none exist
        try {
            var roleService = services.GetRequiredService<IRoleService>();
            await roleService.InitializeSystemRolesAsync();
        } catch (Exception ex) {
            logger.LogWarning(ex, "Failed to initialize system roles");
        }

        // Seed admin user
        try {
            await DatabaseSeeder.SeedAdminUserAsync(context);
        } catch (Exception ex) {
            logger.LogWarning(ex, "Failed to seed admin user");
        }

        // Demo rooms, devices, readings and scenes (the 3D-model home). A real home starts empty.
        if (app.Configuration.GetValue<bool>("DemoData"))
        {
            // Seed Devices and Mock Readings
            try {
                await DatabaseSeeder.SeedDevicesAsync(context);
            } catch (Exception ex) {
                logger.LogWarning(ex, "Failed to seed devices");
            }

            try {
                var sensorRepo = services.GetRequiredService<ISensorReadingRepository>();
                await DatabaseSeeder.SeedReadingsAsync(context, sensorRepo);
            } catch (Exception ex) {
                logger.LogWarning(ex, "Failed to seed readings");
            }

            try {
                await DatabaseSeeder.SeedSmartScenesAsync(context);
            } catch (Exception ex) {
                logger.LogWarning(ex, "Failed to seed smart scenes");
            }
        }
    }
    catch (Exception ex)
    {
        var logger = services.GetRequiredService<ILogger<Program>>();
        logger.LogError(ex, "Database initialization error: {Message}", ex.Message);
    }
}

// --- 4. HTTP İstek Hattı (Pipeline) ---
app.UseMiddleware<IoTendra.Api.Middleware.GlobalExceptionMiddleware>();

if (app.Environment.IsDevelopment())
{
    app.UseSwagger();
    app.UseSwaggerUI();
}

// app.UseHttpsRedirection(); // HTTPS redirection disabled for dev
app.UseCors("AllowAngularApp"); // CORS politikası ekle
app.UseStaticFiles();

app.UseIpRateLimiting();

// --- SECURITY HEADERS ---
app.Use(async (context, next) =>
{
    // Prevent MIME type sniffing
    context.Response.Headers.Append("X-Content-Type-Options", "nosniff");
    
    // Prevent clickjacking
    context.Response.Headers.Append("X-Frame-Options", "DENY");
    
    // Enable XSS protection (legacy browsers)
    context.Response.Headers.Append("X-XSS-Protection", "1; mode=block");
    
    // Control referrer information
    context.Response.Headers.Append("Referrer-Policy", "strict-origin-when-cross-origin");
    
    // Restrict feature permissions
    context.Response.Headers.Append("Permissions-Policy", 
        "geolocation=(), microphone=(), camera=()");
    
    // HSTS (only in production with HTTPS)
    if (!app.Environment.IsDevelopment())
    {
        context.Response.Headers.Append("Strict-Transport-Security", 
            "max-age=31536000; includeSubDomains");
    }
    
    await next();
});

app.Use(async (context, next) =>
{
    // Content Security Policy (CSP)
    context.Response.Headers.Remove("Content-Security-Policy");

    if (app.Environment.IsDevelopment())
    {
        // Dev: Allow connections to local dev servers (Angular, SignalR)
        context.Response.Headers.Append("Content-Security-Policy",
            "default-src 'self' 'unsafe-inline' 'unsafe-eval' data: https: http: wss: ws:; " + 
            "connect-src 'self' http://localhost:5083 ws://localhost:5083 http://localhost:4201 ws://localhost:4201 http://localhost:4200 ws://localhost:4200;");
    }
    else
    {
        // Prod: Strict CSP
        context.Response.Headers.Append("Content-Security-Policy",
            "default-src 'self'; " +
            "script-src 'self'; " +
            "style-src 'self' 'unsafe-inline'; " + // Angular often needs inline styles
            "img-src 'self' data:; " +
            "connect-src 'self' wss:; " +
            "font-src 'self'; " +
            "object-src 'none'; " +
            "frame-ancestors 'none';");
    }
        
    await next();
});

// Development için authentication bypass
// Bypass removed for security
app.UseAuthentication();
app.UseRoleBasedUrlAuthorization(); // Role-based URL authorization
app.UseAuthorization();

app.MapControllers();
app.MapHub<IotHub>("/hubs/iot"); // Frontend bu adrese bağlanacak
app.MapHealthChecks("/health");




app.Run();
