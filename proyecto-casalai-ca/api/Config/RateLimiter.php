<?php
/**
 * Rate limiter basado en archivos para hosting compartido.
 *
 * No requiere Redis, Memcached ni procesos persistentes: usa el sistema
 * de archivos con ventanas fijas por clave (IP + bucket de endpoint).
 *
 * Configuración vía variables de entorno (apiEnvironmentValue / getenv):
 * - RATE_LIMIT_ENABLED            '0'/'1' (por defecto '1')
 * - RATE_LIMIT_DIR                Directorio de contadores (por defecto Config/.ratelimit)
 * - RATE_LIMIT_GLOBAL_MAX         Peticiones por ventana global por IP (def. 300)
 * - RATE_LIMIT_GLOBAL_WINDOW      Ventana global en segundos (def. 60)
 * - RATE_LIMIT_AUTH_MAX           Peticiones por ventana para auth (def. 15)
 * - RATE_LIMIT_AUTH_WINDOW        Ventana auth en segundos (def. 300)
 * - RATE_LIMIT_HEAVY_MAX          Peticiones por ventana para endpoints pesados (def. 60)
 * - RATE_LIMIT_HEAVY_WINDOW       Ventana heavy en segundos (def. 60)
 */

class RateLimiter
{
    private const BUCKET_GLOBAL = 'global';
    private const BUCKET_AUTH = 'auth';
    private const BUCKET_HEAVY = 'heavy';

    /** Endpoints sensibles a fuerza bruta (login, registro, recuperación). */
    private const AUTH_ENDPOINTS = [
        'login.php',
        'registro.php',
        'registrarcliente.php',
        'recuperar.php',
        'verifypin.php',
        'extend_token.php',
        'invalidate_token.php',
        'destroy_jwt_token.php',
    ];

    /** Endpoints que devuelven catálogos o historiales de alto volumen. */
    private const HEAVY_ENDPOINTS = [
        'productos.php',
        'cuentas.php',
        'carrito.php',
        'pagos.php',
        'perfil.php',
        'facturas.php',
    ];

    private string $storageDir;
    private bool $enabled;
    private array $limits;

    public function __construct()
    {
        $this->enabled = self::envFlag('RATE_LIMIT_ENABLED', true);
        $this->storageDir = $this->resolveStorageDir();
        $this->limits = [
            self::BUCKET_GLOBAL => [
                'max' => self::envInt('RATE_LIMIT_GLOBAL_MAX', 300),
                'window' => self::envInt('RATE_LIMIT_GLOBAL_WINDOW', 60),
            ],
            self::BUCKET_AUTH => [
                'max' => self::envInt('RATE_LIMIT_AUTH_MAX', 15),
                'window' => self::envInt('RATE_LIMIT_AUTH_WINDOW', 300),
            ],
            self::BUCKET_HEAVY => [
                'max' => self::envInt('RATE_LIMIT_HEAVY_MAX', 60),
                'window' => self::envInt('RATE_LIMIT_HEAVY_WINDOW', 60),
            ],
        ];
    }

    /**
     * Aplica el rate limiting a la petición actual.
     * Termina la ejecución con HTTP 429 si se supera el límite.
     */
    public function enforce(): void
    {
        if (!$this->enabled) {
            return;
        }

        // No limitar preflight CORS ni health checks triviales.
        $method = $_SERVER['REQUEST_METHOD'] ?? 'GET';
        if ($method === 'OPTIONS') {
            return;
        }

        $clientKey = $this->clientKey();
        $buckets = $this->bucketsForCurrentRequest();

        foreach ($buckets as $bucket) {
            $this->checkBucket($bucket, $clientKey);
        }
    }

    private function bucketsForCurrentRequest(): array
    {
        $script = strtolower(basename((string) ($_SERVER['SCRIPT_NAME'] ?? '')));

        $buckets = [self::BUCKET_GLOBAL];

        if (in_array($script, self::AUTH_ENDPOINTS, true)) {
            $buckets[] = self::BUCKET_AUTH;
        }

        if (in_array($script, self::HEAVY_ENDPOINTS, true)) {
            $buckets[] = self::BUCKET_HEAVY;
        }

        return $buckets;
    }

    private function checkBucket(string $bucket, string $clientKey): void
    {
        $limit = $this->limits[$bucket];
        $max = max(1, (int) $limit['max']);
        $window = max(1, (int) $limit['window']);

        $now = time();
        $windowStart = $now - ($now % $window);
        $file = $this->storageDir . '/' . hash('sha256', $bucket . '|' . $clientKey . '|' . $windowStart) . '.json';

        $count = $this->readCount($file);
        $count++;

        $this->writeCount($file, $count);

        // Cabeceras informativas (compatibles con clientes que las ignoren).
        $resetAt = $windowStart + $window;
        header('X-RateLimit-Limit: ' . $max);
        header('X-RateLimit-Remaining: ' . max(0, $max - $count));
        header('X-RateLimit-Reset: ' . $resetAt);

        if ($count > $max) {
            $retryAfter = max(1, $resetAt - $now);
            header('Retry-After: ' . $retryAfter);
            http_response_code(429);
            header('Content-Type: application/json; charset=UTF-8');
            echo json_encode([
                'status' => 'error',
                'message' => 'Demasiadas solicitudes. Intenta nuevamente en unos segundos.',
                'retry_after' => $retryAfter,
            ], JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES);
            exit;
        }
    }

    private function readCount(string $file): int
    {
        if (!is_file($file)) {
            return 0;
        }

        $contents = @file_get_contents($file);
        if ($contents === false) {
            return 0;
        }

        $data = json_decode($contents, true);
        return is_array($data) && isset($data['count']) ? (int) $data['count'] : 0;
    }

    private function writeCount(string $file, int $count): void
    {
        $payload = json_encode(['count' => $count, 'ts' => time()]);
        @file_put_contents($file, $payload, LOCK_EX);
    }

    /**
     * Identificador del cliente. Usa REMOTE_ADDR real; NO se confía en
     * X-Forwarded-For porque es falsificable por el cliente.
     */
    private function clientKey(): string
    {
        $ip = $_SERVER['REMOTE_ADDR'] ?? 'unknown';
        return (string) $ip;
    }

    private function resolveStorageDir(): string
    {
        $configured = self::envString('RATE_LIMIT_DIR');
        $candidates = [];

        if ($configured !== '') {
            $candidates[] = $configured;
        }

        $candidates[] = __DIR__ . '/.ratelimit';

        $tempBase = sys_get_temp_dir();
        if (is_string($tempBase) && $tempBase !== '') {
            $candidates[] = $tempBase . '/casalai_ratelimit';
        }

        foreach ($candidates as $dir) {
            if (!is_dir($dir) && !@mkdir($dir, 0750, true)) {
                continue;
            }
            if (is_writable($dir)) {
                $this->purgeExpired($dir);
                return $dir;
            }
        }

        // Último recurso: /tmp directo.
        return sys_get_temp_dir() ?: '/tmp';
    }

    /** Limpieza probabilística de archivos de ventanas expiradas. */
    private function purgeExpired(string $dir): void
    {
        if (random_int(1, 100) > 2) {
            return;
        }

        $now = time();
        $maxAge = max(
            $this->limits[self::BUCKET_GLOBAL]['window'],
            $this->limits[self::BUCKET_AUTH]['window'],
            $this->limits[self::BUCKET_HEAVY]['window']
        ) * 2;

        foreach ((array) @glob($dir . '/*.json') as $file) {
            $mtime = @filemtime($file);
            if ($mtime !== false && ($now - $mtime) > $maxAge) {
                @unlink($file);
            }
        }
    }

    private static function envFlag(string $name, bool $default): bool
    {
        $value = self::envString($name);
        if ($value === '') {
            return $default;
        }
        return in_array(strtolower($value), ['1', 'true', 'yes', 'on'], true);
    }

    private static function envInt(string $name, int $default): int
    {
        $value = self::envString($name);
        if ($value === '' || !is_numeric($value)) {
            return $default;
        }
        return (int) $value;
    }

    private static function envString(string $name): string
    {
        if (function_exists('apiEnvironmentValue')) {
            return trim((string) apiEnvironmentValue($name));
        }

        $value = getenv($name);
        if ($value !== false) {
            return trim((string) $value);
        }

        return '';
    }
}
