$ErrorActionPreference = "Stop"

try {
    Write-Host "1. Logging in as System Admin..."
    $loginBody = @{
        username = "admin"
        password = "admin123"
    } | ConvertTo-Json

    $loginResponse = Invoke-RestMethod -Uri "http://localhost:5084/api/auth/login" -Method Post -ContentType "application/json" -Body $loginBody
    $jwtToken = $loginResponse.token
    Write-Host "Success! Token received."

    Write-Host "`n2. Creating New Tenant..."
    $headers = @{
        Authorization = "Bearer $jwtToken"
    }
    $createTenantBody = @{
        tenantName = "Gamma Dynamics"
        ownerEmail = "gamma@test.com"
        adminUsername = "gamma_admin"
    } | ConvertTo-Json

    $tenantResponse = Invoke-RestMethod -Uri "http://localhost:5084/api/tenant" -Method Post -ContentType "application/json" -Headers $headers -Body $createTenantBody
    $activationToken = $tenantResponse.activationToken
    Write-Host "Success! Tenant Created."
    Write-Host "Activation Token: $activationToken"

    Write-Host "`n3. Activating New Tenant Admin..."
    $activateBody = @{
        username = "gamma_admin"
        token = $activationToken
        newPassword = "NewPassword123!"
    } | ConvertTo-Json

    $activateResponse = Invoke-RestMethod -Uri "http://localhost:5084/api/auth/activate" -Method Post -ContentType "application/json" -Body $activateBody
    Write-Host "Success! Account Activated."
    Write-Host $activateResponse.message

} catch {
    Write-Host "Error occurred:"
    Write-Host $_.Exception.Message
    if ($_.Exception.Response) {
        $reader = New-Object System.IO.StreamReader($_.Exception.Response.GetResponseStream())
        Write-Host "API Response: $($reader.ReadToEnd())"
    }
}
