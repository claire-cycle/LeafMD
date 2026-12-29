<#
.SYNOPSIS
  Registers LeafMD as the default Windows handler for .md / .markdown files (current user, no admin required).
.EXAMPLE
  powershell -ExecutionPolicy Bypass -File .\scripts\associate-md.ps1
#>
param(
  [string]$ExePath = (Join-Path $PSScriptRoot "..\src-tauri\target\release\leafmd.exe")
)

$resolved = (Resolve-Path $ExePath -ErrorAction Stop).Path
$progId = "LeafMD.MarkdownFile"

New-Item -Path "HKCU:\Software\Classes\$progId" -Force | Out-Null
Set-ItemProperty -Path "HKCU:\Software\Classes\$progId" -Name "(Default)" -Value "Markdown Document (LeafMD)"

New-Item -Path "HKCU:\Software\Classes\$progId\DefaultIcon" -Force | Out-Null
Set-ItemProperty -Path "HKCU:\Software\Classes\$progId\DefaultIcon" -Name "(Default)" -Value "`"$resolved`",0"

New-Item -Path "HKCU:\Software\Classes\$progId\shell\open\command" -Force | Out-Null
Set-ItemProperty -Path "HKCU:\Software\Classes\$progId\shell\open\command" -Name "(Default)" -Value "`"$resolved`" `"%1`""

foreach ($ext in @(".md", ".markdown", ".mdown", ".mkd")) {
  New-Item -Path "HKCU:\Software\Classes\$ext" -Force | Out-Null
  Set-ItemProperty -Path "HKCU:\Software\Classes\$ext" -Name "(Default)" -Value $progId
}

Write-Host "LeafMD registered for .md / .markdown / .mdown / .mkd -> $resolved" -ForegroundColor Green
Write-Host "Tip: If Windows still opens .md with another app, right-click any .md -> Open with -> Choose another app -> LeafMD -> Always." -ForegroundColor Cyan
