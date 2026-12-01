<?php
/**
 * Endpoint público para consultar la tasa del dólar registrada en dolar_cache.
 * GET /api/tasa.php
 *
 * Respuesta:
 * { "status": "success", "data": { "tasa": 928.55, "fecha": "2026-11-29 ..." } }
 */

require_once __DIR__ . '/config.php';

use Usuario\ProyectoCasalaiCa\Config\BD;

header('Content-Type: application/json; charset=UTF-8');

if (($_SERVER['REQUEST_METHOD'] ?? 'GET') !== 'GET') {
    errorResponse('Método no permitido.', 405);
}

try {
    $database = new BD('P');
    $pdo = $database->getConexion();

    $stmt = $pdo->query("SELECT precio, fecha FROM dolar_cache ORDER BY fecha DESC LIMIT 1");
    $row = $stmt->fetch(PDO::FETCH_ASSOC);
    $database->cerrar();

    if (!$row) {
        jsonResponse(['status' => 'success', 'data' => ['tasa' => null, 'fecha' => null]]);
    }

    jsonResponse([
        'status' => 'success',
        'data' => [
            'tasa' => floatval($row['precio']),
            'fecha' => $row['fecha'],
        ],
    ]);
} catch (Throwable $e) {
    error_log('[tasa.php] ' . $e->getMessage());
    errorResponse('No se pudo consultar la tasa.', 500);
}
