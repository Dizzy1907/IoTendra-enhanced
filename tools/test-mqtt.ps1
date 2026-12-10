# MQTT Connection Test Script
# Run this to verify MQTT broker is working

Write-Host "=== IoTendra MQTT Connection Test ===" -ForegroundColor Cyan
Write-Host ""

# 1. Check if Docker is running
Write-Host "[1/5] Checking Docker..." -ForegroundColor Yellow
$dockerRunning = docker ps 2>$null
if ($LASTEXITCODE -eq 0) {
    Write-Host "✓ Docker is running" -ForegroundColor Green
} else {
    Write-Host "✗ Docker is not running. Start Docker Desktop first!" -ForegroundColor Red
    exit 1
}

# 2. Check if Mosquitto container is running
Write-Host "[2/5] Checking Mosquitto MQTT Broker..." -ForegroundColor Yellow
$mosquitto = docker ps --filter "name=mosquitto" --format "{{.Names}}"
if ($mosquitto) {
    Write-Host "✓ Mosquitto container is running: $mosquitto" -ForegroundColor Green
} else {
    Write-Host "✗ Mosquitto container not found. Run: docker-compose up -d" -ForegroundColor Red
    exit 1
}

# 3. Get local IP address
Write-Host "[3/5] Getting local IP address..." -ForegroundColor Yellow
$ipAddress = (Get-NetIPAddress -AddressFamily IPv4 | Where-Object {$_.IPAddress -like "192.168.*"}).IPAddress
if ($ipAddress) {
    Write-Host "✓ Local IP: $ipAddress" -ForegroundColor Green
    Write-Host "  Update Arduino code with: const char* MQTT_SERVER = `"$ipAddress`";" -ForegroundColor Cyan
} else {
    Write-Host "⚠ Could not find local IP address" -ForegroundColor Yellow
}

# 4. Check if port 1883 is listening
Write-Host "[4/5] Checking MQTT port 1883..." -ForegroundColor Yellow
$port = netstat -an | Select-String ":1883"
if ($port) {
    Write-Host "✓ Port 1883 is listening" -ForegroundColor Green
} else {
    Write-Host "✗ Port 1883 is not listening" -ForegroundColor Red
}

# 5. Test MQTT publish (requires mosquitto_pub)
Write-Host "[5/5] Testing MQTT publish..." -ForegroundColor Yellow
$mosquittoPub = Get-Command mosquitto_pub -ErrorAction SilentlyContinue
if ($mosquittoPub) {
    Write-Host "✓ mosquitto_pub found" -ForegroundColor Green
    Write-Host ""
    Write-Host "Testing LED control..." -ForegroundColor Cyan
    
    # Test ON command
    $payload = '{"Command":"ON","Value":null,"Timestamp":"' + (Get-Date -Format "o") + '"}'
    mosquitto_pub -h localhost -p 1883 -u admin -P $env:MQTT_ADMIN_PASSWORD -t "home/commands/parent_bedroom/light/3" -m $payload
    
    if ($LASTEXITCODE -eq 0) {
        Write-Host "✓ Sent ON command to LED" -ForegroundColor Green
        Start-Sleep -Seconds 2
        
        # Test OFF command
        $payload = '{"Command":"OFF","Value":null,"Timestamp":"' + (Get-Date -Format "o") + '"}'
        mosquitto_pub -h localhost -p 1883 -u admin -P $env:MQTT_ADMIN_PASSWORD -t "home/commands/parent_bedroom/light/3" -m $payload
        Write-Host "✓ Sent OFF command to LED" -ForegroundColor Green
    } else {
        Write-Host "✗ Failed to publish MQTT message" -ForegroundColor Red
    }
} else {
    Write-Host "⚠ mosquitto_pub not found. Install with: choco install mosquitto" -ForegroundColor Yellow
}

Write-Host ""
Write-Host "=== Test Complete ===" -ForegroundColor Cyan
Write-Host ""
Write-Host "Next steps:" -ForegroundColor Yellow
Write-Host "1. Upload Arduino code to ESP32"
Write-Host "2. Open Serial Monitor (115200 baud)"
Write-Host "3. Verify Arduino connects to WiFi and MQTT"
Write-Host "4. Test LED control from UI"
Write-Host ""
Write-Host "For detailed debugging, see: TEST_MQTT.md" -ForegroundColor Cyan
