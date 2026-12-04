# Configuración del Microservicio de Casa Lai, C.A.

## 📋 Resumen

Este documento explica cómo iniciar y configurar el microservicio unificado que incluye:
- **Servicio de Recepción y Auditoría** (OCR + Verificación de facturas)
- **Servicio de Analítica Predictiva** (Predicción de demanda + Combos)

---

## 🚀 Iniciar el Microservicio

### Opción 1: Usar el script PowerShell (Recomendado)

```powershell
cd C:\xampp\htdocs\TODO-EL-SISTEMA\proyecto-casalai-ca\microservicio
.\iniciar_servicio.ps1
```

### Opción 2: Usar el script Batch

```cmd
cd C:\xampp\htdocs\TODO-EL-SISTEMA\proyecto-casalai-ca\microservicio
iniciar_servicio.bat
```

### Opción 3: Manualmente

```powershell
cd C:\xampp\htdocs\TODO-EL-SISTEMA\proyecto-casalai-ca\microservicio
python -m uvicorn main:app --host 127.0.0.1 --port 8000
```

---

## Configuración privada para PHP y FastAPI

En localhost, copia `.env.example` como `.env` en la raíz del proyecto y completa
los valores privados de `AUDITOR_RECEPCION_TOKEN` y
`ANALITICA_PREDICTIVA_TOKEN` (32–256 caracteres cada uno). Las URLs locales de
ambos proxies deben ser `http://127.0.0.1:8000`. El cargador PHP y `main.py`
leen el `.env` local; no lo subas al repositorio.

Para atender solicitudes del PHP alojado desde la laptop, mantén FastAPI unido
a `127.0.0.1:8000` y usa un túnel HTTPS. Configura en el entorno privado de PHP
de Alwaysdata ambas URLs con la base HTTPS del túnel y los mismos tokens que
FastAPI. No uses HTTP público ni compartas los tokens con el navegador. La
conexión solo estará disponible mientras la laptop y el túnel estén activos.

---

## ✅ Verificación

### 1. Verificar que el servidor Python está corriendo

Abre en tu navegador:
- http://127.0.0.1:8000 - Debe mostrar: `{"status":"online",...}`
- http://127.0.0.1:8000/api/v1/analitica - Debe mostrar: `{"status":"online","service":"Analítica Predictiva"}`

### 2. Verificar comunicación autenticada

Usa una operación del sistema que pase por el proxy PHP. No imprimas el token
en una página, log ni respuesta HTTP.

---

## 🛠️ Solución de Problemas

### Error: "No se pudo consultar la analítica"

**Causa:** El token no está configurado en el entorno PHP.

**Solución:** Sigue los pasos de la sección "Configuración del Token de Analítica" - Opción B o C.

### Error: "solo se permite un uso de cada dirección de socket"

**Causa:** El puerto 8000 ya está en uso por otro proceso.

**Solución:** Usa los scripts `iniciar_servicio.ps1` o `iniciar_servicio.bat` que automáticamente matan el proceso anterior.

### Error: "Token de analítica inválido"

**Causa:** El token configurado en PHP no coincide con el del microservicio Python.

**Solución:** Asegúrate de usar el mismo token en ambos lados: `7u6ssg9js6_hn8rkpIgmSjITmodKqa7TVzTEcz_wi3M`

---

## 📡 Endpoints Disponibles

### Servidor Unificado (http://127.0.0.1:8000)

#### Recepción y Auditoría
- `GET /health` - Health check
- `POST /fase1/extraer` - Extraer datos de factura
- `POST /fase1/verificar` - Verificar coherencia
- `POST /fase1/comparar-directo` - Comparación directa
- `GET /fase1/estadisticas` - Estadísticas

#### Analítica Predictiva
- `GET /api/v1/analitica` - Estado del servicio
- `POST /api/v1/analitica/dashboard` - Dashboard de predicciones
- `POST /api/v1/analitica/entrenar` - Entrenar modelos
- `POST /api/v1/analitica/feedback` - Feedback de recomendaciones

---

## 📝 Notas Importantes

1. **El servidor debe estar corriendo siempre** que uses el sistema de analítica o recepción
2. **El token debe ser el mismo** en Python y PHP
3. **No cierres la terminal** donde está corriendo el servidor (o ejecútalo en background)
4. **Port 8000** es el puerto configurado (puedes cambiarlo si es necesario)

---

## 🔄 Flujo de Trabajo Recomendado

1. Iniciar el microservicio (usar script `.ps1` o `.bat`)
2. Verificar que cargue sin errores
3. Probar los endpoints en el navegador
4. Usar el sistema PHP normalmente

---
