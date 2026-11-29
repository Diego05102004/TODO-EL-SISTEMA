$(document).ready(function () {
    let modalAyudaInstance = null;

    // Función para cargar y mostrar el modal de ayuda con contexto específico
    function cargarYMostrarModalAyuda(contexto = null) {
        // Si ya existe una instancia, solo abrir y navegar
        if (modalAyudaInstance) {
            modalAyudaInstance.openModal();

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
        $.get('assets/public/ayuda/despacho.php')
            .done(function(html) {
                // Insertar el modal si no existe. Si existe, reutilizarlo para evitar pérdida de listeners.
                if (!$('#modalAyuda').length) {
                    $('body').append(html);
                }

                // Cargar JS del modal si no está cargado
                if (!$('script[src*="ayuda/js/modal.js"]').length) {
                    $.getScript('assets/public/ayuda/js/modal.js')
                        .done(function() {
                            // Inicializar modal
                            if (typeof inicializarModalAyudaUsuario === 'function') {
                                modalAyudaInstance = inicializarModalAyudaUsuario();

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
                                console.error('La función inicializarModalAyudaUsuario no está disponible');
                            }
                        })
                        .fail(function() {
                            console.error('Error al cargar el JavaScript del modal de ayuda');
                        });
                } else {
                    // Si el JS ya está cargado, solo abrir el modal existente
                    if (typeof inicializarModalAyudaUsuario === 'function') {
                        modalAyudaInstance = inicializarModalAyudaUsuario();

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

    window.cargarYMostrarModalAyuda = cargarYMostrarModalAyuda;

    // Botón de ayuda principal
    $(document).off('click.ayuda-modal', '.btn-ayuda').on('click.ayuda-modal', '.btn-ayuda', function(e) {
        e.preventDefault();
        console.log('Clic en botón de ayuda detectado');
        cargarYMostrarModalAyuda(); // Sin contexto específico
    });

    // Botón de ayuda dentro de modales
    $(document).off('click.ayuda-modal', '.btn-ayuda-modal, .btn-help').on('click.ayuda-modal', '.btn-ayuda-modal, .btn-help', function(e) {
        e.preventDefault();
        const contexto = $(this).data('contexto');
        console.log('Clic en botón de ayuda modal con contexto:', contexto);
        cargarYMostrarModalAyuda(contexto);
    });

    $("#btnIncluirDespacho").on("click", function () {
        $("#ingresarDespacho")[0].reset();
        $("#scorrelativo").text("");
        $("#registrarDespachoModal").modal("show");
    });

    $(document).on("click", "#registrarDespachoModal .close", function () {
        $("#registrarDespachoModal").modal("hide");
    });

    $(document).on("click", "#modalp .close-2", function () {
        $("#modalp").modal("hide");
    });

    carga_productos(); //boton para levantar modal de productos
    $("#listado").on("click", function () {
        $("#modalp").modal("show");
    });

    $("#correlativo").on("keypress", function (e) {
    validarkeypress(/^[0-9-\b]*$/, e);
    });

    $("#correlativo").on("keyup", function () {
    validarkeyup(
        /^[0-9]{4,10}$/,
        $(this),
        $("#scorrelativo"),
        "Se permite de 4 a 10 carácteres"
    );
    if ($("#correlativo").val().length <= 9) {
        var datos = new FormData();
        datos.append("accion", "buscar");
        datos.append("correlativo", $(this).val());
        enviaAjax(datos);
    }
    });

    $("#descripcion").on("keypress", function (e) {
    validarkeypress(/^[A-Za-z0-9,#\b\s\u00f1\u00d1\u00E0-\u00FC-]*$/, e);
    });

    $("#descripcion").on("keyup", function () {
    validarkeyup(
        /^[A-Za-z0-9,#\b\s\u00f1\u00d1\u00E0-\u00FC-]{1,200}$/,
        $(this),
        $("#sdescripcion"),
        "No debe estar vacío y se permite un máximo 200 carácteres"
    );
    });

    //evento keyup de input codigoproducto
    $("#codigoproducto").on("keyup", function () {
    var codigo = $(this).val();
    $("#listadop tr").each(function () {
        if (codigo == $(this).find("td:eq(1)").text()) {
        colocaproducto($(this));
        }
    });
    });

    //evento click de boton registrar
    $("#registrar").on("click", function () {
    if (validarenvio()) {
        if (verificaproductos()) {
        $("#accion").val("registrar");

        var datos = new FormData($("#ingresarDespacho")[0]);

        $("#proveedor").change(function () {
            var valor = $(this).val();
            datos.append("proveedor", valor);
        });
        datos.append("descripcion", $("#descripcion").val());

        enviaAjax(datos);
        } else {
        muestraMensaje("info", 4000, "Debe colocar algun producto");
        }
    }
    });

    function verificarPermisosEnTiempoRealRecepcion() {
    var datos = new FormData();
    datos.append("accion", "permisos_tiempo_real");
    enviarAjax(datos, function (permisos) {
        // Si no tiene permiso de consultar
        if (!permisos.consultar) {
        $("#tablaConsultas").hide();
        $(".space-btn-incluir").hide();
        if ($("#mensaje-permiso").length === 0) {
            $(".contenedor-tabla").prepend(
            '<div id="mensaje-permiso" style="color:red; text-align:center; margin:20px 0;">No tiene permiso para consultar los registros.</div>'
            );
        }
        return;
        } else {
        $("#tablaConsultas").show();
        $(".space-btn-incluir").show();
        $("#mensaje-permiso").remove();
        }

        // Mostrar/ocultar botón de incluir
        if (permisos.incluir) {
        $("#btnIncluirDespacho").show();
        } else {
        $("#btnIncluirDespacho").hide();
        }

        // Mostrar/ocultar botones de modificar/eliminar
        $(".btn-modificar").each(function () {
        if (permisos.modificar) {
            $(this).show();
        } else {
            $(this).hide();
        }
        });
        $(".btn-eliminar").each(function () {
        if (permisos.eliminar) {
            $(this).show();
        } else {
            $(this).hide();
        }
        });

        // Ocultar columna Acciones si ambos permisos son falsos
        if (!permisos.modificar && !permisos.eliminar) {
        $(
            "#tablaConsultas th:first-child, #tablaConsultas td:first-child"
        ).hide();
        } else {
        $(
            "#tablaConsultas th:first-child, #tablaConsultas td:first-child"
        ).show();
        }
    });
    }

    // Llama la función al cargar la página y luego cada 10 segundos
    $(document).ready(function () {
    verificarPermisosEnTiempoRealRecepcion();
    setInterval(verificarPermisosEnTiempoRealRecepcion, 10000); // 10 segundos
    });
    function enviarAjax(datos, callback) {
    $.ajax({
        url: "",
        type: "POST",
        data: datos,
        contentType: false,
        processData: false,
        cache: false,
        success: function (respuesta) {
        if (typeof respuesta === "string") {
            respuesta = JSON.parse(respuesta);
        }
        if (callback) callback(respuesta);
        },
        error: function () {
        Swal.fire("Error", "Error en la solicitud AJAX", "error");
        },
    });
    }
    function validarenvio() {
    var proveedorseleccionado = $("#proveedor").val();
    if (proveedorseleccionado === null || proveedorseleccionado === "0") {
        muestraMensaje("info", 4000, "Por favor, seleccione un proveedor!");
        return false;
    } else if (
        validarkeyup(
        /^[0-9]{4,10}$/,
        $("#correlativo"),
        $("#scorrelativo"),
        "Se permite de 4 a 10 carácteres"
        ) == 0
    ) {
        muestraMensaje(
        "info",
        4000,
        "el correlativo debe coincidir con el formato"
        );
        return false;
    } else if (
        validarkeyup(
        /^[A-Za-z0-9,#\b\s\u00f1\u00d1\u00E0-\u00FC-]{1,200}$/,
        $("#descripcion"),
        $("#sdescripcion"),
        "No debe contener más de 200 carácteres"
        ) == 0
    ) {
        muestraMensaje(
        "error",
        4000,
        "ERROR!",
        "No debe estar vacío, ni contener más de 200 carácteres"
        );
        return false;
    }
    return true;
    }

    function carga_productos() {
    var datos = new FormData();

    datos.append("accion", "listado"); //le digo que me muestre un listado de aulas

    enviaAjax(datos);
    }

    //function para saber si selecciono algun productos
    function verificaproductos() {
    var existe = false;

    if ($("#recepcion1 tr").length > 0) {
        existe = true;
    }

    return existe;
    }
    function borrar() {
    $("#correlativo").val("");
    $("#proveedor").val("disabled");
    $("#recepcion1 tr").remove();
    $("#descripcion").val("");
    }

    //funcion para colocar los productos

    function colocaproducto(linea) {
    var id = $(linea).find("td:eq(0)").text();
    var encontro = false;

    $("#recepcion1 tr").each(function () {
        if (id * 1 == $(this).find("td:eq(1)").text() * 1) {
        encontro = true;
        var t = $(this).find("td:eq(4)").children();
        t.val(t.val() * 1 + 1);
        modificasubtotal(t);
        }
    });

    if (!encontro) {
        var l =
        `
                <tr>
                <td>
                <button type="button" class="btn-eliminar-pr">Eliminar</button>
                </td>
                <td style="display:none">
                    <input type="text" name="producto[]" style="display:none"
                    value="` +
        $(linea).find("td:eq(0)").text() +
        `"/>` +
        $(linea).find("td:eq(0)").text() +
        `</td>
                <td>` +
        $(linea).find("td:eq(1)").text() +
        `</td>
                <td>` +
        $(linea).find("td:eq(2)").text() +
        `</td>
                <td>` +
        $(linea).find("td:eq(3)").text() +
        `</td>
                    <td>` +
        $(linea).find("td:eq(4)").text() +
        `</td>
                <td>` +
        $(linea).find("td:eq(5)").text() +
        `</td>
                    <td>
                        <input type="number" class="numerico" name="cantidad[]" min="1" step="1" value="1" required>
                    </td>
                </tr>`;
        $("#recepcion1").append(l);
    }
    }
    

    //fin de funcion modifica subtotal

    $(document).on('click', '.btn-eliminar-pr', function () {
        $(this).closest('tr').remove();
    });

    const dispatchTable = document.querySelector('table.table-info');
    let activeDispatchRow = null;
    let activeDispatchStatusButton = null;
    let activeDispatchCancelButton = null;

    function showDispatchModal(id) {
        const modal = document.getElementById(id);
        if (!modal) return;
        modal.style.display = 'block';
        modal.setAttribute('aria-hidden', 'false');
        document.body.classList.add('modal-open');
    }

    function closeDispatchModal(id) {
        const modal = document.getElementById(id);
        if (!modal) return;
        modal.style.display = 'none';
        modal.setAttribute('aria-hidden', 'true');
        if (!Array.from(document.querySelectorAll('.modal-container')).some(function (openModal) {
            return openModal.style.display === 'block';
        })) {
            document.body.classList.remove('modal-open');
        }
    }

    function formatDispatchDate(value) {
        if (!value) return 'No disponible';
        const datePart = String(value).match(/^(\d{4})-(\d{2})-(\d{2})/);
        if (datePart) return datePart[3] + '/' + datePart[2] + '/' + datePart[1];
        const date = new Date(value);
        return Number.isNaN(date.getTime()) ? String(value) : date.toLocaleDateString('es-VE');
    }

    function setDispatchDetails(button) {
        const setText = function (id, value) {
            const element = document.getElementById(id);
            if (element) element.textContent = value == null || value === '' ? 'No disponible' : String(value);
        };
        const rawProducts = button.getAttribute('data-productos') || '[]';
        let products;
        try {
            products = JSON.parse(rawProducts);
        } catch (error) {
            console.error('No se pudieron leer los productos del despacho.', error);
            throw new Error('No se pudo cargar el detalle de productos.');
        }
        if (!Array.isArray(products)) {
            throw new Error('El detalle de productos del despacho tiene un formato inválido.');
        }

        setText('viewFecha', formatDispatchDate(button.dataset.fecha));
        setText('viewCliente', button.dataset.cliente);
        setText('viewCedula', button.dataset.cedula);
        setText('viewTipoCompra', button.dataset.tipocompra);
        setText('viewEstatus', button.dataset.estatus);

        const productsBody = document.getElementById('viewProductos');
        if (!productsBody) throw new Error('No se encontró la tabla de productos del despacho.');
        productsBody.replaceChildren();
        let total = 0;
        products.forEach(function (product) {
            const quantity = Number(product.cantidad) || 0;
            const price = Number(product.precio_unitario ?? product.precio) || 0;
            const subtotal = Number(product.subtotal) || quantity * price;
            total += subtotal;
            const row = document.createElement('tr');
            [
                product.producto || product.nombre_producto || '',
                product.codigo || product.id_producto || '',
                product.marca || product.nombre_marca || '',
                product.modelo || product.nombre_modelo || '',
                product.serial || '',
                quantity,
                '$' + price.toFixed(2),
                '$' + subtotal.toFixed(2)
            ].forEach(function (value) {
                const cell = document.createElement('td');
                cell.textContent = String(value);
                row.appendChild(cell);
            });
            productsBody.appendChild(row);
        });

        if (!products.length) {
            const row = document.createElement('tr');
            const cell = document.createElement('td');
            cell.colSpan = 8;
            cell.textContent = 'Este despacho no tiene productos asociados.';
            row.appendChild(cell);
            productsBody.appendChild(row);
        }
        const amount = Number(button.dataset.valorTotal);
        const totalValue = Number.isFinite(amount) ? amount : total;
        const subtotalElement = document.getElementById('viewSubtotal');
        const dispatchTotalElement = document.getElementById('viewTotal');
        if (subtotalElement) subtotalElement.textContent = '$' + total.toFixed(2);
        if (dispatchTotalElement) dispatchTotalElement.textContent = '$' + totalValue.toFixed(2);
    }

    function openDispatchDetails(button) {
        try {
            setDispatchDetails(button);
            showDispatchModal('viewModal');
        } catch (error) {
            Swal.fire('No se pudieron cargar los detalles', error.message, 'error');
        }
    }

    function openDispatchStatus(button) {
        activeDispatchStatusButton = button;
        activeDispatchRow = button.closest('tr');
        if (!activeDispatchRow) return;
        const date = document.getElementById('statusFecha');
        const client = document.getElementById('statusClientName');
        const cedula = document.getElementById('statusClientCedula');
        const status = activeDispatchRow.querySelector('.role-badge');
        if (!status || status.textContent.trim() !== 'Por Despachar') {
            Swal.fire('No se puede cambiar el estatus', 'Solo se pueden marcar despachos pendientes.', 'warning');
            return;
        }
        if (date) date.textContent = formatDispatchDate(button.dataset.fecha);
        if (client) client.textContent = button.dataset.cliente || '';
        if (cedula) cedula.textContent = button.dataset.cedula || '';
        showDispatchModal('despachoStatusModal');
    }

    function openDispatchCancellation(button) {
        activeDispatchCancelButton = button;
        activeDispatchRow = button.closest('tr');
        if (!activeDispatchRow) return;
        const date = document.getElementById('anularFechaDespacho');
        const client = document.getElementById('anularClienteDespacho');
        const cedula = document.getElementById('anularCedulaDespacho');
        if (date) date.textContent = formatDispatchDate(button.dataset.fecha);
        if (client) client.textContent = button.dataset.cliente || '';
        if (cedula) cedula.textContent = button.dataset.cedula || '';
        showDispatchModal('anularModal');
    }

    function invalidateDispatchRow(row) {
        if ($.fn.DataTable && $.fn.DataTable.isDataTable(dispatchTable)) {
            $(dispatchTable).DataTable().row(row).invalidate('dom').draw(false);
        }
    }

    function updateDispatchSummary() {
        let rows = Array.from(dispatchTable ? dispatchTable.querySelectorAll('tbody tr[data-id]') : []);
        if (dispatchTable && $.fn.DataTable && $.fn.DataTable.isDataTable(dispatchTable)) {
            rows = $(dispatchTable).DataTable().rows().nodes().toArray().filter(function (row) {
                return row.hasAttribute('data-id');
            });
        }
        const total = rows.length;
        const pending = rows.filter(function (row) {
            const badge = row.querySelector('.role-badge');
            return badge && badge.textContent.trim() === 'Por Despachar';
        }).length;
        const completed = rows.filter(function (row) {
            const badge = row.querySelector('.role-badge');
            return badge && badge.textContent.trim() === 'Despachado';
        }).length;
        const values = [total, pending, completed];
        document.querySelectorAll('.summary-card').forEach(function (card, index) {
            const count = values[index];
            if (count === undefined) return;
            const valueElement = card.querySelector('.card-value');
            const percentageElement = card.querySelector('.percentage');
            const circle = card.querySelector('.circle');
            const percentage = index === 0 ? 100 : (total ? Math.round((count / total) * 100) : 0);
            if (valueElement) valueElement.textContent = String(count);
            if (percentageElement) percentageElement.textContent = percentage + '%';
            if (circle) circle.setAttribute('stroke-dasharray', percentage + ', 100');
        });
    }

    function removeDispatchRow(row) {
        if ($.fn.DataTable && $.fn.DataTable.isDataTable(dispatchTable)) {
            $(dispatchTable).DataTable().row(row).remove().draw(false);
        } else {
            row.remove();
        }
    }

    $(document).on('click', '[data-user-action="details"]', function (event) {
        event.preventDefault();
        openDispatchDetails(this);
    });

    $(document).on('click', '.btn-marcar', function (event) {
        event.preventDefault();
        openDispatchStatus(this);
    });

    $(document).on('click', '.btn-anular', function (event) {
        event.preventDefault();
        openDispatchCancellation(this);
    });

    document.addEventListener('click', function (event) {
        if (!(event.target instanceof Element)) return;
        const closeButton = event.target.closest('[data-close-modal]');
        if (closeButton) {
            closeDispatchModal(closeButton.dataset.closeModal);
            return;
        }
        ['viewModal', 'despachoStatusModal', 'anularModal'].forEach(function (id) {
            if (event.target === document.getElementById(id)) closeDispatchModal(id);
        });
    });

    document.addEventListener('keydown', function (event) {
        if (event.key === 'Escape') {
            ['viewModal', 'despachoStatusModal', 'anularModal'].forEach(closeDispatchModal);
        }
    });

    $('#confirmDespachoStatus').on('click', function () {
        if (!activeDispatchRow || !activeDispatchStatusButton) return;
        const badge = activeDispatchRow.querySelector('.role-badge');
        const estadoActual = badge ? badge.textContent.trim() : '';
        if (estadoActual !== 'Por Despachar') {
            Swal.fire('No se puede cambiar el estatus', 'Este despacho ya no está pendiente.', 'warning');
            closeDispatchModal('despachoStatusModal');
            return;
        }

        const button = this;
        button.disabled = true;
        $.ajax({
            url: window.location.href.split('#')[0],
            type: 'POST',
            dataType: 'json',
            data: {
                accion: 'cambiar_estado_despacho',
                id: activeDispatchRow.dataset.id,
                estado_actual: estadoActual
            },
            success: function (response) {
                if (!response || response.status !== 'success') {
                    Swal.fire('No se pudo cambiar el estatus', response && response.message || 'Error al actualizar el despacho.', 'error');
                    return;
                }
                if (badge) {
                    badge.textContent = response.nuevo_estado;
                    badge.dataset.estatus = response.nuevo_estado;
                }
                activeDispatchRow.querySelectorAll('.btn-marcar, .btn-anular').forEach(function (action) {
                    action.remove();
                });
                const detailButton = activeDispatchRow.querySelector('[data-user-action="details"]');
                if (detailButton) detailButton.dataset.estatus = response.nuevo_estado;
                invalidateDispatchRow(activeDispatchRow);
                updateDispatchSummary();
                closeDispatchModal('despachoStatusModal');
                activeDispatchRow = null;
                activeDispatchStatusButton = null;
                Swal.fire('Estatus actualizado', 'El despacho ahora está marcado como despachado.', 'success');
            },
            error: function (xhr, textStatus, errorThrown) {
                console.error('Error al cambiar el estatus del despacho:', textStatus, errorThrown);
                Swal.fire('Error', 'No se pudo cambiar el estatus del despacho.', 'error');
            },
            complete: function () {
                button.disabled = false;
            }
        });
    });

    $('#confirmarAnulacionDespacho').on('click', function () {
        if (!activeDispatchRow || !activeDispatchCancelButton) return;
        const button = this;
        button.disabled = true;
        $.ajax({
            url: window.location.href.split('#')[0],
            type: 'POST',
            dataType: 'json',
            data: {
                accion: 'anular',
                id_despachos: activeDispatchRow.dataset.id
            },
            success: function (response) {
                if (!response || response.status !== 'success') {
                    Swal.fire('No se pudo anular el despacho', response && response.message || 'Error al anular el despacho.', 'error');
                    return;
                }
                const row = activeDispatchRow;
                closeDispatchModal('anularModal');
                removeDispatchRow(row);
                updateDispatchSummary();
                activeDispatchRow = null;
                activeDispatchCancelButton = null;
                Swal.fire('Despacho anulado', response.message || 'El despacho fue anulado correctamente.', 'success');
            },
            error: function (xhr, textStatus, errorThrown) {
                console.error('Error al anular el despacho:', textStatus, errorThrown);
                Swal.fire('Error', 'No se pudo anular el despacho.', 'error');
            },
            complete: function () {
                button.disabled = false;
            }
        });
    });

    function filterByStatus() {
        const status = document.getElementById('statusFilter');
        if (!status || !dispatchTable || !$.fn.DataTable) return;
        if (!$.fn.DataTable.isDataTable(dispatchTable)) {
            $(dispatchTable).off('init.dt.dispatchStatusFilter')
                .one('init.dt.dispatchStatusFilter', filterByStatus);
            return;
        }

        const query = status.value === 'pending'
            ? 'Por Despachar'
            : status.value === 'processing' ? 'Despachado' : '';
        $(dispatchTable).DataTable().column(3).search(query, false, true).draw();
    }
    window.filterByStatus = filterByStatus;
    $('#statusFilter').on('change', filterByStatus);

    function muestraMensaje(
    tipo = "success",
    tiempo = 4000,
    titulo = "",
    mensaje = ""
    ) {
    Swal.fire({
        icon: tipo,
        title: titulo,
        text: mensaje,
        timer: tiempo,
        showConfirmButton: false,
    });
    }

    //Funcion que muestra el modal con un mensaje

    //Función para validar por Keypress
    function validarkeypress(er, e) {
    key = e.keyCode;

    tecla = String.fromCharCode(key);

    a = er.test(tecla);

    if (!a) {
        e.preventDefault();
    }
    }
    //Función para validar por keyup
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

    function enviaAjax(datos) {
        $.ajax({
            async: true,
            url: "", //la pagina a donde se envia por estar en mvc, se omite la ruta ya que siempre estaremos en la misma pagina
            type: "POST", //tipo de envio
            contentType: false,
            data: datos,
            processData: false,
            cache: false,
            beforeSend: function () {
            //pasa antes de enviar pueden colocar un loader
            },
            timeout: 10000, //tiempo maximo de espera por la respuesta del servidor
            success: function (respuesta) {
            //si resulto exitosa la transmision
            console.log(respuesta);
            try {
                var lee = JSON.parse(respuesta);
                console.log(lee.resultado);

                if (lee.resultado == "listado") {
                $("#listadop").html(lee.mensaje);
                // Ajusta el tamaño del modal según la sugerencia del backend
                $("#modalp .modal-dialog")
                    .removeClass("modal-md modal-lg modal-xl")
                    .addClass(lee.modalSize);
                } else if (lee.resultado == "registrar") {
                muestraMensaje("success", 6000, "REGISTRAR", lee.mensaje);
                if (lee.tbody) {
                    $("#tablaConsultas tbody").html(lee.tbody);
                }
                borrar();
                } else if (lee.resultado == "encontro") {
                if (lee.mensaje == "El numero de correlativo ya existe!") {
                    muestraMensaje("success", 6000, "Atencion", lee.mensaje);
                }
                } else if (lee.resultado == "error") {
                muestraMensaje("success", 6000, "Error", lee.mensaje);
                }
            } catch (e) {
                console.log("Error en JSON" + e.name + " !!!");
            }
            },
            complete: function () {},
        });
    }

});



