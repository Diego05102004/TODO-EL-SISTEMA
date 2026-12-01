function descargarOrdenDespacho(idOrden, event) {
    console.log('=== INICIO DE DESCARGA DE ORDEN ===');
    console.log('ID de Orden:', idOrden);
    
    // Obtener el botón que activó el evento
    const btn = event.target.closest('.btn-descargar');
    if (!btn) {
        console.error('No se encontró el botón .btn-descargar');
        return;
    }
    
    const originalHTML = btn.innerHTML;
    btn.innerHTML = '<span class="spinner-border spinner-border-sm" role="status"></span> Generando...';
    btn.disabled = true;

    // Crear formulario para enviar la solicitud
    const formData = new FormData();
    formData.append('accion', 'descargarOrden');
    formData.append('descargarOrden', idOrden);

    console.log('Enviando solicitud al servidor...');
    
    // Enviar solicitud
    fetch('Modelo/Controlador/ordendespacho.php', {
        method: 'POST',
        body: formData,
        credentials: 'include'
    })
    .then(response => {
        console.log('Respuesta recibida. Estado:', response.status, response.statusText);
        console.log('Headers:', Object.fromEntries(response.headers.entries()));
        
        if (!response.ok) {
            console.error('Error en la respuesta del servidor:', response.status, response.statusText);
            return response.text().then(text => {
                console.error('Contenido de la respuesta de error:', text);
                // Check if it's a session error
                try {
                    const jsonError = JSON.parse(text);
                    if (jsonError.message === 'Sesión no iniciada') {
                        throw new Error('Su sesión ha expirado. Por favor, inicie sesión nuevamente.');
                    }
                } catch (e) {
                    // Not JSON, use original text
                }
                throw new Error(`Error del servidor: ${response.status} - ${response.statusText}\n${text}`);
            });
        }
        return response.blob();
    })
    .then(blob => {
        if (!blob || blob.size === 0) {
            throw new Error('El archivo PDF recibido está vacío');
        }
        console.log('Tamaño del archivo recibido:', blob.size, 'bytes');
        console.log('Tipo MIME del archivo:', blob.type);
        
        // Crear enlace de descarga
        const url = window.URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = `orden_despacho_${idOrden}.pdf`;
        document.body.appendChild(a);
        
        console.log('Iniciando descarga...');
        a.click();
        
        // CORRECCIÓN: Retrasar la revocación del objeto URL para evitar el error de Chromium
        setTimeout(() => {
            window.URL.revokeObjectURL(url);
            a.remove();
            console.log('Recurso temporal de URL liberado.');
        }, 250); // 250 milisegundos son más que suficientes
    })
    .catch(error => {
        console.error('Error en la descarga:', error);
        console.error('Stack:', error.stack);
        alert('Error al generar el PDF: ' + error.message);
    })
    .finally(() => {
        console.log('=== FIN DEL PROCESO DE DESCARGA ===');
        // Restaurar botón
        btn.innerHTML = originalHTML;
        btn.disabled = false;
    });
}

// Esperar a que el DOM esté completamente cargado
document.addEventListener('DOMContentLoaded', function() {
    // Verificar si la tabla existe
    const tabla = document.getElementById('tablaConsultas');
    if (!tabla) {
        console.error('No se encontró la tabla con ID "tablaConsultas"');
        return;
    }

    // Verificar que la tabla tenga la estructura correcta
    const thead = tabla.querySelector('thead');
    const tbody = tabla.querySelector('tbody');
    
    if (!thead || !tbody) {
        console.error('La tabla no tiene la estructura correcta (falta thead o tbody)');
        return;
    }

    // Contar columnas en el encabezado
    const columnCount = thead.querySelectorAll('th').length;
    console.log('Número de columnas en la tabla:', columnCount);

    // Verificar que todas las filas tengan el mismo número de celdas
    const rows = tbody.querySelectorAll('tr');
    rows.forEach((row, index) => {
        const cells = row.querySelectorAll('td');
        if (cells.length !== columnCount) {
            console.error(`La fila ${index + 1} tiene ${cells.length} celdas, se esperaban ${columnCount}`);
        }
    });

    // Inicializar DataTable solo si no está ya inicializada
    if (!$.fn.DataTable.isDataTable('#tablaConsultas')) {
        try {
            const table = $('#tablaConsultas').DataTable({
                "language": {
                    "url": "assets/public/js/es-ES.json"
                },
                "scrollX": true,
                "scrollCollapse": true,
                "order": [[0, "desc"]],
                "pageLength": 10,
                "lengthMenu": [10, 25, 50, 100],
                "responsive": true,
                "columnDefs": [
                    { 
                        "targets": -1, // Última columna (acciones)
                        "orderable": false,
                        "searchable": false
                    }
                ],
                "initComplete": function() {
                    var api = this.api();
                    var $wrapper = $(api.table().container());

                    api.columns.adjust();

                    var $filter = $wrapper.find('.dataTables_filter');
                    if (!$filter.length) return;

                    console.log('DataTable inicializada correctamente');
                }
            });

            console.log('DataTable inicializada con éxito');
        } catch (error) {
            console.error('Error al inicializar DataTable:', error);
        }
    }

    if($.trim($("#mensajes").text()) != ""){
        mensajes("warning", "Atención", $("#mensajes").html());
    }

    $("#correlativo").on("keypress",function(e){
        validarkeypress(/^[0-9]*$/,e);
        let correlativo = document.getElementById("correlativo");
        correlativo.value = space(correlativo.value);
    });
    
    $("#correlativo").on("keyup",function(){
        validarkeyup(
            /^[0-9]{4,10}$/,
            $(this),
            $("#scorrelativo"),
            "Se permite de 4 a 10 dígitos"
        );
    });

    let hoy = new Date();
    let yyyy = hoy.getFullYear();
    let mm = String(hoy.getMonth() + 1).padStart(2, '0');
    let dd = String(hoy.getDate()).padStart(2, '0');
    let fechaMax = `${yyyy}-${mm}-${dd}`;
    $("#fecha").attr("max", fechaMax);
    
    $("#fecha").on("change keyup", function() {
        let fechaInput = $(this).val();
        let hoy = new Date();
        let fechaIngresada = new Date(fechaInput);

        hoy.setHours(0,0,0,0);

        if (fechaInput === "") {
            $("#sfecha").text("Debe ingresar una fecha");
        } else if (fechaIngresada > hoy) {
            $("#sfecha").text("No se permite una fecha futura");
            $(this).addClass("input-error");
        } else {
            $("#sfecha").text("");
            $(this).removeClass("input-error");
        }
    });

    $("#factura").on("change blur", function() {
        validarkeyup(
            /^.+$/,
            $(this),
            $("#sfactura"),
            "Debe seleccionar una factura"
        );
    });

    function validarEnvioOrden(){
        let correlativo = document.getElementById("correlativo");
        correlativo.value = space(correlativo.value).trim();
        
        let fecha = $("#fecha").val();
        let hoy = new Date();
        let fechaIngresada = new Date(fecha);
        hoy.setHours(0,0,0,0);

        if(validarkeyup(
            /^[0-9]{4,10}$/,
            $("#correlativo"),
            $("#scorrelativo"),
            "*El correlativo debe tener de 4 a 10 dígitos*"
        )==0){
            mensajes('error', 'Verifique el correlativo', 'Le faltan dígitos al correlativo');
            return false;
        }
        else if(validarkeyup(
            /^.+$/,
            $("#fecha"),
            $("#sfecha"),
            "*Debe ingresar una fecha completa (día, mes y año)*"
        )==0){
            mensajes('error', 'Verifique la fecha', 'La fecha está vacía, incompleta o no es válida');
            return false;
        } else if (fechaIngresada > hoy) {
            $("#sfecha").text("*Solo se permite una fecha actual o una fecha anterior*");
            mensajes('error', 'Verifique la fecha', 'No se permiten fechas futuras');
            return false;
        } else {
            $("#sfecha").text("");
        }

        if($("#factura").val() === null || $("#factura").val() === "") {
            $("#sfactura").text("*Debe seleccionar una factura*");
            mensajes('error', 'Verifique la factura', 'El campo esta vacio');
            return false;
        } else {
            $("#sfactura").text("");
        }

        return true;
    }

    function agregarFilaOrden(orden) {
        const nuevaFila = [
            `<span class="campo-numeros">${orden.correlativo}</span>`,
            `<span class="campo-nombres">${orden.fecha_despacho}</span>`,
            `<span class="campo-numeros">${orden.id_factura}</span>`,
            `<ul>
                <button class="btn-anular"
                    title="Anular Orden de Despacho"
                    data-id="${orden.id_orden_despachos}">
                    <img src="assets/img/circle-x.svg">
                </button>
            </ul>`
        ];
        const tabla = $('#tablaConsultas').DataTable();
        const rowIdx = tabla.row.add(nuevaFila).draw(false).index();
        $(tabla.row(rowIdx).node()).attr('data-id', orden.id_orden_despachos);
        tabla.page('last').draw('page');
    }

    function resetOrden() {
        $('#correlativo').val('');
        $('#fecha').val('');
        $('#factura').val('');
        $('#scorrelativo').text('');
        $('#sfecha').text('');
        $('#sfactura').text('');
    }

    $('#btnIncluirOrden').on('click', function() {
        $('#ingresarOrdenDespacho')[0].reset();
        $('#scorrelativo').text('');
        $('#sfecha').text('');
        $('#sfactura').text('');
        $('#registrarOrdenModal').modal('show');
    });

    $('#ingresarOrdenDespacho').on('submit', function(e) {
        e.preventDefault();

        if(validarEnvioOrden()){
            var datos = new FormData(this);
            datos.append("accion", "ingresar");
            enviarAjax(datos, function(respuesta){
                if(respuesta.status === "success" || respuesta.resultado === "success"){
                    Swal.fire({
                        icon: 'success',
                        title: 'Éxito',
                        text: respuesta.message || 'Orden de despacho registrada correctamente'
                    });
                    agregarFilaOrden(respuesta.orden);
                    resetOrden();
                } else {
                    Swal.fire({
                        icon: 'error',
                        title: 'Error',
                        text: respuesta.message || 'No se pudo registrar la orden de despacho'
                    });
                }
            });
        }
    });

    $(document).on('click', '#registrarOrdenModal .close', function() {
        $('#registrarOrdenModal').modal('hide');
    });

    $(document).on('click', '.btn-marcar', function () {
        const $boton = $(this);
        const $fila = $boton.closest('tr');
        const id = $fila.data('id');
        const estado_actual = $fila.find('.campo-rango').text().trim();

        $.ajax({
            url: '',
            type: 'POST',
            data: {
                accion: 'cambiar_estado_orden',
                id: id,
                estado_actual: estado_actual
            },
            success: function (resp) {
                let r = JSON.parse(resp);
                if (r.status === 'success') {
                    $fila.find('.campo-rango').text(r.nuevo_estado);

                    if (r.nuevo_estado === 'Entregada') {
                        $fila.find('.btn-marcar').remove();
                        $fila.find('.btn-anular').remove();
                    }

                    Swal.fire('Estado cambiado a "' + r.nuevo_estado + '"');

                    const tabla = $('#tablaConsultas').DataTable();
                    tabla.order([
                        [4, 'asc'],
                        [0, 'asc'] 
                    ]).draw();
                } else {
                    Swal.fire('Error', r.message || 'No se pudo cambiar el estado', 'error');
                }
            },
            error: function () {
                Swal.fire('Error', 'No se pudo cambiar el estado', 'error');
            }
        });
    });

    function anularFilaOrdenDespacho(idOrden) {
        const tabla = $('#tablaConsultas').DataTable();
        const fila = $(`#tablaConsultas tbody tr[data-id="${idOrden}"]`).addClass('anulada');
        tabla.row(fila).remove().draw();
    }

    $(document).on('click', '.btn-anular', function (e) {
        e.preventDefault();
        Swal.fire({
            title: '¿Está seguro?',
            text: "¡No podrás revertir esto!",
            icon: 'warning',
            showCancelButton: true,
            confirmButtonColor: '#3085d6',
            cancelButtonColor: '#d33',
            confirmButtonText: 'Sí, anularla!'
        }).then((result) => {
            if (result.isConfirmed) {

                var idOrden = $(this).data('id-orden');

                var datos = new FormData();
                datos.append('accion', 'anularOrden');
                datos.append('id_orden_despachos', idOrden);

                $.ajax({
                    url: '', // ruta correcta aquí
                    type: 'POST',
                    data: datos,
                    processData: false,
                    contentType: false,
                    dataType: 'json',
                    success: function (respuesta) {
                        if (respuesta.status === 'success') {
                            Swal.fire(
                                'Anulada!',
                                'La orden de despacho ha sido anulada.',
                                'success'
                            );
                            anularFilaOrdenDespacho(idOrden);
                        } else {
                            Swal.fire('Error', respuesta.message || 'Error al anular la orden', 'error');
                        }
                    },
                    error: function () {
                        Swal.fire('Error', 'Error en la solicitud AJAX', 'error');
                    }
                });
            }
        });
    });

    function mensajes(icono, titulo, mensaje){
        Swal.fire({
            icon: icono,
            title: titulo,
            text: mensaje,
            showConfirmButton: true,
            confirmButtonText: 'Aceptar',
        });
    }

    function validarkeypress(er, e) {
        key = e.keyCode;
        tecla = String.fromCharCode(key);
        a = er.test(tecla);

        if (!a) {
            e.preventDefault();
        }
    }

    function validarkeyup(er, etiqueta, etiquetamensaje, mensaje) {
        a = er.test(etiqueta.val());

        if (a) {
            etiquetamensaje.text("");
            return 1;
        } else {
            etiquetamensaje.text(mensaje);
            return 0;
        }
    }

    function space(str) {
        const regex = /\s{2,}/g;
        var str = str.replace(regex, ' ');
        return str;
    }
    
    function muestraMensaje(mensaje) {
        Swal.fire({
            icon: 'error',
            title: 'Oops...',
            text: mensaje
        });
    }

    function mostrarDatosFormData(formData) {
        console.log('Datos enviados en FormData:');
        for (let pair of formData.entries()) {
            console.log(pair[0] + ': ' + pair[1]);
        }
    }

    function enviarAjax(datos, callback) {
        console.log("Enviando datos AJAX: ", datos);
        $.ajax({
            url: '', 
            type: 'POST',
            contentType: false,
            data: datos,
            processData: false,
            cache: false,
            success: function (respuesta) {
                console.log("Respuesta del servidor: ", respuesta); 
                callback(JSON.parse(respuesta));
            },
            error: function () {
                console.error('Error en la solicitud AJAX');
                muestraMensaje('Error en la solicitud AJAX');
            }
        });
    }

    let modalAyudaInstance = null;

    // Función para cargar y mostrar el modal de ayuda con contexto específico
    function cargarYMostrarModalAyuda(contexto = null) {
        // Si ya existe una instancia, solo abrir y navegar
        if (modalAyudaInstance) {
            modalAyudaInstance.openModal(contexto);

            if (contexto) {
                setTimeout(() => {
                    const slideIndex = modalAyudaInstance.mapeoContextos[contexto];
                    if (slideIndex !== undefined) {
                        modalAyudaInstance.goToSlide(slideIndex);
                    }
                }, 300);
            }
            return;
        }

        // Cargar CSS si no está cargado
        if (!$('link[href*="ayuda/css/modal.css"]').length) {
            $('<link>')
                .attr({
                    'rel': 'stylesheet',
                    'type': 'text/css',
                    'href': 'assets/public/ayuda/css/modal.css'
                })
                .appendTo('head');
        }

        // Cargar HTML del modal
        $.get('assets/public/ayuda/ordendespacho.php')
            .done(function(html) {
                // Eliminar cualquier modal existente para evitar conflictos
                $('#modalAyuda').remove();
                
                // Agregar el nuevo modal
                $('body').append(html);

                // Cargar JS del modal si no está cargado
                if (!$('script[src*="ayuda/js/modal.js"]').length) {
                    $.getScript('assets/public/ayuda/js/modal.js')
                        .done(function() {
                            // Inicializar modal
                            if (typeof inicializarModalAyuda === 'function') {
                                modalAyudaInstance = inicializarModalAyuda();

                                // Asegurar restauración del scroll (por si algún cierre previo falló)
                                document.body.style.overflow = '';

                                // Abrir modal con contexto si se proporciona
                                if (contexto) {
                                    setTimeout(() => {
                                        const slideIndex = modalAyudaInstance.mapeoContextos[contexto];
                                        if (slideIndex !== undefined) {
                                            modalAyudaInstance.goToSlide(slideIndex);
                                        }
                                    }, 300);
                                }

                                // Abrir modal
                                modalAyudaInstance.openModal();
                            } else {
                                console.error('La función inicializarModalAyuda no está disponible');
                            }
                        })
                        .fail(function() {
                            console.error('Error al cargar el JavaScript del modal de ayuda');
                        });
                } else {
                    // Si el JS ya está cargado, solo abrir el modal existente
                    if (typeof inicializarModalAyuda === 'function') {
                        modalAyudaInstance = inicializarModalAyuda();

                        // Asegurar restauración del scroll (por si algún cierre previo falló)
                        document.body.style.overflow = '';

                        // Abrir modal con contexto si se proporciona
                        if (contexto) {
                            setTimeout(() => {
                                const slideIndex = modalAyudaInstance.mapeoContextos[contexto];
                                if (slideIndex !== undefined) {
                                    modalAyudaInstance.goToSlide(slideIndex);
                                }
                            }, 300);
                        }

                        // Abrir modal
                        modalAyudaInstance.openModal();
                    }
                }
            })
            .fail(function() {
                console.error('Error al cargar el HTML del modal');
                Swal.fire({
                    icon: 'error',
                    title: 'Error',
                    text: 'No se pudo cargar el contenido de ayuda'
                });
            });
    }

    // Botón de ayuda principal
    $('.btn-ayuda').off('click.ayuda-modal').on('click.ayuda-modal', function(e) {
        e.preventDefault();
        console.log('Clic en botón de ayuda detectado');
        cargarYMostrarModalAyuda(); // Sin contexto específico
    });

    // Botón de ayuda dentro de modales
    $(document).on('click.ayuda-modal', '.btn-ayuda-modal', function(e) {
        e.preventDefault();
        const contexto = $(this).data('contexto');
        console.log('Clic en botón de ayuda modal con contexto:', contexto);
        cargarYMostrarModalAyuda(contexto);
    });

const tablaOrden = document.getElementById('tablaConsultas');
const modalOrden = document.getElementById('modalDetallesOrden');
const cerrarOrden = document.getElementById('cerrarModalDetallesOrden');

if (tablaOrden && modalOrden && cerrarOrden) {
tablaOrden.addEventListener('click', function (e) {
    const btn = e.target.closest('.btn-detalle');
    if (!btn) return;
    let productos = JSON.parse(btn.dataset.productos);

    // Cargar datos principales
    document.getElementById('detalleCliente').textContent = btn.dataset.cliente;
    document.getElementById('detalleCedula').textContent = btn.dataset.cedula;
    document.getElementById('detalleFecha').textContent = btn.dataset.fecha;

    // Productos
    let prodHtml = '';
    productos.forEach(p => {
        let total = (parseFloat(p.precio_unitario) * parseFloat(p.cantidad)).toFixed(2);
        prodHtml += `
            <tr>
                <td><span class="campo-numeros">${p.codigo}</span></td>
                <td><span class="campo-nombres">${p.producto}</span></td>
                <td><span class="campo-nombres">${p.modelo}</span></td>
                <td><span class="campo-nombres">${p.marca}</span></td>
                <td><span class="campo-numeros">${p.serial}</span></td>
                <td><span class="campo-numeros">${p.cantidad}</span></td>
                <td><span class="campo-numeros">${p.precio_unitario}</span></td>
                <td><span class="campo-tex-num">${total}</span></td>
            </tr>
        `;
    });
    document.getElementById('detalleProductos').innerHTML = prodHtml;

    // Mostrar modal
    modalOrden.classList.add('mostrar');
});
// Cierre al hacer clic en el botón "X"
cerrarOrden.addEventListener('click', () => {
    modalOrden.classList.remove('mostrar');
});

// Cierre al hacer clic fuera del contenido del modal
window.addEventListener('click', (e) => {
    if (e.target === modalOrden) {
        modalOrden.classList.remove('mostrar');
    }
});
}
});

(function () {
    'use strict';

    const table = document.getElementById('tablaOrdenesDespacho');
    const detailModal = document.getElementById('detalleOrdenModal');
    const detailProducts = document.getElementById('detalleOrdenProductos');
    const statusModal = document.getElementById('ordenStatusModal');
    const cancelModal = document.getElementById('anularModal');

    if (!table || !detailModal || !detailProducts) {
        return;
    }

    let activeStatusButton = null;
    let activeCancelButton = null;
    let helpModalInstance = null;
    let helpLoading = null;
    const estadosOrden = {
        pending: 'Por Entregar',
        completed: 'Entregada'
    };

    function normalizarEstadoOrden(estado) {
        return String(estado || '')
            .trim()
            .normalize('NFD')
            .replace(/[\u0300-\u036f]/g, '')
            .toLowerCase()
            .replace(/\s+/g, ' ');
    }

    function getOrderRows() {
        const dataTable = getDataTable();
        const rows = dataTable
            ? dataTable.rows({ search: 'none' }).nodes().toArray()
            : Array.from(table.tBodies[0] ? table.tBodies[0].rows : []);
        return rows.filter(function (row) {
            return row.hasAttribute('data-id');
        });
    }

    function updateOrderSummary() {
        const rows = getOrderRows();
        const summary = { total: rows.length, pending: 0, completed: 0 };
        rows.forEach(function (row) {
            const estado = normalizarEstadoOrden(
                row.dataset.summaryStatus || (row.cells[4] && row.cells[4].textContent)
            );
            if (estado === normalizarEstadoOrden(estadosOrden.pending)) summary.pending++;
            if (estado === normalizarEstadoOrden(estadosOrden.completed)) summary.completed++;
        });

        Object.keys(summary).forEach(function (key) {
            const card = document.querySelector('[data-summary-card="' + key + '"]');
            if (!card) return;
            const count = summary[key];
            const percentage = summary.total > 0 ? Math.round((count / summary.total) * 100) : 0;
            const value = card.querySelector('.card-value');
            const label = card.querySelector('.percentage');
            const circle = card.querySelector('.circle');
            if (value) value.textContent = String(count);
            if (label) label.textContent = percentage + '%';
            if (circle) circle.setAttribute('stroke-dasharray', percentage + ', 100');
        });
    }

    function applyOrderStatusFilter() {
        const filter = document.getElementById('statusFilter');
        if (!filter) return;

        const estadoObjetivo = estadosOrden[filter.value] || '';
        const dataTable = getDataTable();
        if (dataTable) {
            const expression = estadoObjetivo
                ? '^' + estadoObjetivo.replace(/[.*+?^${}()|[\]\\]/g, '\\$&') + '$'
                : '';
            dataTable.column(4).search(expression, true, false).draw();
        } else {
            const normalizado = normalizarEstadoOrden(estadoObjetivo);
            Array.from(table.tBodies[0] ? table.tBodies[0].rows : []).forEach(function (row) {
                const estadoFila = normalizarEstadoOrden(
                    row.dataset.summaryStatus || (row.cells[4] && row.cells[4].textContent)
                );
                row.hidden = Boolean(normalizado && estadoFila !== normalizado);
            });
        }

        document.querySelectorAll('.summary-card[data-status-filter]').forEach(function (card) {
            card.setAttribute('aria-pressed', String(card.dataset.statusFilter === filter.value));
        });
    }

    function initializeOrderStatusControls() {
        const filter = document.getElementById('statusFilter');
        if (!filter) return;

        filter.addEventListener('change', applyOrderStatusFilter);
        document.querySelectorAll('.summary-card[data-status-filter]').forEach(function (card) {
            card.setAttribute('role', 'button');
            card.tabIndex = 0;
            card.setAttribute('aria-pressed', String(card.dataset.statusFilter === filter.value));
            const applyCard = function () {
                filter.value = card.dataset.statusFilter;
                applyOrderStatusFilter();
            };
            card.addEventListener('click', applyCard);
            card.addEventListener('keydown', function (event) {
                if (event.key === 'Enter' || event.key === ' ') {
                    event.preventDefault();
                    applyCard();
                }
            });
        });

        if (window.jQuery && window.jQuery.fn
            && (!window.jQuery.fn.DataTable || !window.jQuery.fn.DataTable.isDataTable(table))) {
            window.jQuery(table).off('init.dt.orderStatusFilter')
                .one('init.dt.orderStatusFilter', function () {
                    applyOrderStatusFilter();
                    updateOrderSummary();
                });
        }
        applyOrderStatusFilter();
        updateOrderSummary();
    }

    function showMessage(icon, title, text) {
        if (window.Swal && typeof window.Swal.fire === 'function') {
            return window.Swal.fire({ icon: icon, title: title, text: text });
        }
        window.alert(title + '\n' + text);
        return Promise.resolve();
    }

    async function displayDetails(button) {
        document.getElementById('detalleOrdenId').textContent = button.dataset.orderId || '';
        document.getElementById('detalleFacturaId').textContent = button.dataset.invoiceId || '';
        document.getElementById('detalleOrdenFecha').textContent = button.dataset.date || '';
        document.getElementById('detalleOrdenCliente').textContent = button.dataset.client || '';
        document.getElementById('detalleOrdenCedula').textContent = button.dataset.cedula || '';
        detailProducts.replaceChildren();

        let products = [];
        try {
            const formData = new FormData();
            formData.append('accion', 'obtenerProductosFactura');
            formData.append('id_factura', button.dataset.invoiceId);
            const response = await fetch(requestUrl(), {
                method: 'POST',
                body: formData,
                credentials: 'same-origin'
            });
            const result = await response.json();
            if (!response.ok || result.status !== 'success') {
                throw new Error(result.message || 'No se pudieron cargar los productos.');
            }
            products = Array.isArray(result.productos) ? result.productos : [];
        } catch (error) {
            showMessage('error', 'No se pudieron cargar los detalles', error.message);
            return;
        }

        products.forEach(function (product) {
            const quantity = Number(product.cantidad) || 0;
            const price = Number(product.precio_unitario) || 0;
            const subtotal = Number(product.subtotal);
            const values = [
                product.codigo,
                product.producto,
                product.modelo,
                product.marca,
                product.serial,
                quantity,
                formatAmount(price),
                formatAmount(Number.isFinite(subtotal) ? subtotal : quantity * price)
            ];
            const row = document.createElement('tr');

            values.forEach(function (value) {
                const cell = document.createElement('td');
                cell.textContent = value == null ? '' : String(value);
                row.appendChild(cell);
            });
            detailProducts.appendChild(row);
        });

        if (products.length === 0) {
            const row = document.createElement('tr');
            const cell = document.createElement('td');
            cell.colSpan = 8;
            cell.textContent = 'La orden no tiene productos asociados.';
            row.appendChild(cell);
            detailProducts.appendChild(row);
        }

        detailModal.style.display = 'block';
        detailModal.setAttribute('aria-hidden', 'false');
        document.body.style.overflow = 'hidden';
    }

    function formatAmount(value) {
        return new Intl.NumberFormat('es-VE', {
            minimumFractionDigits: 2,
            maximumFractionDigits: 2
        }).format(value) + ' Bs.';
    }

    function closeDetails() {
        detailModal.style.display = 'none';
        detailModal.setAttribute('aria-hidden', 'true');
        restoreBodyScroll();
    }

    function restoreBodyScroll() {
        const modalOpen = [detailModal, statusModal, cancelModal].some(function (modal) {
            return modal && modal.getAttribute('aria-hidden') === 'false';
        });
        if (!modalOpen) document.body.style.overflow = '';
    }

    function openStatusModal(button) {
        if (!statusModal) {
            showMessage('error', 'No se pudo abrir el estatus', 'No se encontró el modal de cambio de estatus.');
            return;
        }

        activeStatusButton = button;
        document.getElementById('statusOrdenNumero').textContent = button.dataset.orderId || '';
        document.getElementById('statusClientName').textContent = button.dataset.client || '';
        document.getElementById('statusClientCedula').textContent = button.dataset.cedula || '';
        statusModal.style.display = 'block';
        statusModal.setAttribute('aria-hidden', 'false');
        document.body.style.overflow = 'hidden';
        const confirmButton = document.getElementById('confirmOrdenStatus');
        if (confirmButton) confirmButton.focus();
    }

    function closeStatusModal() {
        if (!statusModal) return;
        statusModal.style.display = 'none';
        statusModal.setAttribute('aria-hidden', 'true');
        restoreBodyScroll();
        if (activeStatusButton && activeStatusButton.isConnected) activeStatusButton.focus();
        activeStatusButton = null;
    }

    function openCancelModal(button) {
        if (!cancelModal) {
            showMessage('error', 'No se pudo abrir la anulación', 'No se encontró el modal de anulación.');
            return;
        }

        activeCancelButton = button;
        document.getElementById('anularOrdenNumero').textContent = button.dataset.orderId || '';
        document.getElementById('anularClienteDespacho').textContent = button.dataset.client || '';
        document.getElementById('anularCedulaDespacho').textContent = button.dataset.cedula || '';
        cancelModal.style.display = 'block';
        cancelModal.setAttribute('aria-hidden', 'false');
        document.body.style.overflow = 'hidden';
        const confirmButton = document.getElementById('confirmarAnulacionOrden');
        if (confirmButton) confirmButton.focus();
    }

    function closeCancelModal() {
        if (!cancelModal) return;
        cancelModal.style.display = 'none';
        cancelModal.setAttribute('aria-hidden', 'true');
        restoreBodyScroll();
        if (activeCancelButton && activeCancelButton.isConnected) activeCancelButton.focus();
        activeCancelButton = null;
    }

    async function openHelp(context) {
        try {
            if (!helpLoading && !helpModalInstance) {
                helpLoading = (async function () {
                    if (!document.querySelector('link[href*="ayuda/css/modal.css"]')) {
                        const css = document.createElement('link');
                        css.rel = 'stylesheet';
                        css.href = 'assets/public/ayuda/css/modal.css';
                        document.head.appendChild(css);
                    }

                    if (!document.getElementById('modalAyuda')) {
                        const html = await $.get('assets/public/ayuda/ordendespacho.php');
                        const wrapper = document.createElement('div');
                        wrapper.innerHTML = html;
                        while (wrapper.firstElementChild) {
                            document.body.appendChild(wrapper.firstElementChild);
                        }
                    }

                    if (typeof window.inicializarModalAyudaUsuario !== 'function') {
                        await $.getScript('assets/public/ayuda/js/modal.js');
                    }
                    if (typeof window.inicializarModalAyudaUsuario !== 'function') {
                        throw new Error('No se pudo inicializar el modal de ayuda.');
                    }
                    helpModalInstance = window.inicializarModalAyudaUsuario();
                })();
            }

            if (helpLoading) await helpLoading;
            if (!helpModalInstance) {
                throw new Error('No se pudo cargar el modal de ayuda.');
            }

            helpModalInstance.openModal(context || null);
            if (context) {
                const slideIndex = helpModalInstance.mapeoContextos[context];
                if (slideIndex !== undefined) helpModalInstance.goToSlide(slideIndex);
            }
        } catch (error) {
            console.error('Error al cargar la ayuda de órdenes de despacho:', error);
            showMessage('error', 'Error al cargar la ayuda', error.message || 'No se pudo cargar el contenido de ayuda.');
        } finally {
            if (!helpModalInstance) helpLoading = null;
        }
    }

    function requestUrl() {
        const url = new URL(window.location.href);
        url.hash = '';
        return url.toString();
    }

    function setButtonBusy(button, busy, originalText) {
        button.disabled = busy;
        button.setAttribute('aria-busy', busy ? 'true' : 'false');
        if (busy) {
            button.dataset.originalHtml = button.innerHTML;
            button.textContent = originalText;
        } else if (button.dataset.originalHtml !== undefined) {
            button.innerHTML = button.dataset.originalHtml;
            delete button.dataset.originalHtml;
        }
    }

    async function downloadOrder(button) {
        const orderId = button.dataset.orderId;
        const formData = new FormData();
        formData.append('accion', 'descargarOrden');
        formData.append('descargarOrden', orderId);
        setButtonBusy(button, true, '...');

        try {
            const response = await fetch(requestUrl(), {
                method: 'POST',
                body: formData,
                credentials: 'same-origin'
            });
            const blob = await response.blob();
            const contentType = (response.headers.get('Content-Type') || '').toLowerCase();

            if (!response.ok || !contentType.includes('application/pdf') || blob.size === 0) {
                const message = (await blob.text()).trim();
                throw new Error(message || 'El servidor no pudo generar el PDF.');
            }

            const url = URL.createObjectURL(blob);
            const link = document.createElement('a');
            link.href = url;
            link.download = 'orden_despacho_' + orderId + '.pdf';
            document.body.appendChild(link);
            link.click();
            link.remove();
            window.setTimeout(function () {
                URL.revokeObjectURL(url);
            }, 1000);
        } catch (error) {
            showMessage('error', 'Error al descargar la orden', error.message);
        } finally {
            setButtonBusy(button, false);
        }
    }

    function getDataTable() {
        if (window.jQuery && window.jQuery.fn && window.jQuery.fn.DataTable
            && window.jQuery.fn.DataTable.isDataTable(table)) {
            return window.jQuery(table).DataTable();
        }
        return null;
    }

    function invalidateTableRow(row) {
        const dataTable = getDataTable();
        if (dataTable && row) dataTable.row(row).invalidate('dom').draw(false);
    }

    async function cancelOrder() {
        const button = activeCancelButton;
        const orderId = button && button.dataset.orderId;
        if (!orderId) return;

        const formData = new FormData();
        formData.append('accion', 'anularOrden');
        formData.append('id_orden_despachos', orderId);
        const confirmButton = document.getElementById('confirmarAnulacionOrden');
        if (confirmButton) setButtonBusy(confirmButton, true, 'Anulando...');

        try {
            const response = await fetch(requestUrl(), {
                method: 'POST',
                body: formData,
                credentials: 'same-origin'
            });
            const result = await response.json();

            if (!response.ok || result.status !== 'success') {
                throw new Error(result.message || 'No se pudo anular la orden.');
            }

            const row = button.closest('tr');
            const dataTable = getDataTable();

            if (dataTable) {
                dataTable.row(row).remove().draw(false);
            } else if (row) {
                row.remove();
            }
            applyOrderStatusFilter();
            updateOrderSummary();
            closeCancelModal();
            await showMessage('success', 'Orden anulada', result.message || 'La orden de despacho fue anulada correctamente.');
        } catch (error) {
            console.error('Error al anular la orden de despacho:', error);
            await showMessage('error', 'Error al anular la orden', error.message);
        } finally {
            if (confirmButton) setButtonBusy(confirmButton, false);
        }
    }

    async function confirmOrder() {
        const button = activeStatusButton;
        const orderId = button && button.dataset.orderId;
        if (!orderId) return;

        const formData = new FormData();
        formData.append('accion', 'cambiar_estado_orden');
        formData.append('id_orden_despachos', orderId);
        formData.append('estado_actual', button.dataset.orderStatus || '');
        const confirmButton = document.getElementById('confirmOrdenStatus');
        if (confirmButton) setButtonBusy(confirmButton, true, 'Procesando...');

        try {
            const response = await fetch(requestUrl(), {
                method: 'POST',
                body: formData,
                credentials: 'same-origin'
            });
            const result = await response.json();
            if (!response.ok || result.status !== 'success') {
                throw new Error(result.message || 'No se pudo cambiar el estatus de la orden.');
            }

            const row = button.closest('tr');
            if (row) {
                const status = row.querySelector('.role-badge');
                const nuevoEstado = result.nuevo_estado || 'Entregada';
                if (status) status.textContent = nuevoEstado;
                row.dataset.summaryStatus = nuevoEstado;
                row.querySelectorAll('[data-order-action="confirm"], [data-order-action="cancel"]').forEach(function (action) {
                    action.remove();
                });
                invalidateTableRow(row);
                applyOrderStatusFilter();
                updateOrderSummary();
            }
            closeStatusModal();
            await showMessage('success', 'Estatus actualizado', 'La orden quedó marcada como Entregada.');
        } catch (error) {
            console.error('Error al cambiar el estatus de la orden:', error);
            await showMessage('error', 'Error al cambiar el estatus', error.message);
        } finally {
            if (confirmButton) setButtonBusy(confirmButton, false);
        }
    }

    table.addEventListener('click', function (event) {
        if (!(event.target instanceof Element)) return;
        const button = event.target.closest('[data-order-action]');
        if (!button) {
            return;
        }

        if (button.dataset.orderAction === 'detail') {
            displayDetails(button);
        } else if (button.dataset.orderAction === 'download') {
            downloadOrder(button);
        } else if (button.dataset.orderAction === 'cancel') {
            openCancelModal(button);
        } else if (button.dataset.orderAction === 'confirm') {
            openStatusModal(button);
        }
    });

    detailModal.addEventListener('click', function (event) {
        if (event.target === detailModal
            || (event.target instanceof Element && event.target.closest('[data-close-details]'))) {
            closeDetails();
        }
    });

    if (statusModal) {
        statusModal.addEventListener('click', function (event) {
            if (event.target === statusModal
                || (event.target instanceof Element && event.target.closest('[data-close-modal="ordenStatusModal"]'))) {
                closeStatusModal();
            }
        });
    }

    if (cancelModal) {
        cancelModal.addEventListener('click', function (event) {
            if (event.target === cancelModal
                || (event.target instanceof Element && event.target.closest('[data-close-modal="anularModal"]'))) {
                closeCancelModal();
            }
        });
    }

    document.addEventListener('click', function (event) {
        if (!(event.target instanceof Element)) return;

        const helpButton = event.target.closest('.btn-ayuda, .btn-help');
        if (helpButton && !helpButton.closest('#modalAyuda')) {
            event.preventDefault();
            openHelp(helpButton.dataset.contexto || '');
            return;
        }

        if (event.target.closest('#confirmOrdenStatus')) {
            confirmOrder();
        } else if (event.target.closest('#confirmarAnulacionOrden')) {
            cancelOrder();
        }
    });

    document.addEventListener('modal:closed', restoreBodyScroll);

    document.addEventListener('keydown', function (event) {
        if (event.key === 'Escape' && detailModal.getAttribute('aria-hidden') === 'false') {
            closeDetails();
        }
        if (event.key === 'Escape' && statusModal && statusModal.getAttribute('aria-hidden') === 'false') {
            closeStatusModal();
        }
        if (event.key === 'Escape' && cancelModal && cancelModal.getAttribute('aria-hidden') === 'false') {
            closeCancelModal();
        }
    });

    initializeOrderStatusControls();
})();
