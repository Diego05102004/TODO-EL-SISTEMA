if (window.jQuery && window.bootstrap && !window.jQuery.fn.modal) {
    window.jQuery.fn.modal = function (command) {
        return this.each(function () {
            const modal = window.bootstrap.Modal.getOrCreateInstance(this);
            if (command === 'show') modal.show();
            else if (command === 'hide') modal.hide();
            else if (command === 'toggle') modal.toggle();
        });
    };
}

function protegerSelects(selectores) {
    const validadores = new WeakMap();
    const selects = Array.from(selectores || []).filter(function (select) {
        return select instanceof HTMLSelectElement;
    });

    selects.forEach(function (select) {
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

function estatusAClase(estatus) {
    return String(estatus || '').toLowerCase()
        .normalize('NFD').replace(/[\u0300-\u036f]/g, '')
        .replace(/\s+/g, '-')
        .replace(/[^a-z\-]/g, '');
}

function aplicarClasesEstatus() {
    document.querySelectorAll('.role-badge, .campo-rango').forEach(function (elemento) {
        const clase = estatusAClase(elemento.dataset.estatus);
        Array.from(elemento.classList).forEach(function (claseActual) {
            if (claseActual.indexOf('pago-') === 0) elemento.classList.remove(claseActual);
        });
        if (clase) elemento.classList.add(clase);
    });
}

const estadosFiltroPagos = {
    'en-proceso': 'En Proceso',
    'pago-incompleto': 'Pago Incompleto',
    'pago-no-encontrado': 'Pago No Encontrado',
    'pago-procesado': 'Pago Procesado'
};
const columnaEstatusPago = 5;

function normalizarEstatusPago(estatus) {
    return String(estatus || '')
        .trim()
        .normalize('NFD')
        .replace(/[\u0300-\u036f]/g, '')
        .toLowerCase()
        .replace(/\s+/g, ' ');
}

function obtenerFilasPagos(tabla) {
    if ($.fn && $.fn.DataTable && $.fn.DataTable.isDataTable(tabla)) {
        return $(tabla).DataTable().rows({ search: 'none' }).nodes().toArray();
    }
    return Array.from(tabla.tBodies[0] ? tabla.tBodies[0].rows : []);
}

function actualizarResumenPagos() {
    const tabla = document.getElementById('tablaPagos');
    if (!tabla) return;

    const filas = obtenerFilasPagos(tabla);
    const conteos = {};
    Object.keys(estadosFiltroPagos).forEach(function (estado) {
        conteos[estado] = 0;
    });

    filas.forEach(function (fila) {
        const estatus = normalizarEstatusPago(
            fila.dataset.summaryStatus || (fila.cells[columnaEstatusPago] && fila.cells[columnaEstatusPago].textContent)
        );
        const clave = Object.keys(estadosFiltroPagos).find(function (estado) {
            return normalizarEstatusPago(estadosFiltroPagos[estado]) === estatus;
        });
        if (clave) conteos[clave]++;
    });

    Object.keys(conteos).forEach(function (estado) {
        const card = document.querySelector('[data-summary-card="' + estado + '"]');
        if (!card) return;
        const cantidad = conteos[estado];
        const porcentaje = filas.length ? Math.round((cantidad / filas.length) * 100) : 0;
        const value = card.querySelector('.card-value');
        const label = card.querySelector('.percentage');
        const circle = card.querySelector('.circle');
        if (value) value.textContent = String(cantidad);
        if (label) label.textContent = porcentaje + '%';
        if (circle) circle.setAttribute('stroke-dasharray', porcentaje + ', 100');
    });
}

function aplicarFiltroPagos(preservarPagina = false) {
    const tabla = document.getElementById('tablaPagos');
    const filtro = document.getElementById('statusFilter');
    if (!tabla || !filtro) return;
    if (!proteccionFiltroPagos || !proteccionFiltroPagos.isValid(filtro)) return;

    const estatusObjetivo = estadosFiltroPagos[filtro.value] || '';
    if ($.fn && $.fn.DataTable && $.fn.DataTable.isDataTable(tabla)) {
        const dataTable = $(tabla).DataTable();
        dataTable.column(columnaEstatusPago).search(estatusObjetivo, false, true);
        if (preservarPagina) dataTable.draw(false);
        else dataTable.draw();
    } else {
        const normalizado = normalizarEstatusPago(estatusObjetivo);
        Array.from(tabla.tBodies[0] ? tabla.tBodies[0].rows : []).forEach(function (fila) {
            const estadoFila = normalizarEstatusPago(
                fila.dataset.summaryStatus || (fila.cells[columnaEstatusPago] && fila.cells[columnaEstatusPago].textContent)
            );
            fila.hidden = Boolean(normalizado && estadoFila !== normalizado);
        });
    }

    document.querySelectorAll('.summary-card[data-status-filter]').forEach(function (card) {
        card.setAttribute('aria-pressed', String(card.dataset.statusFilter === filtro.value));
    });
}

let proteccionFiltroPagos = null;

function inicializarControlesEstadoPagos() {
    const tabla = document.getElementById('tablaPagos');
    const filtro = document.getElementById('statusFilter');
    if (!tabla || !filtro) return;

    proteccionFiltroPagos = protegerSelects([filtro]);
    filtro.addEventListener('change', aplicarFiltroPagos);
    document.querySelectorAll('.summary-card[data-status-filter]').forEach(function (card) {
        card.setAttribute('role', 'button');
        card.tabIndex = 0;
        card.setAttribute('aria-pressed', String(card.dataset.statusFilter === filtro.value));
        const aplicarCard = function () {
            filtro.value = card.dataset.statusFilter;
            aplicarFiltroPagos();
        };
        card.addEventListener('click', aplicarCard);
        card.addEventListener('keydown', function (event) {
            if (event.key === 'Enter' || event.key === ' ') {
                event.preventDefault();
                aplicarCard();
            }
        });
    });

    if ($.fn && (!$.fn.DataTable || !$.fn.DataTable.isDataTable(tabla))) {
        $(tabla).off('init.dt.paymentStatusFilter')
            .one('init.dt.paymentStatusFilter', function () {
                aplicarFiltroPagos();
                actualizarResumenPagos();
            });
    }
    aplicarFiltroPagos();
    actualizarResumenPagos();
}

function mostrarComprobanteModal(src, factura, referencia) {
    const modal = document.getElementById('modalComprobante');
    const imagen = document.getElementById('imagenComprobante');
    const facturaSpan = document.getElementById('facturaNumero');
    const referenciaSpan = document.getElementById('referenciaNumero');
    const descargarBtn = document.getElementById('descargarComprobante');
    if (!modal || !imagen || !facturaSpan || !referenciaSpan || !descargarBtn) {
        console.error('Faltan elementos para mostrar el comprobante del pago.');
        return;
    }

    imagen.src = src;
    facturaSpan.textContent = factura || '';
    referenciaSpan.textContent = referencia || '';
    modal.classList.add('mostrar');
    modal.setAttribute('aria-hidden', 'false');
    document.body.classList.add('modal-open');
}

function cerrarComprobanteModal() {
    const modal = document.getElementById('modalComprobante');
    if (!modal) return;
    modal.classList.remove('mostrar');
    modal.setAttribute('aria-hidden', 'true');
    if (!document.querySelector('.modal-container[style*="display: block"]')) {
        document.body.classList.remove('modal-open');
    }
}

async function descargarComprobanteArchivo() {
    const imagen = document.getElementById('imagenComprobante');
    const src = imagen && imagen.getAttribute('src');
    if (!src) {
        muestraMensaje('No hay un comprobante disponible para descargar.');
        return;
    }

    try {
        const respuesta = await fetch(src, { credentials: 'same-origin' });
        if (!respuesta.ok) {
            throw new Error('El servidor no pudo entregar el comprobante.');
        }

        const archivo = await respuesta.blob();
        const urlTemporal = URL.createObjectURL(archivo);
        const nombreArchivo = new URL(src, window.location.href).pathname.split('/').pop() || 'comprobante';
        const enlace = document.createElement('a');
        enlace.href = urlTemporal;
        enlace.download = decodeURIComponent(nombreArchivo);
        document.body.appendChild(enlace);
        enlace.click();
        enlace.remove();
        window.setTimeout(function () {
            URL.revokeObjectURL(urlTemporal);
        }, 1000);
    } catch (error) {
        console.error('No se pudo descargar el comprobante:', error);
        muestraMensaje('No se pudo descargar el comprobante. Inténtelo nuevamente.');
    }
}

// Prevenir el retroceso a la pasarela de pagos
if (window.history && window.history.pushState) {
    window.history.pushState('forward', null, '');
    window.onpopstate = function() {
        window.location.href = '?pagina=gestionarfactura';
    };
}

$(document).ready(function () {
    console.log('jQuery cargado, inicializando modal de ayuda...');
    aplicarClasesEstatus();
    inicializarControlesEstadoPagos();

    document.addEventListener('click', function (event) {
        if (!(event.target instanceof Element)) return;
        const imagenComprobante = event.target.closest('.img-comprobante');
        if (imagenComprobante) {
            if (imagenComprobante.classList.contains('img-comprobante-no-interactivo')) return;
            const src = imagenComprobante.getAttribute('data-src');
            if (src && src !== 'assets/img/no-disponible.png') {
                event.preventDefault();
                mostrarComprobanteModal(
                    src,
                    imagenComprobante.getAttribute('data-factura'),
                    imagenComprobante.getAttribute('data-referencia')
                );
            }
            return;
        }
        if (event.target.closest('#modalComprobante [data-bs-dismiss="modal"]') ||
            event.target === document.getElementById('modalComprobante')) {
            event.preventDefault();
            cerrarComprobanteModal();
        }
    });

    const botonDescargarComprobante = document.getElementById('descargarComprobante');
    if (botonDescargarComprobante) {
        botonDescargarComprobante.addEventListener('click', descargarComprobanteArchivo);
    }

    document.addEventListener('keydown', function (event) {
        if (event.key === 'Escape') {
            cerrarModalEstadoPago();
            cerrarComprobanteModal();
        }
    });
    
    let modalAyudaInstance = null;

    // Función para cargar y mostrar el modal de ayuda con contexto específico
    function cargarYMostrarModalAyuda(contexto = null) {
        console.log('cargarYMostrarModalAyuda llamado con contexto:', contexto);
        
        // Cargar CSS si no está cargado
        if (!$('link[href*="ayuda/css/modal.css"]').length) {
            console.log('Cargando CSS del modal...');
            $('<link>')
                .attr({
                    'rel': 'stylesheet',
                    'type': 'text/css',
                    'href': 'assets/public/ayuda/css/modal.css'
                })
                .appendTo('head');
        }

        // Cargar HTML del modal
        $.get('assets/public/ayuda/pagos.php')
            .done(function(html) {
                console.log('HTML del modal cargado');
                
                // Solo agregar modal si no existe
                if (!$('#modalAyuda').length) {
                    $('body').append(html);
                    console.log('Modal agregado al DOM');
                }

                // Cargar JS del modal si no está cargado
                if (!$('script[src*="ayuda/js/modal.js"]').length) {
                    console.log('Cargando JavaScript del modal...');
                    $.getScript('assets/public/ayuda/js/modal.js')
                        .done(function() {
                            console.log('JavaScript del modal cargado');
                            inicializarModalConContexto(contexto);
                        })
                        .fail(function() {
                            console.error('Error al cargar el JavaScript del modal de ayuda');
                        });
                } else {
                    console.log('JavaScript del modal ya estaba cargado');
                    inicializarModalConContexto(contexto);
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

    function inicializarModalConContexto(contexto) {
        // Inicializar modal
        if (typeof inicializarModalAyudaUsuario === 'function') {
            modalAyudaInstance = inicializarModalAyudaUsuario();
            console.log('Modal inicializado:', modalAyudaInstance);
            console.log('Mapeo de contextos disponible:', modalAyudaInstance.mapeoContextos);

            // Abrir modal con contexto si se proporciona
            if (contexto) {
                setTimeout(() => {
                    const slideIndex = modalAyudaInstance.mapeoContextos[contexto];
                    console.log('Contexto:', contexto, '-> Slide:', slideIndex);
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
    }

    // Botón de ayuda principal - abrir según el rol
    $('.btn-ayuda').off('click.ayuda-modal').on('click.ayuda-modal', function(e) {
        e.preventDefault();
        console.log('Clic en botón de ayuda principal detectado');
        
        // Determinar contexto según el rol
        const esCliente = '<?php echo isset($_SESSION["nombre_rol"]) && $_SESSION["nombre_rol"] == "Cliente" ? "true" : "false"; ?>';
        const contexto = esCliente === 'true' ? 'consultar' : 'modificar';
        cargarYMostrarModalAyuda(contexto);
    });

    // Botón de ayuda dentro de modales
    $(document).on('click.ayuda-modal', '.btn-ayuda-modal, #modificarEstadoModal .btn-help', function(e) {
        e.preventDefault();
        const contexto = $(this).data('contexto');
        console.log('Clic en botón de ayuda modal con contexto:', contexto);
        cargarYMostrarModalAyuda(contexto);
    });

// Abrir modal y llenar campos
$('#modificarPago').length

// Evita recarga al abrir el menú de acciones
$(document).on('click', '.acciones-boton .vertical', function(e) {
    e.preventDefault();
    $('.desplegable').not($(this).siblings('.desplegable')).hide();
    $(this).siblings('.desplegable').toggle();
});

// Evita recarga en cualquier acción del menú
$(document).on('click', '.acciones-boton a', function(e) {
    e.preventDefault();
});

$(document).on('click', '.modificar', function() {
    console.log("Click en botón modificar");
    var boton = $(this);

    $('#modificarIdDetalles').val(boton.data('id'));
    $('#modificarCuenta').val(boton.data('cuenta'));
    $('#modificarReferencia').val(boton.data('referencia'));
    $('#modificarFecha').val(boton.data('fecha'));

    $('#modificarPago').modal('show');
});
$(document).on('click', '.modificar', function() {
    var boton = $(this);

    $('#modificarIdDetalles').val(boton.data('id'));
    $('#modificarCuenta').val(boton.data('cuenta'));
    $('#modificarReferencia').val(boton.data('referencia'));
    $('#modificarFecha').val(boton.data('fecha'));
    $('#modificarTipo').val(boton.data('tipo')); // <--- ¡AÑADE ESTO!
    $('#modificarFactura').val(boton.data('factura')); // <--- ¡AÑADE ESTO!

    $('#modificarPago').modal('show');
});
// Enviar datos por AJAX
// Modificar pago
$('#modificarPagoForm').on('submit', function(e) {
    e.preventDefault();
    var formData = new FormData(this);
    formData.append('accion', 'modificar');
    $.ajax({
        url: '',
        type: 'POST',
        data: formData,
        processData: false,
        contentType: false,
        cache: false,
        success: function(response) {
            try {
                response = JSON.parse(response);
                if (response.status === 'success') {
                    $('#modificarPago').modal('hide');
                    Swal.fire({
                        icon: 'success',
                        title: 'Modificado',
                        text: 'El pago se ha modificado correctamente'
                    });
                    if (response.pago) {
                        actualizarFilaPago(response.pago);
                    }
                } else {
                    muestraMensaje(response.message);
                }
            } catch (e) {
                console.error('Error en la respuesta JSON', e);
                muestraMensaje('Error en la respuesta del servidor.');
            }
        },
        error: function(jqXHR, textStatus, errorThrown) {
            console.error('Error al modificar el pago:', textStatus, errorThrown);
            muestraMensaje('Error al modificar el pago.');
        }
    });
});

const statusModal = document.getElementById('modificarEstadoModal');
const statusForm = document.getElementById('formModificarEstado');
const statusSelect = document.getElementById('estatus');
const statusError = document.getElementById('spago');
const proteccionEstatusPago = protegerSelects([statusSelect]);
const allowedPaymentStatuses = new Set([
    'Pago Procesado',
    'Pago No Encontrado',
    'Pago Incompleto'
]);

function cerrarModalEstadoPago() {
    if (!statusModal) return;
    const estabaAbierto = statusModal.style.display === 'block';
    statusModal.style.display = 'none';
    statusModal.setAttribute('aria-hidden', 'true');
    if (estabaAbierto && !Array.from(document.querySelectorAll('.modal-container')).some(function (modal) {
        return modal.style.display === 'block';
    })) {
        document.body.classList.remove('modal-open');
    }
}

function validarEstatusPago() {
    if (!statusSelect) return false;
    const valido = proteccionEstatusPago.isValid(statusSelect) &&
        allowedPaymentStatuses.has(statusSelect.value);
    if (statusError) {
        statusError.textContent = valido ? '' : 'Seleccione un estatus válido.';
    }
    statusSelect.classList.toggle('is-valid', valido);
    statusSelect.classList.toggle('is-invalid', !valido);
    statusSelect.setAttribute('aria-invalid', String(!valido));
    return valido;
}

function abrirModalEstadoPago(button) {
    if (!statusModal || !statusForm || !statusSelect) {
        console.error('No se pudo abrir el modal: faltan elementos del cambio de estatus.');
        return;
    }
    statusForm.elements.id_detalles.value = button.getAttribute('data-id') || '';
    statusForm.elements.id_factura.value = button.getAttribute('data-factura') || '';
    statusSelect.value = button.getAttribute('data-estatus') || '';
    validarEstatusPago();
    statusModal.style.display = 'block';
    statusModal.setAttribute('aria-hidden', 'false');
    document.body.classList.add('modal-open');
    statusSelect.focus();
}

$(document).on('click', '.modificarEstado', function (event) {
    event.preventDefault();
    abrirModalEstadoPago(this);
});

if (statusSelect) {
    statusSelect.addEventListener('keypress', validarEstatusPago);
    statusSelect.addEventListener('keyup', validarEstatusPago);
    statusSelect.addEventListener('change', validarEstatusPago);
    statusSelect.addEventListener('invalid', validarEstatusPago);
}

$('#cerrarModalEstadoPago, #cancelarEstadoPago').on('click', cerrarModalEstadoPago);
if (statusModal) {
    statusModal.addEventListener('click', function (event) {
        if (event.target === statusModal) cerrarModalEstadoPago();
    });
}

if (statusForm) {
    statusForm.addEventListener('submit', function (event) {
        event.preventDefault();
        if (!validarEstatusPago()) {
            if (statusSelect) statusSelect.focus();
            return;
        }

        const submitButton = statusForm.querySelector('[type="submit"]');
        if (submitButton) submitButton.disabled = true;
        $.ajax({
            url: window.location.href.split('#')[0],
            type: 'POST',
            data: new FormData(statusForm),
            processData: false,
            contentType: false,
            cache: false,
            success: function (response) {
                try {
                    const data = typeof response === 'string' ? JSON.parse(response) : response;
                    if (data.status !== 'success') {
                        muestraMensaje(data.message || 'No se pudo cambiar el estatus del pago.');
                        return;
                    }

                    actualizarFilaPago(data.pago || {
                        id_detalles: statusForm.elements.id_detalles.value,
                        id_factura: statusForm.elements.id_factura.value,
                        estatus: statusSelect.value
                    });
                    cerrarModalEstadoPago();
                    Swal.fire({
                        icon: 'success',
                        title: 'Estatus actualizado',
                        text: 'El estatus del pago se actualizó correctamente.',
                        timer: 2000,
                        showConfirmButton: false
                    });
                } catch (error) {
                    console.error('Error al procesar la respuesta del servidor.', error);
                    muestraMensaje('No se pudo procesar la respuesta del servidor.');
                }
            },
            error: function (xhr, textStatus, errorThrown) {
                console.error('Error al modificar el estatus del pago:', textStatus, errorThrown);
                muestraMensaje('No se pudo cambiar el estatus del pago.');
            },
            complete: function () {
                if (submitButton) submitButton.disabled = false;
            }
        });
    });
}
    

    $('#registrarPagoForm').on('submit', function(event) {
    event.preventDefault();
    const formData = new FormData(this);
    formData.append('accion', 'ingresar');

    $.ajax({
        url: '',
        type: 'POST',
        data: formData,
        contentType: false,
        processData: false,
        success: function(response) {
            try {
                const data = JSON.parse(response);

                if (data.status === 'success') {
                    Swal.fire({
                        icon: 'success',
                        title: 'Pagos registrados',
                        text: data.message || 'Todos los pagos se registraron correctamente',
                        confirmButtonText: 'Aceptar'
                    }).then(() => {
                        location.reload();
                    });
                } 
                else if (data.status === 'partial') {
                    Swal.fire({
                        icon: 'warning',
                        title: 'Registro parcial',
                        html: `
                            <p>${data.message}</p>
                            <ul style="text-align:left;">
                                ${data.errores.map(e => `<li>${e}</li>`).join('')}
                            </ul>
                        `,
                        confirmButtonText: 'Aceptar'
                    });
                } 
                else {
                    Swal.fire({
                        icon: 'error',
                        title: 'Error',
                        text: data.message || 'No se pudieron registrar los pagos',
                        confirmButtonText: 'Aceptar'
                    });
                }
            } catch (e) {
                Swal.fire({
                    icon: 'error',
                    title: 'Error',
                    text: 'Error procesando la respuesta del servidor',
                    confirmButtonText: 'Aceptar'
                });
            }
        },
        error: function(xhr, status, error) {
            Swal.fire({
                icon: 'error',
                title: 'Error',
                text: 'Error en la solicitud AJAX: ' + error,
                confirmButtonText: 'Aceptar'
            });
        }
    });
});

  
    $(document).on('click', '.btn-eliminar', function (e) {
        e.preventDefault(); 
        Swal.fire({
            title: '¿Está seguro?',
            text: "¡No podrás revertir esto!",
            icon: 'warning',
            showCancelButton: true,
            confirmButtonColor: '#3085d6',
            cancelButtonColor: '#d33',
            confirmButtonText: 'Sí, eliminarlo!'
        }).then((result) => {
            if (result.isConfirmed) {
                var id = $(this).data('id');
                console.log("ID del producto a eliminar: ", id); 
                var datos = new FormData();
                datos.append('accion', 'eliminar');
                datos.append('id', id);
                enviarAjax(datos, function (respuesta) {
                    if (respuesta.status === 'success') {
                        Swal.fire(
                            'Eliminado!',
                            'El producto ha sido eliminado.',
                            'success'
                        ).then(function() {
                            location.reload(); 
                        });
                    } else {
                        muestraMensaje(respuesta.message);
                    }
                });
            }
        });
    });

function eliminarPago(id) {
    Swal.fire({
        title: '¿Está seguro?',
        text: "¡No podrás revertir esto!",
        icon: 'warning',
        showCancelButton: true,
        confirmButtonColor: '#3085d6',
        cancelButtonColor: '#d33',
        confirmButtonText: 'Sí, eliminarlo!'
    }).then((result) => {
        if (result.isConfirmed) {
            var datos = new FormData();
            datos.append('accion', 'eliminar');
            datos.append('id', id);
            enviarAjax(datos, function (respuesta) {
                if (respuesta.status === 'success') {
                    Swal.fire(
                        'Eliminado!',
                        'El producto ha sido eliminado.',
                        'success'
                    ).then(function() {
                        location.reload();
                    });
                } else {
                    muestraMensaje(respuesta.message);
                }
            });
        }
    });
}
function actualizarFilaPago(pago) {
    const table = document.getElementById('tablaPagos');
    const row = table && Array.from(table.querySelectorAll('tbody tr')).find(function (candidate) {
        return candidate.getAttribute('data-id') === String(pago.id_detalles);
    });
    if (!row || !row.cells[columnaEstatusPago]) {
        console.error('No se encontró la fila del pago para actualizar su estatus:', pago.id_detalles);
        return false;
    }

    const estatus = String(pago.estatus || '');
    let badge = row.cells[columnaEstatusPago].querySelector('.role-badge, .campo-rango');
    if (!badge) {
        badge = document.createElement('span');
        badge.className = 'role-badge';
        row.cells[columnaEstatusPago].replaceChildren(badge);
    }
    badge.textContent = estatus;
    badge.dataset.estatus = estatus;
    row.dataset.summaryStatus = estatus;
    Array.from(badge.classList).forEach(function (clase) {
        if (clase.indexOf('pago-') === 0) badge.classList.remove(clase);
    });
    const claseEstatus = estatusAClase(estatus);
    if (claseEstatus) badge.classList.add(claseEstatus);

    const actionCell = row.querySelector('td.action-buttons');
    if (actionCell) {
        actionCell.replaceChildren();
        if (estatus === 'Pago Procesado') {
            const message = document.createElement('span');
            message.className = 'text-muted';
            message.style.pointerEvents = 'none';
            const strong = document.createElement('strong');
            strong.textContent = 'NO DISPONIBLE';
            message.appendChild(strong);
            actionCell.appendChild(message);
        } else {
            const button = document.createElement('button');
            button.type = 'button';
            button.className = 'btn-action btn-modificar modificarEstado';
            button.title = 'Cambiar Estatus de Pago';
            button.dataset.id = String(pago.id_detalles);
            button.dataset.factura = String(pago.id_factura || '');
            button.dataset.estatus = estatus;
            button.dataset.observaciones = String(pago.observaciones || '');
            const image = document.createElement('img');
            image.src = 'assets/img/pencil.svg';
            image.alt = '';
            button.appendChild(image);
            actionCell.appendChild(button);
        }
    }

    if ($.fn.DataTable && $.fn.DataTable.isDataTable(table)) {
        $(table).DataTable().row(row).invalidate('dom').draw(false);
    }
    aplicarFiltroPagos(true);
    actualizarResumenPagos();
    return true;
}
   
    $('#incluirProductoForm').on('submit', function(event) {
        event.preventDefault();
        const formData = new FormData(this);
        $.ajax({
            url: '',
            type: 'POST',
            data: formData,
            contentType: false,
            processData: false,
            success: function(response) {
                try {
                    const data = JSON.parse(response);
                    if (data.status === 'success') {
                        Swal.fire({
                            title: 'Éxito',
                            text: 'Producto ingresado exitosamente',
                            icon: 'success',
                            confirmButtonText: 'Aceptar'
                        }).then(() => {
                            location.reload();
                        });
                    } else {
                        Swal.fire({
                            title: 'Error',
                            text: data.message || 'Error al ingresar el producto',
                            icon: 'error',
                            confirmButtonText: 'Aceptar'
                        });
                    }
                } catch (e) {
                    Swal.fire({
                        title: 'Error',
                        text: 'Error al procesar la respuesta del servidor',
                        icon: 'error',
                        confirmButtonText: 'Aceptar'
                    });
                }
            },
            error: function(xhr, status, error) {
                Swal.fire({
                    title: 'Error',
                    text: 'Error en la solicitud AJAX: ' + error,
                    icon: 'error',
                    confirmButtonText: 'Aceptar'
                });
            }
        });
    });

    let modalAyudaInstancePagos = null;

    // Función para cargar y mostrar el modal de ayuda con contexto específico
    function cargarYMostrarModalAyudaPagos(contexto = null) {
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
        $.get('assets/public/ayuda/pagos.php')
            .done(function(html) {
                // Solo agregar modal si no existe
                if (!$('#modalAyuda').length) {
                    $('body').append(html);
                }

                // Cargar JS del modal si no está cargado
                if (!$('script[src*="ayuda/js/modal.js"]').length) {
                    $.getScript('assets/public/ayuda/js/modal.js')
                        .done(function() {
                            // Inicializar modal
                            if (typeof inicializarModalAyudaUsuario === 'function') {
                                modalAyudaInstancePagos = inicializarModalAyudaUsuario();

                                // Abrir modal con contexto si se proporciona
                                if (contexto) {
                                    setTimeout(() => {
                                        const slideIndex = modalAyudaInstancePagos.mapeoContextos[contexto];
                                        if (slideIndex !== undefined) {
                                            modalAyudaInstancePagos.goToSlide(slideIndex);
                                        }
                                    }, 300);
                                }

                                // Abrir modal
                                modalAyudaInstancePagos.openModal();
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
                        modalAyudaInstancePagos = inicializarModalAyudaUsuario();

                        // Abrir modal con contexto si se proporciona
                        if (contexto) {
                            setTimeout(() => {
                                const slideIndex = modalAyudaInstancePagos.mapeoContextos[contexto];
                                if (slideIndex !== undefined) {
                                    modalAyudaInstancePagos.goToSlide(slideIndex);
                                }
                            }, 300);
                        }

                        // Abrir modal
                        modalAyudaInstancePagos.openModal();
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
        cargarYMostrarModalAyudaPagos();
    });

    function enviarAjax(datos, callback) {
        $.ajax({
            url: '',
            type: 'POST',
            data: datos,
            contentType: false,
            processData: false,
            cache: false,
            success: function (respuesta) {
                if (typeof respuesta === "string") {
                    respuesta = JSON.parse(respuesta);
                }
                if(callback) callback(respuesta);
            },
            error: function () {
                Swal.fire('Error', 'Error en la solicitud AJAX', 'error');
            }
        });
    }
});

function muestraMensaje(mensaje) {
    Swal.fire({
        icon: 'error',
        title: 'Oops...',
        text: mensaje
    });
}
