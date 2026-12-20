[CmdletBinding()]
param(
    [int]$ShutdownTimeoutSeconds = 15
)

Set-StrictMode -Version Latest
$ErrorActionPreference = 'Stop'

$projectRoot = [System.IO.Path]::GetFullPath($PSScriptRoot)
$jarPath = Join-Path $projectRoot 'target\quarkus-app\quarkus-run.jar'
$pidFile = Join-Path $projectRoot 'target\application.pid'

if ($ShutdownTimeoutSeconds -lt 1) {
    throw 'ShutdownTimeoutSeconds precisa ser maior que zero.'
}
if (-not (Test-Path -LiteralPath $pidFile -PathType Leaf)) {
    Write-Output 'A aplicação não possui PID registrado; nada a parar.'
    exit 0
}

$pidText = (Get-Content -LiteralPath $pidFile -Raw).Trim()
$processId = 0
if (-not [int]::TryParse($pidText, [ref]$processId) -or $processId -le 0) {
    throw "Arquivo de PID inválido: $pidFile. Verifique-o antes de removê-lo manualmente."
}

$process = Get-Process -Id $processId -ErrorAction SilentlyContinue
if ($null -eq $process) {
    Remove-Item -LiteralPath $pidFile -Force
    Write-Output 'O processo já havia sido encerrado; arquivo PID removido.'
    exit 0
}

$processInfo = Get-CimInstance Win32_Process -Filter "ProcessId = $processId" -ErrorAction SilentlyContinue
if ($null -eq $processInfo -or [string]::IsNullOrWhiteSpace($processInfo.CommandLine)) {
    throw "Não foi possível confirmar a linha de comando do PID $processId. Por segurança, nada foi encerrado."
}
if ($processInfo.CommandLine.IndexOf($jarPath, [StringComparison]::OrdinalIgnoreCase) -lt 0) {
    throw "O PID $processId não corresponde a esta aplicação. Por segurança, nada foi encerrado; confira $pidFile."
}

Write-Output "Encerrando a aplicação (PID $processId)..."
Stop-Process -Id $processId -ErrorAction Stop
try {
    Wait-Process -Id $processId -Timeout $ShutdownTimeoutSeconds -ErrorAction Stop
}
catch {
    $remainingProcess = Get-Process -Id $processId -ErrorAction SilentlyContinue
    if ($null -ne $remainingProcess) {
        Write-Warning "O processo não encerrou em ${ShutdownTimeoutSeconds}s; forçando o encerramento."
        Stop-Process -Id $processId -Force -ErrorAction Stop
        Wait-Process -Id $processId -Timeout 5 -ErrorAction SilentlyContinue
    }
}

Remove-Item -LiteralPath $pidFile -Force -ErrorAction SilentlyContinue
Write-Output 'Aplicação encerrada.'
