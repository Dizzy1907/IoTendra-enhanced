$path = 'c:\Users\melke\Desktop\IoTendra-SonRevize\frontend\src\app\home\home.component.ts';
$c = Get-Content $path -Raw;

# 1. Fix pseudo-classes with spaces (e.g., : hover -> :hover, : first-child -> :first-child)
$c = $c -replace ': ([a-z])', ':$1'

# 2. Fix negative values with spaces (e.g., 4px - 1px -> 4px -1px)
# Be careful not to break subtraction (a - b). 
# CSS values often look like "0 2px 4px - 1px". The "-" is unary here if part of value list? 
# No, "4px - 1px" is calc. "0 2px 4px -1px" is shadow spread.
# Pattern: " 4px - 1px " -> space dash space digit
# If it's shadow: "0 2px 4px -1px".
# Let's target specific common knowns or just general " - (\d)px" -> " -$1px"
$c = $c -replace ' - (\d+px)', ' -$1'

# 3. Fix "100 %" again just in case
$c = $c -replace '(\d+)\s+%', '$1%'

# 4. Fix "border - radius" leftovers
$c = $c -replace 'border\s+-\s+radius', 'border-radius'

Set-Content $path $c -NoNewline;
Write-Host "Cleanup V3 Complete"
