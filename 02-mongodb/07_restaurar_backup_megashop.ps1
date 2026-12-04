# ============================================================================
# MEGAPSHOP - SCRIPT DE RESTAURACIÓN SEGURA DE BACKUP (POWERSHELL)
# Bases de Datos no Relacionales | Zegel (Ciclo 2026-II)
# ============================================================================
# Restaura el backup más reciente o un archivo específico con el flag --drop
# Compatible con PowerShell 5.1 y 7+
# ============================================================================

param(
    [string]$ArchivoBackup = ""
)

$ErrorActionPreference = "Stop"

$ContainerName = "mongo-megashop"
$MongoUser = "admin"
$MongoPass = "zegel2026"

$ScriptDir = Split-Path -Parent $MyInvocation.MyCommand.Path
$BackupDir = Join-Path $ScriptDir "backups"

if (-not $ArchivoBackup) {
    # Tomar el backup más reciente
    $Ultimo = Get-ChildItem -Path $BackupDir -Filter "backup_*.gz" | Sort-Object LastWriteTime -Descending | Select-Object -First 1
    if (-not $Ultimo) {
        Write-Error "No se encontraron archivos de respaldo en $BackupDir"
        exit 1
    }
    $ArchivoBackup = $Ultimo.FullName
}

if (-not (Test-Path $ArchivoBackup)) {
    Write-Error "No existe el archivo de backup: $ArchivoBackup"
    exit 1
}
$ArchivoBackup = (Resolve-Path $ArchivoBackup).Path

Write-Host "============================================================================" -ForegroundColor Cyan
Write-Host "🔄 INICIANDO RESTAURACIÓN DESDE: $(Split-Path -Leaf $ArchivoBackup)" -ForegroundColor Cyan
Write-Host "============================================================================" -ForegroundColor Cyan

# Copiar el .gz al contenedor y restaurar desde el archivo (no por stdin).
# Pasar binarios por la tubería de PowerShell los corrompe (gzip: invalid header).
$RemoteArchive = "/tmp/restore_$([guid]::NewGuid().ToString('N')).gz"

try {
    docker cp $ArchivoBackup "${ContainerName}:$RemoteArchive"
    if ($LASTEXITCODE -ne 0) { throw "docker cp falló con código $LASTEXITCODE" }

    docker exec $ContainerName mongorestore `
      --username $MongoUser `
      --password $MongoPass `
      --authenticationDatabase admin `
      --gzip `
      --archive=$RemoteArchive `
      --drop
    if ($LASTEXITCODE -ne 0) { throw "mongorestore falló con código $LASTEXITCODE" }

    Write-Host "✅ Restauración completada con éxito." -ForegroundColor Green
}
finally {
    docker exec $ContainerName rm -f $RemoteArchive 2>$null | Out-Null
}
