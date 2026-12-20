[CmdletBinding()]
param(
    [switch]$Rebuild,
    [int]$StartupTimeoutSeconds = 90,
    [string]$JavaPath
)

Set-StrictMode -Version Latest
$ErrorActionPreference = 'Stop'

$projectRoot = [System.IO.Path]::GetFullPath($PSScriptRoot)
$jarPath = Join-Path $projectRoot 'target\quarkus-app\quarkus-run.jar'
$targetDirectory = Join-Path $projectRoot 'target'
$stdoutLog = Join-Path $targetDirectory 'application.log'
$stderrLog = Join-Path $targetDirectory 'application-error.log'
$buildLog = Join-Path $targetDirectory 'application-build.log'
$pidFile = Join-Path $targetDirectory 'application.pid'
$propertiesPath = Join-Path $projectRoot 'src\main\resources\application.properties'
$pomPath = Join-Path $projectRoot 'pom.xml'

if ($StartupTimeoutSeconds -lt 1) {
    throw 'StartupTimeoutSeconds precisa ser maior que zero.'
}
if (-not (Test-Path -LiteralPath $propertiesPath -PathType Leaf)) {
    throw "Arquivo de configuração não encontrado: $propertiesPath"
}
if (-not (Test-Path -LiteralPath $pomPath -PathType Leaf)) {
    throw "pom.xml não encontrado: $pomPath"
}

# Verifica os placeholders de ambiente ativos no application.properties.
$propertiesText = [System.IO.File]::ReadAllText($propertiesPath)
$requiredVariables = @(
    [regex]::Matches($propertiesText, '(?m)^\s*[^#\r\n].*?\$\{([A-Za-z_][A-Za-z0-9_]*)\}') |
        ForEach-Object { $_.Groups[1].Value } |
        Sort-Object -Unique
)
$missingVariables = @($requiredVariables | Where-Object {
    [string]::IsNullOrWhiteSpace([Environment]::GetEnvironmentVariable($_))
})
if ($missingVariables.Count -gt 0) {
    throw "Configure as variáveis de ambiente obrigatórias antes de iniciar: $($missingVariables -join ', ')"
}

if ([string]::IsNullOrWhiteSpace($JavaPath)) {
    if (-not [string]::IsNullOrWhiteSpace($env:JAVA_HOME)) {
        $candidate = Join-Path $env:JAVA_HOME 'bin\java.exe'
        if (Test-Path -LiteralPath $candidate -PathType Leaf) {
            $JavaPath = $candidate
        }
    }
    if ([string]::IsNullOrWhiteSpace($JavaPath)) {
        $javaCommand = Get-Command 'java.exe' -ErrorAction SilentlyContinue
        if ($null -eq $javaCommand) { $javaCommand = Get-Command 'java' -ErrorAction SilentlyContinue }
        if ($null -eq $javaCommand) { throw 'Java não encontrado. Defina JAVA_HOME ou informe -JavaPath.' }
        $JavaPath = $javaCommand.Source
    }
}
if (-not (Test-Path -LiteralPath $JavaPath -PathType Leaf)) {
    throw "Executável Java não encontrado: $JavaPath"
}

$pomText = [System.IO.File]::ReadAllText($pomPath)
$releaseMatch = [regex]::Match($pomText, '<maven\.compiler\.release>\s*(\d+)\s*</maven\.compiler\.release>')
if (-not $releaseMatch.Success) { throw 'Não foi possível obter maven.compiler.release do pom.xml.' }
$requiredJavaMajor = [int]$releaseMatch.Groups[1].Value
$versionOutput = (& $JavaPath -version 2>&1 | Out-String)
if ($versionOutput -notmatch 'version\s+"(?<major>\d+)') {
    throw "Não foi possível identificar a versão do Java em: $JavaPath"
}
if ([int]$Matches['major'] -lt $requiredJavaMajor) {
    throw "Java $requiredJavaMajor ou superior é necessário (versão detectada: $($Matches['major']))."
}

if (Test-Path -LiteralPath $pidFile -PathType Leaf) {
    $existingPidText = (Get-Content -LiteralPath $pidFile -Raw).Trim()
    $existingPid = 0
    if ([int]::TryParse($existingPidText, [ref]$existingPid)) {
        $existingProcess = Get-Process -Id $existingPid -ErrorAction SilentlyContinue
        if ($null -ne $existingProcess) {
            $processInfo = Get-CimInstance Win32_Process -Filter "ProcessId = $existingPid" -ErrorAction SilentlyContinue
            if ($null -ne $processInfo -and $processInfo.CommandLine -and
                $processInfo.CommandLine.IndexOf($jarPath, [StringComparison]::OrdinalIgnoreCase) -ge 0) {
                Write-Output "A aplicação já está em execução (PID $existingPid)."
                Write-Output "Logs: $stdoutLog"
                exit 0
            }
            throw "O PID registrado ($existingPid) está ocupado por outro processo. O arquivo $pidFile não foi alterado."
        }
    }
    Remove-Item -LiteralPath $pidFile -Force
}

New-Item -ItemType Directory -Path $targetDirectory -Force | Out-Null
if ($Rebuild -or -not (Test-Path -LiteralPath $jarPath -PathType Leaf)) {
    $mavenCommand = Get-Command 'mvn.cmd' -ErrorAction SilentlyContinue
    if ($null -ne $mavenCommand) {
        $buildExecutable = $mavenCommand.Source
    }
    else {
        $buildExecutable = Join-Path $projectRoot 'mvnw.cmd'
        if (-not (Test-Path -LiteralPath $buildExecutable -PathType Leaf)) {
            throw 'Maven não está no PATH e mvnw.cmd não foi encontrado.'
        }
    }

    Write-Output 'Gerando o pacote Quarkus...'
    $buildOutput = & $buildExecutable '-DskipTests' 'package' 2>&1
    $buildExitCode = $LASTEXITCODE
    $buildOutput | Out-File -LiteralPath $buildLog -Encoding utf8
    if ($buildExitCode -ne 0) {
        $tail = Get-Content -LiteralPath $buildLog -Tail 30 -ErrorAction SilentlyContinue
        throw "Build falhou (código $buildExitCode). Consulte $buildLog`n$($tail -join [Environment]::NewLine)"
    }
}
if (-not (Test-Path -LiteralPath $jarPath -PathType Leaf)) {
    throw "Pacote executável não encontrado após o build: $jarPath"
}

$portMatch = [regex]::Match($propertiesText, '(?m)^\s*quarkus\.http\.port\s*=\s*(\d+)\s*(?:#.*)?$')
if (-not $portMatch.Success) { throw 'Não foi possível obter uma porta numérica de quarkus.http.port no application.properties.' }
$port = [int]$portMatch.Groups[1].Value
if ($port -lt 1 -or $port -gt 65535) { throw "Porta HTTP inválida no application.properties: $port" }
$healthUrl = "http://127.0.0.1:$port/health"

if (Test-Path -LiteralPath $stdoutLog) { Remove-Item -LiteralPath $stdoutLog -Force }
if (Test-Path -LiteralPath $stderrLog) { Remove-Item -LiteralPath $stderrLog -Force }
$argumentLine = '-jar "{0}"' -f $jarPath
$process = Start-Process -FilePath $JavaPath -ArgumentList $argumentLine `
    -WorkingDirectory $projectRoot -WindowStyle Hidden -PassThru `
    -RedirectStandardOutput $stdoutLog -RedirectStandardError $stderrLog
Set-Content -LiteralPath $pidFile -Value $process.Id -Encoding ascii

Write-Output "Aplicação iniciada (PID $($process.Id)); aguardando health check em $healthUrl ..."
$deadline = [DateTime]::UtcNow.AddSeconds($StartupTimeoutSeconds)
$healthy = $false
while ([DateTime]::UtcNow -lt $deadline) {
    $process.Refresh()
    if ($process.HasExited) {
        Remove-Item -LiteralPath $pidFile -Force -ErrorAction SilentlyContinue
        throw "A aplicação encerrou durante a inicialização. Consulte $stderrLog e $stdoutLog"
    }

    try {
        $request = [System.Net.HttpWebRequest]::Create($healthUrl)
        $request.Proxy = $null
        $request.Timeout = 1500
        $request.ReadWriteTimeout = 1500
        $response = $request.GetResponse()
        $statusCode = [int]$response.StatusCode
        $response.Close()
        if ($statusCode -ge 200 -and $statusCode -lt 300) {
            $healthy = $true
            break
        }
    }
    catch [System.Net.WebException] {
        if ($null -ne $_.Exception.Response) {
            $statusCode = [int]$_.Exception.Response.StatusCode
            $_.Exception.Response.Close()
            if ($statusCode -ge 200 -and $statusCode -lt 300) {
                $healthy = $true
                break
            }
        }
    }
    Start-Sleep -Seconds 1
}

if (-not $healthy) {
    throw "A aplicação continua em execução, mas não respondeu ao health check em ${StartupTimeoutSeconds}s. PID: $($process.Id). Consulte $stderrLog e $stdoutLog"
}

Write-Output "Aplicação pronta: $healthUrl"
Write-Output "PID: $($process.Id) (registrado em $pidFile)"
Write-Output "Logs: $stdoutLog ; $stderrLog"
