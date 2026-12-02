<?php

use Usuario\ProyectoCasalaiCa\Modelo\Clases\Factura;
use Usuario\ProyectoCasalaiCa\Modelo\Clases\Finanza;
use Usuario\ProyectoCasalaiCa\Modelo\Clases\Permisos;

$id_rol = $_SESSION['id_rol'];
$nombre_rol = $_SESSION['nombre_rol'] ?? '';
$permisosObj = new Permisos();

$modulosDashboard = [
    'Pedidos' => ['label' => 'Ver pedidos', 'pagina' => 'gestionarfactura', 'permiso' => 'consultar', 'icono' => 'fa-receipt'],
    'Pasarela' => ['label' => 'Gestionar pagos', 'pagina' => 'pasarela', 'permiso' => 'ingresar', 'icono' => 'fa-credit-card'],
    'Catalogo' => ['label' => 'Explorar catálogo', 'pagina' => 'catalogo', 'permiso' => 'ingresar', 'icono' => 'fa-book-open'],
    'Productos' => ['label' => 'Gestionar productos', 'pagina' => 'producto', 'permiso' => 'ingresar', 'icono' => 'fa-box'],
    'Clientes' => ['label' => 'Gestionar clientes', 'pagina' => 'cliente', 'permiso' => 'ingresar', 'icono' => 'fa-users'],
    'Finanzas' => ['label' => 'Gestionar finanzas', 'pagina' => 'finanza', 'permiso' => 'ingresar', 'icono' => 'fa-chart-line'],
];

$permisosModulos = [];
foreach (array_keys($modulosDashboard) as $moduloBD) {
    $permisosModulos[$moduloBD] = $permisosObj->getPermisosUsuarioModulo($id_rol, $moduloBD);
}

$esCliente = strcasecmp($nombre_rol, 'Cliente') === 0;
$puedeConsultarPedidos = (bool)($permisosModulos['Pedidos']['consultar'] ?? false);
$puedeConsultarFinanzas = (bool)($permisosModulos['Finanzas']['consultar'] ?? false);
$accesosRapidos = [];

foreach ($modulosDashboard as $moduloBD => $modulo) {
    if (!empty($permisosModulos[$moduloBD][$modulo['permiso']])) {
        $accesosRapidos[] = [
            'label' => $modulo['label'],
            'url' => '?pagina=' . rawurlencode($modulo['pagina']),
            'icono' => $modulo['icono']
        ];
    }
}

$erroresDashboard = [];
$pedidosDashboard = [];
$pedidosRecientes = [];
$montosPedidosRecientes = [];
$resumenPedidos = [
    'total' => 0,
    'en_proceso' => 0,
    'pendientes' => 0,
    'procesados' => 0
];
$estadosPedidoProcesadoDashboard = [
    'pagada',
    'pagada presencialmente',
    'pagada en oficina',
    'pago procesado'
];

if ($puedeConsultarPedidos) {
    $cedulaCliente = trim((string)($_SESSION['cedula'] ?? ''));
    if ($esCliente && $cedulaCliente === '') {
        $erroresDashboard[] = 'No se encontró la cédula asociada a la sesión para consultar tus pedidos.';
    } else {
        $factura = new Factura();
        try {
            $datosPedidos = $factura->obtenerPedidosListado($esCliente ? $cedulaCliente : null);
            $pedidosDashboard = $datosPedidos['facturas'] ?? [];
            if (!is_array($pedidosDashboard)) {
                throw new RuntimeException('La consulta de pedidos devolvió un formato inválido.');
            }

            $resumenPedidos['total'] = count($pedidosDashboard);
            foreach ($pedidosDashboard as $pedido) {
                $estadoFactura = strtolower(trim((string)($pedido['estatus'] ?? '')));
                $estadoResumen = strtolower(trim((string)($pedido['estatus_resumen'] ?? '')));
                $estadoPago = strtolower(trim((string)($pedido['estatus_pago'] ?? '')));
                $estaAnulado = strpos($estadoFactura, 'anul') !== false || strpos($estadoFactura, 'cancel') !== false;
                $estaProcesado = in_array($estadoFactura, $estadosPedidoProcesadoDashboard, true)
                    || in_array($estadoResumen, $estadosPedidoProcesadoDashboard, true)
                    || in_array($estadoPago, $estadosPedidoProcesadoDashboard, true);

                if (!$estaAnulado && $estaProcesado) {
                    $resumenPedidos['procesados']++;
                } elseif (!$estaAnulado && $estadoPago === 'en proceso') {
                    $resumenPedidos['en_proceso']++;
                } elseif (!$estaAnulado) {
                    $resumenPedidos['pendientes']++;
                }
            }

            $pedidosRecientes = array_slice($pedidosDashboard, 0, 5);
            if ($pedidosRecientes !== []) {
                $idsRecientes = array_map(
                    static function ($pedido) {
                        return (int)($pedido['id_factura'] ?? 0);
                    },
                    $pedidosRecientes
                );
            }
        } catch (RuntimeException $exception) {
            error_log('Error al cargar los pedidos del dashboard: ' . $exception->getMessage());
            $erroresDashboard[] = 'No se pudieron cargar los pedidos en este momento.';
            $pedidosDashboard = [];
            $pedidosRecientes = [];
        }

        if ($pedidosRecientes !== []) {
            try {
                $montosPedidosRecientes = $factura->obtenerMontosTotalesFacturas($idsRecientes);
            } catch (RuntimeException $exception) {
                error_log('Error al calcular los montos de pedidos del dashboard: ' . $exception->getMessage());
                $erroresDashboard[] = 'No se pudieron cargar los montos de los pedidos recientes.';
            }
        }
    }
}

$finanzasDashboard = null;
if ($puedeConsultarFinanzas) {
    try {
        $finanza = new Finanza();
        $ingresos = $finanza->consultarIngresos();
        $egresos = $finanza->consultarEgresos();
        $totalIngresos = 0.0;
        $totalEgresos = 0.0;

        foreach ($ingresos as $movimiento) {
            $totalIngresos += (float)($movimiento['monto'] ?? 0);
        }
        foreach ($egresos as $movimiento) {
            $totalEgresos += (float)($movimiento['monto'] ?? 0);
        }

        $finanzasDashboard = [
            'ingresos' => $totalIngresos,
            'egresos' => $totalEgresos,
            'balance' => $totalIngresos - $totalEgresos,
            'cantidad_ingresos' => count($ingresos),
            'cantidad_egresos' => count($egresos)
        ];
    } catch (RuntimeException $exception) {
        error_log('Error al cargar las finanzas del dashboard: ' . $exception->getMessage());
        $erroresDashboard[] = 'No se pudieron cargar los totales financieros en este momento.';
    }
}

if(is_file('Vista/VistaNew/'.$pagina.'.php')){
    require_once ('Vista/VistaNew/'.$pagina.'.php');  //si la pagina existe se carga su vista correspondiente
}elseif(is_file('Vista/'.$pagina.'.php')){
    require_once ('Vista/'.$pagina.'.php');  //si la pagina existe se carga su vista correspondiente
}else{
    echo "PAGINA EN CONSTRUCCIÓN";
}
