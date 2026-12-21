# Builds the React app and publishes it to GitHub Pages (gh-pages branch).
# Client link: https://shehabramadan701-wq.github.io/mercado-new-erp/
$ErrorActionPreference = 'Continue' # git writes warnings to stderr; failures are checked by exit code
$env:Path = [Environment]::GetEnvironmentVariable('Path', 'Machine') + ';' + [Environment]::GetEnvironmentVariable('Path', 'User')
$root = $PSScriptRoot
$remote = git -C $root remote get-url origin
$name = git -C $root config user.name
$email = git -C $root config user.email

Push-Location (Join-Path $root 'react')
npm run build
if ($LASTEXITCODE) { throw 'Build failed' }
Pop-Location

$dist = Join-Path $root 'react\dist'
New-Item -ItemType File -Force (Join-Path $dist '.nojekyll') | Out-Null
Push-Location $dist
if (Test-Path .git) { Remove-Item -Recurse -Force .git }
git init -q -b gh-pages
git config core.autocrlf false
git add -A 2>$null
git -c user.name="$name" -c user.email="$email" commit -q -m "Publish $(Get-Date -Format 'yyyy-MM-dd HH:mm')"
# النت ممكن يقطع مع الصور: نحاول 3 مرات
foreach ($try in 1..3) {
  git -c http.postBuffer=524288000 -c http.version=HTTP/1.1 push -q -f $remote gh-pages
  if (-not $LASTEXITCODE) { break }
}
if ($LASTEXITCODE) { throw 'Push failed' }
Remove-Item -Recurse -Force .git
Pop-Location
Write-Host 'Published: https://shehabramadan701-wq.github.io/mercado-new-erp/'
