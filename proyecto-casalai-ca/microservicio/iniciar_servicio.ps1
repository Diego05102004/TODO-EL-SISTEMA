# Script para iniciar el microservicio unificado de Casa Lai, C.A.
# Autor: Devin AI
# Fecha: 2026-10-25

# main.py lee el .env privado del proyecto; también puedes definir los tokens en esta sesión.

# Ir al directorio del microservicio
cd $PSScriptRoot

# No terminar procesos ajenos si el puerto ya está ocupado.
$listeners = Get-NetTCPConnection -LocalPort 8000 -State Listen -ErrorAction SilentlyContinue
if ($listeners) {
    $listenerIds = $listeners | Select-Object -ExpandProperty OwningProcess -Unique
    throw "Port 8000 is occupied by process ID(s): $($listenerIds -join ', '). Stop the intended process manually, then retry."
}

# Iniciar el servidor
Write-Host "🚀 Iniciando microservicio en http://127.0.0.1:8000" -ForegroundColor Green
Write-Host "Presione Ctrl+C para detener el servidor" -ForegroundColor Yellow
Write-Host ""

python -m uvicorn main:app --host 127.0.0.1 --port 8000
