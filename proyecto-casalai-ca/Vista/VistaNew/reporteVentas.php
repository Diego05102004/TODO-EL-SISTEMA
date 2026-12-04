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
        error_log("Error al generar JWT en reporteVentas: " . $e->getMessage());
    }
}

// Variables para los componentes reutilizables
$pagina_actual = 'Reporte de Despacho';
$titulo_pagina = 'Generar Reporte de Despacho';

// Iniciar el buffer de contenido
ob_start();
?>

<?php if (!empty($errorFacturasReporte)): ?>
    <p class="report-error" role="alert">No fue posible cargar los datos de facturación. Revisa el registro del servidor e inténtalo de nuevo.</p>
<?php endif; ?>
<?php if (!empty($errorDespachosReporte)): ?>
    <p class="report-error" role="alert">No fue posible cargar uno o más reportes de despachos. Revisa el registro del servidor.</p>
<?php endif; ?>

<section class="report-card">
    <div class="section-header">
        <h2>Filtros de Facturas</h2>
        <div class="section-actions">
            <button class="btn-table-superior btn-filter" onclick="applyFilters()">
                <i class="fas fa-search"></i>
                Aplicar Filtros
            </button>
            <button class="btn-table-superior btn-filter" onclick="resetFilters()">
                <i class="fas fa-sync"></i>
                Restablecer
            </button>
            <button class="btn-table-superior btn-filter" title="Descargar Reporte de Despacho" onclick="downloadReport()">
                <i class="fas fa-download"></i>
                Descargar PDF
            </button>
            <button type="button" class="btn-table-superior btn-ayuda" id="btn-ayuda-reporteDespacho" title="Visualizar Ayuda">
                <img src="assets/img/info-ayuda.svg" alt="Ayuda">
            </button>
        </div>
    </div>

    <div class="filters-grid">
        <div class="filter-group">
            <label for="startDate">Rango de fechas</label>
            <div class="date-range">
                <input type="date" id="startDate" class="filter-input" name="startDate">
                <span>a</span>
                <input type="date" id="endDate" class="filter-input" name="endDate">
            </div>
        </div>
    </div>

    <div class="filters-grid">
        <div class="filter-group">
            <label for="clientFilter">Cliente</label>
            <select id="clientFilter" class="filter-input" name="cliente">
                <option value="">Todos los clientes</option>
            </select>
        </div>

        <div class="filter-group">
            <label for="statusFilter">Estado de factura</label>
            <select id="statusFilter" class="filter-input" name="estado">
                <option value="">Todos los estados</option>
            </select>
        </div>
    </div>

    <div class="charts-section">
        <h2>Análisis de facturación</h2>
        <div class="charts-grid">
            <div class="chart-card">
                <div class="chart-header">
                    <h3>Ingresos mensuales pagados</h3>
                </div>
                <div class="chart-container">
                    <canvas id="monthlySalesChart"></canvas>
                </div>
            </div>

            <div class="chart-card">
                <div class="chart-header">
                    <h3>Unidades por producto facturado</h3>
                </div>
                <div class="chart-container">
                    <canvas id="productSalesChart"></canvas>
                </div>
            </div>
        </div>
    </div>

    <div class="charts-section">
        <h2>Reportes de despachos</h2>
        <div class="charts-grid">
            <div class="chart-card">
                <div class="chart-header">
                    <h3>Productos despachados por mes</h3>
                </div>
                <div class="chart-container">
                    <canvas id="dispatchMonthChart"></canvas>
                </div>
            </div>
            <div class="chart-card">
                <div class="chart-header">
                    <h3>Órdenes por estado</h3>
                </div>
                <div class="chart-container">
                    <canvas id="dispatchStatusChart"></canvas>
                </div>
            </div>
            <div class="chart-card">
                <div class="chart-header">
                    <h3>Despachos por cliente</h3>
                </div>
                <div class="chart-container">
                    <canvas id="dispatchClientChart"></canvas>
                </div>
            </div>
            <div class="chart-card">
                <div class="chart-header">
                    <h3>Despachos por tipo de compra</h3>
                </div>
                <div class="chart-container">
                    <canvas id="dispatchTypeChart"></canvas>
                </div>
            </div>
        </div>
    </div>

    <div class="sales-details-section">
        <div class="section-header">
            <h2>Facturas</h2>
            <div class="section-actions">
                <button class="btn-table-superior btn-filter" onclick="exportToExcel()">
                    <i class="fas fa-file-csv"></i> Exportar CSV para Excel
                </button>
            </div>
        </div>

        <div class="table-container">
            <table class="sales-table">
                <thead>
                    <tr>
                        <th>Fecha</th>
                        <th>Factura</th>
                        <th>Cliente</th>
                        <th>Productos</th>
                        <th>Total</th>
                        <th>Estado</th>
                    </tr>
                </thead>
                <tbody id="salesTableBody"></tbody>
            </table>
        </div>
    </div>
</section>

<style>
    .report-card { background:white; border-radius:16px; padding:25px; box-shadow:0 4px 15px rgba(0,0,0,.08); }
    /* Estilos específicos de Reporte de Ventas */
    .filters-section {
        background: white;
        border-radius: 12px;
        padding: 25px;
        box-shadow: 0 2px 10px rgba(0, 0, 0, 0.1);
        margin-bottom: 30px;
    }

    .filters-grid {
        display: grid;
        grid-template-columns: repeat(auto-fit, minmax(250px, 1fr));
        gap: 20px;
    }

    .filter-group {
        display: flex;
        flex-direction: column;
    }

    .filter-group label {
        font-weight: 600;
        color: #333;
        margin-bottom: 8px;
    }

    .filter-group select, .filter-group input {
        padding: 12px;
        border: 1px solid #ddd;
        border-radius: 8px;
        font-size: 1rem;
    }

    .date-range {
        display: flex;
        align-items: center;
        gap: 10px;
    }

    .date-range span {
        color: #666;
        font-weight: 500;
    }

    .btn-apply-filter, .btn-reset-filter, .btn-download-report, .btn-export-excel {
        background: linear-gradient(135deg, #2196F3 0%, #1976D2 100%);
        color: white;
        border: none;
        padding: 10px 20px;
        border-radius: 8px;
        cursor: pointer;
        font-size: 0.9rem;
        display: flex;
        align-items: center;
        gap: 8px;
        transition: transform 0.2s, box-shadow 0.2s;
    }

    .btn-apply-filter:hover, .btn-download-report:hover, .btn-export-excel:hover {
        transform: translateY(-2px);
        box-shadow: 0 4px 12px rgba(102, 126, 234, 0.4);
    }

    .btn-reset-filter {
        background: linear-gradient(135deg, #f093fb 0%, #f5576c 100%);
    }

    .btn-download-report {
        background: linear-gradient(135deg, #11998e 0%, #38ef7d 100%);
    }

    .btn-export-excel {
        background: linear-gradient(135deg, #4facfe 0%, #00f2fe 100%);
    }

    .charts-section {
        background: white;
        border-radius: 12px;
        padding: 25px;
        box-shadow: 0 2px 10px rgba(0, 0, 0, 0.1);
        margin: 20px 0 30px 0;
    }

    .charts-section h2 {
        color: #333;
        margin: 0 0 25px 0;
        font-size: 1.5rem;
    }

    .charts-grid {
        display: grid;
        grid-template-columns: repeat(auto-fit, minmax(400px, 1fr));
        gap: 25px;
    }

    .chart-card {
        background: linear-gradient(135deg, #f8f9fa 0%, #e9ecef 100%);
        border-radius: 12px;
        padding: 20px;
        transition: transform 0.2s, box-shadow 0.2s;
    }

    .chart-card:hover {
        transform: translateY(-5px);
        box-shadow: 0 8px 20px rgba(0, 0, 0, 0.15);
    }

    .chart-card.full-width {
        grid-column: 1 / -1;
    }

    .chart-header {
        display: flex;
        justify-content: space-between;
        align-items: center;
        margin-bottom: 15px;
    }

    .chart-header h3 {
        margin: 0;
        color: #333;
        font-size: 1.1rem;
    }

    .chart-period {
        padding: 5px 10px;
        border: 1px solid #ddd;
        border-radius: 6px;
        background: white;
    }

    .chart-legend {
        display: flex;
        gap: 15px;
    }

    .legend-item {
        display: flex;
        align-items: center;
        gap: 5px;
        font-size: 0.85rem;
        color: #666;
    }

    .legend-color {
        width: 12px;
        height: 12px;
        border-radius: 50%;
    }

    .chart-stats {
        display: flex;
        gap: 20px;
    }

    .stat-item {
        display: flex;
        flex-direction: column;
        align-items: flex-end;
    }

    .stat-label {
        font-size: 0.75rem;
        color: #666;
    }

    .stat-value {
        font-weight: 700;
        color: #2196F3;
    }

    .chart-container {
        height: 300px;
        position: relative;
    }

    .sales-details-section {
        background: white;
        border-radius: 12px;
        padding: 25px;
        box-shadow: 0 2px 10px rgba(0, 0, 0, 0.1);
        margin-bottom: 30px;
    }

    .sales-table {
        width: 100%;
        border-collapse: collapse;
    }

    .sales-table th {
        background: linear-gradient(135deg, #2196F3 0%, #1976D2 100%);
        color: white;
        padding: 15px;
        text-align: left;
        font-weight: 600;
    }

    .sales-table th:first-child {
        border-radius: 8px 0 0 0;
    }

    .sales-table th:last-child {
        border-radius: 0 8px 0 0;
    }

    .sales-table td {
        padding: 15px;
        border-bottom: 1px solid #eee;
    }

    .sales-table tr:hover {
        background-color: #f8f9fa;
    }

    .executive-summary-section {
        background: white;
        border-radius: 12px;
        padding: 25px;
        box-shadow: 0 2px 10px rgba(0, 0, 0, 0.1);
    }

    .executive-summary-section h2 {
        color: #333;
        margin: 0 0 25px 0;
        font-size: 1.5rem;
    }

    .summary-grid {
        display: grid;
        grid-template-columns: repeat(auto-fit, minmax(250px, 1fr));
        gap: 20px;
    }

    .summary-item {
        background: linear-gradient(135deg, #f8f9fa 0%, #e9ecef 100%);
        border-radius: 12px;
        padding: 20px;
        display: flex;
        align-items: center;
        gap: 15px;
        transition: transform 0.2s, box-shadow 0.2s;
    }

    .summary-item:hover {
        transform: translateY(-5px);
        box-shadow: 0 8px 20px rgba(0, 0, 0, 0.15);
    }

    .summary-icon {
        font-size: 2.5rem;
    }

    .summary-icon i {
        color: #43e97b;
    }

    .summary-icon.neutral i {
        color: #f093fb;
    }

    .summary-content h4 {
        margin: 0 0 5px 0;
        color: #333;
        font-size: 1rem;
    }

    .summary-value {
        font-size: 1.5rem;
        font-weight: 700;
        color: #2196F3;
        margin: 0 0 5px 0;
    }

    .summary-desc {
        font-size: 0.85rem;
        color: #666;
        margin: 0;
    }

    .report-error {
        padding: 14px 18px;
        margin-bottom: 20px;
        border-left: 4px solid #c62828;
        border-radius: 6px;
        background: #ffebee;
        color: #8e0000;
    }

    .sales-details-section .table-container {
        max-height: 430px;
        overflow: auto;
    }

    .sales-details-section .sales-table thead th {
        position: sticky;
        top: 0;
        z-index: 1;
    }

    .sales-table .empty-state {
        padding: 24px;
        text-align: center;
        color: #666;
    }

    .status-badge {
        display: inline-block;
        padding: 5px 10px;
        border-radius: 999px;
        background: #e8f1fb;
        color: #174f84;
        white-space: nowrap;
    }

    @media print {
        .filters-section,
        .section-actions {
            display: none !important;
        }

        .charts-section,
        .sales-details-section,
        .summary-card {
            break-inside: avoid;
            box-shadow: none;
        }
    }

    @media (max-width: 768px) {
        .charts-grid {
            grid-template-columns: 1fr;
        }
        
        .summary-grid {
            grid-template-columns: 1fr;
        }
        
        .filters-grid {
            grid-template-columns: 1fr;
        }
    }
</style>

<script src="https://cdn.jsdelivr.net/npm/chart.js"></script>
<script>
    const reporteVentasData = {
        facturas: <?= json_encode($facturasReporte ?? [], JSON_HEX_TAG | JSON_HEX_APOS | JSON_HEX_AMP | JSON_HEX_QUOT) ?>,
        detalles: <?= json_encode($detallesFacturasReporte ?? [], JSON_HEX_TAG | JSON_HEX_APOS | JSON_HEX_AMP | JSON_HEX_QUOT) ?>,
        despachos: {
            estado: <?= json_encode($despachoEstado ?? [], JSON_HEX_TAG | JSON_HEX_APOS | JSON_HEX_AMP | JSON_HEX_QUOT) ?>,
            mes: <?= json_encode($despachoMes ?? [], JSON_HEX_TAG | JSON_HEX_APOS | JSON_HEX_AMP | JSON_HEX_QUOT) ?>,
            cliente: <?= json_encode($despachoCliente ?? [], JSON_HEX_TAG | JSON_HEX_APOS | JSON_HEX_AMP | JSON_HEX_QUOT) ?>,
            tipoCompra: <?= json_encode($despachoTipoCompra ?? [], JSON_HEX_TAG | JSON_HEX_APOS | JSON_HEX_AMP | JSON_HEX_QUOT) ?>
        }
    };

    const estadosPagados = new Set(['pagada', 'pagada presencialmente']);
    const formatoMoneda = new Intl.NumberFormat('es-VE', {
        minimumFractionDigits: 2,
        maximumFractionDigits: 2
    });
    const graficosVentas = {};
    const startDateInput = document.getElementById('startDate');
    const endDateInput = document.getElementById('endDate');
    const clientFilter = document.getElementById('clientFilter');
    const statusFilter = document.getElementById('statusFilter');
    let proteccionFiltros = null;

    function protegerSelects(selectores) {
        const validadores = new WeakMap();

        Array.from(selectores || []).forEach(function (select) {
            if (!(select instanceof HTMLSelectElement)) return;

            const opcionesOriginales = Array.from(select.options).map(function (option) {
                return option.cloneNode(true);
            });
            const valoresPermitidos = new Set(opcionesOriginales.map(function (option) {
                return option.value;
            }));
            let ultimoValorValido = valoresPermitidos.has(select.value)
                ? select.value
                : (opcionesOriginales[0] ? opcionesOriginales[0].value : '');
            let restaurando = false;

            function opcionesIntactas() {
                const opcionesActuales = Array.from(select.options);
                return opcionesActuales.length === opcionesOriginales.length &&
                    opcionesActuales.every(function (option, index) {
                        return option.isEqualNode(opcionesOriginales[index]);
                    });
            }

            function restaurarOpciones() {
                if (restaurando) return;
                restaurando = true;
                select.replaceChildren.apply(select, opcionesOriginales.map(function (option) {
                    return option.cloneNode(true);
                }));
                select.value = ultimoValorValido;
                restaurando = false;
            }

            function validarSeleccion() {
                if (!opcionesIntactas()) {
                    restaurarOpciones();
                    return false;
                }
                if (!valoresPermitidos.has(select.value)) {
                    select.value = ultimoValorValido;
                    return false;
                }
                ultimoValorValido = select.value;
                return true;
            }

            const observer = new MutationObserver(function () {
                if (opcionesIntactas()) return;
                restaurarOpciones();
                console.warn('Se restauraron las opciones alteradas del selector #' + select.id + '.');
            });
            observer.observe(select, {
                attributes: true,
                attributeFilter: ['value', 'label', 'disabled', 'selected'],
                childList: true,
                characterData: true,
                subtree: true
            });
            select.addEventListener('change', function (event) {
                if (validarSeleccion()) return;
                event.stopImmediatePropagation();
                console.warn('Se rechazó un valor no permitido en el selector #' + select.id + '.');
            }, true);

            validadores.set(select, validarSeleccion);
        });

        return {
            isValid: function (select) {
                const validar = validadores.get(select);
                return Boolean(validar && validar());
            }
        };
    }

    function validarSelectores() {
        const validos = proteccionFiltros &&
            [clientFilter, statusFilter].every(function (select) {
                return proteccionFiltros.isValid(select);
            });
        if (!validos) {
            window.alert('Se detectó un valor no permitido en los filtros. Verifique las opciones.');
        }
        return Boolean(validos);
    }

    function fechaActualLocal() {
        const ahora = new Date();
        return ahora.getFullYear() + '-' +
            String(ahora.getMonth() + 1).padStart(2, '0') + '-' +
            String(ahora.getDate()).padStart(2, '0');
    }

    function actualizarLimitesFechas() {
        const hoy = fechaActualLocal();
        const fechaFin = endDateInput.value;
        startDateInput.max = fechaFin && fechaFin < hoy ? fechaFin : hoy;
        endDateInput.max = hoy;
        endDateInput.min = startDateInput.value || '';
    }

    function validarFechas() {
        actualizarLimitesFechas();
        const hoy = fechaActualLocal();
        [startDateInput, endDateInput].forEach(function (input) {
            input.setCustomValidity(input.value && input.value > hoy
                ? 'No se permiten fechas futuras.'
                : '');
        });

        if (startDateInput.value && endDateInput.value &&
            startDateInput.value > endDateInput.value) {
            startDateInput.setCustomValidity('La fecha inicial no puede ser posterior a la fecha final.');
        }

        for (const input of [startDateInput, endDateInput]) {
            if (!input.checkValidity()) {
                input.reportValidity();
                input.focus();
                return false;
            }
        }
        return true;
    }

    [startDateInput, endDateInput].forEach(function (input) {
        input.addEventListener('change', function () {
            startDateInput.setCustomValidity('');
            endDateInput.setCustomValidity('');
            actualizarLimitesFechas();
        });
    });

    function normalizarTexto(valor) {
        return String(valor || '').trim().toLocaleLowerCase();
    }

    function esFacturaPagada(factura) {
        return estadosPagados.has(normalizarTexto(factura.estatus));
    }

    function formatearMoneda(valor) {
        const monto = Number(valor);
        return 'Bs. ' + formatoMoneda.format(Number.isFinite(monto) ? monto : 0);
    }

    function obtenerFacturasFiltradas() {
        const fechaInicio = document.getElementById('startDate').value;
        const fechaFin = document.getElementById('endDate').value;
        const cliente = document.getElementById('clientFilter').value;
        const estado = document.getElementById('statusFilter').value;

        return reporteVentasData.facturas.filter(function(factura) {
            const fecha = String(factura.fecha || '').slice(0, 10);
            return (!fechaInicio || fecha >= fechaInicio) &&
                (!fechaFin || fecha <= fechaFin) &&
                (!cliente || String(factura.cliente || '') === cliente) &&
                (!estado || String(factura.estatus || '') === estado);
        });
    }

    function formatearFecha(fecha) {
        const fechaTexto = String(fecha || '').slice(0, 10);
        const fechaObjeto = new Date(fechaTexto + 'T12:00:00');
        return Number.isNaN(fechaObjeto.getTime())
            ? fechaTexto
            : new Intl.DateTimeFormat('es-VE').format(fechaObjeto);
    }

    function obtenerProductosFactura(idFactura) {
        const detalles = reporteVentasData.detalles[idFactura] || [];
        const productos = detalles.map(function(detalle) {
            return detalle.nombre_combo || detalle.nombre_producto || 'Producto';
        });
        return Array.from(new Set(productos)).join(', ') || 'Sin detalle';
    }

    function actualizarTabla(facturas) {
        const cuerpo = document.getElementById('salesTableBody');
        cuerpo.replaceChildren();

        if (facturas.length === 0) {
            const fila = document.createElement('tr');
            const celda = document.createElement('td');
            celda.colSpan = 6;
            celda.className = 'empty-state';
            celda.textContent = 'No hay facturas que coincidan con los filtros seleccionados.';
            fila.appendChild(celda);
            cuerpo.appendChild(fila);
            return;
        }

        facturas.forEach(function(factura) {
            const fila = document.createElement('tr');
            const valores = [
                formatearFecha(factura.fecha),
                '#' + String(factura.id_factura || ''),
                factura.cliente || 'Cliente no registrado',
                obtenerProductosFactura(factura.id_factura),
                formatearMoneda(factura.total_final),
                factura.estatus || 'Sin estado'
            ];

            valores.forEach(function(valor, indice) {
                const celda = document.createElement('td');
                if (indice === 5) {
                    const estado = document.createElement('span');
                    estado.className = 'status-badge';
                    estado.textContent = valor;
                    celda.appendChild(estado);
                } else {
                    celda.textContent = valor;
                }
                fila.appendChild(celda);
            });
            cuerpo.appendChild(fila);
        });
    }

    function agruparVentasMensuales(facturas) {
        const montos = {};
        facturas.filter(esFacturaPagada).forEach(function(factura) {
            const mes = String(factura.fecha || '').slice(0, 7);
            if (mes) {
                montos[mes] = (montos[mes] || 0) + Number(factura.total_final || 0);
            }
        });

        const meses = Object.keys(montos).sort();
        return {
            labels: meses.map(function(mes) {
                return new Intl.DateTimeFormat('es-VE', { month: 'short', year: 'numeric' })
                    .format(new Date(mes + '-15T12:00:00'));
            }),
            values: meses.map(function(mes) { return montos[mes]; })
        };
    }

    function agruparProductosFacturados(facturas) {
        const cantidades = {};
        facturas.filter(esFacturaPagada).forEach(function(factura) {
            const detalles = reporteVentasData.detalles[factura.id_factura] || [];
            detalles.forEach(function(detalle) {
                const nombre = detalle.nombre_combo || detalle.nombre_producto || 'Producto';
                cantidades[nombre] = (cantidades[nombre] || 0) + Number(detalle.cantidad || 0);
            });
        });

        return Object.entries(cantidades)
            .sort(function(a, b) { return b[1] - a[1]; })
            .slice(0, 10);
    }

    function normalizarDatosDespacho(datos, etiqueta) {
        return Array.isArray(datos)
            ? datos.filter(function(fila) { return fila && !fila.error; })
                .map(function(fila) {
                    return {
                        label: String(fila[etiqueta] || fila.label || 'Sin dato'),
                        value: Number(fila.value || fila.total || 0)
                    };
                })
            : [];
    }

    function crearGrafico(id, tipo, datos, opciones) {
        const elemento = document.getElementById(id);
        if (!elemento) {
            return;
        }
        if (graficosVentas[id]) {
            graficosVentas[id].destroy();
        }
        graficosVentas[id] = new Chart(elemento.getContext('2d'), {
            type: tipo,
            data: datos,
            options: Object.assign({
                responsive: true,
                maintainAspectRatio: false,
                plugins: { legend: { display: tipo === 'doughnut' } }
            }, opciones || {})
        });
    }

    function actualizarGraficosFacturas(facturas) {
        const mensual = agruparVentasMensuales(facturas);
        crearGrafico('monthlySalesChart', 'bar', {
            labels: mensual.labels,
            datasets: [{
                label: 'Ingresos pagados',
                data: mensual.values,
                backgroundColor: 'rgba(33, 150, 243, 0.72)',
                borderColor: '#1976D2',
                borderWidth: 1
            }]
        }, {
            scales: {
                y: {
                    beginAtZero: true,
                    ticks: { callback: function(valor) { return formatearMoneda(valor); } }
                }
            }
        });

        const productos = agruparProductosFacturados(facturas);
        crearGrafico('productSalesChart', 'bar', {
            labels: productos.map(function(producto) { return producto[0]; }),
            datasets: [{
                label: 'Unidades facturadas',
                data: productos.map(function(producto) { return producto[1]; }),
                backgroundColor: 'rgba(118, 75, 162, 0.72)',
                borderColor: '#764ba2',
                borderWidth: 1
            }]
        }, {
            indexAxis: 'y',
            scales: { x: { beginAtZero: true } },
            plugins: { legend: { display: false } }
        });
    }

    function actualizarGraficosDespachos() {
        const despachos = reporteVentasData.despachos;
        const mensual = normalizarDatosDespacho(despachos.mes, 'mes');
        const estado = normalizarDatosDespacho(despachos.estado, 'label');
        const cliente = normalizarDatosDespacho(despachos.cliente, 'cliente');
        const tipo = normalizarDatosDespacho(despachos.tipoCompra, 'tipo_compra');

        crearGrafico('dispatchMonthChart', 'bar', {
            labels: mensual.map(function(fila) { return fila.label; }),
            datasets: [{
                label: 'Unidades despachadas',
                data: mensual.map(function(fila) { return fila.value; }),
                backgroundColor: 'rgba(17, 153, 142, 0.72)',
                borderColor: '#11998e',
                borderWidth: 1
            }]
        });
        crearGrafico('dispatchStatusChart', 'doughnut', {
            labels: estado.map(function(fila) { return fila.label; }),
            datasets: [{
                data: estado.map(function(fila) { return fila.value; }),
                backgroundColor: ['#2196F3', '#764ba2', '#43e97b', '#f093fb', '#f5576c']
            }]
        });
        crearGrafico('dispatchClientChart', 'bar', {
            labels: cliente.map(function(fila) { return fila.label; }),
            datasets: [{
                label: 'Despachos',
                data: cliente.map(function(fila) { return fila.value; }),
                backgroundColor: 'rgba(102, 126, 234, 0.72)'
            }]
        }, { indexAxis: 'y', scales: { x: { beginAtZero: true } }, plugins: { legend: { display: false } } });
        crearGrafico('dispatchTypeChart', 'doughnut', {
            labels: tipo.map(function(fila) { return fila.label; }),
            datasets: [{
                data: tipo.map(function(fila) { return fila.value; }),
                backgroundColor: ['#43e97b', '#2196F3', '#f093fb', '#f5576c', '#764ba2']
            }]
        });
    }

    function actualizarReporte() {
        if (!validarSelectores() || !validarFechas()) return;
        const facturas = obtenerFacturasFiltradas();
        const pagadas = facturas.filter(esFacturaPagada);
        const ingresos = pagadas.reduce(function(total, factura) {
            return total + Number(factura.total_final || 0);
        }, 0);

        const resumen = [
            ['revenueTotal', formatearMoneda(ingresos)],
            ['paidInvoicesCount', String(pagadas.length)],
            ['averageInvoiceTotal', formatearMoneda(pagadas.length ? ingresos / pagadas.length : 0)]
        ];
        resumen.forEach(function (dato) {
            const elemento = document.getElementById(dato[0]);
            if (elemento) elemento.textContent = dato[1];
        });
        actualizarTabla(facturas);
        actualizarGraficosFacturas(facturas);
    }

    function applyFilters() {
        actualizarReporte();
    }

    function resetFilters() {
        startDateInput.value = '';
        endDateInput.value = '';
        clientFilter.value = '';
        statusFilter.value = '';
        startDateInput.setCustomValidity('');
        endDateInput.setCustomValidity('');
        actualizarLimitesFechas();
        actualizarReporte();
    }

    function downloadReport() {
        window.print();
    }

    function escaparCsv(valor) {
        return '"' + String(valor == null ? '' : valor).replace(/"/g, '""') + '"';
    }

    function exportToExcel() {
        if (!validarSelectores() || !validarFechas()) return;
        const filas = obtenerFacturasFiltradas();
        const datos = [
            ['Fecha', 'Factura', 'Cliente', 'Productos', 'Total final', 'Estado'],
            ...filas.map(function(factura) {
                return [
                    formatearFecha(factura.fecha),
                    factura.id_factura,
                    factura.cliente || 'Cliente no registrado',
                    obtenerProductosFactura(factura.id_factura),
                    factura.total_final,
                    factura.estatus || 'Sin estado'
                ];
            })
        ];
        const csv = '\uFEFF' + datos.map(function(fila) {
            return fila.map(escaparCsv).join(',');
        }).join('\r\n');
        const enlace = document.createElement('a');
        enlace.href = URL.createObjectURL(new Blob([csv], { type: 'text/csv;charset=utf-8;' }));
        enlace.download = 'reporte_ventas.csv';
        enlace.click();
        setTimeout(function() { URL.revokeObjectURL(enlace.href); }, 1000);
    }

    function inicializarFiltros() {
        const clientes = Array.from(new Set(reporteVentasData.facturas
            .map(function(factura) { return factura.cliente; })
            .filter(Boolean))).sort();
        const estados = Array.from(new Set(reporteVentasData.facturas
            .map(function(factura) { return factura.estatus; })
            .filter(Boolean))).sort();

        clientes.forEach(function(cliente) {
            const opcion = document.createElement('option');
            opcion.value = cliente;
            opcion.textContent = cliente;
            document.getElementById('clientFilter').appendChild(opcion);
        });
        estados.forEach(function(estado) {
            const opcion = document.createElement('option');
            opcion.value = estado;
            opcion.textContent = estado;
            statusFilter.appendChild(opcion);
        });
        proteccionFiltros = protegerSelects([clientFilter, statusFilter]);
        actualizarLimitesFechas();
    }

    let ayudaDespachoCargando = false;

    async function abrirModalAyudaDespacho() {
        if (ayudaDespachoCargando) return;
        ayudaDespachoCargando = true;

        try {
            if (!document.querySelector('link[href*="ayuda/css/modal.css"]')) {
                await new Promise(function (resolve, reject) {
                    const css = document.createElement('link');
                    css.rel = 'stylesheet';
                    css.href = 'assets/public/ayuda/css/modal.css';
                    css.addEventListener('load', resolve, { once: true });
                    css.addEventListener('error', reject, { once: true });
                    document.head.appendChild(css);
                });
            }

            if (!document.getElementById('modalAyuda')) {
                const respuesta = await fetch('assets/public/ayuda/reporteDespacho.php', {
                    credentials: 'same-origin'
                });
                if (!respuesta.ok) throw new Error('No se pudo cargar el contenido de ayuda.');
                document.body.insertAdjacentHTML('beforeend', await respuesta.text());
            }

            if (typeof window.inicializarModalAyudaUsuario !== 'function') {
                if (document.querySelector('script[src*="ayuda/js/modal.js"]')) {
                    throw new Error('No se pudo inicializar el modal de ayuda.');
                }
                await new Promise(function (resolve, reject) {
                    const script = document.createElement('script');
                    script.src = 'assets/public/ayuda/js/modal.js';
                    script.addEventListener('load', resolve, { once: true });
                    script.addEventListener('error', reject, { once: true });
                    document.body.appendChild(script);
                });
            }

            if (typeof window.inicializarModalAyudaUsuario !== 'function') {
                throw new Error('No se pudo inicializar el modal de ayuda.');
            }
            window.inicializarModalAyudaUsuario().openModal();
        } catch (error) {
            console.error('Error al cargar la ayuda de despacho:', error);
            const mensaje = error.message || 'No se pudo cargar la ayuda de despacho.';
            if (window.Swal) {
                await window.Swal.fire({ icon: 'error', title: 'Error', text: mensaje });
            } else {
                window.alert(mensaje);
            }
        } finally {
            ayudaDespachoCargando = false;
        }
    }

    document.getElementById('btn-ayuda-reporteDespacho').addEventListener('click', function (event) {
        event.preventDefault();
        abrirModalAyudaDespacho();
    });

    document.addEventListener('DOMContentLoaded', function() {
        inicializarFiltros();
        actualizarReporte();
        actualizarGraficosDespachos();
    });
</script>

<?php
$contenido_pagina = ob_get_clean();

// Incluir la estructura base del dashboard
require_once __DIR__ . '/dashboard_base.php';
?>