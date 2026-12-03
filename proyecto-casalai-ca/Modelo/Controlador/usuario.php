<?php
ob_start();
if (session_status() === PHP_SESSION_NONE) {
    session_start();
}
use Usuario\ProyectoCasalaiCa\Modelo\Clases\Usuarios;
use Usuario\ProyectoCasalaiCa\Modelo\Clases\Rol;
use Usuario\ProyectoCasalaiCa\Modelo\Clases\Permisos;
use Usuario\ProyectoCasalaiCa\Modelo\Clases\Bitacora;
use Usuario\ProyectoCasalaiCa\Modelo\Clases\PermissionGuard;
define('MODULO_USUARIO', "Usuario");

if (!isset($_SESSION['id_usuario'])) {
    header('Location: ?pagina=login');
    exit;
}

$id_rol = $_SESSION['id_rol']; // Asegúrate de tener este dato en sesión

$permisos = new Permisos();
$permisosUsuarioEntrar = $permisos->getPermisosPorRolModulo();
$permisosUsuario = $permisos->getPermisosUsuarioModulo($id_rol, strtolower('usuario'));
$puedeIngresarUsuarios = ($permisosUsuario['ingresar'] ?? false) === true;
$puedeConsultarUsuarios = ($permisosUsuario['consultar'] ?? false) === true;
$puedeIncluirUsuarios = ($permisosUsuario['incluir'] ?? false) === true;
$puedeModificarUsuarios = ($permisosUsuario['modificar'] ?? false) === true;
$puedeEliminarUsuarios = ($permisosUsuario['eliminar'] ?? false) === true;

$esRolSeleccionable = static function ($valor) {
    if (!is_string($valor) && !is_int($valor)) {
        return false;
    }

    $idSeleccionado = filter_var((string) $valor, FILTER_VALIDATE_INT);
    if ($idSeleccionado === false || $idSeleccionado < 1) {
        return false;
    }

    $roles = (new Rol())->consultarRoles();
    if (!is_array($roles)) {
        throw new RuntimeException('No se pudieron consultar los roles disponibles.');
    }

    foreach ($roles as $rol) {
        if (!is_array($rol)) {
            continue;
        }

        $idRol = filter_var((string) ($rol['id_rol'] ?? ''), FILTER_VALIDATE_INT);
        $nombreRol = $rol['nombre_rol'] ?? '';
        if (
            $idRol === $idSeleccionado
            && !in_array($nombreRol, ['SuperUsuario', 'Cliente'], true)
        ) {
            return true;
        }
    }

    return false;
};

if ($_SERVER["REQUEST_METHOD"] == "POST") {
    $id_usuario_accion = $_SESSION['id_usuario'] ?? null; // Usuario que realiza la acción
    if (isset($_POST['accion'])) {
        $accion = $_POST['accion'];
    } else {
        $accion = '';
    }
    if ($accion !== 'permisos_sidebar') {
        error_log('DEBUG_USUARIO_POST: ' . json_encode([
            'accion' => $accion,
            'id_usuario_sesion' => $_SESSION['id_usuario'] ?? null
        ]));
    }

    switch ($accion) {
        case 'permisos_sidebar':
            header('Content-Type: application/json; charset=utf-8');
            $permisosRolActual = $permisosUsuarioEntrar[$id_rol] ?? [];
            ksort($permisosRolActual);
            foreach ($permisosRolActual as &$permisosModulo) {
                if (is_array($permisosModulo)) {
                    ksort($permisosModulo);
                }
            }
            unset($permisosModulo);

            $permisosJson = json_encode($permisosRolActual, JSON_UNESCAPED_UNICODE);
            $hashPermisos = hash('sha256', $permisosJson === false ? '' : $permisosJson);
            $paginaActual = $_POST['pagina_actual'] ?? '';
            if (!is_string($paginaActual) || !preg_match('/^[a-zA-Z0-9_-]*$/', $paginaActual)) {
                $paginaActual = '';
            }

            $idModuloReporte = PermissionGuard::getReportModuleId($paginaActual);
            $modulePermissionKey = PermissionGuard::getModulePermissionKey($paginaActual);
            $paginaAutorizada = null;
            $permisoRequerido = null;

            if ($idModuloReporte !== null) {
                $permisoRequerido = 'generar reporte';
                $paginaAutorizada = (int) $id_rol === 6 ||
                    ($permisosRolActual[$idModuloReporte]['generar reporte'] ?? false) === true;
            } elseif ($modulePermissionKey !== null) {
                $permisoRequerido = 'ingresar';
                if (\is_int($modulePermissionKey)) {
                    $paginaAutorizada = (int) $id_rol === 6 ||
                        ($permisosRolActual[$modulePermissionKey]['ingresar'] ?? false) === true;
                } else {
                    $permisosModuloActual = $permisos->getPermisosUsuarioModulo($id_rol, $modulePermissionKey);
                    $paginaAutorizada = (int) $id_rol === 6 ||
                        ($permisosModuloActual['ingresar'] ?? false) === true;
                }
            }

            $hashCliente = $_POST['hash'] ?? '';
            $respuesta = [
                'hash' => $hashPermisos,
                'paginaAutorizada' => $paginaAutorizada,
                'permisoRequerido' => $permisoRequerido,
                'sidebarHtml' => null
            ];

            if (!is_string($hashCliente) || !hash_equals($hashPermisos, $hashCliente)) {
                $pagina_actual = $paginaActual;
                ob_start();
                require __DIR__ . '/../../Vista/VistaNew/sidebar.php';
                $respuesta['sidebarHtml'] = ob_get_clean();
            }

            echo json_encode($respuesta, JSON_HEX_TAG | JSON_HEX_APOS | JSON_HEX_QUOT | JSON_HEX_AMP);
            exit;

        case 'permisos_tiempo_real':
            header('Content-Type: application/json; charset=utf-8');
            $permisosActualizados = $permisos->getPermisosUsuarioModulo($id_rol, strtolower('usuario'));
            echo json_encode($permisosActualizados);
            exit;

        case 'registrar':
            header('Content-Type: application/json; charset=utf-8');
            
            try {
                $id_usuario_sesion = $_SESSION['id_usuario'] ?? null;
            
                if (!$id_usuario_sesion) {
                    echo json_encode([
                        'status' => 'error',
                        'message' => 'Error de autenticación: Sesión de usuario no válida.'
                    ]);
                    exit;
                }
                
                $rolSeleccionado = $_POST['rango'] ?? '';
                $usuario = new Usuarios();
                $usuario->setUsername($_POST['nombre_usuario']);
                $usuario->setClave($_POST['clave_usuario']);
                $usuario->setNombre($_POST['nombre']);
                $usuario->setApellido($_POST['apellido_usuario']);
                $usuario->setCorreo($_POST['correo_usuario']);
                $usuario->setTelefono($_POST['telefono_usuario']);
                $usuario->setRango($rolSeleccionado);
                $usuario->setCedula($_POST['cedula']);
                
                // Preparar datos para validación
                $datos_validacion = [
                    'username' => $_POST['nombre_usuario'],
                    'clave' => $_POST['clave_usuario'],
                    'nombre' => $_POST['nombre'],
                    'apellido' => $_POST['apellido_usuario'],
                    'correo' => $_POST['correo_usuario'],
                    'telefono' => $_POST['telefono_usuario'],
                    'cedula' => $_POST['cedula'],
                    'id_rol' => $rolSeleccionado
                ];
                
                // Validar datos del usuario usando las nuevas validaciones centralizadas
                $errores = $usuario->validarRegistrarUsuario($datos_validacion);
                if (!$esRolSeleccionable($rolSeleccionado)) {
                    $errores['id_rol'] = 'Seleccione un rol disponible.';
                }
                if (!empty($errores)) {
                    echo json_encode([
                        'status' => 'error',
                        'message' => 'Errores de validación',
                        'errors' => $errores
                    ]);
                    exit;
                }

                if ($usuario->existeUsuario($_POST['nombre_usuario'])) {
                    echo json_encode([
                        'status' => 'error',
                        'message' => 'El nombre de usuario ya existe'
                    ]);
                    exit;
                }
                
                if ($usuario->existeCedula($_POST['cedula'])) {
                    echo json_encode([
                        'status' => 'error',
                        'message' => 'La cedula ingresada pertenece a un usuario que ya existe'
                    ]);
                    exit;
                }
                
                if ($usuario->existeCorreo($_POST['correo_usuario'])) {
                    echo json_encode([
                        'status' => 'error',
                        'message' => 'El correo ingresado se encuentra en uso por un usuario que ya existe'
                    ]);
                    exit;
                }

                if ($usuario->ingresarUsuario($id_usuario_sesion)) {
                    $usuarioRegistrado = $usuario->obtenerUltimoUsuario();
                    if (is_array($usuarioRegistrado)) {
                        unset($usuarioRegistrado['password'], $usuarioRegistrado['clave']);
                    }
                    
                    echo json_encode([
                        'status' => 'success',
                        'message' => 'Usuario incluido correctamente',
                        'usuario' => $usuarioRegistrado
                    ]);
                } else {
                    echo json_encode([
                        'status' => 'error',
                        'message' => 'Error al registrar el usuario'
                    ]);
                }
            } catch (Exception $e) {
                echo json_encode([
                    'status' => 'error',
                    'message' => 'Error al procesar la solicitud: ' . $e->getMessage()
                ]);
            }
            exit;

        case 'filtrar_estatus':
            $estatus = $_POST['estatus'] ?? 'habilitado';
            
            // Validar datos de entrada usando las nuevas validaciones centralizadas
            $datos_validacion = ['estatus' => $estatus];
            $usuario = new Usuarios();
            $errores = $usuario->validarReporte($datos_validacion);
            
            if (!empty($errores)) {
                echo json_encode([
                    'status' => 'error',
                    'message' => 'Error en los datos para filtrar usuarios',
                    'errors' => $errores
                ]);
                exit;
            }
            
            $usuarios = $usuario->getusuarios($estatus);
            header('Content-Type: application/json; charset=utf-8');
            echo json_encode(['status' => 'success', 'usuarios' => $usuarios]);
            exit;

        case 'obtener_usuario':
            $id_usuario = $_POST['id_usuario'] ?? null;
            
            // Validar datos de entrada usando las nuevas validaciones centralizadas
            $datos_validacion = ['id_usuario' => $id_usuario];
            $usuario = new Usuarios();
            $errores = $usuario->validarConsultarUsuario($datos_validacion);
            
            if (!empty($errores)) {
                echo json_encode([
                    'status' => 'error',
                    'message' => 'Error en los datos para consultar el usuario',
                    'errors' => $errores
                ]);
                exit;
            }
            
            $usuarioData = $usuario->obtenerUsuarioPorId($id_usuario);
            
            if ($usuarioData !== null) {
                unset($usuarioData['password'], $usuarioData['clave']);
                echo json_encode($usuarioData);
            } else {
                echo json_encode(['status' => 'error', 'message' => 'Usuario no encontrado']);
            }
            exit;

        case 'modificar':
            header('Content-Type: application/json; charset=utf-8');
            
            try {
                $id_usuario = $_POST['id_usuario'];
                $id_usuario_sesion = $_SESSION['id_usuario'] ?? null;
                
                if (!$id_usuario_sesion) {
                    echo json_encode([
                        'status' => 'error',
                        'message' => 'Error de autenticación: Sesión de usuario no válida.'
                    ]);
                    exit;
                }
                
                // Validar datos de entrada usando las nuevas validaciones centralizadas
                $datos_validacion = [
                    'id_usuario' => $id_usuario,
                    'username' => $_POST['nombre_usuario'],
                    'nombre' => $_POST['nombre'],
                    'apellido' => $_POST['apellido_usuario'],
                    'correo' => $_POST['correo_usuario'],
                    'telefono' => $_POST['telefono_usuario'],
                    'cedula' => $_POST['cedula'],
                    'id_rol' => $_POST['rango'] ?? '',
                    'clave' => $_POST['clave_usuario'] ?? ''
                ];
                
                $usuario = new Usuarios();
                $errores = $usuario->validarModificarUsuario($datos_validacion);
                if (!$esRolSeleccionable($datos_validacion['id_rol'])) {
                    $errores['id_rol'] = 'Seleccione un rol disponible.';
                }
                if (!empty($errores)) {
                    echo json_encode([
                        'status' => 'error',
                        'message' => 'Errores de validación',
                        'errors' => $errores
                    ]);
                    exit;
                }
                
                $usuario->setId($id_usuario);
                $usuario->setUsername($_POST['nombre_usuario']);
                $usuario->setNombre($_POST['nombre']);
                $usuario->setApellido($_POST['apellido_usuario']);
                $usuario->setCorreo($_POST['correo_usuario']);
                $usuario->setTelefono($_POST['telefono_usuario']);
                $usuario->setRango($datos_validacion['id_rol']);
                $usuario->setCedula($_POST['cedula']);
                $usuario->setClave($_POST['clave_usuario'] ?? '');
                
                if ($usuario->existeUsuario($_POST['nombre_usuario'], $id_usuario)) {
                    echo json_encode([
                        'status' => 'error',
                        'message' => 'El nombre de usuario ya existe'
                    ]);
                    exit;
                }
                if ($usuario->existeCedula($_POST['cedula'], $id_usuario)) {
                    echo json_encode([
                        'status' => 'error',
                        'message' => 'La cedula ingresada pertenece a un usuario que ya existe'
                    ]);
                    exit;
                }
                if ($usuario->existeCorreo($_POST['correo_usuario'], $id_usuario)) {
                    echo json_encode([
                        'status' => 'error',
                        'message' => 'El correo ingresado se encuentra en uso por un usuario que ya existe'
                    ]);
                    exit;
                }
                    $usuarioViejo = $usuario->obtenerUsuarioPorId($id_usuario);
                if ($usuario->modificarUsuario($id_usuario, $id_usuario_sesion)) {
                    $usuarioActualizado = $usuario->obtenerUsuarioPorId($id_usuario);
                    if (is_array($usuarioActualizado)) {
                        unset($usuarioActualizado['password'], $usuarioActualizado['clave']);
                    }
                    
                    echo json_encode([
                        'status' => 'success',
                        'usuario' => $usuarioActualizado
                    ]);
                } else {
                    echo json_encode(['status' => 'error', 'message' => 'Error al modificar el Usuario']);
                }
            } catch (Exception $e) {
                echo json_encode([
                    'status' => 'error',
                    'message' => 'Error al procesar la solicitud: ' . $e->getMessage()
                ]);
            }
            exit;

        case 'eliminar':
            $id_usuario = $_POST['id_usuario'];
            $id_usuario_sesion = $_SESSION['id_usuario'] ?? null;
                
            if (!$id_usuario_sesion) {
                echo json_encode([
                    'status' => 'error',
                    'message' => 'Error de autenticación: Sesión de usuario no válida.'
                ]);
                exit;
            }
            
            // Validar datos de entrada usando las nuevas validaciones centralizadas
            $datos_validacion = ['id_usuario' => $id_usuario];
            $usuarioModel = new Usuarios();
            $errores = $usuarioModel->validarEliminarUsuario($datos_validacion);
            
            if (!empty($errores)) {
                echo json_encode([
                    'status' => 'error',
                    'message' => 'Error en los datos para eliminar el usuario',
                    'errors' => $errores
                ]);
                exit;
            }
            
            // Obtener datos del usuario antes de eliminarlo
            $usuarioAEliminar = $usuarioModel->obtenerUsuarioPorId($id_usuario);
            
            if ($usuarioModel->eliminarUsuario($id_usuario, $id_usuario_sesion)) {
                echo json_encode(['status' => 'success']);
            } else {
                echo json_encode(['status' => 'error', 'message' => 'Error al eliminar el usuario']);
            }
            exit;

        case 'cambiar_estatus':
            $id_usuario = $_POST['id_usuario'];
            $nuevoEstatus = $_POST['nuevo_estatus'];
            $id_usuario_sesion = $_SESSION['id_usuario'] ?? null;
            
            if (!$id_usuario_sesion) {
                echo json_encode([
                    'status' => 'error',
                    'message' => 'Error de autenticación: Sesión de usuario no válida.'
                ]);
                exit;
            }
            
            // Validar datos de entrada usando las nuevas validaciones centralizadas
            $datos_validacion = [
                'id_usuario' => $id_usuario,
                'estatus' => $nuevoEstatus
            ];
            
            $usuario = new Usuarios();
            
            $usuario->setId($id_usuario);

            $errores = $usuario->validarCambiarEstatus($datos_validacion);
            
            if (!empty($errores)) {
                echo json_encode([
                    'status' => 'error',
                    'message' => 'Error en los datos para cambiar estatus',
                    'errors' => $errores
                ]);
                exit;
            }
            
            if ($usuario->cambiarEstatus($nuevoEstatus, $id_usuario_sesion)) {
                echo json_encode(['status' => 'success']);
            } else {
                echo json_encode(['status' => 'error', 'message' => 'Error al cambiar el estatus']);
            }
            exit;
        
        default:
            echo json_encode(['status' => 'error', 'message' => 'Acción no válida: '. $accion.'']);
        exit;
    }
}

function getusuarios() {
    $usuario = new Usuarios();
    return $usuario->getusuarios('todos');
}

$usuarioModel = new Usuarios();
$rolModel = new Rol();
$reporteRoles = $puedeConsultarUsuarios ? $usuarioModel->obtenerReporteRoles() : [];
$selecionarRol = ($puedeIncluirUsuarios || $puedeModificarUsuarios)
    ? $rolModel->consultarRoles()
    : [];

// --- Datos para reportes (igual que en reporteUsuario.php) ---
$usuariosHabilitados = $puedeConsultarUsuarios
    ? $usuarioModel->getusuarios('habilitado')
    : [];
$usuariosDeshabilitados = $puedeConsultarUsuarios
    ? $usuarioModel->getusuarios('inhabilitado')
    : [];
$usuariosTodos = array_merge($usuariosHabilitados ?? [], $usuariosDeshabilitados ?? []);

$totalRoles = array_sum(array_column($reporteRoles, 'cantidad'));
foreach ($reporteRoles as &$rol) {
    $rol['porcentaje'] = $totalRoles > 0 ? round(($rol['cantidad'] / $totalRoles) * 100, 2) : 0;
}
unset($rol);
// -------------------------------------------------------------

$usuarios = $puedeConsultarUsuarios ? getusuarios() : [];
// Buscar primero en Vista/VistaNew/ y luego en Vista/
if (is_file("Vista/VistaNew/" . $pagina . ".php")) {
    if (!defined('SKIP_SIDE_EFFECTS')) {
        $bitacoraModel = new Bitacora();
        $bitacoraModel->registrarBitacora(
            $_SESSION['id_usuario'],
            MODULO_USUARIO,
            'INGRESAR',
            'Ingreso a Gestionar Usuarios',
            'Media'
        );
    }
    $usuarios = $puedeConsultarUsuarios ? getusuarios() : [];
    require_once("Vista/VistaNew/" . $pagina . ".php");
} elseif (is_file("Vista/" . $pagina . ".php")) {
    if (!defined('SKIP_SIDE_EFFECTS')) {
        $bitacoraModel = new Bitacora();
        $bitacoraModel->registrarBitacora(
            $_SESSION['id_usuario'],
            MODULO_USUARIO,
            'INGRESAR',
            'Ingreso a Gestionar Usuarios',
            'Media'
        );
    }
    $usuarios = $puedeConsultarUsuarios ? getusuarios() : [];
    require_once("Vista/" . $pagina . ".php");
} else {
    echo "Página en construcción";
}

ob_end_flush();
?>
