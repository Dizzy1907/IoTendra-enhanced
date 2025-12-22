// Dosya: src/IoTendra.Api/Program.cs
using IoTendra.Application.Common.Services;
using IoTendra.Infrastructure.Persistence;
using IoTendra.Infrastructure.Services;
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

// Serilog Yapılandırması
Log.Logger = new LoggerConfiguration()
    .WriteTo.Console()
    .WriteTo.File("logs/iotendra-.txt", rollingInterval: RollingInterval.Day)
    .CreateLogger();

var builder = WebApplication.CreateBuilder(args);
builder.Host.UseSerilog();

// --- 1. CORS Ayarı (Frontend Erişimi İçin) ---
builder.Services.AddCors(options =>
{
    options.AddPolicy("AllowAngularApp",
        builder =>
        {
            builder.WithOrigins(
                "http://localhost:4200", 
                "http://localhost:4201", 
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

// MQTT Arka Plan Servisi (Hosted Service)
// builder.Services.AddHostedService<MqttWorkerService>();

// Arayüzü somut sınıfa bağla (Dependency Injection)
builder.Services.AddScoped<IApplicationDbContext>(provider => provider.GetRequiredService<ApplicationDbContext>());

// Payload işlemcilerini kaydet (OCP için)
builder.Services.AddScoped<ISensorPayloadProcessor, TemperatureProcessor>();
builder.Services.AddScoped<ISensorPayloadProcessor, HumidityProcessor>();

// MediatR servisini kaydet (Application katmanındaki tüm Handler'ları bulur)
builder.Services.AddMediatR(cfg => cfg.RegisterServicesFromAssembly(typeof(IoTendra.Application.Features.Readings.Commands.CreateReadingCommand).Assembly));
builder.Services.AddScoped<RuleEngineService>();
builder.Services.AddScoped<IoTendra.Application.Services.IDeviceHealthRuleService, IoTendra.Application.Services.DeviceHealthRuleService>();

// FluentValidation
builder.Services.AddValidatorsFromAssemblyContaining<IoTendra.Application.Features.Auth.Validators.RegisterRequestValidator>();


// --- 2. JWT Authentication ---
builder.Services.AddScoped<SecurityService>();
builder.Services.AddScoped<JwtService>();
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
        
        // await context.Database.MigrateAsync();
        await context.Database.EnsureCreatedAsync();
        
        // Enable WAL mode for better concurrency
        var connection = context.Database.GetDbConnection();
        await connection.OpenAsync();
        using (var command = connection.CreateCommand())
        {
            command.CommandText = "PRAGMA journal_mode=WAL;";
            await command.ExecuteNonQueryAsync();
        }
        
        // Seed health check rules
        await context.InitializeHealthCheckRulesAsync();

        // Seed Default Admin
        await DatabaseSeeder.SeedAdminUserAsync(context);
    }
    catch (Exception ex)
    {
        var logger = services.GetRequiredService<ILogger<Program>>();
        logger.LogError(ex, "Veritabanı başlatılırken hata oluştu.");
    }
}

// --- 4. HTTP İstek Hattı (Pipeline) ---
app.UseMiddleware<IoTendra.Api.Middleware.GlobalExceptionMiddleware>();

if (app.Environment.IsDevelopment())
{
    app.UseSwagger();
    app.UseSwaggerUI();
}

// app.UseHttpsRedirection();
app.UseCors("AllowAngularApp"); // CORS politikası ekle
app.UseStaticFiles();


app.Use(async (context, next) =>
{
    // Eski header varsa temizliyoruz, çakışma olmasın diye
    context.Response.Headers.Remove("Content-Security-Policy");

    // Tarayıcıya: "Lütfen her şeye izin ver, development yapıyoruz" diyoruz.
    context.Response.Headers.Append("Content-Security-Policy",
        "default-src 'self' 'unsafe-inline' 'unsafe-eval' data: https: http: wss: ws:;" + 
        "connect-src 'self' http://localhost:5084 ws://localhost:5084 http://localhost:4201 ws://localhost:4201;"); // SignalR portlarını ekledik
        
    await next();
});



app.UseAuthentication();
app.UseAuthorization();

app.MapControllers();
app.MapHub<IotHub>("/hubs/iot"); // Frontend bu adrese bağlanacak
app.MapHealthChecks("/health");




app.Run();
