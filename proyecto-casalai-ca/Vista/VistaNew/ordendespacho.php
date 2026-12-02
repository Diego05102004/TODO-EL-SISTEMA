<?php
if (session_status() === PHP_SESSION_NONE) {
    session_start();
}

if (!isset($_SESSION['name'])) {
    header('Location: ../..');
    exit;
}

require_once __DIR__ . '/../../Modelo/Config/Auth.php';
use Usuario\ProyectoCasalaiCa\Config\Auth;

if (!Auth::validateToken() && isset($_SESSION['id_usuario'], $_SESSION['nombre_rol'])) {
    try {
        $token = Auth::generateToken($_SESSION['id_usuario'], $_SESSION['nombre_rol']);
        Auth::setTokenCookie($token);
    } catch (Exception $e) {
        error_log('Error al generar JWT en órdenes de despacho: ' . $e->getMessage());
    }
}

$idRol = $_SESSION['id_rol'] ?? 0;
$esSuperUsuario = ($_SESSION['nombre_rol'] ?? '') === 'SuperUsuario';
$tienePermisoIngresar =
    $esSuperUsuario ||
    (($permisosUsuarioEntrar[$idRol][14]['ingresar'] ?? false) === true) ||
    (($permisosUsuario['ingresar'] ?? false) === true);
$tienePermisoConsultar =
    $esSuperUsuario ||
    (($permisosUsuarioEntrar[$idRol][14]['consultar'] ?? false) === true) ||
    (($permisosUsuario['consultar'] ?? false) === true);

if (!$tienePermisoIngresar) {
    header('Location: ?pagina=acceso-denegado');
    exit;
}

$pagina_actual = 'ordendespacho';
$titulo_pagina = 'Gestionar Ordenes de Despacho';
ob_start();
?>

<?php
// Cálculos previos para summary cards
$ordenes = is_array($ordendespacho ?? null) ? $ordendespacho : [];
$total_ordenes = count($ordenes);
$ordenes_pendientes = count(array_filter($ordenes, function ($orden) {
    return ($orden['estado'] ?? '') === 'Por Entregar';
}));
$ordenes_completadas = count(array_filter($ordenes, function ($orden) {
    return ($orden['estado'] ?? '') === 'Entregada';
}));

// Calcular porcentajes
$porcentaje_pendientes = $total_ordenes > 0 ? round(($ordenes_pendientes / $total_ordenes) * 100) : 0;
$porcentaje_completados = $total_ordenes > 0 ? round(($ordenes_completadas / $total_ordenes) * 100) : 0;
?>

<script src="assets/public/js/jquery-3.7.1.min.js"></script>
<?php if ($tienePermisoConsultar): ?>
<script src="assets/javascript/datatable.js"></script>
<script defer src="assets/javascript/ordendespacho.js?v=<?php echo filemtime(__DIR__ . '/../../assets/javascript/ordendespacho.js'); ?>"></script>
<?php endif; ?>
<link rel="stylesheet" href="assets/styles/cards.css?v=<?php echo filemtime(__DIR__ . '/../../assets/styles/cards.css'); ?>">
<style>[hidden] { display: none !important; }</style>

<p role="status" <?php echo $tienePermisoConsultar ? 'hidden' : ''; ?>>Tienes acceso a esta vista, pero no tienes permiso para consultar las órdenes de despacho.</p>
<!-- Summary Cards para Despachos -->
<div class="summary-cards" <?php echo $tienePermisoConsultar ? '' : 'hidden'; ?>>
    <div class="summary-card sales" data-summary-card="total" data-status-filter="">
        <div class="card-icon"><i class="fas fa-box"></i></div>
        <div class="card-content">
            <h3>Total Ordenes</h3>
            <div class="card-data">
                <p class="card-value"><?php echo $total_ordenes; ?></p>
            </div>
        </div>
    </div>

    <div class="summary-card expenses" data-summary-card="pending" data-status-filter="pending">
        <div class="card-icon"><i class="fas fa-clock"></i></div>
        <div class="card-content">
            <h3>Órdenes por Entregar</h3>
            <div class="card-data">
                <p class="card-value"><?php echo $ordenes_pendientes; ?></p>
                <div class="progress-circle">
                    <svg viewBox="0 0 36 36" class="circular-chart">
                        <path class="circle-bg" d="M18 2.0845 a 15.9155 15.9155 0 0 1 0 31.831 a 15.9155 15.9155 0 0 1 0 -31.831" />
                        <path class="circle" stroke-dasharray="<?php echo $porcentaje_pendientes; ?>, 100" stroke="#ff6b6b" d="M18 2.0845 a 15.9155 15.9155 0 0 1 0 31.831 a 15.9155 15.9155 0 0 1 0 -31.831" />
                    </svg>
                    <span class="percentage"><?php echo $porcentaje_pendientes; ?>%</span>
                </div>
            </div>
        </div>
    </div>

    <div class="summary-card check" data-summary-card="completed" data-status-filter="completed">
        <div class="card-icon"><i class="fas fa-check-circle"></i></div>
        <div class="card-content">
            <h3>Órdenes Entregadas</h3>
            <div class="card-data">
                <p class="card-value"><?php echo $ordenes_completadas; ?></p>
                <div class="progress-circle">
                    <svg viewBox="0 0 36 36" class="circular-chart">
                        <path class="circle-bg" d="M18 2.0845 a 15.9155 15.9155 0 0 1 0 31.831 a 15.9155 15.9155 0 0 1 0 -31.831" />
                        <path class="circle" stroke-dasharray="<?php echo $porcentaje_completados; ?>, 100" stroke="#21f33d" d="M18 2.0845 a 15.9155 15.9155 0 0 1 0 31.831 a 15.9155 15.9155 0 0 1 0 -31.831" />
                    </svg>
                    <span class="percentage"><?php echo $porcentaje_completados; ?>%</span>
                </div>
            </div>
        </div>
    </div>
</div>

<!-- Usuarios Section -->
<div class="table-section" <?php echo $tienePermisoConsultar ? '' : 'hidden'; ?>>
    <div class="section-header">
        <h2>Listar Ordenes de Despacho</h2>
        <div class="filters-section">
            <div class="filter-options">
                <select id="statusFilter" class="select-filter">
                    <option value="">Todos los estatus</option>
                    <option value="pending">Por Entregar</option>
                    <option value="completed">Entregada</option>
                </select>
            </div>
        </div>
        <div class="section-actions">
            <button class="btn-table-superior btn-ayuda" title="Visualizar Ayuda">
                <img src="assets/img/info-ayuda.svg">
            </button>
        </div>
    </div>

    <table id="tablaOrdenesDespacho" class="table-info" data-datatable data-page-length="10" data-datatable-order='[[0, "desc"]]' data-datatable-no-order="5" data-datatable-no-search="5">
        <thead>
            <tr>
                <th>Fecha</th>
                <th>Nº Orden <br> de Despacho</th>
                <th>Orden de <br> Compra</th>
                <th>Cliente</th>
                <th>Estatus</th>
                <th>Acciones</th>
            </tr>
        </thead>
        <tbody>
            <?php foreach ($ordenes as $orden): ?>
                    <?php
                    $fechaRaw = (string)($orden['fecha_despacho'] ?? '');
                    $fechaTimestamp = strtotime($fechaRaw);
                    $fechaOrden = $fechaTimestamp !== false ? date('d/m/Y', $fechaTimestamp) : $fechaRaw;
                    $fechaOrdenable = $fechaTimestamp !== false ? date('Y-m-d H:i:s', $fechaTimestamp) : $fechaRaw;
                    $productosJson = json_encode(
                        $orden['productos'] ?? [],
                        JSON_HEX_APOS | JSON_HEX_QUOT | JSON_HEX_TAG | JSON_HEX_AMP | JSON_INVALID_UTF8_SUBSTITUTE
                    );
                    ?>
                    <tr data-id="<?php echo htmlspecialchars((string)$orden['id_orden_despachos'], ENT_QUOTES, 'UTF-8'); ?>"
                        data-summary-status="<?php echo htmlspecialchars((string)($orden['estado'] ?? ''), ENT_QUOTES, 'UTF-8'); ?>">
                        <td data-order="<?php echo htmlspecialchars($fechaOrdenable, ENT_QUOTES, 'UTF-8'); ?>">
                            <span class="campo-texto"><?php echo htmlspecialchars($fechaOrden, ENT_QUOTES, 'UTF-8'); ?></span>
                        </td>
                        <td>
                            <span class="campo-texto"><?php echo htmlspecialchars((string)$orden['id_orden_despachos'], ENT_QUOTES, 'UTF-8'); ?></span>
                        </td>
                        <td>
                            <span class="campo-texto"><?php echo htmlspecialchars((string)$orden['id_factura'], ENT_QUOTES, 'UTF-8'); ?></span>
                        </td>
                        <td>
                            <span class="campo-texto"><?php echo htmlspecialchars((string)($orden['cliente'] ?? ''), ENT_QUOTES, 'UTF-8'); ?></span>
                        </td>
                        <td>
                            <span class="role-badge"><?php echo htmlspecialchars((string)($orden['estado'] ?? ''), ENT_QUOTES, 'UTF-8'); ?></span>
                        </td>
                        <td class="action-buttons">
                            <button
                                type="button"
                                class="btn-action btn-detallar"
                                data-order-action="detail"
                                data-order-id="<?php echo htmlspecialchars((string)$orden['id_orden_despachos'], ENT_QUOTES, 'UTF-8'); ?>"
                                data-invoice-id="<?php echo htmlspecialchars((string)$orden['id_factura'], ENT_QUOTES, 'UTF-8'); ?>"
                                data-client="<?php echo htmlspecialchars((string)($orden['cliente'] ?? ''), ENT_QUOTES, 'UTF-8'); ?>"
                                data-cedula="<?php echo htmlspecialchars((string)($orden['cedula'] ?? ''), ENT_QUOTES, 'UTF-8'); ?>"
                                data-date="<?php echo htmlspecialchars($fechaOrden, ENT_QUOTES, 'UTF-8'); ?>"
                                data-products="<?php echo htmlspecialchars($productosJson ?: '[]', ENT_QUOTES, 'UTF-8'); ?>"
                                title="Detallar Ordenes de Despacho"
                                aria-label="Ver detalles de la orden <?php echo htmlspecialchars((string)$orden['id_orden_despachos'], ENT_QUOTES, 'UTF-8'); ?>">
                                <img src="assets/img/eye.svg" alt="">
                            </button>
                            <?php if (!in_array(($orden['estado'] ?? ''), ['Entregada', 'Anulada'], true)): ?>
                                <button
                                    type="button"
                                    class="btn-action btn-more btn-marcar"
                                    data-order-action="confirm"
                                    data-order-id="<?php echo htmlspecialchars((string)$orden['id_orden_despachos'], ENT_QUOTES, 'UTF-8'); ?>"
                                    data-order-status="<?php echo htmlspecialchars((string)($orden['estado'] ?? ''), ENT_QUOTES, 'UTF-8'); ?>"
                                    data-client="<?php echo htmlspecialchars((string)($orden['cliente'] ?? ''), ENT_QUOTES, 'UTF-8'); ?>"
                                    data-cedula="<?php echo htmlspecialchars((string)($orden['cedula'] ?? ''), ENT_QUOTES, 'UTF-8'); ?>"
                                    title="Marcar Ordenes de Despacho"
                                    aria-label="Confirmar despacho de la orden <?php echo htmlspecialchars((string)$orden['id_orden_despachos'], ENT_QUOTES, 'UTF-8'); ?>">
                                    <img src="assets/img/check.svg" alt="">
                                </button>
                            <?php endif; ?>
                            <button
                                type="button"
                                class="btn-action btn-more btn-descargar"
                                data-order-action="download"
                                data-order-id="<?php echo htmlspecialchars((string)$orden['id_orden_despachos'], ENT_QUOTES, 'UTF-8'); ?>"
                                title="Descargar Ordenes de Despacho"
                                aria-label="Descargar orden <?php echo htmlspecialchars((string)$orden['id_orden_despachos'], ENT_QUOTES, 'UTF-8'); ?> en PDF">
                                <img src="assets/img/download.svg" alt="">
                            </button>
                            <?php if ($esSuperUsuario && !in_array(($orden['estado'] ?? ''), ['Entregada', 'Anulada'], true)): ?>
                                <button
                                    type="button"
                                    class="btn-action btn-anular"
                                    data-order-action="cancel"
                                    data-order-id="<?php echo htmlspecialchars((string)$orden['id_orden_despachos'], ENT_QUOTES, 'UTF-8'); ?>"
                                    data-client="<?php echo htmlspecialchars((string)($orden['cliente'] ?? ''), ENT_QUOTES, 'UTF-8'); ?>"
                                    data-cedula="<?php echo htmlspecialchars((string)($orden['cedula'] ?? ''), ENT_QUOTES, 'UTF-8'); ?>"
                                    title="Anular Ordenes de Despacho"
                                    aria-label="Anular orden <?php echo htmlspecialchars((string)$orden['id_orden_despachos'], ENT_QUOTES, 'UTF-8'); ?>">
                                    <img src="assets/img/circle-x.svg" alt="">
                                </button>
                            <?php endif; ?>
                        </td>
                    </tr>
            <?php endforeach; ?>
        </tbody>
    </table>
</div>

<div id="detalleOrdenModal" class="modal modal-container" aria-hidden="true">
    <div class="modal-broad" role="dialog" aria-modal="true" aria-labelledby="detalleOrdenTitulo">
        <div class="background-blue">
            <div class="modal-header-content">
                <div class="modal-icon background-blue">
                    <i class="fas fa-eye"></i>
                </div>
                <div class="modal-title-content">
                    <h2 id="detalleOrdenTitulo">Detallar Ordenes de Despacho</h2>
                    <p>Información del cliente y los productos de la orden de despacho</p>
                </div>
                <button type="button" class="close-modal" data-close-details aria-label="Cerrar">&times;</button>
            </div>
        </div>
        <div class="modal-body">
            <div class="od-order-summary">
                <div><strong>Nº Orden de Despacho:</strong> <span id="detalleOrdenId"></span></div>
                <div><strong>Orden de Compra:</strong> <span id="detalleFacturaId"></span></div>
                <div><strong>Fecha:</strong> <span id="detalleOrdenFecha"></span></div>
                <div><strong>Cliente:</strong> <span id="detalleOrdenCliente"></span></div>
                <div><strong>Cédula:</strong> <span id="detalleOrdenCedula"></span></div>
            </div>
            <h3 class="od-products-title">Productos</h3>
            <div class="table-responsive">
                <table class="table-info od-products-table">
                    <thead>
                        <tr>
                            <th>Código</th>
                            <th>Producto</th>
                            <th>Modelo</th>
                            <th>Marca</th>
                            <th>Serial</th>
                            <th>Cantidad</th>
                            <th>Precio unitario</th>
                            <th>Total</th>
                        </tr>
                    </thead>
                    <tbody id="detalleOrdenProductos"></tbody>
                </table>
            </div>
        </div>
    </div>
</div>

<div id="ordenStatusModal" class="modal modal-container" aria-hidden="true">
    <div class="modal-narrow">
        <div class="background-blue">
            <div class="modal-header-content">
                <div class="modal-icon background-blue">
                    <i class="fas fa-user-shield"></i>
                </div>
                <div class="modal-title-content">
                    <h2>Marcar Ordenes de Despacho</h2>
                    <p>Marcar el despacho como entregada</p>
                </div>
                <button type="button" class="btn-help blue" title="Ayuda para Cambiar el Estado" data-contexto="estatus">
                    <img src="assets/img/info-ayuda.svg" alt="Ayuda">
                </button>
            </div>
        </div>

        <div class="modal-body">
            <div class="content-status">
                <div class="status-icon">
                    <i class="fas fa-question-circle"></i>
                </div>
                <h3>¿Desea cambiar el estatus de esta orden de despacho?</h3>
                <p>El estado cambiará de Por Entregar a Entregada.</p>

                <div class="info-status">
                    <div class="info-row">
                        <label>N° Orden de Despacho:</label>
                        <span id="statusOrdenNumero"></span>
                    </div>
                    <div class="info-row">
                        <label>Cliente:</label>
                        <span id="statusClientName"></span>
                    </div>
                    <div class="info-row">
                        <label>Cédula:</label>
                        <span id="statusClientCedula"></span>
                    </div>
                </div>

                <div class="modal-footer-content">
                    <button type="button" class="btn-confirmar btn-cancel" data-close-modal="ordenStatusModal">
                        <i class="fas fa-times"></i> Cancelar
                    </button>
                    <button type="button" class="btn-confirmar btn-cambiar" id="confirmOrdenStatus">
                        <i class="fas fa-check"></i> Confirmar
                    </button>
                </div>
            </div>
        </div>
    </div>
</div>

<!-- Modal para Anular Despacho -->
<div id="anularModal" class="modal modal-container" aria-hidden="true">
    <div class="modal-narrow">
        <div class="background-red">
            <div class="modal-header-content">
                <div class="modal-icon background-red">
                    <i class="fas fa-exclamation-triangle"></i>
                </div>
                <div class="modal-title-content">
                    <h2>Anular Ordenes de Despacho</h2>
                    <p>Confirmación de anulación de orden de despacho</p>
                </div>
                <button type="button" class="btn-help red" title="Ayuda para Anular Ordenes de Despacho" data-contexto="eliminar">
                    <img src="assets/img/info-ayuda.svg" alt="Ayuda">
                </button>
            </div>
        </div>
        <div class="modal-body">
            <div class="content-eliminacion">
                <div class="quest-icon">
                    <i class="fas fa-exclamation-circle"></i>
                </div>
                <h3>¿Está seguro de anular esta orden de despacho?</h3>
                <p>La orden de despacho se anulará y ya no aparecerá en el listado.</p>

                <div class="info-eliminacion">
                    <div class="info-row">
                        <label>N° Orden de Despacho:</label>
                        <span id="anularOrdenNumero"></span>
                    </div>
                    <div class="info-row">
                        <label>Cliente:</label>
                        <span id="anularClienteDespacho"></span>
                    </div>
                    <div class="info-row">
                        <label>Cédula:</label>
                        <span id="anularCedulaDespacho"></span>
                    </div>
                </div>

                <div class="modal-footer-content">
                    <button type="button" class="btn-confirmar btn-cancel" data-close-modal="anularModal">
                        <i class="fas fa-times"></i> Cancelar
                    </button>
                    <button type="button" class="btn-confirmar btn-danger" id="confirmarAnulacionOrden">
                        <i class="fas fa-check"></i> Anular
                    </button>
                </div>
            </div>
        </div>
    </div>
</div>

<style>
    #detalleOrdenModal .close-modal {
        flex: 0 0 auto;
        padding: 0 6px;
        border: 0;
        background: transparent;
        color: #fff;
        line-height: 1;
    }

    .od-order-summary {
        display: grid;
        grid-template-columns: repeat(auto-fit, minmax(220px, 1fr));
        gap: 12px 20px;
        margin-bottom: 24px;
        padding: 18px;
        border-radius: 10px;
        background: #f4f8fc;
    }

    .od-products-title {
        margin: 0 0 12px;
        color: #2d3748;
        font-size: 1.1rem;
    }

    .od-products-table {
        min-width: 760px;
    }
</style>

<?php
$contenido_pagina = ob_get_clean();
require_once __DIR__ . '/dashboard_base.php';
?>
