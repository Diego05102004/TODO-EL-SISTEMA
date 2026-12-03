<?php
use Usuario\ProyectoCasalaiCa\Modelo\Clases\Permisos;
use Usuario\ProyectoCasalaiCa\Modelo\Clases\Bitacora;
use Usuario\ProyectoCasalaiCa\Modelo\Clases\NotificacionModel;
use Usuario\ProyectoCasalaiCa\Modelo\Clases\Usuario;
use Usuario\ProyectoCasalaiCa\Config\BD;
define('MODULO_PERMISOS', "Permisos");

if (session_status() === PHP_SESSION_NONE) { session_start(); }
if (!isset($_SESSION['id_usuario'])) {
    header('Location: ?pagina=login');
    exit;
}

$permisos = new Permisos();

$esAjax = isset($_SERVER['HTTP_X_REQUESTED_WITH'])
    && strtolower($_SERVER['HTTP_X_REQUESTED_WITH']) === 'xmlhttprequest';

function permiso_responder($payload, $status = 200, $esAjax = false) {
    if ($esAjax) {
        if (!headers_sent()) {
            http_response_code($status);
            header('Content-Type: application/json; charset=utf-8');
        }
        echo json_encode($payload);
        exit;
    }
}

$idRolActual = (int)($_SESSION['id_rol'] ?? 0);
if ($_SERVER['REQUEST_METHOD'] === 'POST' &&
    ($_POST['accion'] ?? '') === 'permisos_tiempo_real') {
    try {
        $permisosActualizados = $permisos->getPermisosUsuarioModulo($idRolActual, MODULO_PERMISOS);
        permiso_responder([
            'ingresar' => ($permisosActualizados['ingresar'] ?? false) === true,
            'consultar' => ($permisosActualizados['consultar'] ?? false) === true,
            'modificar' => ($permisosActualizados['modificar'] ?? false) === true
        ], 200, true);
    } catch (RuntimeException $e) {
        error_log('Error verificando permisos del módulo Permisos: ' . $e->getMessage());
        permiso_responder(['error' => 'No se pudieron verificar los permisos actuales.'], 503, true);
    }
}

$permisosModuloActual = $permisos->getPermisosUsuarioModulo($idRolActual, MODULO_PERMISOS);
$puedeIngresarPermisos = ($permisosModuloActual['ingresar'] ?? false) === true;
$puedeConsultarPermisos = ($permisosModuloActual['consultar'] ?? false) === true;
$puedeModificarPermisos = ($permisosModuloActual['modificar'] ?? false) === true;

$esGuardarPermisos = $_SERVER['REQUEST_METHOD'] === 'POST' && isset($_POST['guardarPermisos']);
if ($esGuardarPermisos || $puedeConsultarPermisos) {
    $roles = $permisos->getRoles();
    $modulos_permiso = $permisos->getModulos();
} else {
    $roles = [];
    $modulos_permiso = [];
}

$modulosParaGuardar = $modulos_permiso;
$modulos_permiso = array_values(array_filter($modulosParaGuardar, function ($modulo) {
    $nombreModulo = strtolower(trim((string)($modulo['nombre_modulo'] ?? '')));
    return !in_array($nombreModulo, ['respaldo', 'backup'], true);
}));

$permisosUsuario = !$esGuardarPermisos && $puedeConsultarPermisos
    ? $permisos->getPermisosPorRolModulo()
    : [];

$acciones = ['ingresar','consultar', 'incluir', 'modificar', 'eliminar', 'generar reporte'];
$accionesSoportadasPorModulo = [];
foreach ($modulosParaGuardar as $modulo) {
    $accionesSoportadasPorModulo[(int)$modulo['id_modulo']] =
        $permisos->getAccionesSoportadasPorModulo($modulo['nombre_modulo'] ?? '');
}

// Roles que no pueden editarse desde esta vista (protección anti-tamper).
// Sus permisos nunca se envían ni se modifican: el SP solo borra/reinserta
// los roles incluidos en $rolesEditables.
$rolesExcluidosNombres = ['administrador', 'superusuario', 'cliente'];
$rolesEditables = array_values(array_filter($roles, function ($rol) use ($rolesExcluidosNombres) {
    return !in_array(strtolower(str_replace(' ', '', $rol['nombre_rol'] ?? '')), $rolesExcluidosNombres);
}));
$idsRolesEditables = array_map(function ($rol) { return (int)$rol['id_rol']; }, $rolesEditables);

if ($_SERVER['REQUEST_METHOD'] === 'POST' && isset($_POST['guardarPermisos'])) {
    if (!$puedeModificarPermisos) {
        if ($esAjax) {
            permiso_responder(['success' => false, 'error' => 'No tienes permiso para modificar la matriz de permisos.'], 403, true);
        }
        header('Location: ?pagina=acceso-denegado', true, 302);
        exit;
    }

    // Descartar cualquier permiso enviado para roles no editables
    $permisosForm = $_POST['permisos'] ?? [];
    if (is_array($permisosForm)) {
        $permisosForm = array_intersect_key($permisosForm, array_flip($idsRolesEditables));
    }

    $errores = $permisos->validarModificarPermisos($permisosForm, $rolesEditables, $modulosParaGuardar, $acciones);

    if (!empty($errores)) {
        if ($esAjax) {
            permiso_responder(['success' => false, 'errores' => $errores], 400, true);
        }
        $_SESSION['error_permisos'] = $errores;
        header("Location: ?pagina=permiso&error=1");
        exit;
    }

    try {
        $moduloRespaldoId = null;
        foreach ($modulosParaGuardar as $modulo) {
            $nombreModulo = strtolower(trim((string)($modulo['nombre_modulo'] ?? '')));
            if (in_array($nombreModulo, ['respaldo', 'backup'], true)) {
                $moduloRespaldoId = (int)($modulo['id_modulo'] ?? 0);
                break;
            }
        }

        if ($moduloRespaldoId === null || $moduloRespaldoId < 1) {
            throw new RuntimeException('No se encontró el módulo Respaldo; los permisos no fueron modificados.');
        }

        // El procedimiento reemplaza todos los módulos de los roles incluidos.
        $permisosActuales = $permisos->getPermisosPorRolModulo();
        foreach ($rolesEditables as $rol) {
            $idRol = (int)($rol['id_rol'] ?? 0);
            if (!isset($permisosForm[$idRol]) || !is_array($permisosForm[$idRol])) {
                $permisosForm[$idRol] = [];
            }

            foreach ($modulosParaGuardar as $modulo) {
                $idModulo = (int)($modulo['id_modulo'] ?? 0);
                $esRespaldo = $idModulo === $moduloRespaldoId;
                $accionesSoportadas = $accionesSoportadasPorModulo[$idModulo] ?? [];
                foreach ($acciones as $accion) {
                    if ($esRespaldo || !in_array($accion, $accionesSoportadas, true)) {
                        $permisosForm[$idRol][$idModulo][$accion] =
                            (($permisosActuales[$idRol][$idModulo][$accion] ?? false) === true)
                            ? 'on'
                            : 'off';
                        continue;
                    }

                    $permisosForm[$idRol][$idModulo][$accion] =
                        (($permisosForm[$idRol][$idModulo][$accion] ?? null) === 'on')
                        ? 'on'
                        : 'off';
                }
            }
        }

        $permisos->guardarPermisos($permisosForm, $rolesEditables, $modulosParaGuardar, $acciones);
    } catch (Exception $e) {
        error_log('Error al guardar permisos: ' . $e->getMessage());
        if ($esAjax) {
            permiso_responder(['success' => false, 'error' => 'No se pudieron guardar los permisos. Intente nuevamente.'], 500, true);
        }
        $_SESSION['error_permisos'] = ['general' => 'No se pudieron guardar los permisos.'];
        header("Location: ?pagina=permiso&error=1");
        exit;
    }
    $bd_seguridad = new BD();
    $pdo_seguridad = $bd_seguridad->getConexion();
    $notificacionesModel = new NotificacionModel($pdo_seguridad);
    $notificacionesModel->crear(
        $_SESSION['id_usuario'],
        'seguridad',
        'Permisos actualizados',
        'Se han actualizado los permisos de los roles del sistema por el usuario ' . $_SESSION['name'],
        null,
        'media',
        MODULO_PERMISOS,
        'modificar'
    );
    
    if (!defined('SKIP_SIDE_EFFECTS')) {
        $bitacoraModel = new Bitacora();
        $bitacoraModel->registrarBitacora(
            $_SESSION['id_usuario'],
            MODULO_PERMISOS,
            'MODIFICAR',
            'Se modificaron los permisos de los roles del sistema',
            'Alta'
        );
    }

    if ($esAjax) {
        permiso_responder(['success' => true, 'message' => 'Permisos actualizados correctamente'], 200, true);
    }

    header("Location: ?pagina=permiso&ok=1");
    exit;
}

$pagina = "permiso";
// Buscar primero en Vista/VistaNew/ y luego en Vista/
if (is_file("Vista/VistaNew/" . $pagina . ".php")) {
    require_once("Vista/VistaNew/" . $pagina . ".php");
    if (!defined('SKIP_SIDE_EFFECTS')) {
        $bitacoraModel = new Bitacora();
        $bitacoraModel->registrarBitacora(
            $_SESSION['id_usuario'],
            MODULO_PERMISOS,
            'INGRESAR',
            'Ingreso a Gestionar Permisos',
            'Alta'
        );
    }
} elseif (is_file("Vista/" . $pagina . ".php")) {
    require_once("Vista/" . $pagina . ".php");
    if (!defined('SKIP_SIDE_EFFECTS')) {
        $bitacoraModel = new Bitacora();
        $bitacoraModel->registrarBitacora(
            $_SESSION['id_usuario'],
            MODULO_PERMISOS,
            'INGRESAR',
            'Ingreso a Gestionar Permisos',
            'Alta'
        );
    }
} else {
    echo "Página en construcción";
}