<?php
if (session_status() === PHP_SESSION_NONE) {
    session_start();
}

if (!isset($_SESSION['name'])) {
    header('Location: ../..');
    exit();
}

$pagina_actual = 'gestionarfactura';
$titulo_pagina = 'Gestionar Pedidos';

$rolActual = (int)($_SESSION['id_rol'] ?? 0);
$idModulo = 13;
$permisosRolActual = $permisosUsuario[$rolActual] ?? [];
$permiteIngresar = $rolActual === 6 || (($permisosRolActual[$idModulo]['ingresar'] ?? false) === true);
$permiteConsultar = $rolActual === 6 || (($permisosRolActual[$idModulo]['consultar'] ?? false) === true);

if (!$permiteIngresar) {
    header('Location: ?pagina=acceso-denegado');
    exit();
}

$facturas = is_array($facturas ?? null) ? $facturas : [];
$totalFacturas = count($facturas);
$conteoEstadosPedidos = [
    'borrador' => 0,
    'en-proceso' => 0,
    'pago-incompleto' => 0,
    'pago-no-encontrado' => 0,
    'pago-procesado' => 0,
];

foreach ($facturas as $factura) {
    $estado = strtolower(trim((string)($factura['estatus_resumen'] ?? $factura['estatus_pago'] ?? $factura['estatus'] ?? '')));
    if ($estado === 'borrador') {
        $conteoEstadosPedidos['borrador']++;
    } elseif ($estado === 'en proceso') {
        $conteoEstadosPedidos['en-proceso']++;
    } elseif ($estado === 'pago incompleto') {
        $conteoEstadosPedidos['pago-incompleto']++;
    } elseif ($estado === 'pago no encontrado') {
        $conteoEstadosPedidos['pago-no-encontrado']++;
    } elseif ($estado === 'pago procesado' || $estado === 'Pagada en Oficina') {
        $conteoEstadosPedidos['pago-procesado']++;
    }
}

$porcentajesEstadosPedidos = [];
foreach ($conteoEstadosPedidos as $estado => $cantidad) {
    $porcentajesEstadosPedidos[$estado] = $totalFacturas > 0
        ? round(($cantidad / $totalFacturas) * 100)
        : 0;
}

ob_start();
$escapar = static function ($valor): string {
    return htmlspecialchars((string)$valor, ENT_QUOTES, 'UTF-8');
};
$formatearMonto = static function ($valor): string {
    return number_format((float)$valor, 2, ',', '.');
};
?>

<link rel="stylesheet" href="assets/styles/cards.css?v=<?php echo filemtime(__DIR__ . '/../../assets/styles/cards.css'); ?>">
<script src="assets/public/js/jquery-3.7.1.min.js"></script>
<script defer src="assets/javascript/factura.js?v=<?php echo filemtime(__DIR__ . '/../../assets/javascript/factura.js'); ?>"></script>
<style>[hidden] { display: none !important; }</style>

<p role="status" <?php echo $permiteConsultar ? 'hidden' : ''; ?>>Tienes acceso a esta vista, pero no tienes permiso para consultar los pedidos.</p>
<!-- Summary Cards para Pedidos -->
<div class="summary-cards" <?php echo $permiteConsultar ? '' : 'hidden'; ?>>
    <div class="summary-card sales" data-summary-card="borrador" data-status-filter="borrador">
        <div class="card-icon"><i class="fas fa-clock"></i></div>
        <div class="card-content">
            <h3>Pedidos en Borrador</h3>
            <div class="card-data">
                <p class="card-value"><?php echo $conteoEstadosPedidos['borrador']; ?></p>
                <div class="progress-circle">
                    <svg viewBox="0 0 36 36" class="circular-chart">
                        <path class="circle-bg" d="M18 2.0845 a 15.9155 15.9155 0 0 1 0 31.831 a 15.9155 15.9155 0 0 1 0 -31.831" />
                        <path class="circle" stroke-dasharray="<?php echo $porcentajesEstadosPedidos['borrador']; ?>, 100" stroke="#ff6b6b" d="M18 2.0845 a 15.9155 15.9155 0 0 1 0 31.831 a 15.9155 15.9155 0 0 1 0 -31.831" />
                    </svg>
                    <span class="percentage"><?php echo $porcentajesEstadosPedidos['borrador']; ?>%</span>
                </div>
            </div>
        </div>
    </div>

    <div class="summary-card purple" data-summary-card="en-proceso" data-status-filter="en-proceso">
        <div class="card-icon"><i class="fas fa-credit-card"></i></div>
        <div class="card-content">
            <h3>Pedidos en Proceso</h3>
            <div class="card-data">
                <p class="card-value"><?php echo $conteoEstadosPedidos['en-proceso']; ?></p>
                <div class="progress-circle">
                    <svg viewBox="0 0 36 36" class="circular-chart">
                        <path class="circle-bg" d="M18 2.0845 a 15.9155 15.9155 0 0 1 0 31.831 a 15.9155 15.9155 0 0 1 0 -31.831" />
                        <path class="circle" stroke-dasharray="<?php echo $porcentajesEstadosPedidos['en-proceso']; ?>, 100" stroke="#8819d2" d="M18 2.0845 a 15.9155 15.9155 0 0 1 0 31.831 a 15.9155 15.9155 0 0 1 0 -31.831" />
                    </svg>
                    <span class="percentage"><?php echo $porcentajesEstadosPedidos['en-proceso']; ?>%</span>
                </div>
            </div>
        </div>
    </div>

    <div class="summary-card negative" data-summary-card="pago-incompleto" data-status-filter="pago-incompleto">
        <div class="card-icon"><i class="fas fa-exclamation-circle"></i></div>
        <div class="card-content">
            <h3>Pedidos Incompletos</h3>
            <div class="card-data">
                <p class="card-value"><?php echo $conteoEstadosPedidos['pago-incompleto']; ?></p>
                <div class="progress-circle">
                    <svg viewBox="0 0 36 36" class="circular-chart">
                        <path class="circle-bg" d="M18 2.0845 a 15.9155 15.9155 0 0 1 0 31.831 a 15.9155 15.9155 0 0 1 0 -31.831" />
                        <path class="circle" stroke-dasharray="<?php echo $porcentajesEstadosPedidos['pago-incompleto']; ?>, 100" stroke="#ff6b6b" d="M18 2.0845 a 15.9155 15.9155 0 0 1 0 31.831 a 15.9155 15.9155 0 0 1 0 -31.831" />
                    </svg>
                    <span class="percentage"><?php echo $porcentajesEstadosPedidos['pago-incompleto']; ?>%</span>
                </div>
            </div>
        </div>
    </div>
</div>

<div class="summary-cards" <?php echo $permiteConsultar ? '' : 'hidden'; ?>>
    <div class="summary-card expenses" data-summary-card="pago-no-encontrado" data-status-filter="pago-no-encontrado">
        <div class="card-icon"><i class="fas fa-ban"></i></div>
        <div class="card-content">
            <h3>Pedidos no Encontrados</h3>
            <div class="card-data">
                <p class="card-value"><?php echo $conteoEstadosPedidos['pago-no-encontrado']; ?></p>
                <div class="progress-circle">
                    <svg viewBox="0 0 36 36" class="circular-chart">
                        <path class="circle-bg" d="M18 2.0845 a 15.9155 15.9155 0 0 1 0 31.831 a 15.9155 15.9155 0 0 1 0 -31.831" />
                        <path class="circle" stroke-dasharray="<?php echo $porcentajesEstadosPedidos['pago-no-encontrado']; ?>, 100" stroke="#64748b" d="M18 2.0845 a 15.9155 15.9155 0 0 1 0 31.831 a 15.9155 15.9155 0 0 1 0 -31.831" />
                    </svg>
                    <span class="percentage"><?php echo $porcentajesEstadosPedidos['pago-no-encontrado']; ?>%</span>
                </div>
            </div>
        </div>
    </div>

    <div class="summary-card check" data-summary-card="pago-procesado" data-status-filter="procesados">
        <div class="card-icon"><i class="fas fa-check-circle"></i></div>
        <div class="card-content">
            <h3>Pedidos Procesados</h3>
            <div class="card-data">
                <p class="card-value"><?php echo $conteoEstadosPedidos['pago-procesado']; ?></p>
                <div class="progress-circle">
                    <svg viewBox="0 0 36 36" class="circular-chart">
                        <path class="circle-bg" d="M18 2.0845 a 15.9155 15.9155 0 0 1 0 31.831 a 15.9155 15.9155 0 0 1 0 -31.831" />
                        <path class="circle" stroke-dasharray="<?php echo $porcentajesEstadosPedidos['pago-procesado']; ?>, 100" stroke="#21f33d" d="M18 2.0845 a 15.9155 15.9155 0 0 1 0 31.831 a 15.9155 15.9155 0 0 1 0 -31.831" />
                    </svg>
                    <span class="percentage"><?php echo $porcentajesEstadosPedidos['pago-procesado']; ?>%</span>
                </div>
            </div>
        </div>
    </div>
</div>

<div class="table-section" <?php echo $permiteConsultar ? '' : 'hidden'; ?>>
    <div class="section-header">
        <h2>Listar Pedidos</h2>
        <div class="filters-section">
            <div class="filter-options">
                <select id="statusFilter" class="select-filter">
                    <option value="">Todos los estatus</option>
                    <option value="borrador">Borrador</option>
                    <option value="en-proceso">En Proceso</option>
                    <option value="pago-incompleto">Pago Incompleto</option>
                    <option value="pago-no-encontrado">Pago no Encontrado</option>
                    <option value="pago-procesado">Pago Procesado</option>
                    <option value="pagada-presencialmente">Pagada en Oficina</option>
                    <option value="procesados">Procesados (incluye pagos presenciales)</option>
                </select>
            </div>
        </div>
        <div class="section-actions">
            <button class="btn-table-superior btn-ayuda" title="Visualizar Ayuda">
                <img src="assets/img/info-ayuda.svg">
            </button>
        </div>
    </div>

    <table id="tablaPedidos" class="table-info" data-pedidos-server-rendered data-datatable data-page-length="10" data-datatable-order='[[0, "desc"]]' data-datatable-no-order="5" data-datatable-no-search="5">
        <thead>
            <tr>
                <th>Fecha</th>
                <th>N° de Pedido</th>
                <th>Cliente</th>
                <th>Estatus</th>
                <th>Total</th>
                <th>Acciones</th>
            </tr>
        </thead>
        <tbody>
            <?php foreach ($facturas as $pedido): ?>
                <?php
                $idPedido = (int)($pedido['id_factura'] ?? 0);
                $fechaRaw = (string)($pedido['fecha'] ?? '');
                $timestampFecha = strtotime($fechaRaw);
                $fechaVisible = $timestampFecha !== false ? date('d/m/Y', $timestampFecha) : $fechaRaw;
                $fechaOrden = $timestampFecha !== false ? date('Y-m-d', $timestampFecha) : $fechaRaw;
                $estado = (string)($pedido['estatus'] ?? '');
                $estadoNormalizado = strtolower($estado);
                $estadoResumen = (string)($pedido['estatus_resumen'] ?? $estado);
                $estadoPago = (string)($pedido['estatus_pago'] ?? '');
                $estadoBadge = (strpos($estadoNormalizado, 'anul') !== false || strpos($estadoNormalizado, 'cancel') !== false)
                    ? 'bg-danger'
                    : (($estado === 'Pagada en Oficina' || $estado === 'Pago Procesado' || $estadoPago === 'Pago Procesado')
                        ? 'bg-success'
                        : (($estado === 'Borrador' || $estadoPago !== '') ? 'bg-warning' : 'bg-secondary'));
                $estaAnulada = strpos($estadoNormalizado, 'anul') !== false || strpos($estadoNormalizado, 'cancel') !== false;
                $estaPagada = $estado === 'Pagada en Oficina' || $estado === 'Pago Procesado' || $estadoPago === 'Pago Procesado';
                $puedeGestionarBorrador = $estado === 'Borrador' && $estadoPago !== 'En Proceso';
                $pagosPedido = is_array($pedido['pagos'] ?? null) ? $pedido['pagos'] : [];
                $tienePagoProcesado = false;
                foreach ($pagosPedido as $pagoPedido) {
                    if (is_array($pagoPedido) && ($pagoPedido['estatus'] ?? '') === 'Pago Procesado') {
                        $tienePagoProcesado = true;
                        break;
                    }
                }
                $productosPedido = is_array($pedido['productos'] ?? null) ? $pedido['productos'] : [];
                $totalBase = 0.0;
                foreach ($productosPedido as $productoPedido) {
                    $totalBase += (float)($productoPedido['precio'] ?? 0) * (int)($productoPedido['cantidad'] ?? 0);
                }
                $descuentoPedido = min(100, max(0, (float)($pedido['descuento'] ?? 0)));
                $totalPedido = ($totalBase * (1 - $descuentoPedido / 100) * 1.16) * (float)$tasaPedidos;
                $idPlantillaDetalle = 'pedidoDetalle' . $idPedido;
                ?>
                <tr data-summary-status="<?php echo $escapar($estadoResumen); ?>">
                    <td data-order="<?php echo $escapar($fechaOrden); ?>">
                        <span class="campo-texto">
                            <?php echo $escapar($fechaVisible); ?>
                        </span>
                    </td>
                    <td>
                        <span class="campo-texto">
                            <?php echo $escapar('#' . $idPedido); ?>
                        </span>
                    </td>
                    <td>
                        <span class="campo-texto">
                            <?php echo $escapar($pedido['cliente'] ?? 'Cliente no registrado'); ?>
                        </span>
                    </td>
                    <td>
                        <span class="role-badge <?php echo $estadoBadge; ?>">
                            <?php echo $escapar($estadoResumen); ?>
                        </span>
                    </td>
                    <td data-order="<?php echo $escapar(number_format($totalPedido, 2, '.', '')); ?>">
                        <span class="campo-texto">
                            <strong><?php echo $formatearMonto($totalPedido); ?> Bs</strong>
                        </span>
                    </td>
                    <td class="action-buttons">
                        <div class="pedido-action-group">
                        <button
                            type="button"
                            class="pedido-detallar btn-action btn-detallar"
                            title="Detallar Pedidos"
                            data-detalle="<?php echo $escapar($idPlantillaDetalle); ?>"
                            data-pedido="<?php echo $escapar($idPedido); ?>">
                            <img src="assets/img/eye.svg">
                        </button>
                        <?php if ($puedeGestionarBorrador && !$estaAnulada): ?>
                            <form action="?pagina=PasareladePago" method="POST">
                                <input type="hidden" name="id_factura" value="<?php echo $escapar($idPedido); ?>">
                                <button type="submit" class="btn-action btn-more" title="Incluir Pagos">
                                    <img src="assets/img/credit-card.svg">
                                </button>
                            </form>
                            <button type="button" class="btn-action btn-anular pedido-cancelar" title="Anular Pedidos" data-id="<?php echo $escapar($idPedido); ?>">
                                <img src="assets/img/circle-x.svg">
                            </button>
                        <?php elseif ($estaPagada): ?>
                            <form action="" method="POST">
                                <input type="hidden" name="descargarFactura" value="<?php echo $escapar($idPedido); ?>">
                                <button type="submit" class="btn-action btn-more" title="Descargar Pedidos">
                                    <img src="assets/img/download.svg">
                                </button>
                            </form>
                        <?php endif; ?>
                        </div>
                        <template id="<?php echo $escapar($idPlantillaDetalle); ?>">
                            <div class="pedido-client-info">
                                <div><strong>Cliente:</strong> <?php echo $escapar($pedido['cliente'] ?? 'Cliente no registrado'); ?></div>
                                <div><strong>Cédula:</strong> <?php echo $escapar($pedido['cedula'] ?? ''); ?></div>
                                <div><strong>Teléfono:</strong> <?php echo $escapar($pedido['telefono'] ?? ''); ?></div>
                                <div><strong>Dirección:</strong> <?php echo $escapar($pedido['direccion'] ?? ''); ?></div>
                                <div><strong>Fecha:</strong> <?php echo $escapar($fechaVisible); ?></div>
                                <div><strong>Estatus:</strong> <?php echo $escapar($estadoResumen); ?></div>
                                <div><strong>Descuento:</strong> <?php echo $escapar($descuentoPedido); ?>%</div>
                            </div>

                            <?php if ($estaAnulada): ?>
                                <div class="alert alert-danger"><strong>Anulada:</strong> La factura ha sido anulada.</div>
                            <?php elseif ($tienePagoProcesado || $estadoPago === 'Pago Procesado'): ?>
                                <div class="alert alert-success"><strong>Pago Procesado:</strong> El pago se procesó correctamente.</div>
                            <?php elseif ($estadoPago === 'En Proceso'): ?>
                                <div class="alert alert-info"><strong>En Proceso:</strong> El pago está siendo validado. Por favor, espere la confirmación.</div>
                            <?php elseif ($estado === 'Borrador'): ?>
                                <div class="alert alert-warning"><strong>Borrador:</strong> El pago aún no ha sido enviado para validación.</div>
                            <?php elseif ($estadoPago === 'Pago Incompleto'): ?>
                                <div class="alert alert-danger"><strong>Pago Incompleto:</strong> <?php echo $escapar($pedido['observaciones_pago'] ?? ''); ?></div>
                            <?php elseif ($estadoPago === 'Pago No Encontrado'): ?>
                                <div class="alert alert-danger"><strong>Pago no Encontrado:</strong> <?php echo $escapar($pedido['observaciones_pago'] ?? ''); ?></div>
                            <?php elseif ($estaPagada): ?>
                                <div class="alert alert-success"><strong>Pago Procesado:</strong> El pago se procesó correctamente.</div>
                            <?php endif; ?>

                            <div class="table-responsive">
                                <table class="table-info pedido-products-table">
                                    <thead>
                                        <tr>
                                            <th>Producto</th>
                                            <th>Modelo</th>
                                            <th>Marca</th>
                                            <th>Cantidad</th>
                                            <th>Precio Unitario</th>
                                        </tr>
                                    </thead>
                                    <tbody>
                                        <?php if ($productosPedido === []): ?>
                                            <tr><td colspan="5">Esta factura no tiene productos registrados.</td></tr>
                                        <?php else: ?>
                                            <?php foreach ($productosPedido as $productoPedido): ?>
                                                <?php
                                                $nombreProducto = (string)($productoPedido['producto'] ?? '');
                                                if (!empty($productoPedido['id_combo'])) {
                                                    $nombreProducto .= ' (Combo: ' . (string)($productoPedido['nombre_combo'] ?? ('#' . $productoPedido['id_combo'])) . ')';
                                                }
                                                ?>
                                                <tr>
                                                    <td><?php echo $escapar($nombreProducto); ?></td>
                                                    <td><?php echo $escapar($productoPedido['modelo'] ?? ''); ?></td>
                                                    <td><?php echo $escapar($productoPedido['marca'] ?? ''); ?></td>
                                                    <td><?php echo $escapar($productoPedido['cantidad'] ?? 0); ?></td>
                                                    <td><?php echo $formatearMonto((float)($productoPedido['precio'] ?? 0) * (float)$tasaPedidos); ?> Bs.</td>
                                                </tr>
                                            <?php endforeach; ?>
                                        <?php endif; ?>
                                    </tbody>
                                </table>
                            </div>

                            <div class="pedido-detail-total"><strong>Total con impuestos:</strong> <?php echo $formatearMonto($totalPedido); ?> Bs.</div>
                        </template>
                    </td>
                </tr>
            <?php endforeach; ?>
        </tbody>
    </table>
</div>

<div id="pedidoDetallesModal" class="modal modal-container">
    <div class="modal-broad">
        <div class="background-blue">
            <div class="modal-header-content">
                <div class="modal-icon background-blue">
                    <i class="fas fa-eye"></i>
                </div>
                <div class="modal-title-content">
                    <h2 id="pedidoDetallesTitulo">Detallar Pedido</h2>
                    <p>Información completa del pedido seleccionado</p>
                </div>
                <button type="button" class="close-modal" data-cerrar-detalle aria-label="Cerrar">&times;</button>
            </div>
        </div>
        <div class="modal-body" id="pedidoDetallesContenido"></div>
    </div>
</div>

<!-- Modal para Anular Pedido -->
<div id="anularModal" class="modal modal-container">
    <div class="modal-narrow">
        <div class="background-red">
            <div class="modal-header-content">
                <div class="modal-icon background-red">
                    <i class="fas fa-exclamation-triangle"></i>
                </div>
                <div class="modal-title-content">
                    <h2>Anular Pedido</h2>
                    <p>Confirmación de anulación de pedido</p>
                </div>
                <button type="button" class="btn-help red" title="Ayuda para Anular Pedidos" data-contexto="anular">
                    <img src="assets/img/info-ayuda.svg" alt="Ayuda">
                </button>
            </div>
        </div>
        <div class="modal-body">
            <div class="content-eliminacion">
                <div class="quest-icon">
                    <i class="fas fa-exclamation-circle"></i>
                </div>
                <h3>¿Está seguro de anular este pedido?</h3>
                <p>Esta acción no se puede deshacer y afectará el inventario del sistema.</p>

                <div class="info-eliminacion">
                    <div class="info-row">
                        <label>Número del Pedido:</label>
                        <span id="anularPedido"></span>
                    </div>
                </div>

                <div class="modal-footer-content">
                    <button type="button" class="btn-confirmar btn-cancel" data-cerrar-anular>
                        <i class="fas fa-times"></i> Cancelar
                    </button>
                    <button type="button" class="btn-confirmar btn-danger" data-confirmar-anulacion>
                        <i class="fas fa-check"></i> Anular
                    </button>
                </div>
            </div>
        </div>
    </div>
</div>

<style>
    #tablaPedidos .action-buttons { min-width: 190px; white-space: nowrap; }
    #tablaPedidos .pedido-action-group { display: inline-flex; flex-flow: row nowrap; align-items: center; justify-content: center; gap: 5px; }
    #tablaPedidos .pedido-action-group form { display: inline-flex; margin: 0; }
    #tablaPedidos .pedido-action-group > * { margin: 0; }
    #tablaPedidos .pedido-action-group .text-muted { padding: 0 6px; }
    #pedidoDetallesModal { display: none; position: fixed; inset: 0; z-index: 1050; align-items: center; justify-content: center; padding: 20px; background: rgba(15, 23, 42, .65); }
    #pedidoDetallesModal .pedido-modal-content { width: min(94vw, 1000px); max-width: 1000px; max-height: 90vh; overflow-y: auto; margin: 0; }
    #pedidoDetallesModal .modal-header { position: sticky; top: 0; z-index: 1; }
    #pedidoDetallesModal .close-modal { background: transparent; border: 0; line-height: 1; }
    #pedidoDetallesModal .modal-body { overflow-x: hidden; }
    #pedidoDetallesModal .table-responsive { overflow-x: auto; }
    #pedidoDetallesModal table { width: 100%; border-collapse: collapse; }
    #pedidoDetallesModal th, #pedidoDetallesModal td { padding: 10px 12px; border: 1px solid #e5e7eb; text-align: left; }
    #pedidoDetallesModal .pedido-client-info { display: grid; grid-template-columns: repeat(auto-fit, minmax(220px, 1fr)); gap: 10px; margin-bottom: 16px; }
    #pedidoDetallesModal .pedido-products-table { margin: 10px 0; }
    #pedidoDetallesModal .pedido-detail-total { margin-top: 12px; text-align: right; font-size: 1.1rem; }
    #pedidoDetallesModal .alert { margin: 12px 0; padding: 12px 14px; border-radius: 6px; }
    #pedidoDetallesModal .alert-warning { background: #fff3cd; color: #664d03; }
    #pedidoDetallesModal .alert-info { background: #cff4fc; color: #055160; }
    #pedidoDetallesModal .alert-success { background: #d1e7dd; color: #0f5132; }
    #pedidoDetallesModal .alert-danger { background: #f8d7da; color: #842029; }
    #pedidoDetallesModal .alert-secondary { background: #e2e3e5; color: #41464b; }
    #pedidoDetallesModal .btn-primary { background: #0d6efd; }
    @media (max-width: 700px) {
        #tablaPedidos .action-buttons { min-width: 150px; }
        #tablaPedidos .pedido-action-group { gap: 3px; }
        #pedidoDetallesModal { padding: 10px; }
        #pedidoDetallesModal .pedido-modal-content { width: 100%; max-height: 95vh; }
    }
</style>

<script>
    // Funciones para el modal de creación de pedidos
    let orderProducts = [];

    function openCreateOrderModal() {
        document.getElementById('createOrderModal').style.display = 'block';
        // Establecer fecha actual por defecto
        document.getElementById('fecha').valueAsDate = new Date();
    }

    function closeCreateOrderModal() {
        document.getElementById('createOrderModal').style.display = 'none';
        document.getElementById('createOrderForm').reset();
        orderProducts = [];
        updateProductsTable();
    }

    function addProduct() {
        const productoSelect = document.getElementById('producto');
        const cantidadInput = document.getElementById('cantidad');
        
        const productoId = productoSelect.value;
        const productoNombre = productoSelect.options[productoSelect.selectedIndex].text;
        const cantidad = parseInt(cantidadInput.value);
        
        if (!productoId || cantidad <= 0) {
            alert('Por favor, seleccione un producto y una cantidad válida');
            return;
        }
        
        // Extraer precio del texto del producto
        const precioTexto = productoNombre.split('-')[1].trim().replace('$', '');
        const precio = parseFloat(precioTexto);
        const nombre = productoNombre.split('-')[0].trim();
        
        // Verificar si el producto ya está en la lista
        const existingIndex = orderProducts.findIndex(p => p.id === productoId);
        if (existingIndex >= 0) {
            orderProducts[existingIndex].cantidad += cantidad;
            orderProducts[existingIndex].subtotal = orderProducts[existingIndex].cantidad * orderProducts[existingIndex].precio;
        } else {
            orderProducts.push({
                id: productoId,
                nombre: nombre,
                precio: precio,
                cantidad: cantidad,
                subtotal: precio * cantidad
            });
        }
        
        updateProductsTable();
        productoSelect.value = '';
        cantidadInput.value = 1;
    }

    function removeProduct(index) {
        orderProducts.splice(index, 1);
        updateProductsTable();
    }

    function updateProductsTable() {
        const tbody = document.getElementById('productsTableBody');
        tbody.innerHTML = '';
        
        let total = 0;
        
        orderProducts.forEach((product, index) => {
            total += product.subtotal;
            const row = document.createElement('tr');
            row.innerHTML = `
                <td>${product.nombre}</td>
                <td>$${product.precio.toFixed(2)}</td>
                <td>${product.cantidad}</td>
                <td>$${product.subtotal.toFixed(2)}</td>
                <td>
                    <button type="button" class="btn-action btn-delete" onclick="removeProduct(${index})">
                        <i class="fas fa-trash"></i>
                    </button>
                </td>
            `;
            tbody.appendChild(row);
        });
        
        document.getElementById('totalAmount').textContent = '$' + total.toFixed(2);
    }

    function submitOrder() {
        const form = document.getElementById('createOrderForm');
        const cliente = form.querySelector('#cliente').value;
        const fecha = form.querySelector('#fecha').value;
        const estatus = form.querySelector('#estatus').value;
        const descuento = form.querySelector('#descuento').value;
        
        if (!cliente || !fecha || !estatus) {
            alert('Por favor, complete todos los campos obligatorios');
            return;
        }
        
        if (orderProducts.length === 0) {
            alert('Por favor, agregue al menos un producto al pedido');
            return;
        }
        
        const formData = new FormData();
        formData.append('accion', 'registrar');
        formData.append('cliente', cliente);
        formData.append('fecha', fecha);
        formData.append('estatus', estatus);
        formData.append('descuento', descuento);
        
        orderProducts.forEach((product, index) => {
            formData.append(`id_producto[${index}]`, product.id);
            formData.append(`cantidad[${index}]`, product.cantidad);
        });
        
        fetch('', {
            method: 'POST',
            body: formData
        })
        .then(response => response.json())
        .then(data => {
            if (data && data.status === 'success') {
                alert('Pedido registrado correctamente');
                closeCreateOrderModal();
                location.reload();
            } else {
                alert('Error al registrar pedido: ' + (data.message || 'Error desconocido'));
            }
        })
        .catch(error => {
            console.error('Error:', error);
            alert('Error al registrar pedido. Por favor, intente nuevamente.');
        });
    }

    // Event listeners para el modal de creación
    document.addEventListener('DOMContentLoaded', function () {
        const createModal = document.getElementById('createOrderModal');
        if (createModal) {
            const closeButton = createModal.querySelector('.close-modal');
            if (closeButton) {
                closeButton.addEventListener('click', closeCreateOrderModal);
            }
            createModal.addEventListener('click', function (event) {
                if (event.target === createModal) {
                    closeCreateOrderModal();
                }
            });
        }
    });
</script>

<?php
$contenido_pagina = ob_get_clean();
require_once __DIR__ . '/dashboard_base.php';
?>