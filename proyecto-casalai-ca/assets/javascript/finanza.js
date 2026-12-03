(function () {
    'use strict';

    if (!window.jQuery) return;

    window.jQuery(function ($) {
        let modalAyudaInstance = null;

        function cargarYMostrarModalAyuda(contexto) {
            if (!$('link[href*="ayuda/css/modal.css"]').length) {
                $('<link>', {
                    rel: 'stylesheet',
                    type: 'text/css',
                    href: 'assets/public/ayuda/css/modal.css'
                }).appendTo('head');
            }

            $.get('assets/public/ayuda/finanzas.php')
                .done(function (html) {
                    if (!$('#modalAyuda').length) $('body').append(html);

                    function abrirAyuda() {
                        if (typeof window.inicializarModalAyudaUsuario !== 'function') {
                            console.error('La función inicializarModalAyudaUsuario no está disponible.');
                            return;
                        }
                        modalAyudaInstance = window.inicializarModalAyudaUsuario();
                        if (contexto && modalAyudaInstance.mapeoContextos[contexto] !== undefined) {
                            modalAyudaInstance.goToSlide(modalAyudaInstance.mapeoContextos[contexto]);
                        }
                        modalAyudaInstance.openModal();
                    }

                    if (typeof window.inicializarModalAyudaUsuario === 'function') {
                        abrirAyuda();
                        return;
                    }

                    $.getScript('assets/public/ayuda/js/modal.js')
                        .done(abrirAyuda)
                        .fail(function () {
                            console.error('No se pudo cargar el JavaScript del modal de ayuda.');
                            if (window.Swal) {
                                window.Swal.fire({
                                    icon: 'error',
                                    title: 'Error',
                                    text: 'No se pudo cargar el controlador de ayuda.'
                                });
                            }
                        });
                })
                .fail(function () {
                    console.error('No se pudo cargar el contenido de ayuda.');
                    if (window.Swal) {
                        window.Swal.fire({
                            icon: 'error',
                            title: 'Error',
                            text: 'No se pudo cargar el contenido de ayuda.'
                        });
                    }
                });
        }

        $('.btn-ayuda').off('click.ayuda-modal').on('click.ayuda-modal', function (event) {
            event.preventDefault();
            cargarYMostrarModalAyuda(this.dataset.contexto || null);
        });
    });
})();

(function () {
    'use strict';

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
                return opcionesActuales.length === opcionesOriginales.length
                    && opcionesActuales.every(function (option, index) {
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
                if (!opcionesIntactas()) restaurarOpciones();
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
                const validate = validadores.get(select);
                return Boolean(validate && validate());
            }
        };
    }

    const dataElement = document.getElementById('finanzas-data');
    const tableBody = document.getElementById('tablaReporteBody');
    const financeTable = tableBody ? tableBody.closest('table') : null;
    const chartCanvas = document.getElementById('graficoFinanzas');
    const detailModal = document.getElementById('detalleFinanzaModal');
    const detailProducts = document.getElementById('detalleFinanzaProductos');
    if (!dataElement || !tableBody || !financeTable || !chartCanvas || !detailModal || !detailProducts) return;
    const reportTypeSelect = document.getElementById('tipoConsulta');
    const chartTypeSelect = document.getElementById('tipoGrafica');
    const selectProtection = protegerSelects(
        document.querySelectorAll('#financeReportExport select')
    );

    const moneyFormat = new Intl.NumberFormat('es-VE', {
        minimumFractionDigits: 2,
        maximumFractionDigits: 2
    });
    const monthFormat = new Intl.DateTimeFormat('es-VE', {
        month: 'short',
        year: 'numeric',
        timeZone: 'UTC'
    });
    let chart = null;
    let incomes = [];
    let expenses = [];
    let detailRequestSequence = 0;
    const movementsById = new Map();

    function showError(title, text) {
        if (window.Swal) {
            window.Swal.fire({ icon: 'error', title: title, text: text });
        } else {
            console.error(title + ': ' + text);
        }
    }

    function showTableMessage(message) {
        tableBody.replaceChildren();
        const row = document.createElement('tr');
        const cell = document.createElement('td');
        cell.className = 'no-data';
        cell.colSpan = 4;
        cell.textContent = message;
        row.appendChild(cell);
        tableBody.appendChild(row);
    }

    function normalizeRecords(records, type) {
        return records.map(function (record) {
            const date = String(record.fecha || '').slice(0, 10);
            const amount = Number(record.monto);
            if (!/^\d{4}-\d{2}-\d{2}$/.test(date) || !Number.isFinite(amount)) {
                throw new Error('Un movimiento financiero contiene una fecha o un monto inválido.');
            }
            const id = String(record.id_finanzas || '').trim();
            if (!id) {
                throw new Error('Un movimiento financiero no tiene un identificador válido.');
            }
            return {
                id: id,
                type: type,
                date: date,
                amount: amount,
                dispatchId: record.id_despacho == null ? '' : String(record.id_despacho),
                receptionDetailId: record.id_detalle_recepcion_productos == null
                    ? ''
                    : String(record.id_detalle_recepcion_productos)
            };
        });
    }

    function readFinanceData() {
        try {
            const payload = JSON.parse(dataElement.textContent);
            if (!payload || !Array.isArray(payload.ingresos) || !Array.isArray(payload.egresos)) {
                throw new Error('La respuesta de movimientos financieros tiene un formato inválido.');
            }
            incomes = normalizeRecords(payload.ingresos, 'Ingreso');
            expenses = normalizeRecords(payload.egresos, 'Egreso');
            movementsById.clear();
            incomes.concat(expenses).forEach(function (record) {
                movementsById.set(record.id, record);
            });
        } catch (error) {
            console.error('No se pudieron leer los movimientos financieros:', error);
            showTableMessage('No se pudieron cargar los movimientos financieros.');
            showError('Error al cargar finanzas', error.message);
            return false;
        }
        return true;
    }

    function formatDate(date) {
        const parts = date.split('-').map(Number);
        return new Date(Date.UTC(parts[0], parts[1] - 1, parts[2])).toLocaleDateString('es-VE', {
            timeZone: 'UTC'
        });
    }

    function formatAmount(amount) {
        return moneyFormat.format(amount) + ' Bs.';
    }

    function updateProgress(pathId, textId, percent) {
        const path = document.getElementById(pathId);
        const text = document.getElementById(textId);
        const safePercent = Math.max(0, Math.min(100, percent));
        if (path) path.setAttribute('stroke-dasharray', safePercent + ', 100');
        if (text) text.textContent = Math.round(safePercent) + '%';
    }

    function updateSummary(filteredIncomes, filteredExpenses) {
        const incomeTotal = filteredIncomes.reduce(function (sum, record) {
            return sum + record.amount;
        }, 0);
        const expenseTotal = filteredExpenses.reduce(function (sum, record) {
            return sum + record.amount;
        }, 0);
        const combinedTotal = incomeTotal + expenseTotal;
        const balance = incomeTotal - expenseTotal;
        const incomeValue = document.getElementById('totalIngresos');
        const expenseValue = document.getElementById('totalEgresos');
        const balanceValue = document.getElementById('balance');

        if (incomeValue) incomeValue.textContent = formatAmount(incomeTotal);
        if (expenseValue) expenseValue.textContent = formatAmount(expenseTotal);
        if (balanceValue) balanceValue.textContent = formatAmount(balance);
        updateProgress('ingresosProgreso', 'ingresosPorcentaje', combinedTotal ? incomeTotal / combinedTotal * 100 : 0);
        updateProgress('egresosProgreso', 'egresosPorcentaje', combinedTotal ? expenseTotal / combinedTotal * 100 : 0);
        updateProgress('balanceProgreso', 'balancePorcentaje', combinedTotal ? Math.abs(balance) / combinedTotal * 100 : 0);
    }

    function getDataTable() {
        const $ = window.jQuery;
        if (!$ || !$.fn || !$.fn.DataTable || !$.fn.DataTable.isDataTable(financeTable)) {
            return null;
        }
        return $(financeTable).DataTable();
    }

    function escapeHtml(value) {
        return String(value).replace(/[&<>"']/g, function (character) {
            return {
                '&': '&amp;',
                '<': '&lt;',
                '>': '&gt;',
                '"': '&quot;',
                "'": '&#39;'
            }[character];
        });
    }

    function createTableCells(record) {
        const safeId = escapeHtml(record.id);
        const movementCells = [
            '<span class="campo-texto">' + escapeHtml(formatDate(record.date)) + '</span>',
            '<span class="role-badge">' + escapeHtml(record.type) + '</span>',
            '<span class="campo-texto">' + escapeHtml(formatAmount(record.amount)) + '</span>',
            '<button type="button" class="btn-action btn-detallar" data-finance-id="' +
                safeId + '" title="Detallar Movimiento"><img src="assets/img/eye.svg" alt="Detallar Movimiento"></button>'
        ];
        return movementCells;
    }

    function applyActionCellStyles() {
        Array.from(financeTable.tBodies[0].rows).forEach(function (row) {
            if (row.cells.length === 4) row.cells[3].classList.add('action-buttons');
        });
    }

    function renderTable(records) {
        const dataTable = getDataTable();
        if (dataTable) {
            dataTable.clear();
            if (records.length) {
                dataTable.rows.add(records.map(createTableCells));
            }
            dataTable.draw();
            applyActionCellStyles();
            return;
        }

        tableBody.replaceChildren();
        if (!records.length) {
            showTableMessage('No hay movimientos para los filtros seleccionados.');
            return;
        }

        records.forEach(function (record) {
            const row = document.createElement('tr');
            createTableCells(record).forEach(function (content, index) {
                const cell = document.createElement('td');
                if (index === 3) cell.className = 'action-buttons';
                cell.innerHTML = content;
                row.appendChild(cell);
            });
            tableBody.appendChild(row);
        });
    }

    if (window.jQuery) {
        window.jQuery(financeTable).on('draw.dt', applyActionCellStyles);
    }

    function renderProductMessage(message) {
        detailProducts.replaceChildren();
        const row = document.createElement('tr');
        const cell = document.createElement('td');
        cell.colSpan = 8;
        cell.textContent = message;
        row.appendChild(cell);
        detailProducts.appendChild(row);
    }

    function renderMovementDetails(detail) {
        if (!detail || !Array.isArray(detail.productos)) {
            throw new Error('El detalle del movimiento tiene un formato inválido.');
        }

        detailProducts.replaceChildren();
        detail.productos.forEach(function (product) {
            const quantity = Number(product.cantidad);
            const unitCost = Number(product.costo_unitario);
            const subtotal = Number(product.subtotal);
            if (!Number.isFinite(quantity) || !Number.isFinite(unitCost) || !Number.isFinite(subtotal)) {
                throw new Error('Un producto asociado tiene cantidades o costos inválidos.');
            }

            const row = document.createElement('tr');
            [
                product.producto || 'N/A',
                product.codigo || 'N/A',
                product.marca || 'N/A',
                product.modelo || 'N/A',
                product.serial || 'N/A',
                quantity,
                formatAmount(unitCost),
                formatAmount(subtotal)
            ].forEach(function (value) {
                const cell = document.createElement('td');
                cell.textContent = String(value);
                row.appendChild(cell);
            });
            detailProducts.appendChild(row);
        });

        if (!detail.productos.length) {
            renderProductMessage('Este movimiento no tiene productos asociados.');
        }

        const subtotal = Number(detail.subtotal);
        const amount = Number(detail.monto_total);
        if (!Number.isFinite(subtotal) || !Number.isFinite(amount)) {
            throw new Error('Los totales del movimiento son inválidos.');
        }
        document.getElementById('detalleFinanzaSubtotal').textContent = formatAmount(subtotal);
        document.getElementById('detalleFinanzaMonto').textContent = formatAmount(amount);

        if (detail.iva_porcentaje === null || detail.iva_porcentaje === undefined ||
            detail.iva_monto === null || detail.iva_monto === undefined) {
            document.getElementById('detalleFinanzaIvaPorcentaje').textContent = '';
            document.getElementById('detalleFinanzaIva').textContent = 'No registrado';
        } else {
            const ivaPorcentaje = Number(detail.iva_porcentaje);
            const ivaMonto = Number(detail.iva_monto);
            if (!Number.isFinite(ivaPorcentaje) || !Number.isFinite(ivaMonto)) {
                throw new Error('Los datos del IVA asociado al movimiento son inválidos.');
            }
            document.getElementById('detalleFinanzaIvaPorcentaje').textContent = '(' + ivaPorcentaje + '%)';
            document.getElementById('detalleFinanzaIva').textContent = formatAmount(ivaMonto);
        }
    }

    async function showMovementDetails(record) {
        const requestId = ++detailRequestSequence;
        document.getElementById('detalleFinanzaId').textContent = record.id;
        document.getElementById('detalleFinanzaTipo').textContent = record.type;
        document.getElementById('detalleFinanzaFecha').textContent = formatDate(record.date);
        document.getElementById('detalleFinanzaReferencia').textContent = record.dispatchId
            ? 'Despacho #' + record.dispatchId
            : record.receptionDetailId
                ? 'Detalle de recepción #' + record.receptionDetailId
                : 'Sin referencia';
        renderProductMessage('Cargando productos asociados...');
        document.getElementById('detalleFinanzaSubtotal').textContent = '—';
        document.getElementById('detalleFinanzaIvaPorcentaje').textContent = '';
        document.getElementById('detalleFinanzaIva').textContent = '—';
        document.getElementById('detalleFinanzaMonto').textContent = '—';
        detailModal.style.display = 'block';
        detailModal.setAttribute('aria-hidden', 'false');
        document.body.style.overflow = 'hidden';

        try {
            const response = await fetch('?pagina=finanza', {
                method: 'POST',
                credentials: 'same-origin',
                headers: { 'Content-Type': 'application/x-www-form-urlencoded; charset=UTF-8' },
                body: new URLSearchParams({
                    accion: 'obtener_detalle_movimiento',
                    id_finanzas: record.id
                })
            });
            const result = await response.json();
            if (!response.ok || result.status !== 'success') {
                throw new Error(result.message || 'No se pudo cargar el detalle del movimiento.');
            }
            if (requestId !== detailRequestSequence) return;

            document.getElementById('detalleFinanzaReferencia').textContent =
                result.detalle.referencia || 'Sin referencia';
            renderMovementDetails(result.detalle);
        } catch (error) {
            if (requestId !== detailRequestSequence) return;
            console.error('No se pudieron cargar los productos del movimiento:', error);
            renderProductMessage('No se pudieron cargar los productos asociados.');
            document.getElementById('detalleFinanzaSubtotal').textContent = 'No disponible';
            document.getElementById('detalleFinanzaIvaPorcentaje').textContent = '';
            document.getElementById('detalleFinanzaIva').textContent = 'No disponible';
            document.getElementById('detalleFinanzaMonto').textContent = 'No disponible';
            showError('No se pudieron cargar los detalles', error.message);
        }
    }

    function closeMovementDetails() {
        detailRequestSequence++;
        detailModal.style.display = 'none';
        detailModal.setAttribute('aria-hidden', 'true');
        document.body.style.overflow = '';
    }

    financeTable.addEventListener('click', function (event) {
        if (!(event.target instanceof Element)) return;
        const button = event.target.closest('[data-finance-id]');
        if (!button) return;

        const record = movementsById.get(button.dataset.financeId);
        if (record) showMovementDetails(record);
    });

    detailModal.addEventListener('click', function (event) {
        if (event.target === detailModal ||
            (event.target instanceof Element && event.target.closest('[data-close-finance-details]'))) {
            closeMovementDetails();
        }
    });

    document.addEventListener('keydown', function (event) {
        if (event.key === 'Escape' && detailModal.getAttribute('aria-hidden') === 'false') {
            closeMovementDetails();
        }
    });

    function monthlyTotals(records) {
        const totals = new Map();
        records.forEach(function (record) {
            const month = record.date.slice(0, 7);
            totals.set(month, (totals.get(month) || 0) + record.amount);
        });
        return totals;
    }

    function formatMonth(month) {
        const parts = month.split('-').map(Number);
        return monthFormat.format(new Date(Date.UTC(parts[0], parts[1] - 1, 1)));
    }

    function renderChart(filteredIncomes, filteredExpenses, reportType, chartType) {
        if (!window.Chart) throw new Error('No se pudo cargar la librería de gráficas.');
        if (chart) chart.destroy();

        const incomeByMonth = monthlyTotals(filteredIncomes);
        const expenseByMonth = monthlyTotals(filteredExpenses);
        const months = Array.from(new Set([
            ...incomeByMonth.keys(),
            ...expenseByMonth.keys()
        ])).sort();
        const labels = months.length ? months.map(formatMonth) : ['Sin datos'];
        const incomeValues = months.map(function (month) { return incomeByMonth.get(month) || 0; });
        const expenseValues = months.map(function (month) { return expenseByMonth.get(month) || 0; });
        let chartLabels = labels;
        let datasets;

        if (chartType === 'pie' || chartType === 'doughnut' || chartType === 'polarArea') {
            let values;
            let colors;
            if (reportType === 'ambos') {
                chartLabels = [];
                values = [];
                colors = [];
                months.forEach(function (month, index) {
                    chartLabels.push(labels[index] + ' - Ingresos');
                    values.push(incomeValues[index]);
                    colors.push('rgba(40, 167, 69, 0.75)');
                    chartLabels.push(labels[index] + ' - Egresos');
                    values.push(expenseValues[index]);
                    colors.push('rgba(220, 53, 69, 0.75)');
                });
            } else if (reportType === 'ingresos') {
                values = incomeValues;
                colors = labels.map(function (_, index) {
                    return 'hsl(' + (index * 47 % 360) + ', 65%, 55%)';
                });
            } else {
                values = expenseValues;
                colors = labels.map(function (_, index) {
                    return 'hsl(' + (index * 47 % 360) + ', 65%, 55%)';
                });
            }
            if (!chartLabels.length) chartLabels = ['Sin datos'];
            if (!values.length) values = [0];
            if (!colors.length) colors = ['#cbd5e0'];
            datasets = [{
                label: reportType === 'ambos' ? 'Ingresos y egresos' : reportType === 'ingresos' ? 'Ingresos' : 'Egresos',
                data: values,
                backgroundColor: colors,
                borderColor: '#ffffff',
                borderWidth: 1
            }];
        } else {
            if (reportType === 'ambos' || reportType === 'ingresos') {
                datasets = [{
                    label: 'Ingresos',
                    data: months.length ? incomeValues : [0],
                    backgroundColor: 'rgba(40, 167, 69, 0.65)',
                    borderColor: '#28a745',
                    borderWidth: 2,
                    fill: chartType === 'line' ? false : true,
                    tension: 0.25
                }];
            } else {
                datasets = [];
            }
            if (reportType === 'ambos' || reportType === 'egresos') {
                datasets.push({
                    label: 'Egresos',
                    data: months.length ? expenseValues : [0],
                    backgroundColor: 'rgba(220, 53, 69, 0.65)',
                    borderColor: '#dc3545',
                    borderWidth: 2,
                    fill: chartType === 'line' ? false : true,
                    tension: 0.25
                });
            }
            if (!months.length) chartLabels = ['Sin datos'];
        }

        chart = new window.Chart(chartCanvas.getContext('2d'), {
            type: chartType,
            data: { labels: chartLabels, datasets: datasets },
            options: {
                responsive: true,
                maintainAspectRatio: false,
                plugins: {
                    legend: { display: true, position: 'top' },
                    tooltip: {
                        callbacks: {
                            label: function (context) {
                                const amount = typeof context.parsed === 'number'
                                    ? context.parsed
                                    : context.parsed.y;
                                return context.dataset.label + ': ' + formatAmount(amount);
                            }
                        }
                    }
                },
                scales: chartType === 'bar' || chartType === 'line'
                    ? {
                        y: {
                            beginAtZero: true,
                            ticks: {
                                callback: function (value) {
                                    return formatAmount(Number(value));
                                }
                            }
                        }
                    }
                    : {}
            }
        });
    }

    function renderReport() {
        if (!selectProtection.isValid(reportTypeSelect) ||
            !selectProtection.isValid(chartTypeSelect)) {
            showError('Filtro inválido', 'Seleccione una opción válida para generar el reporte.');
            return;
        }

        const startDate = document.getElementById('fechaInicio').value;
        const endDate = document.getElementById('fechaFin').value;
        const reportType = reportTypeSelect.value;
        const chartType = chartTypeSelect.value;
        if (startDate && endDate && startDate > endDate) {
            showError('Rango de fechas inválido', 'La fecha de inicio no puede ser posterior a la fecha final.');
            return;
        }

        const includesDate = function (record) {
            return (!startDate || record.date >= startDate) && (!endDate || record.date <= endDate);
        };
        const filteredIncomes = incomes.filter(includesDate);
        const filteredExpenses = expenses.filter(includesDate);
        const tableRecords = (reportType === 'ingresos'
            ? filteredIncomes
            : reportType === 'egresos'
                ? filteredExpenses
                : filteredIncomes.concat(filteredExpenses)
        ).sort(function (left, right) {
            return right.date.localeCompare(left.date);
        });

        updateSummary(filteredIncomes, filteredExpenses);
        renderTable(tableRecords);
        try {
            renderChart(filteredIncomes, filteredExpenses, reportType, chartType);
        } catch (error) {
            console.error('No se pudo generar la gráfica financiera:', error);
            showError('Error al generar la gráfica', error.message);
        }
    }

    async function downloadReportPdf() {
        const report = document.getElementById('financeReportExport');
        if (!report) {
            showError('No se pudo generar el PDF', 'No se encontró el contenido del reporte financiero.');
            return;
        }
        if (typeof window.html2canvas !== 'function' || !window.jspdf || !window.jspdf.jsPDF) {
            showError('No se pudo generar el PDF', 'Faltan las librerías necesarias para exportar el reporte.');
            return;
        }

        const dataTable = getDataTable();
        const previousPageLength = dataTable ? dataTable.page.len() : null;
        const previousPage = dataTable ? dataTable.page() : null;
        report.classList.add('is-exporting');
        if (dataTable) dataTable.page.len(-1).draw();
        if (window.Swal) {
            window.Swal.fire({
                title: 'Generando PDF...',
                allowOutsideClick: false,
                didOpen: function () { window.Swal.showLoading(); }
            });
        }

        let pdfError = null;
        try {
            await new Promise(function (resolve) {
                window.requestAnimationFrame(resolve);
            });
            const canvas = await window.html2canvas(report, { scale: 2, useCORS: true, backgroundColor: '#ffffff' });
            const pdf = new window.jspdf.jsPDF('l', 'pt', 'a4');
            const image = canvas.toDataURL('image/png');
            const pageWidth = pdf.internal.pageSize.getWidth();
            const pageHeight = pdf.internal.pageSize.getHeight() - 20;
            const imageWidth = pageWidth - 40;
            const imageHeight = canvas.height * imageWidth / canvas.width;
            let heightRemaining = imageHeight;
            let position = 10;

            while (heightRemaining > 0) {
                pdf.addImage(image, 'PNG', 20, position, imageWidth, imageHeight);
                heightRemaining -= pageHeight;
                if (heightRemaining > 0) {
                    pdf.addPage();
                    position -= pageHeight;
                }
            }
            pdf.save('reporte_finanzas.pdf');
        } catch (error) {
            console.error('Error generando el PDF financiero:', error);
            pdfError = error;
        } finally {
            report.classList.remove('is-exporting');
            if (dataTable && previousPageLength !== null) {
                dataTable.page.len(previousPageLength).draw(false);
                const lastPage = Math.max(0, dataTable.page.info().pages - 1);
                dataTable.page(Math.min(previousPage, lastPage)).draw('page');
            }
            if (window.Swal) window.Swal.close();
        }
        if (pdfError) showError('Error al generar el PDF', 'No se pudo generar el PDF del reporte.');
    }

    function initialize() {
        if (!readFinanceData()) return;
        document.getElementById('btnDescargarPDF').addEventListener('click', downloadReportPdf);
        ['fechaInicio', 'fechaFin'].forEach(function (id) {
            document.getElementById(id).addEventListener('change', renderReport);
        });
        [reportTypeSelect, chartTypeSelect].forEach(function (select) {
            select.addEventListener('change', renderReport);
        });
        renderReport();
    }

    if (document.readyState === 'loading') {
        document.addEventListener('DOMContentLoaded', initialize);
    } else {
        initialize();
    }
})();
