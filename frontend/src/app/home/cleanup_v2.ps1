$path = 'c:\Users\melke\Desktop\IoTendra-SonRevize\frontend\src\app\home\home.component.ts';
$c = Get-Content $path -Raw;

# 1. Fix CSS properties with space after hyphen (e.g., box- shadow -> box-shadow)
$c = $c -replace '([a-zA-Z])-\s+([a-zA-Z])', '$1-$2'

# 2. Fix CSS properties with space before hyphen (e.g., border - radius -> border-radius)
$c = $c -replace '([a-zA-Z])\s+-\s+([a-zA-Z])', '$1-$2'
$c = $c -replace '([a-zA-Z])\s+-([a-zA-Z])', '$1-$2'

# 3. Fix percentage units (e.g., 50 % -> 50%)
$c = $c -replace '(\d+)\s+%', '$1%'

# 4. Fix joined HTML tag and attribute (e.g., <circle[ -> <circle [)
$c = $c -replace '<([a-zA-Z0-9]+)\[', '<$1 ['

# 5. Fix joined attributes (e.g., " [ -> " [) -- wait, regex above "\[" -> " ["
$c = $c -replace '"\[', '" ['
$c = $c -replace "'\[", "' ["

# 6. Fix class names with spaces (e.g., .theme -switch -> .theme-switch)
$c = $c -replace '(\.[a-zA-Z0-9]+)\s+(-[a-zA-Z0-9]+)', '$1$2'

# 7. Fix :host spacing anomalies if any
$c = $c -replace ':host\s+{', ':host {'

# 8. Fix specific observed mangled tags
$c = $c -replace '<circle\[', '<circle ['
$c = $c -replace '<div\[', '<div ['
$c = $c -replace '<span\[', '<span ['

# 9. Fix double spaces in tags potentially caused by previous fixes
$c = $c -replace '<  ', '< '

Set-Content $path $c -NoNewline;
Write-Host "Cleanup V2 Complete"
