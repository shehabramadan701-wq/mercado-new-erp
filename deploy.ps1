# Builds the React app and publishes it to GitHub Pages (gh-pages branch).
# Client link: https://shehabramadan701-wq.github.io/mercado-new-erp/
$ErrorActionPreference = 'Continue' # git writes warnings to stderr; failures are checked by exit code
$env:Path = [Environment]::GetEnvironmentVariable('Path', 'Machine') + ';' + [Environment]::GetEnvironmentVariable('Path', 'User')
$root = $PSScriptRoot

Push-Location (Join-Path $root 'react')
npm run build
if ($LASTEXITCODE) { throw 'Build failed' }
Pop-Location

$dist = Join-Path $root 'react\dist'
New-Item -ItemType File -Force (Join-Path $dist '.nojekyll') | Out-Null
# Commit on top of the last published version, so only changed files are uploaded
git -C $root fetch -q origin gh-pages:refs/remotes/origin/gh-pages
$env:GIT_INDEX_FILE = Join-Path $root '.git\index-pages'
git -C $root -c core.autocrlf=false read-tree --empty
Push-Location $dist
git "--git-dir=$root\.git" -c core.autocrlf=false --work-tree=. add -A -f . 2>$null
Pop-Location
$tree = git -C $root write-tree
Remove-Item $env:GIT_INDEX_FILE
Remove-Item Env:GIT_INDEX_FILE
$commit = git -C $root commit-tree $tree -p origin/gh-pages -m "Publish $(Get-Date -Format 'yyyy-MM-dd HH:mm')"
foreach ($try in 1..3) {
  git -C $root -c http.version=HTTP/1.1 push -q origin "${commit}:refs/heads/gh-pages"
  if (-not $LASTEXITCODE) { break }
}
if ($LASTEXITCODE) { throw 'Push failed' }
Write-Host 'Published: https://shehabramadan701-wq.github.io/mercado-new-erp/'
