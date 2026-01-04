# Config
$baseUrl = "http://localhost:5084/api"
$adminUser = "admin"
$adminPass = "123456"

# 1. Login as Admin
$loginUrl = "$baseUrl/auth/login"
$loginBody = @{
    username = $adminUser
    password = $adminPass
    tenantId = "System Owner" # Optional, purely for logic if needed, usually Admin is uniquely named. 
                              # Actually AuthController Login takes Username/Password.
                              # Wait, does Login require TenantId? 
                              # My recent change to AuthController might require resolving tenant from username if strict.
                              # Let's try standard login.
} | ConvertTo-Json

try {
    Write-Host "Logging in as Admin..."
    $loginResponse = Invoke-RestMethod -Uri $loginUrl -Method Post -Body $loginBody -ContentType "application/json"
    $token = $loginResponse.token
    Write-Host "Login Successful! Token acquired."
}
catch {
    Write-Error "Login failed. Ensure backend is running."
    Write-Error $_
    exit
}

# 2. Register Device
$registerUrl = "$baseUrl/device"
$deviceBody = @{
    name = "Living Room Sensor"
    serialNumber = "DEV-001"
    type = 0 # Sensor
    mqttTopic = "home/livingroom/temp"
} | ConvertTo-Json

$headers = @{
    Authorization = "Bearer $token"
}

try {
    Write-Host "Registering Device 'DEV-001'..."
    $response = Invoke-RestMethod -Uri $registerUrl -Method Post -Headers $headers -Body $deviceBody -ContentType "application/json"
    Write-Host "Device Registered Successfully!"
    Write-Host "Response: $($response | ConvertTo-Json -Depth 2)"
}
catch {
    Write-Error "Device Registration failed."
    Write-Error $_
}
