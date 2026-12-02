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
        error_log("Error al generar JWT en finanza: " . $e->getMessage());
    }
}

// Variables para los componentes reutilizables
$pagina_actual = 'Ingresos y Egresos';
$titulo_pagina = 'Gestionar Ingresos y Egresos';
$finanzasJson = json_encode(
    [
        'ingresos' => $finanzas['ingresos'] ?? [],
        'egresos' => $finanzas['egresos'] ?? []
    ],
    JSON_INVALID_UTF8_SUBSTITUTE | JSON_HEX_TAG | JSON_HEX_AMP | JSON_HEX_APOS | JSON_HEX_QUOT
);
if ($finanzasJson === false) {
    error_log('No se pudieron serializar los movimientos financieros: ' . json_last_error_msg());
    $finanzasJson = '{"ingresos":[],"egresos":[]}';
}

// Iniciar el buffer de contenido
ob_start();
?>
<link rel="stylesheet" href="assets/styles/cards.css?v=<?php echo filemtime(__DIR__ . '/../../assets/styles/cards.css'); ?>">

<script src="assets/public/js/jquery-3.7.1.min.js"></script>
<script src="assets/public/js/chart.js"></script>
<script src="assets/public/js/html2canvas.min.js"></script>
<script src="assets/public/js/jspdf.umd.min.js"></script>
<script defer src="assets/javascript/finanza.js?v=<?php echo filemtime(__DIR__ . '/../../assets/javascript/finanza.js'); ?>"></script>
<link rel="stylesheet" href="assets/styles/cards.css?v=<?php echo filemtime(__DIR__ . '/../../assets/styles/cards.css'); ?>">

<!-- Summary Cards -->
<div class="summary-cards">
    <div class="summary-card income">
        <div class="card-icon"><i class="fas fa-arrow-trend-up"></i></div>
        <div class="card-content">
            <h3>Total Ingresos</h3>
            <div class="card-data">
                <p class="card-value" id="totalIngresos">0,00 Bs.</p>
            </div>
        </div>
    </div>

    <div class="summary-card expenses">
        <div class="card-icon"><i class="fas fa-arrow-trend-down"></i></div>
        <div class="card-content">
            <h3>Total Egresos</h3>
            <div class="card-data">
                <p class="card-value" id="totalEgresos">0,00 Bs.</p>
            </div>
        </div>
    </div>

    <div class="summary-card sales">
        <div class="card-icon"><i class="fas fa-balance-scale"></i></div>
        <div class="card-content">
            <h3>Balance</h3>
            <p class="card-value" id="balance">0,00 Bs.</p>
        </div>
    </div>
</div>

<div id="financeReportExport" class="finance-report-export">
    <div class="table-section">
        <div class="section-header">
            <h2>Listar Ingresos y Egresos</h2>
            <div class="section-actions">
                <button class="btn-table-superior btn-ayuda" title="Visualizar Ayuda">
                    <img src="assets/img/info-ayuda.svg" alt="Ayuda">
                </button>
            </div>
        </div>

        <table class="table-info" data-datatable data-page-length="10" data-datatable-order='[[0, "desc"]]' data-datatable-no-order="3" data-datatable-no-search="3">
            <thead>
                <tr>
                    <th>Fecha</th>
                    <th>Movimiento</th>
                    <th>Monto Total</th>
                    <th>Acción</th>
                </tr>
            </thead>
            <tbody id="tablaReporteBody">
                <tr><td class="no-data" colspan="4">Cargando movimientos...</td></tr>
            </tbody>
        </table>
    </div>

    <div class="filters-grafica">
        <div class="filters-grid">
            <div class="filter-group">
                <label for="fechaInicio">
                    <i class="fas fa-calendar-alt"></i>
                    Fecha Inicio
                </label>
                <input type="date" id="fechaInicio" class="filter-input">
            </div>

            <div class="filter-group">
                <label for="fechaFin">
                    <i class="fas fa-calendar-alt"></i>
                    Fecha Fin
                </label>
                <input type="date" id="fechaFin" class="filter-input">
            </div>

            <div class="filter-group">
                <label for="tipoGrafica">
                    <i class="fas fa-chart-bar"></i>
                    Tipo de Gráfica
                </label>
                <select id="tipoGrafica" class="filter-input">
                    <option value="bar">Barras</option>
                    <option value="line">Líneas</option>
                    <option value="pie">Pastel</option>
                    <option value="doughnut">Donas</option>
                    <option value="polarArea">Área Polar</option>
                </select>
            </div>

            <div class="filter-group">
                <label for="tipoConsulta">
                    <i class="fas fa-filter"></i>
                    Tipo de Consulta
                </label>
                <select id="tipoConsulta" class="filter-input">
                    <option value="ambos">Ingresos y Egresos</option>
                    <option value="ingresos">Solo Ingresos</option>
                    <option value="egresos">Solo Egresos</option>
                </select>
            </div>
        </div>
    </div>

    <div class="table-section">
        <div class="section-header">
            <h2>Reporte Ingresos y Egresos</h2>
            <div class="section-actions">
                <button type="button" class="btn-table-superior btn-filter" title="Descargar Reporte Ingresos y Egresos" id="btnDescargarPDF">
                    <i class="fas fa-file-pdf"></i> Descargar PDF
                </button>
            </div>
        </div>
        <div class="grafica-container">
            <canvas id="graficoFinanzas"></canvas>
        </div>
    </div>
</div>

<div id="detalleFinanzaModal" class="modal modal-container" aria-hidden="true">
    <div class="modal-broad" role="dialog" aria-modal="true" aria-labelledby="detalleFinanzaTitulo">
        <div class="background-blue">
            <div class="modal-header-content">
                <div class="modal-icon background-blue">
                    <i class="fas fa-eye"></i>
                </div>
                <div class="modal-title-content">
                    <h2 id="detalleFinanzaTitulo">Detallar Movimiento Financiero</h2>
                    <p>Información del movimiento y sus productos relacionados</p>
                </div>
                <span class="close-modal" data-close-finance-details aria-label="Cerrar">&times;</span>
            </div>
        </div>
        <div class="modal-body">
            <div class="finance-movement-summary">
                <div><strong>ID Movimiento:</strong> <span id="detalleFinanzaId"></span></div>
                <div><strong>Movimiento:</strong> <span id="detalleFinanzaTipo"></span></div>
                <div><strong>Fecha:</strong> <span id="detalleFinanzaFecha"></span></div>
                <div><strong>Referencia:</strong> <span id="detalleFinanzaReferencia"></span></div>
            </div>
            <h3 class="finance-products-title">Productos relacionados</h3>
            <div class="table-responsive finance-products-scroll">
                <table class="table-info finance-products-table">
                    <thead>
                        <tr>
                            <th>Producto</th>
                            <th>Código</th>
                            <th>Marca</th>
                            <th>Modelo</th>
                            <th>Serial</th>
                            <th>Cantidad</th>
                            <th>Costo Unitario</th>
                            <th>Subtotal</th>
                        </tr>
                    </thead>
                    <tbody id="detalleFinanzaProductos"></tbody>
                </table>
            </div>
            <div class="finance-detail-totals" aria-live="polite">
                <div><strong>Subtotal:</strong><span id="detalleFinanzaSubtotal">—</span></div>
                <div><strong>IVA <span id="detalleFinanzaIvaPorcentaje"></span>:</strong><span id="detalleFinanzaIva">—</span></div>
                <div><strong>Monto Total:</strong><span id="detalleFinanzaMonto">—</span></div>
            </div>
        </div>
    </div>
</div>

<style>
    .finance-report-export {
        display: flex;
        flex-direction: column;
        gap: 24px;
    }

    .finance-movement-summary {
        display: grid;
        grid-template-columns: repeat(auto-fit, minmax(210px, 1fr));
        gap: 12px;
        margin-bottom: 24px;
        padding: 18px;
        background: #f5f8fc;
        border-radius: 8px;
    }

    .finance-products-title {
        margin: 0 0 12px;
    }

    .finance-products-table {
        min-width: 1000px;
    }

    .finance-products-scroll {
        max-height: none;
        overflow-y: visible;
    }

    #detalleFinanzaModal .modal-broad {
        overflow-x: hidden;
        overflow-y: auto;
    }

    #detalleFinanzaModal .background-blue {
        flex-shrink: 0;
    }

    #detalleFinanzaModal .modal-body {
        flex: 0 0 auto;
        min-height: auto;
        justify-content: flex-start;
        overflow: visible;
    }

    .finance-products-table thead th {
        position: sticky;
        top: 0;
        z-index: 1;
    }

    .finance-detail-totals {
        margin-top: 12px;
        border-radius: 6px;
        overflow: hidden;
    }

    .finance-detail-totals > div {
        display: flex;
        justify-content: space-between;
        gap: 16px;
        padding: 12px;
        background: #edf7fd;
        border-bottom: 1px solid #dce8f0;
    }

    .finance-detail-totals > div:last-child {
        color: #078af0;
        border-bottom: 0;
        font-weight: 700;
    }

    #financeReportExport.is-exporting .filters-grafica,
    #financeReportExport.is-exporting #btnDescargarPDF,
    #financeReportExport.is-exporting .dataTables_length,
    #financeReportExport.is-exporting .dataTables_filter,
    #financeReportExport.is-exporting .dataTables_info,
    #financeReportExport.is-exporting .dataTables_paginate {
        display: none !important;
    }
</style>

<script id="finanzas-data" type="application/json"><?php echo $finanzasJson; ?></script>

<?php
$contenido_pagina = ob_get_clean();

// Incluir la estructura base del dashboard
require_once __DIR__ . '/dashboard_base.php';
?>