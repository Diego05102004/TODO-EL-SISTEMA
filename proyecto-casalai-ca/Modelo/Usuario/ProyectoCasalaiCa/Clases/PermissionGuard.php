<?php

namespace Usuario\ProyectoCasalaiCa\Modelo\Clases;

use RuntimeException;

class PermissionGuard
{
    private const MODULES = [
        'bitacora' => 19,
        'carrito' => 11,
        'categoria' => 'Categorias',
        'cliente' => 9,
        'comprafisica' => 'Compra Fisica',
        'cuenta' => 15,
        'despacho' => 3,
        'finanza' => 16,
        'gestionarfactura' => 13,
        'marca' => 4,
        'modelo' => 5,
        'ordendespacho' => 14,
        'pasarela' => 12,
        'pasareladepago' => 12,
        'permiso' => 17,
        'producto' => 6,
        'proveedor' => 8,
        'recepcion' => 2,
        'reportecliente' => 9,
        'reportefinanzas' => 15,
        'reporteinventario' => 2,
        'reporteproductos' => 6,
        'reporteproveedores' => 8,
        'reporterecepcion' => 2,
        'reporteventas' => 3,
        'reporteusuario' => 1,
        'rol' => 18,
        'usuario' => 1
    ];

    private const REPORT_ROUTE_MODULES = [
        'reportecliente' => 9,
        'reportefinanzas' => 15,
        'reporteinventario' => 2,
        'reporteproductos' => 6,
        'reporteproveedores' => 8,
        'reporterecepcion' => 2,
        'reporteventas' => 3,
        'reporteusuario' => 1
    ];

    private const ROLE_RESTRICTED_ROUTES = [
        'backup',
        'respaldo'
    ];

    public static function authorizeController(string $route): void
    {
        $route = strtolower($route);

        if (\in_array($route, self::ROLE_RESTRICTED_ROUTES, true)) {
            self::authorizeBackupRole();
            return;
        }

        if (!isset(self::MODULES[$route])) {
            return;
        }

        if (session_status() === PHP_SESSION_NONE) {
            session_start();
        }

        if (empty($_SESSION['id_usuario']) || !isset($_SESSION['id_rol'])) {
            self::deny(401, 'Debes iniciar sesión para continuar.');
        }

        $action = self::requestedAction();
        $isPost = strtoupper($_SERVER['REQUEST_METHOD'] ?? 'GET') === 'POST';
        if ($isPost && $action === 'permisos_tiempo_real') {
            // Authenticated users must be able to detect revoked module access.
            return;
        }
        if ($isPost && $route === 'usuario' && $action === 'permisos_sidebar') {
            // The authenticated user must be able to detect revoked module access.
            return;
        }

        $requiredPermission = isset(self::REPORT_ROUTE_MODULES[$route])
            ? 'generar reporte'
            : self::getRequiredPermission(
                $action,
                $isPost,
                $route,
                $_POST
            );

        if ($requiredPermission === null) {
            self::deny(403, 'La acción solicitada no está autorizada.');
        }

        $roleId = (int) $_SESSION['id_rol'];
        if ($roleId === 6) {
            return;
        }

        $module = self::MODULES[$route];
        $permissions = new Permisos();

        try {
            if (\is_int($module)) {
                $permissionMatrix = $permissions->getPermisosPorRolModulo();
                $rolePermissions = \is_array($permissionMatrix)
                    ? ($permissionMatrix[$roleId] ?? [])
                    : [];
                $modulePermissions = \is_array($rolePermissions)
                    ? ($rolePermissions[$module] ?? [])
                    : [];
            } else {
                $modulePermissions = $permissions->getPermisosUsuarioModulo($roleId, $module);
            }
        } catch (RuntimeException $exception) {
            error_log('No se pudo verificar el permiso del módulo: ' . $exception->getMessage());
            self::deny(503, 'No se pudieron verificar tus permisos. Inténtalo nuevamente.');
        }

        if (!\is_array($modulePermissions) ||
            ($modulePermissions[$requiredPermission] ?? false) !== true) {
            self::deny(403, 'No tienes permiso para realizar esta acción.');
        }
    }

    public static function getReportModuleId(string $route)
    {
        return self::REPORT_ROUTE_MODULES[strtolower($route)] ?? null;
    }

    public static function getModulePermissionKey(string $route)
    {
        return self::MODULES[strtolower($route)] ?? null;
    }

    public static function getRequiredPermission(
        string $action,
        bool $isPost = false,
        string $route = '',
        array $postData = []
    ): ?string
    {
        $action = strtolower(trim($action));

        if ($action === '') {
            if (
                $isPost
                && strtolower(trim($route)) === 'pasareladepago'
                && isset($postData['id_factura'])
            ) {
                return 'ingresar';
            }

            return $isPost ? null : 'ingresar';
        }

        $explicitPermissions = [
            'descargarfactura' => 'consultar',
            'guardarpermisos' => 'modificar',
            'permisos_tiempo_real' => 'ingresar',
            'reportes_inventario' => 'generar reporte',
            'reportes_productos' => 'generar reporte',
            'reportes_proveedores' => 'generar reporte',
            'reportes_recepcion' => 'generar reporte',
            'reportes_ventas' => 'generar reporte',
            'analitica_feedback' => 'modificar',
            'cancelar' => 'modificar',
            'anular' => 'modificar',
            'anularorden' => 'modificar'
        ];

        if (isset($explicitPermissions[$action])) {
            return $explicitPermissions[$action];
        }

        if (strpos($action, 'reporte') === 0 ||
            strpos($action, 'generar_reporte') === 0 ||
            strpos($action, 'descargar') === 0) {
            return 'generar reporte';
        }

        if (strpos($action, 'eliminar') === 0 ||
            strpos($action, 'borrar') === 0 ||
            strpos($action, 'quitar') === 0) {
            return 'eliminar';
        }

        if (strpos($action, 'modificar') === 0 ||
            strpos($action, 'actualizar') === 0 ||
            strpos($action, 'cambiar') === 0 ||
            strpos($action, 'marcar') === 0 ||
            strpos($action, 'activar') === 0 ||
            strpos($action, 'desactivar') === 0 ||
            strpos($action, 'restaurar') === 0 ||
            strpos($action, 'asignar') === 0 ||
            strpos($action, 'editar') === 0 ||
            strpos($action, 'analitica_entrenar') === 0) {
            return 'modificar';
        }

        if (strpos($action, 'registrar') === 0 ||
            strpos($action, 'ingresar') === 0 ||
            strpos($action, 'crear') === 0 ||
            strpos($action, 'agregar') === 0 ||
            strpos($action, 'incluir') === 0 ||
            strpos($action, 'añadir') === 0 ||
            strpos($action, 'realizar') === 0) {
            return 'incluir';
        }

        if (strpos($action, 'consultar') === 0 ||
            strpos($action, 'obtener') === 0 ||
            strpos($action, 'buscar') === 0 ||
            strpos($action, 'listado') === 0 ||
            strpos($action, 'listar') === 0 ||
            strpos($action, 'filtrar') === 0 ||
            strpos($action, 'validar') === 0 ||
            strpos($action, 'verificar') === 0 ||
            strpos($action, 'ia_') === 0 ||
            strpos($action, 'analitica_dashboard') === 0 ||
            strpos($action, 'productos_recepcion') === 0 ||
            strpos($action, 'accesos_semanales') === 0 ||
            strpos($action, 'usuarios_activos') === 0 ||
            strpos($action, 'permisos_tiempo_real') === 0) {
            return 'consultar';
        }

        return null;
    }

    private static function requestedAction(): string
    {
        foreach ([$_POST, $_GET] as $input) {
            if (isset($input['accion']) && \is_string($input['accion'])) {
                return $input['accion'];
            }
            if (isset($input['action']) && \is_string($input['action'])) {
                return $input['action'];
            }
            if (isset($input['descargarFactura'])) {
                return 'descargarFactura';
            }
            if (isset($input['guardarPermisos'])) {
                return 'guardarPermisos';
            }
        }

        return '';
    }

    private static function authorizeBackupRole(): void
    {
        if (session_status() === PHP_SESSION_NONE) {
            session_start();
        }

        if (empty($_SESSION['id_usuario'])) {
            self::deny(401, 'Debes iniciar sesión para continuar.');
        }

        $roleName = strtolower(trim((string) ($_SESSION['nombre_rol'] ?? '')));
        if (!\in_array($roleName, ['administrador', 'superusuario'], true)) {
            self::deny(403, 'No tienes permiso para acceder a los respaldos.');
        }
    }

    private static function deny(int $status, string $message): void
    {
        http_response_code($status);

        $accept = strtolower((string) ($_SERVER['HTTP_ACCEPT'] ?? ''));
        $contentType = strtolower((string) ($_SERVER['CONTENT_TYPE'] ?? ''));
        $isAjax = strtolower((string) ($_SERVER['HTTP_X_REQUESTED_WITH'] ?? '')) === 'xmlhttprequest';
        $isPost = strtoupper((string) ($_SERVER['REQUEST_METHOD'] ?? 'GET')) === 'POST';
        $hasAction = self::requestedAction() !== '';
        $expectsJson = $isAjax || $isPost || $hasAction ||
            strpos($accept, 'application/json') !== false ||
            strpos($contentType, 'application/json') !== false;

        if ($expectsJson) {
            header('Content-Type: application/json; charset=utf-8');
            echo json_encode(['status' => 'error', 'message' => $message], JSON_UNESCAPED_UNICODE);
            exit;
        }

        if ($status === 503) {
            header('Content-Type: text/plain; charset=utf-8');
            echo $message;
            exit;
        }

        $destination = $status === 401 ? 'login' : 'acceso-denegado';
        header('Location: ?pagina=' . $destination, true, 302);
        exit;
    }
}
