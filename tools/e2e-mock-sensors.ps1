# End-to-end check with pretend boards. Needs: API running (default http://localhost:5083), the Docker broker
# "mqtt_broker", mosquitto/config/board-password.txt and src/IoTendra.Api/appsettings.Development.local.json.
# It makes a test room and test devices, sends every sensor kind (QoS 0, 1 and 2), alarms, rubbish and a command
# round trip like a real Arduino, checks the broker rules, then deletes everything it made.
param(
  [string]$Api = 'http://localhost:5083/api',
  [string]$AdminUser = 'admin',
  [string]$AdminPassword = $(if ($env:IOTENDRA_ADMIN_PASSWORD) { $env:IOTENDRA_ADMIN_PASSWORD } else { '123456' })
)
$ErrorActionPreference = 'Stop'
$root = Split-Path $PSScriptRoot
$board = (Get-Content "$root/mosquitto/config/board-password.txt" -Raw).Trim()
$adminMqtt = (Get-Content "$root/src/IoTendra.Api/appsettings.Development.local.json" -Raw | ConvertFrom-Json).Mqtt.Password
$fails = 0
function Check($name, $ok) { if ($ok) { Write-Host "PASS  $name" -ForegroundColor Green } else { Write-Host "FAIL  $name" -ForegroundColor Red; $script:fails++ } }
function Mqtt([string[]]$args2) { $ErrorActionPreference = 'Continue'; docker run --rm --network container:mqtt_broker eclipse-mosquitto:2.0 @args2 2>&1 }
# Windows PowerShell 5.1 drops the double quotes of native-command arguments unless they are escaped.
function Send($topic, $json, $qos = 1) { Mqtt @('mosquitto_pub','-h','localhost','-u','board','-P',$board,'-q',"$qos",'-t',$topic,'-m',($json -replace '"','\"')) | Out-Null }

$token = (Invoke-RestMethod "$Api/auth/login" -Method Post -ContentType 'application/json' -Body (@{ username = $AdminUser; password = $AdminPassword } | ConvertTo-Json)).token
$h = @{ Authorization = "Bearer $token" }
function Call($method, $path, $body) {
  $p = @{ Uri = "$Api/$path"; Method = $method; Headers = $h; ContentType = 'application/json' }
  if ($body) { $p.Body = ($body | ConvertTo-Json) }
  Invoke-RestMethod @p
}

$run = Get-Random -Maximum 99999 # new names every run, so an old alarm can never satisfy a check
$room = Call Post 'SubAccount' @{ name = "E2E Room $run" }
$made = @()
function Dev($name, $type, $kind) { $d = Call Post 'devices' @{ name = $name; type = $type; kind = $kind; roomId = $room.id }; $script:made += $d; $d }
$light = Dev 'E2E Light' 1 'Light'
# one sensor device per kind a board can send: name, device kind, JSON key, value, QoS
$sensors = @(
  @('E2E-Temp',  'Temperature', 'temperature',  '23.5', 1), @('E2E-Hum',  'Humidity', 'humidity',   '61',    0),
  @('E2E-Motion','Motion',      'motion',       'true', 2), @('E2E-Lux',  'Light',    'lightAnalog','420',   1),
  @('E2E-Door',  'Readings',    'Door',         'true', 0), @('E2E-Curt', 'Readings', 'Curtain',    '40',    2),
  @('E2E-Co2',   'Readings',    'CO2',          '900',  1), @('E2E-Dist', 'Readings', 'distance',   '120.5', 0))
foreach ($s in $sensors) { Dev $s[0] 0 $s[1] | Out-Null }
$s1 = "E2E-SmokeA$run"; $s2 = "E2E-SmokeB$run"; $lk = "E2E-Leak$run"
foreach ($n in $s1, $s2) { Dev $n 0 'Smoke' | Out-Null }
Dev $lk 0 'Leak' | Out-Null

# A pretend board: waits for one command, then answers with the same CommandId.
function Responder($state) {
  Start-Job -ArgumentList $board, $light.mqttTopic, $state -ScriptBlock {
    param($pw, $topic, $state)
    $d = 'docker','run','--rm','--network','container:mqtt_broker','eclipse-mosquitto:2.0'
    $msg = & $d[0] $d[1..($d.Length-1)] mosquitto_sub -h localhost -u board -P $pw -t 'home/commands/#' -C 1 -W 10
    $id = ($msg | ConvertFrom-Json).CommandId
    & $d[0] $d[1..($d.Length-1)] mosquitto_pub -h localhost -u board -P $pw -q 1 -t "home/status/$topic" -m ((@{ State = $state; CommandId = $id } | ConvertTo-Json -Compress) -replace '"','\"')
  }
}
try {
  # 1. every sensor kind, spread over QoS 0, 1 and 2
  foreach ($s in $sensors) { Send 'home/sensors/data' "{`"DeviceName`":`"$($s[0])`",`"$($s[2])`":$($s[3])}" $s[4] }
  Start-Sleep 3
  $latest = Call Get 'readings/latest' $null
  foreach ($s in $sensors) {
    $v = switch ($s[3]) { 'true' { 1 } 'false' { 0 } default { [double]$s[3] } }
    Check "$($s[1]) '$($s[2])' reading stored (QoS $($s[4]))" ([bool]($latest | Where-Object { $_.deviceName -eq $s[0] -and $_.value -eq $v }))
  }

  # 2. alarms: smoke, water leak, other capitals, and a broken sensor value beside a good one
  Send 'home/sensors/data' "{`"DeviceName`":`"$s1`",`"Smoke`":true}"
  Send 'home/sensors/data' "{`"DeviceName`":`"$lk`",`"waterleak`":true}"
  Send 'home/sensors/data' "{`"DeviceName`":`"$s2`",`"temperature`":null,`"SMOKE`":true}"
  Start-Sleep 3
  $notes = Call Get 'notification' $null
  Check 'smoke raises an alarm' ([bool]($notes | Where-Object { $_.title -eq 'Smoke alarm' -and $_.message -like "*$s1 *" }))
  Check 'water leak raises an alarm' ([bool]($notes | Where-Object { $_.title -eq 'Water leak alarm' -and $_.message -like "*$lk *" }))
  Check 'smoke in other capitals, beside a null temperature, still alarms' ([bool]($notes | Where-Object { $_.title -eq 'Smoke alarm' -and $_.message -like "*$s2 *" }))

  # 3. rubbish must not hurt: bad JSON, no name, unknown device, a sub-topic
  Send 'home/sensors/data' 'not json at all'
  Send 'home/sensors/data' '{"temperature":20}'
  Send 'home/sensors/data' '{"DeviceName":"Nobody","temperature":20}'
  Send 'home/sensors/other/branch' '{"DeviceName":"E2E-Temp","temperature":24.5}'
  Start-Sleep 2
  Check 'API still answers after rubbish' ($null -ne (Call Get 'readings/latest' $null))
  Check 'a sub-topic of home/sensors is read too' ([bool]((Call Get 'readings/latest' $null) | Where-Object { $_.deviceName -eq 'E2E-Temp' -and $_.value -eq 24.5 }))

  # 4. commands: on and off are confirmed by the board; silence is not success
  $j = Responder 'ON';  Start-Sleep 2
  Check 'command "on" is confirmed by the board' ((Call Post "devices/$($light.id)/control" @{ command = 'on' }).success -eq $true)
  Remove-Job $j -Force
  $j = Responder 'OFF'; Start-Sleep 2
  Check 'command "off" is confirmed by the board' ((Call Post "devices/$($light.id)/control" @{ command = 'off' }).success -eq $true)
  Remove-Job $j -Force
  $r = try { Call Post "devices/$($light.id)/control" @{ command = 'on' } } catch { $null }
  Check 'no answer from the board is not reported as success' ($null -eq $r -or $r.success -ne $true)

  # 5. broker rules: wrong or no password is refused; a board cannot write commands or other topics
  Mqtt @('mosquitto_pub','-h','localhost','-u','board','-P','wrong','-t','home/sensors/x','-m','1') | Out-Null
  Check 'wrong password is refused' ($LASTEXITCODE -ne 0)
  Mqtt @('mosquitto_pub','-h','localhost','-t','home/sensors/x','-m','1') | Out-Null
  Check 'no password is refused' ($LASTEXITCODE -ne 0)
  $spy = Start-Job -ArgumentList $adminMqtt -ScriptBlock { param($pw) docker run --rm --network container:mqtt_broker eclipse-mosquitto:2.0 mosquitto_sub -h localhost -u admin -P $pw -t '#' -W 6 -F '%t' 2>$null }
  Start-Sleep 2
  Send 'home/sensors/control' '{"x":1}'; Send 'home/commands/forged' '{"x":1}'; Send 'other/topic' '{"x":1}'; Send 'home/alerts/forged' '{"x":1}'
  $seen = (Receive-Job $spy -Wait -ErrorAction SilentlyContinue) -join ' '; Remove-Job $spy -Force
  Check 'board cannot write home/commands or other topics' ($seen -match 'home/sensors/control' -and $seen -notmatch 'home/commands/forged' -and $seen -notmatch 'other/topic')
}
finally {
  foreach ($d in $made) { try { Call Delete "devices/$($d.id)" $null | Out-Null } catch {} }
  try { Call Delete "SubAccount/$($room.id)" $null | Out-Null } catch {}
}
if ($fails) { Write-Host "$fails check(s) failed" -ForegroundColor Red; exit 1 } else { Write-Host 'All mock-sensor checks passed' -ForegroundColor Green }
