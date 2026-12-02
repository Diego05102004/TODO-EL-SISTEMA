<?php

use Usuario\ProyectoCasalaiCa\Modelo\Clases\Factura;
use Usuario\ProyectoCasalaiCa\Modelo\Clases\Bitacora;
use Usuario\ProyectoCasalaiCa\Modelo\Clases\Permisos;

$permisosObj = new Permisos();
$permisosUsuario = $permisosObj->getPermisosPorRolModulo();
$rolActual = (int)($_SESSION['id_rol'] ?? 0);
$puedeConsultarPedidos = $rolActual === 6 ||
    (($permisosUsuario[$rolActual][13]['consultar'] ?? false) === true);
if (is_file("Vista/gestionarfactura.php")) {
    $factura = new Factura();
    
    if (isset($_POST['descargarFactura'])) {
    $id_factura = $_POST['descargarFactura'];
    if (strtolower(trim((string)($_SESSION['nombre_rol'] ?? ''))) === 'cliente') {
        $cedulaCliente = trim((string)($_SESSION['cedula'] ?? ''));
        try {
            if ($cedulaCliente === '' || !$factura->facturaPerteneceACliente($id_factura, $cedulaCliente)) {
                header('Location: ?pagina=acceso-denegado');
                exit;
            }
        } catch (RuntimeException $exception) {
            error_log('No se pudo validar la factura descargada por el cliente: ' . $exception->getMessage());
            http_response_code(503);
            echo 'No se pudo validar el pedido. Inténtalo nuevamente.';
            exit;
        }
    }
    $factura->setId($id_factura);
    $res = $factura->facturaTransaccion('DescargarFactura');
    
    // Debug: verificar si $res tiene datos
    if (empty($res)) {
        die("Error: No se encontraron datos para la factura ID: $id_factura");
    }
    
    require_once("Vista/descargarfactura.php");
    exit; // para evitar que se ejecute el resto
}

    if ($_SERVER["REQUEST_METHOD"] == "POST") {
        header('Content-Type: application/json; charset=utf-8');

        // Obtiene la acción enviada en la solicitud POST
        if (isset($_POST['accion'])) {
            $accion = $_POST['accion'];
        } else {
            $accion = 'consultar';
        }

        switch ($accion) {

            case 'registrar':
                // Llamada al método para registrar una factura
                $fecha = $_POST['fecha'] ?? '';
                $cliente = $_POST['cliente'] ?? '';
                $descuento = $_POST['descuento'] ?? 0;
                $estatus = $_POST['estatus'] ?? '';
                $id_producto = $_POST['id_producto'] ?? [];
                $cantidad = $_POST['cantidad'] ?? [];

                $errores = [];

                if (empty($fecha)) {
                    $errores[] = 'La fecha de la factura es obligatoria.';
                }
                if (empty($cliente)) {
                    $errores[] = 'El cliente de la factura es obligatorio.';
                }
                if (empty($estatus)) {
                    $errores[] = 'El estatus de la factura es obligatorio.';
                }

                if (!is_array($id_producto) || !is_array($cantidad)) {
                    $errores[] = 'Los productos y cantidades deben enviarse como listas.';
                } elseif (count($id_producto) === 0) {
                    $errores[] = 'Debe agregar al menos un producto a la factura.';
                } elseif (count($id_producto) !== count($cantidad)) {
                    $errores[] = 'La cantidad de productos no coincide con las cantidades indicadas.';
                } else {
                    foreach ($id_producto as $index => $idProdRaw) {
                        $idProd = (int)$idProdRaw;
                        $cant = isset($cantidad[$index]) ? (int)$cantidad[$index] : 0;

                        if ($idProd <= 0) {
                            $errores[] = 'El producto en la posición ' . ($index + 1) . ' no tiene un ID válido.';
                        }
                        if ($cant <= 0) {
                            $errores[] = 'La cantidad del producto en la posición ' . ($index + 1) . ' no es válida.';
                        }
                    }
                }

                if (!empty($errores)) {
                    echo json_encode([
                        'status' => 'error',
                        'message' => implode(' ', $errores)
                    ]);
                    break;
                }

                $factura->setFecha($fecha);
                $factura->setCliente($cliente);
                $factura->setDescuento($descuento);
                $factura->setEstatus($estatus);
                $factura->setIdProducto($id_producto);
                $factura->setCantidad($cantidad);
                
                $respuesta = $factura->facturaTransaccion('Ingresar');

                if (is_array($respuesta) && isset($respuesta['error'])) {
                    echo json_encode([
                        'status' => 'error',
                        'message' => $respuesta['error']
                    ]);
                } elseif ($respuesta === true) {
                    echo json_encode([
                        'status' => 'success',
                        'message' => 'Factura registrada correctamente.',
                        'resultado' => 'registrar'
                    ]);
                } else {
                    echo json_encode([
                        'status' => 'error',
                        'message' => 'Error desconocido al registrar la factura.'
                    ]);
                }
                break;


            case 'cancelar':
                // Cancelar factura por ID
                $id_factura_raw = $_POST['id_factura'] ?? null;
                $id_factura = is_numeric($id_factura_raw) ? (int)$id_factura_raw : 0;

                if ($id_factura <= 0) {
                    echo json_encode([
                        'status' => 'error',
                        'message' => 'ID de factura no válido.'
                    ]);
                    break;
                }

                $factura->setId($id_factura);
                if ($factura->facturaTransaccion('Cancelar')) {
                    echo json_encode(['status' => 'success', 'message' => 'Factura anulada correctamente.']);
                    $bitacoraModel = new Bitacora();
                    $bitacoraModel->registrarBitacora($_SESSION['id_usuario'], 'Pedidos', 'CANCELAR', 'El usuario cancelo el pedido con ID: ' . $id_factura, 'Media');
                } else {
                    echo json_encode(['status' => 'error', 'message' => 'Error al anular la factura.']);
                }

                break;

            default:
            // Consultar facturas  
            if ($_SESSION['nombre_rol'] == 'Administrador' || $_SESSION['nombre_rol'] == 'Almacenista' || $_SESSION['nombre_rol'] == 'SuperUsuario') {
              $respuesta = $factura->facturaTransaccion('ConsultarTodas');
            echo json_encode($respuesta);  
            exit;
            }else {
            if (!isset($_SESSION['cedula'])) {
                echo json_encode([
                    'resultado' => 'error',
                    'mensaje' => 'No se encontró la cédula del cliente en la sesión.'
                ]);
                break;
            }
            $factura->setCedula($_SESSION['cedula']); // Asegurarse de que cedula esté definida
            $respuesta = $factura->facturaTransaccion('Consultar');
            echo json_encode($respuesta);
            
            };

                break;
        }
        exit;
    }

    $facturas = [];
    $tasaPedidos = 0;
    $errorPedidos = '';
    $rolesConAccesoGlobal = ['Administrador', 'Almacenista', 'SuperUsuario'];
    $cedulaCliente = null;
    if (!in_array($_SESSION['nombre_rol'] ?? '', $rolesConAccesoGlobal, true)) {
        $cedulaCliente = $_SESSION['cedula'] ?? null;
    }

    try {
        if ($cedulaCliente === null && !in_array($_SESSION['nombre_rol'] ?? '', $rolesConAccesoGlobal, true)) {
            throw new RuntimeException('No se encontró la cédula del cliente en la sesión.');
        }
        if ($puedeConsultarPedidos) {
            $datosPedidos = $factura->obtenerPedidosListado($cedulaCliente);
            $facturas = $datosPedidos['facturas'] ?? [];
            $tasaPedidos = (float)($datosPedidos['tasa'] ?? 0);
        }
    } catch (Throwable $e) {
        error_log('Error al cargar pedidos para la vista: ' . $e->getMessage());
        $errorPedidos = 'No se pudieron cargar los pedidos. Intente recargar la página.';
    }

    // Buscar primero en Vista/VistaNew/ y luego en Vista/
if (is_file("Vista/VistaNew/gestionarfactura.php")) {
    require_once("Vista/VistaNew/gestionarfactura.php");
} elseif (is_file("Vista/gestionarfactura.php")) {
    require_once("Vista/gestionarfactura.php");
} else {
    echo "Página en construcción";
}
        if (isset($_SESSION['id_usuario'])) {
        $bitacoraModel = new Bitacora();
        $bitacoraModel->registrarBitacora(
            $_SESSION['id_usuario'],
            'Pedidos',
            'INGRESAR',
            'Ingreso a Gestionar Pedidos',
            'Media'
        );}
} else {
    echo "Página en construcción";
}

?>