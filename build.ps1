$ErrorActionPreference = 'Stop'
Set-Location -LiteralPath $PSScriptRoot
python -m unittest discover -s tests -v
if ($LASTEXITCODE) {throw 'Tests failed'}
python -m PyInstaller --noconfirm --clean --windowed --onefile --name JobHarbor --icon ui/harbor.ico --add-data "ui;ui" app.py
if ($LASTEXITCODE) {throw 'Build failed'}
Compress-Archive -LiteralPath 'dist/JobHarbor.exe','extension','docs','LICENSE','NOTICE.md','README.md' -DestinationPath 'dist/JobHarbor-Windows-x64.zip' -Force
Get-FileHash 'dist/JobHarbor-Windows-x64.zip'
