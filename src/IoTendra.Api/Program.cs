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
        builder =>
        {
            builder.WithOrigins(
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
        });
});


// --- 1. Altyapı Servislerinin Kaydı ---

// SQLite Veritabanı Bağlantısı (Reference Data: Device, User, AutomationRule)
// Bağlantı dizesi appsettings.json dosyasından okunmalıdır.
var connectionString = builder.Configuration.GetConnectionString("DefaultConnection") 
                      ?? "Data Source=IoTendra_Local.db";

builder.Services.AddDbContext<ApplicationDbContext>(options =>
    options.UseSqlite(connectionString));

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
builder.Services.AddScoped<ITenantService, TenantService>();
builder.Services.AddScoped<ISubAccountService, SubAccountService>();
builder.Services.AddScoped<IDeviceService, DeviceService>();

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
builder.Services.AddScoped<ISmartSceneExecutor, IoTendra.Infrastructure.Services.SmartSceneExecutorService>();

// MQTT Arka Plan Servisi - Fiziksel sensör bağlantısı için
builder.Services.AddHostedService<IoTendra.Infrastructure.Services.MqttWorkerService>();
builder.Services.AddHostedService<IoTendra.Infrastructure.Services.SceneSchedulerService>();

// MediatR servisini kaydet (Application katmanındaki tüm Handler'ları bulur)
builder.Services.AddMediatR(cfg => cfg.RegisterServicesFromAssembly(typeof(IoTendra.Application.Features.Readings.Commands.CreateReadingCommand).Assembly));
builder.Services.AddScoped<RuleEngineService>();
builder.Services.AddScoped<IoTendra.Application.Services.IDeviceHealthRuleService, IoTendra.Application.Services.DeviceHealthRuleService>();

// FluentValidation
builder.Services.AddValidatorsFromAssemblyContaining<IoTendra.Application.Features.Auth.Validators.RegisterRequestValidator>();


// --- 2. JWT Authentication ---
builder.Services.AddScoped<TenantManagementService>();
builder.Services.AddScoped<SecurityService>();
builder.Services.AddScoped<JwtService>();

// Email Service
builder.Services.AddScoped<IEmailService, IoTendra.Infrastructure.Services.EmailService>();
builder.Services.AddScoped<IoTendra.Infrastructure.Services.UserManagementService>();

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
            IssuerSigningKey = new SymmetricSecurityKey(Encoding.UTF8.GetBytes(builder.Configuration["Jwt:Key"]!))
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
        
        // Use migrations instead of EnsureCreated to preserve data
        try { await context.Database.MigrateAsync(); } catch (Exception ex) { Console.WriteLine($"Migration error: {ex.Message}"); }

        // 0. Cleanup Legacy Rooms
        try { await DatabaseCleaner.CleanupLegacyRoomsAsync(context); } catch (Exception ex) { Console.WriteLine($"Cleanup error: {ex.Message}"); }
        
        // Seed Permissions (Critical for Role Editing)
        try { await DatabaseSeeder.SeedPermissionsAsync(context); } catch (Exception ex) { Console.WriteLine($"SeedPermissions error: {ex.Message}"); }

        // Seed system roles if none exist
        try { 
            var roleService = services.GetRequiredService<IRoleService>();
            await roleService.InitializeSystemRolesAsync();
        } catch (Exception ex) { Console.WriteLine($"InitializeSystemRoles error: {ex.Message}"); }
        
        // Seed system tenant and admin user
        try { await DatabaseSeeder.SeedAdminUserAsync(context); } catch (Exception ex) { Console.WriteLine($"SeedAdminUser error: {ex.Message}"); }

        // Seed role permissions based on hardcoded rules
        try { await DatabaseSeeder.SeedRolePermissionsAsync(context); } catch (Exception ex) { Console.WriteLine($"SeedRolePermissions error: {ex.Message}"); }

        // Seed Devices and Mock Readings
        try { await DatabaseSeeder.SeedDevicesAsync(context); } catch (Exception ex) { Console.WriteLine($"SeedDevices error: {ex.Message}"); }

        try {
            var sensorRepo = services.GetRequiredService<ISensorReadingRepository>();
            await DatabaseSeeder.SeedReadingsAsync(context, sensorRepo);
        } catch (Exception ex) { Console.WriteLine($"SeedReadings error: {ex.Message}"); }
        
        Console.WriteLine("Database initialization check completed");
    }
    catch (Exception ex)
    {
        var logger = services.GetRequiredService<ILogger<Program>>();
        logger.LogError(ex, "Database initialization error: {Message}", ex.Message);
        Console.WriteLine($"Database error: {ex.Message}");
    }
}

// --- 4. HTTP İstek Hattı (Pipeline) ---
app.UseMiddleware<IoTendra.Api.Middleware.GlobalExceptionMiddleware>();

if (app.Environment.IsDevelopment())
{
    app.UseSwagger();
    app.UseSwaggerUI();
}

app.UseHttpsRedirection();
app.UseCors("AllowAngularApp"); // CORS politikası ekle
app.UseStaticFiles();

app.UseIpRateLimiting();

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
