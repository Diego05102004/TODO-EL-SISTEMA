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
        error_log("Error al generar JWT en reporteFinanzas: " . $e->getMessage());
    }
}

// Variables para los componentes reutilizables
$pagina_actual = 'Reporte de Finanzas';
$titulo_pagina = 'Generar Reporte de Finanzas';

// Totales reales para las summary cards
$totalIngresos = array_sum(array_map(function($r) { return (float)($r['monto'] ?? 0); }, $finanzas['ingresos'] ?? []));
$totalEgresos = array_sum(array_map(function($r) { return (float)($r['monto'] ?? 0); }, $finanzas['egresos'] ?? []));
$balanceNeto = $totalIngresos - $totalEgresos;
$totalPagosCuentas = count($cuentasReportes ?? []);

$jsonOpts = JSON_HEX_TAG | JSON_HEX_AMP | JSON_HEX_APOS | JSON_HEX_QUOT | JSON_INVALID_UTF8_SUBSTITUTE;
$ingresosJson = json_encode($finanzas['ingresos'] ?? [], $jsonOpts) ?: '[]';
$egresosJson = json_encode($finanzas['egresos'] ?? [], $jsonOpts) ?: '[]';
$cuentasJson = json_encode($cuentasReportes ?? [], $jsonOpts) ?: '[]';

// Iniciar el buffer de contenido
ob_start();
?>

<!-- ============ REPORTE DE CUENTAS BANCARIAS ============ -->
<div class="report-card">
    <div class="section-header">
        <h2><i class="fas fa-university"></i> Reporte de Cuentas Bancarias</h2>
        <div class="section-actions">
            <button type="button" class="btn-table-superior btn-filter" title="Generar Reporte de Cuentas Bancarias" id="generarReporteCuentasBtn">
                <i class="fas fa-sync-alt"></i> Generar Reporte
            </button>
            <button type="button" class="btn-table-superior btn-filter" title="Descargar Reporte de Cuentas Bancarias" id="descargarPDFCuentas">
                <i class="fas fa-file-pdf"></i> Descargar PDF
            </button>
            <button type="button" class="btn-table-superior btn-ayuda" id="btn-ayuda-reporteCuentas" title="Visualizar Ayuda">
                <img src="assets/img/info-ayuda.svg" alt="Ayuda">
            </button>
        </div>
    </div>

    <div class="filters-grid">
        <div class="filter-group">
            <label for="fechaInicioCuentas"><i class="fas fa-calendar-alt"></i> Fecha inicio</label>
            <input type="date" id="fechaInicioCuentas" class="filter-input">
        </div>
        <div class="filter-group">
            <label for="fechaFinCuentas"><i class="fas fa-calendar-alt"></i> Fecha fin</label>
            <input type="date" id="fechaFinCuentas" class="filter-input">
        </div>
        <div class="filter-group">
            <label for="agruparPor"><i class="fas fa-layer-group"></i> Agrupar por</label>
            <select id="agruparPor" class="filter-input">
                <option value="metodos">Método de Pago</option>
                <option value="nombre_banco">Banco</option>
                <option value="nombre">Cliente</option>
                <option value="estatus">Estatus</option>
            </select>
        </div>
        <div class="filter-group">
            <label for="tipoGraficaCuentas"><i class="fas fa-chart-bar"></i> Tipo de gráfica</label>
            <select id="tipoGraficaCuentas" class="filter-input">
                <option value="bar">Barras</option>
                <option value="line">Líneas</option>
                <option value="pie">Pastel</option>
                <option value="doughnut">Donas</option>
                <option value="polarArea">Área Polar</option>
            </select>
        </div>
    </div>

    <div class="report-result" id="resultadoCuentas">
        <div class="chart-wrapper">
            <canvas id="graficoCuentas" height="90"></canvas>
        </div>
        <div class="table-wrapper" id="tablaReporteCuentas">
            <p class="no-data">Genere un reporte para ver los datos</p>
        </div>
    </div>
</div>

<!-- ============ REPORTE DE INGRESOS Y EGRESOS ============ -->
<div class="report-card">
    <div class="section-header">
        <h2><i class="fas fa-chart-line"></i> Reporte de Ingresos y Egresos</h2>
        <div class="section-actions">
            <button type="button" class="btn-table-superior btn-filter" title="Generar Reporte de Ingresos y Egresos" id="generarReporteFinanzasBtn">
                <i class="fas fa-sync-alt"></i> Generar Reporte
            </button>
            <button type="button" class="btn-table-superior btn-filter" title="Descargar Reporte de Ingresos y Egresos" id="descargarPDFFinanzas">
                <i class="fas fa-file-pdf"></i> Descargar PDF
            </button>
            <button type="button" class="btn-table-superior btn-ayuda" id="btn-ayuda-reporteFinanzas" title="Visualizar Ayuda">
                <img src="assets/img/info-ayuda.svg" alt="Ayuda">
            </button>
        </div>
    </div>

    <div class="filters-grid">
        <div class="filter-group">
            <label for="fechaInicio"><i class="fas fa-calendar-alt"></i> Fecha inicio</label>
            <input type="date" id="fechaInicio" class="filter-input">
        </div>
        <div class="filter-group">
            <label for="fechaFin"><i class="fas fa-calendar-alt"></i> Fecha fin</label>
            <input type="date" id="fechaFin" class="filter-input">
        </div>
        <div class="filter-group">
            <label for="tipoGrafica"><i class="fas fa-chart-bar"></i> Tipo de gráfica</label>
            <select id="tipoGrafica" class="filter-input">
                <option value="bar">Barras</option>
                <option value="line">Líneas</option>
                <option value="pie">Pastel</option>
                <option value="doughnut">Donas</option>
                <option value="polarArea">Área Polar</option>
            </select>
        </div>
        <div class="filter-group">
            <label for="tipoConsulta"><i class="fas fa-filter"></i> Tipo de consulta</label>
            <select id="tipoConsulta" class="filter-input">
                <option value="ambos">Ingresos y Egresos</option>
                <option value="ingresos">Solo Ingresos</option>
                <option value="egresos">Solo Egresos</option>
            </select>
        </div>
    </div>

    <div class="report-result" id="resultadoFinanzas">
        <div class="chart-wrapper">
            <canvas id="graficoFinanzas" height="90"></canvas>
        </div>
        <div class="table-wrapper" id="tablaReporteFinanzas">
            <p class="no-data">Genere un reporte para ver los datos</p>
        </div>
    </div>
</div>

            <style>
                /* Estilos de Reportes */
                .report-card {
                    background: white;
                    border-radius: 16px;
                    padding: 25px;
                    box-shadow: 0 4px 15px rgba(0, 0, 0, 0.08);
                    border: 1px solid rgba(33, 150, 243, 0.1);
                    margin-top: 30px;
                }

                .section-header {
                    display: flex;
                    justify-content: space-between;
                    align-items: center;
                    flex-wrap: wrap;
                    gap: 15px;
                    margin-bottom: 20px;
                }

                .section-header h2 {
                    margin: 0;
                    color: #2d3748;
                    font-size: 1.3rem;
                    display: flex;
                    align-items: center;
                    gap: 10px;
                }

                .section-header h2 i {
                    color: #2196F3;
                }

                .section-actions {
                    display: flex;
                    align-items: center;
                    gap: 12px;
                }

                .filters-grid {
                    display: grid;
                    grid-template-columns: repeat(auto-fit, minmax(190px, 1fr));
                    gap: 18px;
                    margin-bottom: 25px;
                }

                .filter-group {
                    display: flex;
                    flex-direction: column;
                }

                .filter-group label {
                    font-weight: 600;
                    color: #2d3748;
                    margin-bottom: 8px;
                    display: flex;
                    align-items: center;
                    gap: 8px;
                    font-size: 0.88rem;
                }

                .filter-group label i {
                    color: #2196F3;
                }

                .filter-input {
                    padding: 11px 14px;
                    border: 2px solid #e9ecef;
                    border-radius: 8px;
                    font-size: 0.92rem;
                    transition: all 0.3s ease;
                    background: white;
                    box-sizing: border-box;
                }

                .filter-input:focus {
                    border-color: #2196F3;
                    outline: none;
                    box-shadow: 0 0 0 3px rgba(33, 150, 243, 0.1);
                }

                .btn-generate {
                    padding: 12px 18px;
                    background: linear-gradient(135deg, #2196F3 0%, #1976D2 100%);
                    color: white;
                    border: none;
                    border-radius: 8px;
                    cursor: pointer;
                    font-weight: 600;
                    font-size: 0.9rem;
                    display: flex;
                    align-items: center;
                    justify-content: center;
                    gap: 8px;
                    transition: all 0.3s ease;
                    height: fit-content;
                }

                .btn-generate:hover {
                    transform: translateY(-2px);
                    box-shadow: 0 8px 20px rgba(33, 150, 243, 0.3);
                }

                .btn-export {
                    padding: 10px 18px;
                    background: linear-gradient(135deg, #f093fb 0%, #f5576c 100%);
                    color: white;
                    border: none;
                    border-radius: 8px;
                    cursor: pointer;
                    font-weight: 600;
                    font-size: 0.88rem;
                    display: flex;
                    align-items: center;
                    gap: 8px;
                    transition: all 0.3s ease;
                }

                .btn-export:hover {
                    transform: translateY(-2px);
                    box-shadow: 0 8px 20px rgba(240, 147, 251, 0.3);
                }

                .report-result {
                    width: 100%;
                }

                .chart-wrapper {
                    width: 100%;
                    height: 380px;
                    position: relative;
                    margin-bottom: 25px;
                }

                .table-wrapper {
                    width: 100%;
                    overflow-x: auto;
                    max-height: 420px;
                    overflow-y: auto;
                }

                .no-data {
                    text-align: center;
                    color: #718096;
                    padding: 40px;
                    font-style: italic;
                }

                /* Tablas de reportes con bordes */
                .table-wrapper table {
                    width: 100%;
                    border-collapse: collapse;
                    font-size: 0.88rem;
                }

                .table-wrapper thead th {
                    background: linear-gradient(135deg, #2196F3 0%, #1976D2 100%);
                    color: white;
                    padding: 12px 14px;
                    text-align: left;
                    font-weight: 600;
                    border: 1px solid #1976D2;
                    position: sticky;
                    top: 0;
                    z-index: 2;
                    white-space: nowrap;
                }

                .table-wrapper tbody td {
                    padding: 10px 14px;
                    border: 1px solid #dee2e6;
                    color: #4a5568;
                }

                .table-wrapper tbody tr:nth-child(even) {
                    background: #f8fafc;
                }

                .table-wrapper tbody tr:hover {
                    background: rgba(33, 150, 243, 0.06);
                }

                .table-wrapper tfoot td,
                .table-wrapper tfoot th {
                    padding: 10px 14px;
                    border: 1px solid #dee2e6;
                    font-weight: 700;
                    background: #eef4ff;
                }

                /* Colores de tipo */
                .tipo-ingreso { color: #28a745; font-weight: 600; }
                .tipo-egreso { color: #dc3545; font-weight: 600; }

                /* Resumen de cards por color */
                .summary-card.income .card-icon {
                    background: linear-gradient(135deg, #28a745 0%, #218838 100%);
                }

                .summary-card.expenses .card-icon {
                    background: linear-gradient(135deg, #dc3545 0%, #c82333 100%);
                }

                .summary-card.balance .card-icon {
                    background: linear-gradient(135deg, #2196F3 0%, #1976D2 100%);
                }
            </style>

            <script src="https://cdn.jsdelivr.net/npm/chart.js"></script>
            <script src="https://cdnjs.cloudflare.com/ajax/libs/html2canvas/1.4.1/html2canvas.min.js"></script>
            <script src="https://cdnjs.cloudflare.com/ajax/libs/jspdf/2.5.1/jspdf.umd.min.js"></script>
            <script>
            (function () {
                'use strict';

                const ingresos = <?php echo $ingresosJson; ?>;
                const egresos = <?php echo $egresosJson; ?>;
                const cuentasReportes = <?php echo $cuentasJson; ?>;

                let chartCuentas = null;
                let chartFinanzas = null;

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

                const proteccionSelectores = protegerSelects([
                    document.getElementById('agruparPor'),
                    document.getElementById('tipoGraficaCuentas'),
                    document.getElementById('tipoGrafica'),
                    document.getElementById('tipoConsulta')
                ]);

                function validarSelectores(ids) {
                    const validos = ids.every(function (id) {
                        return proteccionSelectores.isValid(document.getElementById(id));
                    });
                    if (!validos) {
                        window.alert('Se detectó una opción inválida en los filtros. Verifique las selecciones.');
                    }
                    return validos;
                }

                function fechaActualLocal() {
                    const ahora = new Date();
                    return ahora.getFullYear() + '-' +
                        String(ahora.getMonth() + 1).padStart(2, '0') + '-' +
                        String(ahora.getDate()).padStart(2, '0');
                }

                function actualizarLimitesFechas(idInicio, idFin) {
                    const inicio = document.getElementById(idInicio);
                    const fin = document.getElementById(idFin);
                    const hoy = fechaActualLocal();
                    inicio.max = fin.value && fin.value < hoy ? fin.value : hoy;
                    fin.max = hoy;
                    fin.min = inicio.value || '';
                }

                function validarFechas(idInicio, idFin) {
                    const inicio = document.getElementById(idInicio);
                    const fin = document.getElementById(idFin);
                    actualizarLimitesFechas(idInicio, idFin);
                    const hoy = fechaActualLocal();

                    [inicio, fin].forEach(function (input) {
                        input.setCustomValidity(input.value && input.value > hoy
                            ? 'No se permiten fechas futuras.'
                            : '');
                    });
                    if (inicio.value && fin.value && inicio.value > fin.value) {
                        inicio.setCustomValidity('La fecha inicial no puede ser posterior a la fecha final.');
                    }

                    for (const input of [inicio, fin]) {
                        if (!input.checkValidity()) {
                            input.reportValidity();
                            input.focus();
                            return false;
                        }
                    }
                    return true;
                }

                [
                    ['fechaInicioCuentas', 'fechaFinCuentas'],
                    ['fechaInicio', 'fechaFin']
                ].forEach(function (rango) {
                    const inicio = document.getElementById(rango[0]);
                    const fin = document.getElementById(rango[1]);
                    [inicio, fin].forEach(function (input) {
                        input.addEventListener('change', function () {
                            inicio.setCustomValidity('');
                            fin.setCustomValidity('');
                            actualizarLimitesFechas(rango[0], rango[1]);
                        });
                    });
                    actualizarLimitesFechas(rango[0], rango[1]);
                });

                /* ==================== Utilidades ==================== */
                function esc(str) {
                    const div = document.createElement('div');
                    div.textContent = str == null ? '' : String(str);
                    return div.innerHTML;
                }

                function filtrarPorFechas(datos, inicio, fin) {
                    return (datos || []).filter(function (d) {
                        if (!d.fecha) return false;
                        if (inicio && d.fecha < inicio) return false;
                        if (fin && d.fecha > fin) return false;
                        return true;
                    });
                }

                function formatFecha(fecha) {
                    if (!fecha) return '-';
                    if (fecha.length === 10) {
                        const p = fecha.split('-');
                        return p[2] + '/' + p[1] + '/' + p[0];
                    }
                    return fecha;
                }

                /* ==================== Reporte de Cuentas ==================== */
                function agruparPorCampo(datos, campo) {
                    const agrupado = {};
                    datos.forEach(function (d) {
                        const key = d[campo] || 'Desconocido';
                        if (!agrupado[key]) agrupado[key] = 0;
                        agrupado[key] += parseFloat(d.monto) || 0;
                    });
                    return agrupado;
                }

                function generarReporteCuentas() {
                    if (!validarSelectores(['agruparPor', 'tipoGraficaCuentas']) ||
                        !validarFechas('fechaInicioCuentas', 'fechaFinCuentas')) return;
                    const fechaInicio = document.getElementById('fechaInicioCuentas').value;
                    const fechaFin = document.getElementById('fechaFinCuentas').value;
                    const campo = document.getElementById('agruparPor').value;
                    const tipoGrafica = document.getElementById('tipoGraficaCuentas').value;

                    const datosFiltrados = filtrarPorFechas(cuentasReportes, fechaInicio, fechaFin);
                    const agrupado = agruparPorCampo(datosFiltrados, campo);
                    const labels = Object.keys(agrupado);
                    const valores = Object.values(agrupado);

                    const colores = labels.map(function (_, i) {
                        return 'hsl(' + ((360 / (labels.length || 1)) * i) + ',70%,60%)';
                    });

                    const canvas = document.getElementById('graficoCuentas');
                    const ctx = canvas.getContext('2d');
                    if (chartCuentas) chartCuentas.destroy();

                    chartCuentas = new Chart(ctx, {
                        type: tipoGrafica,
                        data: {
                            labels: labels.length ? labels : ['Sin datos'],
                            datasets: [{
                                label: 'Montos agrupados por ' + campo,
                                data: valores.length ? valores : [0],
                                backgroundColor: colores,
                                borderWidth: 2
                            }]
                        },
                        options: {
                            responsive: true,
                            maintainAspectRatio: false,
                            plugins: {
                                legend: { display: true, position: 'top' },
                                title: { display: true, text: 'Análisis por ' + campo }
                            }
                        }
                    });

                    let tablaHtml = '<table><thead><tr>'
                        + '<th>Fecha</th><th>Cliente</th><th>Cédula</th><th>Banco</th><th>Método</th><th>Monto</th><th>Estatus</th>'
                        + '</tr></thead><tbody>';

                    if (datosFiltrados.length === 0) {
                        tablaHtml += '<tr><td colspan="7" style="text-align:center;color:#718096;padding:30px;">No hay datos para mostrar</td></tr>';
                    } else {
                        datosFiltrados.forEach(function (d) {
                            tablaHtml += '<tr>'
                                + '<td>' + esc(formatFecha(d.fecha)) + '</td>'
                                + '<td>' + esc(d.nombre || d.cliente || '-') + '</td>'
                                + '<td>' + esc(d.cedula || '-') + '</td>'
                                + '<td>' + esc(d.nombre_banco || '-') + '</td>'
                                + '<td>' + esc(d.metodos || '-') + '</td>'
                                + '<td>$' + (parseFloat(d.monto) || 0).toFixed(2) + '</td>'
                                + '<td>' + esc(d.estatus || '-') + '</td>'
                                + '</tr>';
                        });
                    }
                    tablaHtml += '</tbody></table>';
                    document.getElementById('tablaReporteCuentas').innerHTML = tablaHtml;
                }

                /* ==================== Reporte de Finanzas ==================== */
                function agruparPorMes(datos) {
                    const agrupado = {};
                    datos.forEach(function (d) {
                        if (!d.fecha) return;
                        const mes = d.fecha.substr(0, 7);
                        if (!agrupado[mes]) agrupado[mes] = 0;
                        agrupado[mes] += parseFloat(d.monto) || 0;
                    });
                    return agrupado;
                }

                function generarReporteFinanzas() {
                    if (!validarSelectores(['tipoGrafica', 'tipoConsulta']) ||
                        !validarFechas('fechaInicio', 'fechaFin')) return;
                    const fechaInicio = document.getElementById('fechaInicio').value;
                    const fechaFin = document.getElementById('fechaFin').value;
                    const tipoGrafica = document.getElementById('tipoGrafica').value;
                    const tipoConsulta = document.getElementById('tipoConsulta').value;

                    let ingresosFiltrados = filtrarPorFechas(ingresos, fechaInicio, fechaFin);
                    let egresosFiltrados = filtrarPorFechas(egresos, fechaInicio, fechaFin);

                    const ingresosPorMes = agruparPorMes(ingresosFiltrados);
                    const egresosPorMes = agruparPorMes(egresosFiltrados);

                    const meses = Array.from(new Set([
                        ...Object.keys(ingresosPorMes),
                        ...Object.keys(egresosPorMes)
                    ])).sort();

                    const labels = meses.map(function (m) {
                        const p = m.split('-');
                        return p[1] + '/' + p[0];
                    });
                    const dataIngresos = meses.map(function (m) { return ingresosPorMes[m] || 0; });
                    const dataEgresos = meses.map(function (m) { return egresosPorMes[m] || 0; });

                    const totalIng = ingresosFiltrados.reduce(function (a, b) { return a + (parseFloat(b.monto) || 0); }, 0);
                    const totalEgr = egresosFiltrados.reduce(function (a, b) { return a + (parseFloat(b.monto) || 0); }, 0);

                    const balance = totalIng - totalEgr;
                    [
                        ['card-total-ingresos', '$' + totalIng.toFixed(2)],
                        ['card-total-egresos', '$' + totalEgr.toFixed(2)],
                        ['card-balance-neto', (balance >= 0 ? '$' : '-$') + Math.abs(balance).toFixed(2)]
                    ].forEach(function (dato) {
                        const elemento = document.getElementById(dato[0]);
                        if (elemento) elemento.textContent = dato[1];
                    });

                    const colorIng = 'rgba(40, 167, 69, 0.7)';
                    const colorEgr = 'rgba(220, 53, 69, 0.7)';
                    let datasets = [];

                    if (tipoConsulta === 'ambos' || tipoConsulta === 'ingresos') {
                        datasets.push({
                            label: 'Ingresos',
                            data: tipoConsulta === 'ambos' ? dataIngresos : dataIngresos,
                            backgroundColor: colorIng,
                            borderColor: 'rgba(40, 167, 69, 1)',
                            borderWidth: 2
                        });
                    }
                    if (tipoConsulta === 'ambos' || tipoConsulta === 'egresos') {
                        datasets.push({
                            label: 'Egresos',
                            data: dataEgresos,
                            backgroundColor: colorEgr,
                            borderColor: 'rgba(220, 53, 69, 1)',
                            borderWidth: 2
                        });
                    }

                    const canvas = document.getElementById('graficoFinanzas');
                    const ctx = canvas.getContext('2d');
                    if (chartFinanzas) chartFinanzas.destroy();

                    chartFinanzas = new Chart(ctx, {
                        type: tipoGrafica,
                        data: {
                            labels: labels.length ? labels : ['Sin datos'],
                            datasets: datasets
                        },
                        options: {
                            responsive: true,
                            maintainAspectRatio: false,
                            plugins: {
                                legend: { display: true, position: 'top' },
                                title: { display: true, text: 'Ingresos vs Egresos por Mes' }
                            }
                        }
                    });

                    // Tabla de movimientos
                    let movimientos = [];
                    if (tipoConsulta === 'ambos' || tipoConsulta === 'ingresos') {
                        ingresosFiltrados.forEach(function (ing) {
                            movimientos.push({ tipo: 'Ingreso', fecha: ing.fecha, monto: parseFloat(ing.monto) || 0, descripcion: ing.descripcion || '-' });
                        });
                    }
                    if (tipoConsulta === 'ambos' || tipoConsulta === 'egresos') {
                        egresosFiltrados.forEach(function (eg) {
                            movimientos.push({ tipo: 'Egreso', fecha: eg.fecha, monto: parseFloat(eg.monto) || 0, descripcion: eg.descripcion || '-' });
                        });
                    }
                    movimientos.sort(function (a, b) { return (b.fecha || '').localeCompare(a.fecha || ''); });

                    let tablaHtml = '<table><thead><tr>'
                        + '<th>Tipo</th><th>Fecha</th><th>Descripción</th><th>Monto</th>'
                        + '</tr></thead><tbody>';

                    if (movimientos.length === 0) {
                        tablaHtml += '<tr><td colspan="4" style="text-align:center;color:#718096;padding:30px;">No hay datos para mostrar</td></tr>';
                    } else {
                        movimientos.forEach(function (m) {
                            const esIngreso = m.tipo === 'Ingreso';
                            tablaHtml += '<tr>'
                                + '<td class="' + (esIngreso ? 'tipo-ingreso' : 'tipo-egreso') + '">' + m.tipo + '</td>'
                                + '<td>' + esc(formatFecha(m.fecha)) + '</td>'
                                + '<td>' + esc(m.descripcion) + '</td>'
                                + '<td>$' + m.monto.toFixed(2) + '</td>'
                                + '</tr>';
                        });
                    }
                    tablaHtml += '<tfoot><tr>'
                        + '<td colspan="3" style="text-align:right;">Totales</td>'
                        + '<td><span class="tipo-ingreso">$' + totalIng.toFixed(2) + '</span> &nbsp;/&nbsp; <span class="tipo-egreso">$' + totalEgr.toFixed(2) + '</span></td>'
                        + '</tr></tfoot></table>';

                    document.getElementById('tablaReporteFinanzas').innerHTML = tablaHtml;
                }

                /* ==================== Descarga PDF ==================== */
                function descargarPDF(elemento, nombreArchivo) {
                    if (typeof html2canvas === 'undefined' || typeof window.jspdf === 'undefined') {
                        Swal.fire({ icon: 'error', title: 'Error', text: 'Las librerías de PDF no están cargadas' });
                        return;
                    }
                    Swal.fire({ title: 'Generando PDF...', allowOutsideClick: false, didOpen: () => Swal.showLoading() });
                    const wrappers = elemento.querySelectorAll('.table-wrapper');
                    const prev = [];
                    wrappers.forEach(function (w) {
                        prev.push({ el: w, mh: w.style.maxHeight, ov: w.style.overflowY });
                        w.style.maxHeight = 'none';
                        w.style.overflowY = 'visible';
                    });
                    html2canvas(elemento, {
                        scale: 2,
                        useCORS: true,
                        ignoreElements: function (node) {
                            return node.classList && (
                                node.classList.contains('section-actions') ||
                                node.classList.contains('filters-grid') ||
                                node.classList.contains('btn-generate') ||
                                node.classList.contains('btn-export')
                            );
                        }
                    }).then(function (canvas) {
                        wrappers.forEach(function (w, i) {
                            w.style.maxHeight = prev[i].mh;
                            w.style.overflowY = prev[i].ov;
                        });
                        const { jsPDF } = window.jspdf;
                        const pdf = new jsPDF('l', 'pt', 'a4');
                        const imgData = canvas.toDataURL('image/png');
                        const pageWidth = pdf.internal.pageSize.getWidth();
                        const pageHeight = pdf.internal.pageSize.getHeight();
                        const imgWidth = pageWidth - 40;
                        const imgHeight = (canvas.height * imgWidth) / canvas.width;
                        let heightLeft = imgHeight;
                        let position = 10;
                        pdf.addImage(imgData, 'PNG', 20, position, imgWidth, imgHeight);
                        heightLeft -= pageHeight - 20;
                        while (heightLeft > 0) {
                            position = heightLeft - imgHeight + 10;
                            pdf.addPage();
                            pdf.addImage(imgData, 'PNG', 20, position, imgWidth, imgHeight);
                            heightLeft -= pageHeight;
                        }
                        pdf.save(nombreArchivo);
                        Swal.close();
                    }).catch(function (err) {
                        wrappers.forEach(function (w, i) {
                            w.style.maxHeight = prev[i].mh;
                            w.style.overflowY = prev[i].ov;
                        });
                        console.error('Error generando PDF:', err);
                        Swal.close();
                        Swal.fire({ icon: 'error', title: 'Error', text: 'No se pudo generar el PDF' });
                    });
                }

                document.getElementById('descargarPDFCuentas').addEventListener('click', function () {
                    descargarPDF(document.getElementById('resultadoCuentas'), 'Reporte_Cuentas.pdf');
                });

                document.getElementById('descargarPDFFinanzas').addEventListener('click', function () {
                    descargarPDF(document.getElementById('resultadoFinanzas'), 'Reporte_Finanzas.pdf');
                });

                /* ==================== Eventos ==================== */
                ['fechaInicioCuentas', 'fechaFinCuentas', 'agruparPor', 'tipoGraficaCuentas'].forEach(function (id) {
                    document.getElementById(id).addEventListener('change', generarReporteCuentas);
                });
                document.getElementById('generarReporteCuentasBtn').addEventListener('click', generarReporteCuentas);

                ['fechaInicio', 'fechaFin', 'tipoGrafica', 'tipoConsulta'].forEach(function (id) {
                    document.getElementById(id).addEventListener('change', generarReporteFinanzas);
                });
                document.getElementById('generarReporteFinanzasBtn').addEventListener('click', generarReporteFinanzas);

                /* ==================== Modal de ayuda ==================== */
                let modalAyudaInstance = null;
                let ayudaCargando = false;

                function cargarRecursoAyuda(tipo, url) {
                    const selector = tipo === 'css'
                        ? 'link[href*="ayuda/css/modal.css"]'
                        : 'script[src*="ayuda/js/modal.js"]';
                    if (tipo === 'js' && typeof window.inicializarModalAyudaUsuario === 'function') {
                        return Promise.resolve();
                    }

                    let elemento = document.querySelector(selector);
                    if (elemento && ((tipo === 'css' && elemento.sheet) || elemento.dataset.loaded === 'true')) {
                        return Promise.resolve();
                    }

                    return new Promise(function (resolve, reject) {
                        const existente = Boolean(elemento);
                        if (!elemento) {
                            elemento = document.createElement(tipo === 'css' ? 'link' : 'script');
                            if (tipo === 'css') {
                                elemento.rel = 'stylesheet';
                                elemento.href = url;
                            } else {
                                elemento.src = url;
                            }
                        }
                        elemento.addEventListener('load', function () {
                            elemento.dataset.loaded = 'true';
                            resolve();
                        }, { once: true });
                        elemento.addEventListener('error', reject, { once: true });
                        if (!existente) document.head.appendChild(elemento);
                    });
                }

                async function abrirModalAyuda(contexto) {
                    if (ayudaCargando) return;
                    ayudaCargando = true;
                    try {
                        await cargarRecursoAyuda('css', 'assets/public/ayuda/css/modal.css');
                        if (!document.getElementById('modalAyuda')) {
                            const respuesta = await fetch('assets/public/ayuda/reporteFinanzas.php', {
                                credentials: 'same-origin'
                            });
                            if (!respuesta.ok) throw new Error('No se pudo cargar el contenido de ayuda.');
                            const html = await respuesta.text();
                            document.body.insertAdjacentHTML('beforeend', html);
                        }
                        await cargarRecursoAyuda('js', 'assets/public/ayuda/js/modal.js');
                        if (typeof window.inicializarModalAyudaUsuario !== 'function') {
                            throw new Error('No se pudo inicializar el modal de ayuda.');
                        }
                        modalAyudaInstance = window.inicializarModalAyudaUsuario();
                        modalAyudaInstance.openModal();
                        const indice = contexto && modalAyudaInstance.mapeoContextos
                            ? modalAyudaInstance.mapeoContextos[contexto]
                            : undefined;
                        if (indice !== undefined) {
                            setTimeout(function () {
                                modalAyudaInstance.goToSlide(indice);
                            }, 300);
                        }
                    } catch (err) {
                        console.error('Error al cargar el modal de ayuda:', err);
                        const mensaje = err.message || 'No se pudo cargar el contenido de ayuda.';
                        if (window.Swal) {
                            await window.Swal.fire({ icon: 'error', title: 'Error', text: mensaje });
                        } else {
                            window.alert(mensaje);
                        }
                    } finally {
                        ayudaCargando = false;
                    }
                }

                document.getElementById('btn-ayuda-reporteCuentas').addEventListener('click', function (event) {
                    event.preventDefault();
                    abrirModalAyuda('registrar');
                });
                document.getElementById('btn-ayuda-reporteFinanzas').addEventListener('click', function (event) {
                    event.preventDefault();
                    abrirModalAyuda('detallar');
                });

                /* ==================== Init ==================== */
                function inicializarReportes() {
                    try {
                        generarReporteCuentas();
                    } catch (e) {
                        console.error('[reporteFinanzas] Error generando reporte de cuentas:', e);
                    }
                    try {
                        generarReporteFinanzas();
                    } catch (e) {
                        console.error('[reporteFinanzas] Error generando reporte de finanzas:', e);
                    }
                }

                if (document.readyState === 'loading') {
                    document.addEventListener('DOMContentLoaded', inicializarReportes);
                } else {
                    inicializarReportes();
                }
            })();
            </script>

<?php
$contenido_pagina = ob_get_clean();

// Incluir la estructura base del dashboard
require_once __DIR__ . '/dashboard_base.php';
?>
