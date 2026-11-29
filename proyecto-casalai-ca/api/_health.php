<?php
/**
 * Health check temporal para diagnóstico post-deploy.
 * NO incluye config.php a propósito: aísla si el 500 viene de PHP o de .htaccess.
 * BORRAR después de verificar.
 */
header('Content-Type: application/json; charset=UTF-8');

$checks = [
    'php_version' => PHP_VERSION,
    'php_sapi' => PHP_SAPI,
    'os' => PHP_OS,
    'cwd' => getcwd(),
    'docroot_guess' => $_SERVER['DOCUMENT_ROOT'] ?? null,
];

// Probar si config.php carga sin morir
$testConfig = __DIR__ . '/config.php';
$checks['config_php_exists'] = is_file($testConfig);
$checks['ratelimit_dir_writable'] = is_writable(__DIR__ . '/Config') || is_writable(sys_get_temp_dir());

echo json_encode($checks, JSON_PRETTY_PRINT | JSON_UNESCAPED_SLASHES);
