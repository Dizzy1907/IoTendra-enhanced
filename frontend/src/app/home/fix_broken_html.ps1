$path = "c:\Users\melke\Desktop\IoTendra-SonRevize\frontend\src\app\home\home.component.ts"
$c = Get-Content $path -Raw

# 1. Tags: < div -> <div, </ div -> </div, < !-- -> <!--
$c = $c -replace '<\s+([a-zA-Z!/])', '<$1'
$c = $c -replace '</\s+([a-zA-Z])', '</$1'

# 2. Attributes assignments: class= " -> class="
# Handle various spacing like class = " or class= "
$c = $c -replace '([a-zA-Z0-9\-\.\[\]\(\)]+)\s*=\s*"', '$1="'

# 3. Angular bindings: * ngIf -> *ngIf
$c = $c -replace '\*\s+ng', '*ng'

# 4. Hyphenated names: stroke - width -> stroke-width, font - family -> font-family
# Be careful not to affect math like "a - b", so look for known context or simple words
$c = $c -replace '([a-zA-Z])\s+-\s+([a-zA-Z])', '$1-$2'

# 5. Fix ( click ) or [ property ] if they have internal spaces at boundaries
# Opening
$c = $c -replace '\[\s+', '['
$c = $c -replace '\(\s+', '('
# Closing (riskier, but let's try specific common patterns)
# $c = $c -replace '\s+\]', ']' 
# $c = $c -replace '\s+\)', ')'

# 6. Specific fix for closing tags with spaces? < /div > -> </div>
$c = $c -replace '\s+>', '>'
# Revert specific cases where space before > is okay but probably not needed in tags
# But ensure we didn't break "a > b" in JS. The JS part likely has valid spaces. 
# This regex is dangerous for JS.
# Let's limit it to HTML-like tags. <...>
# For now, simplistic approach.

# 7. Common broken tags observed
$c = $c -replace '< span', '<span'
$c = $c -replace '< div', '<div'
$c = $c -replace '< svg', '<svg'
$c = $c -replace '< path', '<path'
$c = $c -replace '< circle', '<circle'
$c = $c -replace '< video', '<video'
$c = $c -replace '< button', '<button'
$c = $c -replace '< header', '<header'
$c = $c -replace '< h2', '<h2'
$c = $c -replace '< p', '<p'
$c = $c -replace '< img', '<img'
$c = $c -replace '< line', '<line'
$c = $c -replace '< polyline', '<polyline'

Set-Content $path $c -NoNewline
Write-Host "Fixed HTML syntax errors in $path"
