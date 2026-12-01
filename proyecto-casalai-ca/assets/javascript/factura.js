(function () {
    if (window.pedidoDetallesModalHandlersInstalled) return;
    window.pedidoDetallesModalHandlersInstalled = true;

    let botonDetalleActivo = null;
    let overflowAnterior = '';
    let pedidoAnularActivo = null;
    let filaPedidoAnularActiva = null;
    let botonAnularActivo = null;
    let anulacionPedidoEnCurso = false;
    let cerrarAnulacionTimer = null;

    function cerrarModalDetallePedido(modal) {
        modal.style.display = 'none';
        modal.setAttribute('aria-hidden', 'true');
        document.body.style.overflow = overflowAnterior;
        if (botonDetalleActivo && document.contains(botonDetalleActivo)) {
            botonDetalleActivo.focus();
        }
    }

    function abrirModalAnularPedido(boton) {
        const modal = document.getElementById('anularModal');
        const numeroPedido = document.getElementById('anularPedido');
        const confirmar = modal && modal.querySelector('[data-confirmar-anulacion]');
        if (!modal || !numeroPedido || !confirmar) {
            console.error('No se pudo abrir el modal de anulación: faltan elementos requeridos.');
            return;
        }

        if (cerrarAnulacionTimer) {
            window.clearTimeout(cerrarAnulacionTimer);
            cerrarAnulacionTimer = null;
        }
        pedidoAnularActivo = boton.dataset.id || '';
        filaPedidoAnularActiva = boton.closest('tr');
        botonAnularActivo = boton;
        numeroPedido.textContent = pedidoAnularActivo;
        confirmar.disabled = false;
        modal.style.display = 'block';
        modal.style.animation = 'fadeIn 0.3s ease';
    }

    function cerrarModalAnularPedido(forzar) {
        const modal = document.getElementById('anularModal');
        if (!modal || (anulacionPedidoEnCurso && !forzar)) return;

        modal.style.animation = 'fadeOut 0.3s ease';
        cerrarAnulacionTimer = window.setTimeout(function () {
            modal.style.display = 'none';
            modal.style.animation = '';
            cerrarAnulacionTimer = null;
        }, 300);

        const botonEnfoque = botonAnularActivo && document.contains(botonAnularActivo)
            ? botonAnularActivo
            : filaPedidoAnularActiva && filaPedidoAnularActiva.querySelector('.pedido-detallar');
        if (botonEnfoque) botonEnfoque.focus();
        pedidoAnularActivo = null;
        filaPedidoAnularActiva = null;
        botonAnularActivo = null;
    }

    const estadosPedidos = {
        borrador: ['Borrador'],
        'en-proceso': ['En Proceso'],
        'pago-incompleto': ['Pago Incompleto'],
        'pago-no-encontrado': ['Pago no Encontrado'],
        'pago-procesado': ['Pago Procesado', 'Pagada en Oficina']
    };
    const filtrosPedidos = Object.assign({}, estadosPedidos, {
        'pago-procesado': ['Pago Procesado'],
        'pagada-presencialmente': ['Pagada en Oficina'],
        procesados: ['Pago Procesado', 'Pagada en Oficina']
    });

    function normalizarEstadoPedido(estado) {
        return String(estado || '')
            .trim()
            .normalize('NFD')
            .replace(/[\u0300-\u036f]/g, '')
            .toLowerCase()
            .replace(/\s+/g, ' ');
    }

    function claveEstadoPedido(estado) {
        const normalizado = normalizarEstadoPedido(estado);
        if (normalizado === 'borrador') return 'borrador';
        if (normalizado === 'en proceso') return 'en-proceso';
        if (normalizado === 'pago incompleto') return 'pago-incompleto';
        if (normalizado === 'pago no encontrado') return 'pago-no-encontrado';
        if (normalizado === 'pago procesado' || normalizado === 'Pagada en Oficina') return 'pago-procesado';
        return '';
    }

    function obtenerFilasPedidos(tabla) {
        if (window.jQuery && $.fn && $.fn.DataTable && $.fn.DataTable.isDataTable(tabla)) {
            return $(tabla).DataTable().rows({ search: 'none' }).nodes().toArray();
        }
        return Array.from(tabla.tBodies[0] ? tabla.tBodies[0].rows : []);
    }

    function actualizarResumenDesdeTablaPedidos() {
        const tabla = document.getElementById('tablaPedidos');
        if (!tabla) return;

        const filas = obtenerFilasPedidos(tabla);
        const resumen = {};
        Object.keys(estadosPedidos).forEach(function (estado) {
            resumen[estado] = 0;
        });
        filas.forEach(function (fila) {
            const estado = fila.dataset.summaryStatus || (fila.cells[3] && fila.cells[3].textContent);
            const clave = claveEstadoPedido(estado);
            if (clave) resumen[clave]++;
        });

        Object.keys(resumen).forEach(function (tipo) {
            const tarjeta = document.querySelector('[data-summary-card="' + tipo + '"]');
            if (!tarjeta) return;

            const cantidad = resumen[tipo];
            const porcentaje = filas.length > 0 ? Math.round((cantidad / filas.length) * 100) : 0;
            const valor = tarjeta.querySelector('.card-value');
            const etiqueta = tarjeta.querySelector('.percentage');
            const circulo = tarjeta.querySelector('.circle');
            if (valor) valor.textContent = String(cantidad);
            if (etiqueta) etiqueta.textContent = porcentaje + '%';
            if (circulo) circulo.setAttribute('stroke-dasharray', porcentaje + ', 100');
        });
    }

    function aplicarFiltroPedidos() {
        const tabla = document.getElementById('tablaPedidos');
        const filtro = document.getElementById('statusFilter');
        if (!tabla || !filtro) return;

        const estadosObjetivo = filtrosPedidos[filtro.value] || [];
        if (window.jQuery && $.fn && $.fn.DataTable && $.fn.DataTable.isDataTable(tabla)) {
            const esBusquedaCombinada = estadosObjetivo.length > 1;
            const expresion = esBusquedaCombinada
                ? '(?:' + estadosObjetivo.map(function (estado) {
                    return estado
                        .replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
                        .replace(/\s+/g, '\\s+');
                }).join('|') + ')'
                : estadosObjetivo[0] || '';
            $(tabla).DataTable().column(3)
                .search(expresion, esBusquedaCombinada, !esBusquedaCombinada)
                .draw();
        } else {
            const estadosNormalizados = estadosObjetivo.map(normalizarEstadoPedido);
            Array.from(tabla.tBodies[0] ? tabla.tBodies[0].rows : []).forEach(function (fila) {
                const estadoFila = normalizarEstadoPedido(
                    fila.dataset.summaryStatus || (fila.cells[3] && fila.cells[3].textContent)
                );
                fila.hidden = Boolean(estadosNormalizados.length && !estadosNormalizados.includes(estadoFila));
            });
        }

        document.querySelectorAll('.summary-card[data-status-filter]').forEach(function (tarjeta) {
            tarjeta.setAttribute('aria-pressed', String(tarjeta.dataset.statusFilter === filtro.value));
        });
    }

    function inicializarControlesEstadoPedidos() {
        const tabla = document.getElementById('tablaPedidos');
        const filtro = document.getElementById('statusFilter');
        if (!tabla || !filtro) return;

        filtro.addEventListener('change', aplicarFiltroPedidos);
        document.querySelectorAll('.summary-card[data-status-filter]').forEach(function (tarjeta) {
            tarjeta.setAttribute('role', 'button');
            tarjeta.tabIndex = 0;
            tarjeta.setAttribute('aria-pressed', String(tarjeta.dataset.statusFilter === filtro.value));
            const aplicarTarjeta = function () {
                filtro.value = tarjeta.dataset.statusFilter;
                aplicarFiltroPedidos();
            };
            tarjeta.addEventListener('click', aplicarTarjeta);
            tarjeta.addEventListener('keydown', function (event) {
                if (event.key === 'Enter' || event.key === ' ') {
                    event.preventDefault();
                    aplicarTarjeta();
                }
            });
        });

        if (window.jQuery && $.fn
            && (!$.fn.DataTable || !$.fn.DataTable.isDataTable(tabla))) {
            $(tabla).off('init.dt.pedidoStatusFilter')
                .one('init.dt.pedidoStatusFilter', function () {
                    aplicarFiltroPedidos();
                    actualizarResumenDesdeTablaPedidos();
                });
        }
        aplicarFiltroPedidos();
        actualizarResumenDesdeTablaPedidos();
    }

    function actualizarPedidoAnulado(fila) {
        if (!fila) return;
        const badge = fila.cells[3] && fila.cells[3].querySelector('.role-badge');
        if (badge) {
            badge.textContent = 'Anulada';
            badge.classList.remove('bg-success', 'bg-warning', 'bg-secondary');
            badge.classList.add('bg-danger');
        }
        fila.dataset.summaryStatus = 'Anulada';

        const acciones = fila.querySelector('.pedido-action-group');
        if (acciones) {
            const botonDetalle = acciones.querySelector('.pedido-detallar');
            acciones.replaceChildren();
            if (botonDetalle) acciones.appendChild(botonDetalle);
            const noDisponible = document.createElement('span');
            noDisponible.className = 'text-muted';
            noDisponible.textContent = 'NO DISPONIBLE';
            acciones.appendChild(noDisponible);
        }

        const tabla = document.getElementById('tablaPedidos');
        if ($.fn.DataTable && $.fn.DataTable.isDataTable(tabla)) {
            $(tabla).DataTable().row(fila).invalidate('dom').draw(false);
        }
        aplicarFiltroPedidos();
        actualizarResumenDesdeTablaPedidos();
    }

    async function confirmarAnulacionPedido() {
        if (!pedidoAnularActivo || anulacionPedidoEnCurso) return;

        const modal = document.getElementById('anularModal');
        const confirmar = modal && modal.querySelector('[data-confirmar-anulacion]');
        const idPedido = pedidoAnularActivo;
        const fila = filaPedidoAnularActiva;
        if (!confirmar) {
            console.error('No se encontró el botón para confirmar la anulación del pedido.');
            return;
        }

        anulacionPedidoEnCurso = true;
        confirmar.disabled = true;
        const datos = new FormData();
        datos.append('accion', 'cancelar');
        datos.append('id_factura', idPedido);

        try {
            const respuestaHttp = await fetch(window.location.href, {
                method: 'POST',
                body: datos,
                headers: { Accept: 'application/json' }
            });
            const respuesta = await respuestaHttp.json();
            if (!respuestaHttp.ok || respuesta.status !== 'success') {
                throw new Error(respuesta.message || 'No se pudo anular el pedido.');
            }

            actualizarPedidoAnulado(fila);
            cerrarModalAnularPedido(true);
            await Swal.fire({
                icon: 'success',
                title: 'Pedido anulado',
                text: respuesta.message || 'El pedido se anuló correctamente.',
                confirmButtonText: 'Aceptar'
            });
        } catch (error) {
            console.error('Error al anular el pedido:', error);
            await Swal.fire({
                icon: 'error',
                title: 'Error al anular el pedido',
                text: error.message || 'No se pudo anular el pedido. Inténtelo nuevamente.',
                confirmButtonText: 'Entendido'
            });
        } finally {
            anulacionPedidoEnCurso = false;
            if (confirmar) confirmar.disabled = false;
        }
    }

    document.addEventListener('click', function (event) {
        if (!(event.target instanceof Element)) return;

        const botonAnular = event.target.closest('#tablaPedidos .pedido-cancelar');
        if (botonAnular) {
            event.preventDefault();
            abrirModalAnularPedido(botonAnular);
            return;
        }

        if (event.target.closest('#anularModal [data-cerrar-anular]')) {
            cerrarModalAnularPedido();
            return;
        }
        if (event.target.closest('#anularModal [data-confirmar-anulacion]')) {
            confirmarAnulacionPedido();
            return;
        }

        const modalAnular = document.getElementById('anularModal');
        if (event.target === modalAnular) {
            cerrarModalAnularPedido();
            return;
        }

        const modal = document.getElementById('pedidoDetallesModal');
        if (!modal) return;

        const botonDetalle = event.target.closest('#tablaPedidos .pedido-detallar');
        if (botonDetalle) {
            const plantilla = document.getElementById(botonDetalle.dataset.detalle);
            const contenido = document.getElementById('pedidoDetallesContenido');
            const titulo = document.getElementById('pedidoDetallesTitulo');
            if (!(plantilla instanceof HTMLTemplateElement) || !contenido || !titulo) {
                console.error('No se encontró la plantilla de detalle del pedido:', botonDetalle.dataset.detalle);
                return;
            }

            botonDetalleActivo = botonDetalle;
            overflowAnterior = document.body.style.overflow;
            titulo.textContent = 'Detallar Pedido #' + botonDetalle.dataset.pedido;
            contenido.replaceChildren(plantilla.content.cloneNode(true));
            modal.style.display = 'flex';
            modal.setAttribute('aria-hidden', 'false');
            document.body.style.overflow = 'hidden';
            modal.querySelector('[data-cerrar-detalle]').focus();
            return;
        }

        if (modal.getAttribute('aria-hidden') === 'false'
            && (event.target.closest('[data-cerrar-detalle]') || event.target === modal)) {
            cerrarModalDetallePedido(modal);
        }
    });

    document.addEventListener('keydown', function (event) {
        const modal = document.getElementById('pedidoDetallesModal');
        if (event.key === 'Escape' && modal && modal.getAttribute('aria-hidden') === 'false') {
            cerrarModalDetallePedido(modal);
        }
        if (event.key === 'Escape') cerrarModalAnularPedido();
    });

    inicializarControlesEstadoPedidos();
})();

$(document).ready(function () {
    if (!$('[data-pedidos-server-rendered]').length) {
        carga_productos();
    }

    // Botón para levantar modal de productos
    $("#listadodeproductos").on("click", function () {
        $("#modalproductos").modal("show");
    });

    // Evento keyup de input codigoproducto
    $("#codigoproducto").on("keyup", function () {
        var codigo = $(this).val();
        $("#listadoproductos tr").each(function () {
            if (codigo == $(this).find("td:eq(1)").text()) {
                colocaproducto($(this));
            }
        });
    });

    $(document).on('click', '#cancelar', function (e) {
        e.preventDefault();
        const id = $(this).data('id');
        cancelarFactura(id);
    });
    




    // Evento click de botón registrar
    $("#registrar").on("click", function () {
        var datos = new FormData($('#f')[0]);
        $('#cliente').change(function () {
            var valor = $(this).val();
            datos.append('cliente', valor);
        });
        datos.append('accion', 'registrar');
        enviaAjax(datos);
    });

    let modalAyudaInstance = null;

    function cargarYMostrarModalAyuda(contexto = null) {
        // Reutilizar instancia si ya está creada
        if (modalAyudaInstance) {
            document.body.style.overflow = '';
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

        // Cargar HTML del modal (contenido dinámico por rol)
        $.get('assets/public/ayuda/pedidos.php')
            .done(function(html) {
                if (!$('#modalAyuda').length) {
                    $('body').append(html);
                }

                // Cargar JS del modal si no está cargado
                if (!$('script[src*="ayuda/js/modal.js"]').length) {
                    $.getScript('assets/public/ayuda/js/modal.js')
                        .done(function() {
                            if (typeof inicializarModalAyudaUsuario === 'function') {
                                modalAyudaInstance = inicializarModalAyudaUsuario();
                                document.body.style.overflow = '';

                                if (contexto) {
                                    setTimeout(() => {
                                        const slideIndex = modalAyudaInstance.mapeoContextos[contexto];
                                        if (slideIndex !== undefined) {
                                            modalAyudaInstance.goToSlide(slideIndex);
                                        }
                                    }, 300);
                                }

                                modalAyudaInstance.openModal();
                            } else {
                                console.error('La función inicializarModalAyudaUsuario no está disponible');
                            }
                        })
                        .fail(function() {
                            console.error('Error al cargar el JavaScript del modal de ayuda');
                        });
                } else {
                    if (typeof inicializarModalAyudaUsuario === 'function') {
                        modalAyudaInstance = inicializarModalAyudaUsuario();
                        document.body.style.overflow = '';

                        if (contexto) {
                            setTimeout(() => {
                                const slideIndex = modalAyudaInstance.mapeoContextos[contexto];
                                if (slideIndex !== undefined) {
                                    modalAyudaInstance.goToSlide(slideIndex);
                                }
                            }, 300);
                        }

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
        cargarYMostrarModalAyuda();
    });

    // Botón de ayuda dentro de modales
    $(document).on('click.ayuda-modal', '.btn-ayuda-modal', function(e) {
        e.preventDefault();
        const contexto = $(this).data('contexto');
        cargarYMostrarModalAyuda(contexto);
    });
});

function carga_productos() {
    var datos = new FormData();
    datos.append('accion', 'listadoproductos');
    enviaAjax(datos);
}

    function cancelarFactura(id) {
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
                console.log("ID de la factura a cancelar: ", id); 
                var datos = new FormData();
                datos.append('accion', 'cancelar');
                datos.append('id_factura', id);
                
                enviarAjax(datos, function (respuesta) {
                    if (respuesta.status === 'success') {
                        Swal.fire(
                            'Eliminado!',
                            'La factura ha sido cancelada.',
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

function enviarAjax(datos, callback) {
    // Mostrar el contenido real del FormData
    for (var pair of datos.entries()) {
        console.log(pair[0]+ ': ' + pair[1]);
    }
    $.ajax({
        url: '', 
        type: 'POST',
        contentType: false,
        data: datos,
        processData: false,
        cache: false,
        dataType: 'json',
        success: function (respuesta) {
            console.log("Respuesta del servidor: ", respuesta); 

            // Permitir que la respuesta ya venga como objeto (cuando el backend
            // envía Content-Type: application/json) o como texto plano JSON.
            callback(respuesta);
        },
        error: function () {
            console.error('Error en la solicitud AJAX');
            muestraMensaje('Error en la solicitud AJAX');
        }
    });
}

    function muestraMensaje(mensaje) {
        Swal.fire({
            icon: 'error',
            title: 'Oops...',
            text: mensaje
        });
    }
// Función para colocar los productos
function colocaproducto(linea) {
    var id = $(linea).find("td:eq(0)").text();
    var encontro = false;
    var stockDisponible = parseInt($(linea).find("td:eq(4)").text()) || 1; // Obtener el stock

    $("#detalle_factura tr").each(function () {
        if (id * 1 == $(this).find("td:eq(1)").text() * 1) {
            encontro = true;
            let cantidadInput = $(this).find("td:eq(6)").find("input");
            let nuevaCantidad = parseInt(cantidadInput.val()) + 1;

            if (nuevaCantidad > stockDisponible) {
                alert("No puedes agregar más de la cantidad disponible.");
            } else {
                cantidadInput.val(nuevaCantidad);
                actualizarFila(cantidadInput[0]);
            }
        }
    });

    if (!encontro) {
        let cantidad = 1;
        let precio = parseFloat($(linea).find("td:eq(5)").text().replace("$", ""));
        let subtotal = cantidad * precio;

        let fila = `
          <tr>
            <td>
                <button type="button" class="btn btn-primary" onclick="eliminalineadetalle(this)">X</button>
            </td>
            <td style="display:none">
                <input type="text" name="idp[]" style="display:none" value="${id}"/>${id}
            </td>
            <td>${$(linea).find("td:eq(1)").text()}</td>
            <td>${$(linea).find("td:eq(2)").text()}</td>
            <td>${$(linea).find("td:eq(3)").text()}</td>
            <td>${stockDisponible}</td>
            <td>
                <div class="cantidad-control">
                    <button type="button" onclick="cambiarCantidad(this, -1)">-</button>
                    <input type="number" value="1" min="1" max="${stockDisponible}" step="1" name="cant[]" oninput="validarCantidad(this)" readonly/>
                    <button type="button" onclick="cambiarCantidad(this, 1)">+</button>
                </div>
            </td>
            <td>${precio.toFixed(2)} $</td>
            <td class="subtotal">${subtotal.toFixed(2)} $</td>
          </tr>`;

        $("#detalle_factura").append(fila);
        actualizarSubtotal();
    }
}

// Función para eliminar una fila y actualizar el total
function eliminalineadetalle(boton) {
    $(boton).closest("tr").remove();
    actualizarSubtotal();
}

// Función para validar la cantidad
function validarCantidad(input) {
    let fila = $(input).closest("tr");
    let stockMaximo = parseInt(fila.find("td:eq(5)").text()) || 1;

    if (input.value < 1 || isNaN(input.value)) {
        input.value = 1;
    } else if (input.value > stockMaximo) {
        alert("No puedes seleccionar más de la cantidad disponible.");
        input.value = stockMaximo;
    }
    actualizarFila(input);
}

// Función para cambiar la cantidad usando los botones + y -
function cambiarCantidad(boton, cambio) {
    let input = $(boton).siblings("input");
    let fila = $(input).closest("tr");
    let stockMaximo = parseInt(fila.find("td:eq(5)").text()) || 1;
    let nuevaCantidad = parseInt(input.val()) + cambio;

    if (nuevaCantidad < 1) {
        nuevaCantidad = 1;
    } else if (nuevaCantidad > stockMaximo) {
        alert("No puedes seleccionar más de la cantidad disponible.");
        nuevaCantidad = stockMaximo;
    }

    input.val(nuevaCantidad);
    actualizarFila(input[0]);
}

// Función para actualizar subtotal cuando cambia la cantidad
function actualizarFila(input) {
    let fila = $(input).closest("tr");
    let cantidad = parseInt($(input).val()) || 1;
    let precio = parseFloat(fila.find("td:eq(7)").text().replace("$", ""));
    let subtotal = cantidad * precio;

    fila.find(".subtotal").text(subtotal.toFixed(2) + " $");
    actualizarSubtotal();
}

$(document).on('click', '.cancelar', function (e) {
    e.preventDefault();
    const id = $(this).closest('form').find('input[name="id_factura"]').val();
    console.log("ID a cancelar:", id);
    cancelarFactura(id);
});

// Función para calcular el total de los subtotales
function actualizarSubtotal() {
    let total = 0;
    $("#detalle_factura .subtotal").each(function () {
        total += parseFloat($(this).text().replace("$", "")) || 0;
    });

    $("#total_subtotal").text(total.toFixed(2) + " $");
}

// Función para enviar los datos por AJAX
function filtrarProductosPorStock() {
    // Recorrer todas las filas de la tabla
    $("#listadoproductos tr").each(function() {
        let stock = $(this).find("td:eq(4)").text().trim(); // Obtener el stock de la fila
        stock = parseInt(stock); // Convertir el stock a un número

        // Si el stock es menor o igual a 0, ocultamos la fila
        if (stock <= 0) {
            $(this).hide(); // Ocultamos la fila
        } else {
            $(this).show(); // Mostramos la fila
        }
    });
}

// Llamamos a esta función después de cargar los productos
function carga_productos() {
    var datos = new FormData();
    datos.append('accion', 'listadoproductos'); // Le decimos que me muestre un listado de productos
    enviaAjax(datos);
}

function actualizarResumenPedidos(htmlListado) {
    const contenedorTemporal = document.createElement('div');
    contenedorTemporal.innerHTML = htmlListado || '';

    const pedidos = contenedorTemporal.querySelectorAll('.accordion-item[data-summary-status]');
    const estados = {
        borrador: ['borrador'],
        'en-proceso': ['en proceso'],
        'pago-incompleto': ['pago incompleto'],
        'pago-no-encontrado': ['pago no encontrado'],
        'pago-procesado': ['pago procesado', 'Pagada en Oficina']
    };
    const resumen = {};
    Object.keys(estados).forEach(function (estado) {
        resumen[estado] = 0;
    });

    pedidos.forEach((pedido) => {
        const estado = (pedido.dataset.summaryStatus || '')
            .trim()
            .normalize('NFD')
            .replace(/[\u0300-\u036f]/g, '')
            .toLowerCase();
        const clave = Object.keys(estados).find(function (nombre) {
            return estados[nombre].includes(estado);
        });
        if (clave) resumen[clave]++;
    });

    Object.entries(resumen).forEach(([tipo, cantidad]) => {
        const tarjeta = document.querySelector(`[data-summary-card="${tipo}"]`);
        if (!tarjeta) {
            return;
        }

        const porcentaje = pedidos.length > 0 ? Math.round((cantidad / pedidos.length) * 100) : 0;
        const valor = tarjeta.querySelector('.card-value');
        const etiquetaPorcentaje = tarjeta.querySelector('.percentage');
        const circulo = tarjeta.querySelector('.circle');

        if (valor) {
            valor.textContent = String(cantidad);
        }
        if (etiquetaPorcentaje) {
            etiquetaPorcentaje.textContent = `${porcentaje}%`;
        }
        if (circulo) {
            circulo.setAttribute('stroke-dasharray', `${porcentaje}, 100`);
        }
    });
}

// Función para manejar la respuesta AJAX
function enviaAjax(datos) {
    $.ajax({
        async: true,
        url: '', // La URL se omite ya que estamos en la misma página
        type: 'POST', // Tipo de solicitud
        contentType: false,
        data: datos,
        processData: false,
        cache: false,
        timeout: 10000, // Tiempo máximo de espera por la respuesta del servidor
        dataType: 'json', // jQuery convierte automáticamente la respuesta JSON en objeto
        success: function (respuesta) {
            console.log(respuesta);
            try {
                var lee = respuesta; // Ya es un objeto JSON parseado
                if (lee.resultado === 'listado') {
                    actualizarResumenPedidos(lee.mensaje);
                    $('#listado').html(lee.mensaje);
                    // Luego filtramos los productos con stock > 0
                    filtrarProductosPorStock();
                } else if (lee.resultado === 'error') {
                    actualizarResumenPedidos('');
                    $('#listado').text(lee.mensaje || 'No hay pedidos registrados.');
                } else if (lee.resultado === 'registrar') {
                    Swal.fire({
                        title: 'Factura registrada',
                        text: 'La factura se ha registrado correctamente.',
                        icon: 'success',
                        confirmButtonText: 'Cerrar'
                    });
                }
            } catch (e) {
                console.error("Error en análisis JSON:", e);
                alert("Error en JSON " + e.name + ": " + e.message);
            }
        },
        error: function (request, status, err) {
            muestraMensaje("ERROR: <br/>" + request + status + err);
        }
    });
}

document.getElementById('registrar').addEventListener('click', function (event) {
    // Obtén el contenido de la tabla de detalles de la factura
    var detalleFactura = document.getElementById('detalle_factura').getElementsByTagName('tr');

    // Verifica si hay filas en la tabla de detalles
    if (detalleFactura.length === 0) {
        // Muestra un mensaje de advertencia si no hay productos
        Swal.fire({
            title: 'Error',
            text: 'No hay productos registrados en la factura.',
            icon: 'error',
            confirmButtonText: 'Cerrar'
        });

        // Previene el envío del formulario
        event.preventDefault();
    }
});

document.getElementById("f").addEventListener("submit", function(event) {
    event.preventDefault(); // Evita el envío automático del formulario

    let productos = [];
    let filas = document.querySelectorAll("#detalle_factura tr");

    filas.forEach(fila => {
        let producto = {
            id: fila.cells[1].textContent.trim(), // ID del producto (celda oculta)
            producto: fila.cells[2].textContent.trim(),
            modelo: fila.cells[3].textContent.trim(),
            marca: fila.cells[4].textContent.trim(),
            stock: fila.cells[5].textContent.trim(),
            cantidad: fila.cells[6].querySelector("input").value, // Obtener cantidad ingresada
            precio: fila.cells[7].textContent.trim(),
            subtotal: fila.cells[8].textContent.trim()
        };
        productos.push(producto);
    });

    document.getElementById("detalle_factura_input").value = JSON.stringify(productos);
    
    // Ahora sí enviamos el formulario
    this.submit();
});
