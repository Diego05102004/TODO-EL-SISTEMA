<?php
// Iniciar sesión si no está iniciada
if (session_status() === PHP_SESSION_NONE) {
    session_start();
}

// Verificar si el usuario ha iniciado sesión (sistema tradicional)
if (!isset($_SESSION['name'])) {
    header('Location: ../..');
    exit();
}

// Verificar y/o generar token JWT (sistema JWT)
require_once __DIR__ . '/../../Modelo/Config/Auth.php';
use Usuario\ProyectoCasalaiCa\Config\Auth;

if (!Auth::validateToken() && isset($_SESSION['id_usuario']) && isset($_SESSION['nombre_rol'])) {
    try {
        $token = Auth::generateToken($_SESSION['id_usuario'], $_SESSION['nombre_rol']);
        Auth::setTokenCookie($token);
    } catch (Exception $e) {
        error_log("Error al generar JWT en despacho: " . $e->getMessage());
    }
}

// Variables para los componentes reutilizables
$pagina_actual = 'despacho';
$titulo_pagina = 'Gestionar Despachos';

// Iniciar el buffer de contenido
ob_start();
?>

<?php
// Cálculos previos para summary cards
$total_despachos = isset($totalDespachos) ? $totalDespachos : count($despachos ?? []);
$despachos_pendientes = count(array_filter($despachos ?? [], function($d) { return ($d['estado'] ?? '') === 'Por Despachar'; }));
$despachos_completados = count(array_filter($despachos ?? [], function($d) { return ($d['estado'] ?? '') === 'Despachado'; }));

// Calcular porcentajes
$porcentaje_total = 100;
$porcentaje_pendientes = $total_despachos > 0 ? round(($despachos_pendientes / $total_despachos) * 100) : 0;
$porcentaje_completados = $total_despachos > 0 ? round(($despachos_completados / $total_despachos) * 100) : 0;
?>

<script src="assets/public/js/jquery-3.7.1.min.js"></script>
<script src="assets/javascript/datatable.js"></script>
<script defer src="assets/javascript/despacho.js?v=<?php echo filemtime(__DIR__ . '/../../assets/javascript/despacho.js'); ?>"></script>
<link rel="stylesheet" href="assets/styles/cards.css?v=<?php echo filemtime(__DIR__ . '/../../assets/styles/cards.css'); ?>">

<!-- Summary Cards para Despachos -->
<div class="summary-cards">
    <div class="summary-card sales">
        <div class="card-icon"><i class="fas fa-box"></i></div>
        <div class="card-content">
            <h3>Total Despachos</h3>
            <div class="card-data">
                <p class="card-value"><?php echo $total_despachos; ?></p>
                <div class="progress-circle">
                    <svg viewBox="0 0 36 36" class="circular-chart">
                        <path class="circle-bg" d="M18 2.0845 a 15.9155 15.9155 0 0 1 0 31.831 a 15.9155 15.9155 0 0 1 0 -31.831" />
                        <path class="circle" stroke-dasharray="<?php echo $porcentaje_total; ?>, 100" d="M18 2.0845 a 15.9155 15.9155 0 0 1 0 31.831 a 15.9155 15.9155 0 0 1 0 -31.831" />
                    </svg>
                    <span class="percentage"><?php echo $porcentaje_total; ?>%</span>
                </div>
            </div>
        </div>
    </div>

    <div class="summary-card expenses">
        <div class="card-icon"><i class="fas fa-clock"></i></div>
        <div class="card-content">
            <h3>Despachos Pendientes</h3>
            <div class="card-data">
                <p class="card-value"><?php echo $despachos_pendientes; ?></p>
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

    <div class="summary-card check">
        <div class="card-icon"><i class="fas fa-check-circle"></i></div>
        <div class="card-content">
            <h3>Despachos Completados</h3>
            <div class="card-data">
                <p class="card-value"><?php echo $despachos_completados; ?></p>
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

<div class="table-section">
    <div class="section-header">
        <h2>Listar Despachos</h2>
        <div class="filters-section">
            <div class="filter-options">
                <select id="statusFilter" class="select-filter">
                    <option value="">Todos los estatus</option>
                    <option value="pending">Por Despachar</option>
                    <option value="processing">Despachado</option>
                </select>
            </div>
        </div>
        <div class="section-actions">
            <button class="btn-table-superior btn-ayuda" title="Visualizar Ayuda">
                <img src="assets/img/info-ayuda.svg">
            </button>
        </div>
    </div>

    <table class="table-info" data-datatable data-page-length="10" data-datatable-order='[[0, "desc"]]' data-datatable-no-order="4" data-datatable-no-search="4">
        <thead>
            <tr>
                <th>FECHA</th>
                <th>CLIENTE/CÉDULA</th>
                <th>TIPO DE COMPRA</th>
                <th>ESTATUS</th>
                <th>ACCIONES</th>
            </tr>
        </thead>
        <tbody>
            <?php if (empty($despachos)): ?>
                <tr>
                    <td colspan="5" style="text-align:center;">No se han despachado productos.</td>
                </tr>
            <?php else: ?>
                <?php foreach ($despachos as $despacho): ?>
                    <tr data-id="<?php echo $despacho['id_despachos']; ?>">
                        <td>
                            <span class="campo-texto">
                                <?= date('d/m/Y', strtotime($despacho['fecha'])) ?>
                            </span>
                        </td>
                        <td>
                            <span class="campo-texto">
                                <?= htmlspecialchars($despacho['nombre_cliente']) ?>
                            </span>
                            <br>
                            <span class="campo-texto">
                                <strong>(<?= htmlspecialchars($despacho['cedula_cliente'] ?? '') ?>)</strong>
                            </span>
                        </td>
                        <td>
                            <span class="campo-texto">
                                <?= htmlspecialchars($despacho['tipocompra']) ?>
                            </span>
                        </td>
                        <td>
                            <span class="role-badge" data-estatus="<?= htmlspecialchars($despacho['estado']) ?>">
                                <?php echo htmlspecialchars($despacho['estado']); ?>
                            </span>
                        </td>
                        <td class="action-buttons">
                            <button type="button" class="btn-action btn-detallar"
                                title="Detallar Despachos"
                                data-user-action="details"
                                data-fecha="<?= htmlspecialchars($despacho['fecha'], ENT_QUOTES, 'UTF-8') ?>"
                                data-cliente="<?= htmlspecialchars($despacho['nombre_cliente'], ENT_QUOTES, 'UTF-8') ?>"
                                data-cedula="<?= htmlspecialchars($despacho['cedula_cliente'] ?? '', ENT_QUOTES, 'UTF-8') ?>"
                                data-tipocompra="<?= htmlspecialchars($despacho['tipocompra'], ENT_QUOTES, 'UTF-8') ?>"
                                data-estatus="<?= htmlspecialchars($despacho['estado'], ENT_QUOTES, 'UTF-8') ?>"
                                data-valor-total="<?= htmlspecialchars((string)($despacho['valor_total'] ?? 0), ENT_QUOTES, 'UTF-8') ?>"
                                data-productos="<?= htmlspecialchars(json_encode($despacho['productos'] ?? [], JSON_HEX_APOS | JSON_HEX_QUOT | JSON_HEX_TAG | JSON_HEX_AMP | JSON_INVALID_UTF8_SUBSTITUTE) ?: '[]', ENT_QUOTES, 'UTF-8') ?>">
                                <img src="assets/img/eye.svg">
                            </button>
                            <?php if ($despacho['estado'] !== 'Despachado'): ?>
                                <button type="button" class="btn-action btn-more btn-marcar"
                                    title="Marcar Despachos"
                                    data-fecha="<?= htmlspecialchars($despacho['fecha'], ENT_QUOTES, 'UTF-8') ?>"
                                    data-cliente="<?= htmlspecialchars($despacho['nombre_cliente'], ENT_QUOTES, 'UTF-8') ?>"
                                    data-cedula="<?= htmlspecialchars($despacho['cedula_cliente'] ?? '', ENT_QUOTES, 'UTF-8') ?>">
                                    <img src="assets/img/check.svg">
                                </button>
                            <?php endif; ?>
                            <?php if ($despacho['estado'] !== 'Despachado'): ?>
                                <?php if (isset($_SESSION['nombre_rol']) && $_SESSION['nombre_rol'] === 'SuperUsuario'): ?>
                                    <button type="button" class="btn-action btn-anular"
                                        title="Anular Despachos"
                                        data-id-despacho="<?= htmlspecialchars($despacho['id_despachos']) ?>"
                                        data-fecha="<?= htmlspecialchars($despacho['fecha'], ENT_QUOTES, 'UTF-8') ?>"
                                        data-cliente="<?= htmlspecialchars($despacho['nombre_cliente'], ENT_QUOTES, 'UTF-8') ?>"
                                        data-cedula="<?= htmlspecialchars($despacho['cedula_cliente'] ?? '', ENT_QUOTES, 'UTF-8') ?>">
                                        <img src="assets/img/circle-x.svg">
                                    </button>
                                <?php endif; ?>
                            <?php endif; ?>
                        </td>
                    </tr>
                <?php endforeach; ?>
            <?php endif; ?>
        </tbody>
    </table>
</div>

<!-- Modal para Ver Detalles de Despacho -->
<div id="viewModal" class="modal modal-container" aria-hidden="true">
    <div class="modal-broad">
        <div class="background-blue">
            <div class="modal-header-content">
                <div class="modal-icon background-blue">
                    <i class="fas fa-eye"></i>
                </div>
                <div class="modal-title-content">
                    <h2>Detallar Despachos</h2>
                    <p>Información completa del despacho seleccionado</p>
                </div>
                <span class="close-modal" data-close-modal="viewModal" aria-label="Cerrar">&times;</span>
            </div>
        </div>

        <div class="modal-body">
            <div class="detallado-column">
                <!-- Información General -->
                <div class="detalle-section">
                    <div class="section-title">
                        <i class="fas fa-info-circle"></i>
                        <h3>Información General</h3>
                    </div>
                    <div class="detalle-grid">
                        <div class="detalle-item detalle-row">
                            <strong class="title-data">Fecha:</strong>
                            <span id="viewFecha"></span>
                        </div>
                        <div class="detalle-item detalle-row">
                            <strong class="title-data">Cliente:</strong>
                            <span id="viewCliente"></span>
                        </div>
                        <div class="detalle-item detalle-row">
                            <strong class="title-data">Cédula:</strong>
                            <span id="viewCedula"></span>
                        </div>
                        <div class="detalle-item detalle-row">
                            <strong class="title-data">Tipo de Compra:</strong>
                            <span id="viewTipoCompra"></span>
                        </div>
                        <div class="detalle-item detalle-row">
                            <strong class="title-data">Estatus:</strong>
                            <span id="viewEstatus"></span>
                        </div>
                    </div>
                </div>

                <!-- Productos -->
                <div class="detalle-section">
                    <div class="section-title">
                        <i class="fas fa-boxes"></i>
                        <h3>Productos Despachados</h3>
                    </div>
                    <div class="detalle-table" style="overflow-x: auto;">
                        <table style="width: 100%; white-space: nowrap;">
                            <thead>
                                <tr>
                                    <th>Producto</th>
                                    <th>Código</th>
                                    <th>Marca</th>
                                    <th>Modelo</th>
                                    <th>Serial</th>
                                    <th>Cantidad</th>
                                    <th>Precio Unitario</th>
                                    <th>Subtotal</th>
                                </tr>
                            </thead>
                            <tbody id="viewProductos">
                                <!-- Se llena dinámicamente -->
                            </tbody>
                            <tfoot>
                                <tr>
                                    <td colspan="7" class="monto"><strong>Total de productos:</strong></td>
                                    <td><span id="viewSubtotal">$0.00</span></td>
                                </tr>
                                <tr>
                                    <td colspan="7" class="monto"><strong>Total factura:</strong></td>
                                    <td><span id="viewTotal">$0.00</span></td>
                                </tr>
                            </tfoot>
                        </table>
                    </div>
                </div>
            </div>
        </div>
    </div>
</div>

<div id="despachoStatusModal" class="modal modal-container" aria-hidden="true">
    <div class="modal-narrow">
        <div class="background-blue">
            <div class="modal-header-content">
                <div class="modal-icon background-blue">
                    <i class="fas fa-user-shield"></i>
                </div>
                <div class="modal-title-content">
                    <h2>Marcar Despacho</h2>
                    <p>Marcar el despacho como despachado</p>
                </div>
                <button type="button" class="btn-help blue" title="Ayuda para cambiar el estado" data-contexto="estado">
                    <img src="assets/img/info-ayuda.svg" alt="Ayuda">
                </button>
            </div>
        </div>

        <div class="modal-body">
            <div class="content-status">
                <div class="status-icon">
                    <i class="fas fa-question-circle"></i>
                </div>
                <h3>¿Desea cambiar el estatus de este despacho?</h3>
                <p>El estado cambiará de Por Despachar a Despachado.</p>

                <div class="info-status">
                    <div class="info-row">
                        <label>Fecha:</label>
                        <span id="statusFecha"></span>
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
                    <button type="button" class="btn-confirmar btn-cancel" data-close-modal="despachoStatusModal">
                        <i class="fas fa-times"></i> Cancelar
                    </button>
                    <button type="button" class="btn-confirmar btn-cambiar" id="confirmDespachoStatus">
                        <i class="fas fa-check"></i> Confirmar
                    </button>
                </div>
            </div>
        </div>
    </div>
</div>

<!-- Modal para Anular Despacho -->
<div id="anularModal" class="modal modal-container">
    <div class="modal-narrow">
        <div class="background-red">
            <div class="modal-header-content">
                <div class="modal-icon background-red">
                    <i class="fas fa-exclamation-triangle"></i>
                </div>
                <div class="modal-title-content">
                    <h2>Anular Despachos</h2>
                    <p>Confirmación de anulación de despacho</p>
                </div>
                <button type="button" class="btn-help red" title="Ayuda para Anular Despachos" data-contexto="anular">
                    <img src="assets/img/info-ayuda.svg" alt="Ayuda">
                </button>
            </div>
        </div>
        <div class="modal-body">
            <div class="content-eliminacion">
                <div class="quest-icon">
                    <i class="fas fa-exclamation-circle"></i>
                </div>
                <h3>¿Está seguro de anular este despacho?</h3>
                <p>El despacho se anulará y ya no aparecerá en el listado.</p>

                <div class="info-eliminacion">
                    <div class="info-row">
                        <label>Fecha:</label>
                        <span id="anularFechaDespacho"></span>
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
                    <button type="button" class="btn-confirmar btn-danger" id="confirmarAnulacionDespacho">
                        <i class="fas fa-check"></i> Anular
                    </button>
                </div>
            </div>
        </div>
    </div>
</div>

<?php
$contenido_pagina = ob_get_clean();

// Incluir la estructura base del dashboard
require_once __DIR__ . '/dashboard_base.php';
?>