function protegerSelects(selectores) {
    const validadores = new WeakMap();
    const selects = Array.from(selectores || []).map(function (selector) {
        return typeof selector === 'string'
            ? document.getElementById(selector)
            : selector;
    }).filter(function (select) {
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

function escapeCuentaHtml(value) {
    const element = document.createElement('span');
    element.textContent = value == null ? '' : String(value);
    return element.innerHTML;
}

function buildCuentaRow(cuenta, table) {
    const tableElement = table && table.nodeType === 1 ? table : null;
    const id = escapeCuentaHtml(cuenta.id_cuenta);
    const estado = String(cuenta.estado || 'habilitado').trim().toLowerCase();
    const estadoTexto = escapeCuentaHtml(cuenta.estado || 'habilitado');
    const estaHabilitada = estado === 'habilitado';
    const metodos = String(cuenta.metodos || cuenta.metodos_pago || '')
        .split(',')
        .map(function (metodo) { return metodo.trim(); })
        .filter(Boolean);

    if (tableElement && tableElement.id === 'tablaConsultas') {
        const detalleAttrs = [
            ['data-iddtl', cuenta.id_cuenta],
            ['data-nombredtl', cuenta.nombre_banco],
            ['data-numerodtl', cuenta.numero_cuenta],
            ['data-rifdtl', cuenta.rif_cuenta],
            ['data-telefonodtl', cuenta.telefono_cuenta],
            ['data-correodtl', cuenta.correo_cuenta],
            ['data-metodosdtl', cuenta.metodos],
            ['data-estatusdtl', cuenta.estado]
        ].map(function (attribute) {
            return attribute[0] + '="' + escapeCuentaHtml(attribute[1]) + '"';
        }).join(' ');
        const modificarAttrs = [
            ['data-id', cuenta.id_cuenta],
            ['data-nombre', cuenta.nombre_banco],
            ['data-numero', cuenta.numero_cuenta],
            ['data-rif', cuenta.rif_cuenta],
            ['data-telefono', cuenta.telefono_cuenta],
            ['data-correo', cuenta.correo_cuenta],
            ['data-metodos', cuenta.metodos]
        ].map(function (attribute) {
            return attribute[0] + '="' + escapeCuentaHtml(attribute[1]) + '"';
        }).join(' ');

        return [
            '<span class="campo-numeros">' + id + '</span>',
            '<span class="campo-nombres">' + escapeCuentaHtml(cuenta.nombre_banco || '') + '</span>',
            '<span class="campo-numeros">' + escapeCuentaHtml(cuenta.numero_cuenta || '') + '</span>',
            '<span class="campo-numeros">' + escapeCuentaHtml(cuenta.telefono_cuenta || '') + '</span>',
            '<span class="campo-nombres">' + escapeCuentaHtml(metodos.join(', ')).replace(/, /g, '<br>') + '</span>',
            '<span class="campo-estatus ' + (estaHabilitada ? 'habilitado' : 'inhabilitado') +
                '" data-id="' + id + '" style="cursor:pointer" title="Cambiar Estatus">' + estadoTexto + '</span>',
            '<ul>' +
                '<button type="button" class="btn-detalle btn-detallar" title="Ver Detalles" ' + detalleAttrs + '><img src="assets/img/eye.svg" alt=""></button>' +
                '<button type="button" class="btn-modificar" title="Modificar Cuenta" ' + modificarAttrs + '><img src="assets/img/pencil.svg" alt=""></button>' +
                '<button type="button" class="btn-eliminar" title="Eliminar Cuenta" data-id="' + id + '"><img src="assets/img/circle-x.svg" alt=""></button>' +
            '</ul>'
        ];
    }

    const methodBadges = metodos.length
        ? metodos.map(function (metodo) {
            return '<span class="role-badge">' + escapeCuentaHtml(metodo) + '</span>';
        }).join('')
        : '<span class="role-badge">-</span>';
    return [
        '<span class="campo-texto">' + escapeCuentaHtml(cuenta.nombre_banco || '') + '</span>',
        '<span class="campo-texto">' + escapeCuentaHtml(cuenta.numero_cuenta || '') + '</span>',
        '<div class="metodos-lista">' + methodBadges + '</div>',
        '<span class="status ' + (estaHabilitada ? 'active' : 'inactive') + '" data-id="' + id +
            '" title="Cambiar Estatus">' + (estaHabilitada ? 'Habilitado' : 'Inhabilitado') + '</span>',
        '<div class="action-buttons">' +
            '<button type="button" class="btn-detallar btn-action" data-id="' + id + '" title="Detallar Cuentas Bancarias"><img src="assets/img/eye.svg" alt=""></button>' +
            '<button type="button" class="btn-modificar btn-action" data-id="' + id + '" title="Modificar Cuentas Bancarias"><img src="assets/img/pencil.svg" alt=""></button>' +
            '<button type="button" class="btn-eliminar btn-action" data-id="' + id + '" title="Eliminar Cuentas Bancarias"><img src="assets/img/circle-x.svg" alt=""></button>' +
        '</div>'
    ];
}

if (!document.getElementById('cuentaForm') && window.jQuery) {
$(document).ready(function () {

    if($.trim($("#mensajes").text()) != ""){
        mensajes("warning", "Atención", $("#mensajes").html());
    }

    // Inicializar DataTable de cuentas y crear dinámicamente el botón Incluir en el filtro
    var $tabla = $('#tablaConsultas');
    if ($tabla.length) {
        var tablaCuentas;
        if (!$.fn.DataTable.isDataTable('#tablaConsultas')) {
            tablaCuentas = $tabla.DataTable({
                language: {
                    "url": "assets/public/js/es-ES.json"
                },

                scrollX: true,
                scrollCollapse: true,
                order: [[0, 'desc']],
                columnDefs: [
                    { orderable: false, targets: 6 } // Deshabilitar ordenamiento en columna de acciones
                ],
                initComplete: function () {
                    var api = this.api();
                    var $wrapper = $(api.table().container());

                    api.columns.adjust();

                    var $filter = $wrapper.find('.dataTables_filter');
                    if (!$filter.length) return;

                    // Evitar duplicar el botón si ya existe
                    if ($filter.find('#btnIncluirCuenta').length) return;

                    // Estilos flex para alinear label + buscador + botón
                    $filter.css({
                        display: 'flex',
                        'align-items': 'center',
                        'justify-content': 'flex-end',
                        gap: '10px'
                    });

                    $filter.find('label').css({ 'margin-bottom': '0' });

                    var $btnWrapper = $('<div>', { 'class': 'space-btn-incluir' });
                    var $btn = $('<button>', {
                        id: 'btnIncluirCuenta',
                        'class': 'btn-incluir',
                        type: 'button',
                        title: 'Incluir Cuenta Bancaria'
                    }).append($('<img>', { src: 'assets/img/plus.svg' }));

                    $btnWrapper.append($btn);
                    $filter.append($btnWrapper);
                }
            });
        } else {
            tablaCuentas = $tabla.DataTable();
        }

        // Filtro de estatus (Todos / habilitado / inhabilitado)
        var estatusColIndex = $tabla.find('thead th').filter(function () {
            return $(this).text().trim().toLowerCase() === 'estatus';
        }).index();
        if (estatusColIndex < 0) estatusColIndex = 5;

        if (!$tabla.data('estatusFilterAdded')) {
            $.fn.dataTable.ext.search.push(function (settings, data, dataIndex) {
                if (!settings.nTable || settings.nTable !== $tabla.get(0)) return true;
                var desired = ($tabla.data('estatusFilterValue') || 'todos').toLowerCase();
                if (desired === 'todos') return true;
                var row = settings.aoData && settings.aoData[dataIndex];
                var cell = row && row.anCells ? row.anCells[estatusColIndex] : null;
                var text = cell ? $(cell).text().trim().toLowerCase() : '';
                return text === desired;
            });
            $tabla.data('estatusFilterAdded', true);
        }

        var $filtroEstatus = $('#filtro-estatus-cuentas');
        if ($filtroEstatus.length) {
            $filtroEstatus.off('change.estatus').on('change.estatus', function () {
                var val = ($(this).val() || 'todos').toLowerCase();
                $tabla.data('estatusFilterValue', val);
                if (!tablaCuentas) {
                    tablaCuentas = $tabla.DataTable();
                }
                tablaCuentas.draw();
            });

            $tabla.data('estatusFilterValue', ($filtroEstatus.val() || 'todos').toLowerCase());
            if (!tablaCuentas) {
                tablaCuentas = $tabla.DataTable();
            }
            tablaCuentas.draw();
        }
    }

    protegerSelects(['filtro-estatus-cuentas', 'tipo_moneda', 'modificar_tipo_moneda']);

    $("#nombre_banco").on("keypress", function(e){
        validarKeyPress(/^[a-zA-ZÁÉÍÓÚñÑáéíóúüÜ\s\b]*$/, e);
        let nombre = document.getElementById("nombre_banco");
        nombre.value = space(nombre.value);
    });

    $("#nombre_banco").on("keyup", function(){
        validarKeyUp(
            /^[a-zA-ZÁÉÍÓÚñÑáéíóúüÜ\s\b]{3,20}$/,
            $(this),
            $("#snombre_banco"),
            "*Solo letras, de 3 a 20 caracteres*"
        );
    });

    $("#numero_cuenta").on("keypress", function(e){
        validarKeyPress(/^[0-9-]*$/, e);
    });
    $("#numero_cuenta").on("keyup", function(){
        validarKeyUp(
            /^\d{4}-\d{4}-\d{2}-\d{10}$/,
            $(this),
            $("#snumero_cuenta"),
            "*Formato válido: 0100-0000-00-0000000000*"
        );
    });
    $("#numero_cuenta").on("input", function() {
        let valor_nc = $(this).val().replace(/\D/g, '');
        if(valor_nc.length > 4 && valor_nc.length <= 8)
            valor_nc = valor_nc.slice(0,4) + '-' + valor_nc.slice(4);
        else if(valor_nc.length > 8 && valor_nc.length <= 10)
            valor_nc = valor_nc.slice(0,4) + '-' + valor_nc.slice(4,8) + '-' + valor_nc.slice(8,10);
        else if(valor_nc.length > 10)
            valor_nc = valor_nc.slice(0,4) + '-' + valor_nc.slice(4,8) + '-' + valor_nc.slice(8,10) + '-' + valor_nc.slice(10,20);
        $(this).val(valor_nc);
    });

    $("#rif_cuenta").on("keypress", function(e){ 
        validarKeyPress(/^[VEJPG0-9-\b]*$/i, e); 
    });
    $("#rif_cuenta").on("keyup", function(){ 
        validarKeyUp(
            /^[VEJPG]-\d{8}-\d$/,
            $(this),
            $("#srif_cuenta"),
            "*Formato válido: (VEJPG)-12345678-9*"
        );
    });
    $("#rif_cuenta").on("input", function() {
        let valor = $(this).val().toUpperCase().replace(/[^A-Z0-9]/g, '');

        let resultado = '';
        if (valor.length > 0) {
            let letra = valor.charAt(0);
            if ('VEJPG'.includes(letra)) {
                resultado = letra;
            } else {
                resultado = '';
            }

            let numeros = valor.substring(1).replace(/\D/g, '');

            if (numeros.length > 0) {
                resultado += '-' + numeros.substring(0, 8);
                if (numeros.length > 8) {
                    resultado += '-' + numeros.substring(8, 9);
                }
            }
        }
        $(this).val(resultado);
    });

    $("#telefono_cuenta").on("keypress", function(e){
        validarKeyPress(/^[0-9-]*$/, e);
    });
    $("#telefono_cuenta").on("keyup", function(){
        validarKeyUp(
            /^\d{4}-\d{3}-\d{4}$/,
            $(this),
            $("#stelefono_cuenta"),
            "*Formato válido: 0400-000-0000*"
        );
    });
    $("#telefono_cuenta").on("input", function() {
        let valor = $(this).val().replace(/\D/g, '');
        if(valor.length > 4 && valor.length <= 7)
            valor = valor.slice(0,4) + '-' + valor.slice(4);
        else if(valor.length > 7)
            valor = valor.slice(0,4) + '-' + valor.slice(4,7) + '-' + valor.slice(7,11);
        $(this).val(valor);
    });

    $("#correo_cuenta").on("keypress", function (e) {
        validarKeyPress(/^[A-Za-zÁÉÍÓÚáéíóú0-9._%+\-@\b]*$/, e);
    });

    $("#correo_cuenta").on("keyup", function () {
        validarKeyUp(
        /^[A-Za-z0-9._%+\-ÁÉÍÓÚáéíóú]+@(gmail\.com|outlook\.com|yahoo\.com|icloud\.com)$/,
        $(this),
        $("#scorreo_cuenta"),
        "*Debe terminar en @gmail.com, @outlook.com, @yahoo.com o @icloud.com*"
        );
    });

    $("#tipo_moneda").on("change", function(){
        if ($(this).val()) {
            $(this).removeClass("is-invalid").addClass("is-valid");
        } else {
            $(this).removeClass("is-valid").addClass("is-invalid");
        }
    });

    function verificarPermisosEnTiempoRealCuentas() {
        var datos = new FormData();
        datos.append('accion', 'permisos_tiempo_real');
        enviarAjax(datos, function(permisos) {
            console.log(permisos);
            // Si no tiene permiso de consultar
            if (!permisos.consultar) {
                $('#tablaConsultas').hide();
                $('.space-btn-incluir').hide();
                if ($('#mensaje-permiso').length === 0) {
                    $('.contenedor-tabla').prepend('<div id="mensaje-permiso" style="color:red; text-align:center; margin:20px 0;">No tiene permiso para consultar los registros.</div>');
                }
                return;
            } else {
                $('#tablaConsultas').show();
                $('.space-btn-incluir').show();
                $('#mensaje-permiso').remove();
            }

            // Mostrar/ocultar botón de incluir
            if (permisos.incluir) {
                $('#btnIncluirCuenta').show();
            } else {
                $('#btnIncluirCuenta').hide();
            }

            // Mostrar/ocultar botones de modificar/eliminar
            $('.btn-modificar').each(function() {
                if (permisos.modificar) {
                    $(this).show();
                } else {
                    $(this).hide();
                }
            });
            $('.btn-eliminar').each(function() {
                if (permisos.eliminar) {
                    $(this).show();
                } else {
                    $(this).hide();
                }
            });

            // Ocultar columna Acciones si ambos permisos son falsos
            if (!permisos.modificar && !permisos.eliminar) {
                $('#tablaConsultas th:first-child, #tablaConsultas td:first-child').hide();
            } else {
                $('#tablaConsultas th:first-child, #tablaConsultas td:first-child').show();
            }
        });
    }

    // Llama la función al cargar la página y luego cada 10 segundos
    $(document).ready(function() {
        verificarPermisosEnTiempoRealCuentas();
        setInterval(verificarPermisosEnTiempoRealCuentas, 10000); // 10 segundos
    });

    function validarEnvioCuenta(){
        // Nombre del banco
        let nombre = $("#nombre_banco");
        nombre.val(space(nombre.val()).trim());
        const nombreVal = nombre.val();
        if (nombreVal === "") {
            $("#snombre_banco").text("*Este campo es obligatorio*");
            mensajes('error','Verifique el nombre del banco','El campo está vacío.');
            return false;
        }
        if (nombreVal.length < 2) {
            $("#snombre_banco").text("*Mínimo 2 caracteres*");
            mensajes('error','Verifique el nombre del banco','Debe tener mínimo 2 caracteres.');
            return false;
        }

        // Número de cuenta
        let numero = $("#numero_cuenta");
        const numVal = numero.val().trim();
        if (numVal === "") {
            $("#snumero_cuenta").text("*Este campo es obligatorio*");
            mensajes('error','Verifique el número de cuenta','El campo está vacío.');
            return false;
        }
        if (!/^\d{4}-\d{4}-\d{2}-\d{10}$/.test(numVal)) {
            $("#snumero_cuenta").text("*Formato válido: 0100-0000-00-0000000000*");
            mensajes('error','Verifique el número de cuenta','Formato inválido.');
            return false;
        }

        // RIF de la cuenta
        let rif = $("#rif_cuenta");
        const rifVal = rif.val().trim();
        if (rifVal === "") {
            $("#srif_cuenta").text("*Este campo es obligatorio*");
            mensajes('error','Verifique el RIF','El campo está vacío.');
            return false;
        }
        if (!/^[VEJPG]-\d{8}-\d$/.test(rifVal)) {
            $("#srif_cuenta").text("*Formato válido: (VEJPG)-12345678-9*");
            mensajes('error','Verifique el RIF','Formato inválido.');
            return false;
        }

        // Teléfono de la cuenta
        let tel = $("#telefono_cuenta");
        const telVal = tel.val().trim();
        if (telVal === "") {
            $("#stelefono_cuenta").text("*Este campo es obligatorio*");
            mensajes('error','Verifique el teléfono','El campo está vacío.');
            return false;
        }
        if (!/^\d{4}-\d{3}-\d{4}$/.test(telVal)) {
            $("#stelefono_cuenta").text("*Formato válido: 0400-000-0000*");
            mensajes('error','Verifique el teléfono','Formato inválido.');
            return false;
        }

        // Correo de la cuenta
        let correo = $("#correo_cuenta");
        const correoVal = correo.val().trim();
        if (correoVal === "") {
            $("#scorreo_cuenta").text("*Este campo es obligatorio*");
            mensajes('error','Verifique el correo','El campo está vacío.');
            return false;
        }
        if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(correoVal)) {
            $("#scorreo_cuenta").text("*Debe terminar en @gmail.com, @outlook.com, @yahoo.com o @icloud.com*");
            mensajes('error','Verifique el correo','Formato inválido.');
            return false;
        }

        let tipo_moneda = $("#tipo_moneda");
        if (!tipo_moneda.val()) {
            tipo_moneda.addClass("is-invalid");
            mensajes('error','Verifique el tipo de moneda','Debe seleccionar un tipo de moneda para la cuenta.');
            return false;
        } else {
            tipo_moneda.removeClass("is-invalid");
        }

        // Métodos de pago
        if ($('input[name="metodos_pago[]"]:checked').length === 0) {
            Swal.fire({
                icon: 'error',
                title: 'Verifique los métodos de pago',
                text: 'Debe seleccionar al menos un método de pago.'
            });
            return false;
        }
        return true;
    }

    function agregarFilaCuenta(cuenta) {
        const tabla = $('#tablaConsultas').DataTable();
        const rowNode = tabla.row.add(buildCuentaRow(cuenta, tabla.table().node())).draw(false).node();
        $(rowNode).attr('data-id', cuenta.id_cuenta);
    }

    function resetCuenta() {
        $('#nombre_banco').val('');
        $('#numero_cuenta').val('');
        $('#rif_cuenta').val('');
        $('#telefono_cuenta').val('');
        $('#correo_cuenta').val('');
        $('#snombre_banco').text('');
        $('#snumero_cuenta').text('');
        $('#srif_cuenta').text('');
        $('#stelefono_cuenta').text('');
        $('#scorreo_cuenta').text('');
        $("#tipo_moneda").val("");
        $("#tipo_moneda").removeClass("is-valid is-invalid");
        $('.metodos-bs').removeClass('d-none');
        $('.metodos-usd').addClass('d-none');
        $('#pagoMovil, #transferencia, #zelle').prop('checked', false);
    }

    $('#registrarCuenta').on('reset', function() {
        setTimeout(function() {
            $("#tipo_moneda").val("");
            $("#tipo_moneda").removeClass("is-valid is-invalid");
        }, 0);
    });

    // Abrir modal de registro (botón Incluir Cuenta dentro del DataTable)
    $(document).on('click', '#btnIncluirCuenta', function() {
        $('#registrarCuenta')[0].reset();
        $('#snombre_banco').text('');
        $('#snumero_cuenta').text('');
        $('#srif_cuenta').text('');
        $('#stelefono_cuenta').text('');
        $('#scorreo_cuenta').text('');
        $("#tipo_moneda").removeClass("is-valid is-invalid");
        $('.metodos-bs').removeClass('d-none');
        $('.metodos-usd').addClass('d-none');
        $('#pagoMovil, #transferencia, #zelle').prop('checked', false);
        $('#registrarCuentaModal').modal('show');
    });

    $('#registrarCuenta').on('submit', function(e) {
        e.preventDefault();

        if(validarEnvioCuenta()){
            var formData = new FormData(this);
            formData.append('accion', 'registrar');
        
            enviarAjax(formData, function(respuesta){
                if(respuesta.status === "success" || respuesta.resultado === "success"){
                    Swal.fire({
                        icon: 'success',
                        title: 'Éxito',
                        text: respuesta.message || respuesta.msg || 'Cuenta registrada correctamente'
                    });
                    if(respuesta.status === "success" && respuesta.cuenta){
                        agregarFilaCuenta(respuesta.cuenta);
                        resetCuenta();
                    }
                } else {
                    Swal.fire({
                        icon: 'error',
                        title: 'Error',
                        text: respuesta.message || respuesta.msg || 'No se pudo incluir la cuenta bancaria'
                    });
                }
            });
        }
    });

    $(document).on('click', '#registrarCuentaModal .close', function() {
        $('#registrarCuentaModal').modal('hide');
    });

    function enviarAjax(datos, callback) {
        let esFormData = (typeof datos === "object" && typeof datos.append === "function");
        $.ajax({
            url: '',
            type: 'POST',
            data: datos,
            processData: !esFormData ? true : false,
            contentType: !esFormData ? 'application/x-www-form-urlencoded; charset=UTF-8' : false,
            dataType: 'json',
            success: function (respuesta) {
                if(callback) callback(respuesta);
            },
            error: function () {
                Swal.fire('Error', 'Error en la solicitud AJAX', 'error');
            }
        });
    }

    $("#modificar_nombre_banco").on("keypress", function(e){
        validarKeyPress(/^[a-zA-ZÁÉÍÓÚñÑáéíóúüÜ\s\b]*$/, e);
        let nombre = document.getElementById("modificar_nombre_banco");
        nombre.value = Espacios(nombre.value);
    });
    $("#modificar_nombre_banco").on("keyup", function(){
        validarKeyUp(
            /^[a-zA-ZÁÉÍÓÚñÑáéíóúüÜ\s\b]{3,20}$/,
            $(this),
            $("#smnombre_banco"),
            "*Solo letras, de 3 a 20 caracteres*"
        );
    });

    $("#modificar_numero_cuenta").on("keypress", function(e){
        validarKeyPress(/^[0-9-]*$/, e);
    });
    $("#modificar_numero_cuenta").on("keyup", function(){
        validarKeyUp(
            /^\d{4}-\d{4}-\d{2}-\d{10}$/,
            $(this),
            $("#smnumero_cuenta"),
            "*Formato válido: 0100-0000-00-0000000000*"
        );
    });
    $("#modificar_numero_cuenta").on("input", function() {
        let valor_nc = $(this).val().replace(/\D/g, '');
        if(valor_nc.length > 4 && valor_nc.length <= 8)
            valor_nc = valor_nc.slice(0,4) + '-' + valor_nc.slice(4);
        else if(valor_nc.length > 8 && valor_nc.length <= 10)
            valor_nc = valor_nc.slice(0,4) + '-' + valor_nc.slice(4,8) + '-' + valor_nc.slice(8,10);
        else if(valor_nc.length > 10)
            valor_nc = valor_nc.slice(0,4) + '-' + valor_nc.slice(4,8) + '-' + valor_nc.slice(8,10) + '-' + valor_nc.slice(10,20);
        $(this).val(valor_nc);
    });

    $("#modificar_rif_cuenta").on("keypress", function(e){
        validarKeyPress(/^[vejpg0-9-\b]*$/i, e);
    });
    $("#modificar_rif_cuenta").on("keyup", function(){
        validarKeyUp(
            /^[vejpg0-9-\b]*$/i,
            $(this),
            $("#smrif_cuenta"),
            "*Formato válido: (VEJPG)-12345678-9*"
        );
    });
    $("#modificar_rif_cuenta").on("input", function() {
        let valor = $(this).val().toUpperCase().replace(/[^A-Z0-9]/g, '');

        let resultado = '';
        if (valor.length > 0) {
            let letra = valor.charAt(0);
            if ('VEJPG'.includes(letra)) {
                resultado = letra;
            } else {
                resultado = '';
            }

            let numeros = valor.substring(1).replace(/\D/g, '');

            if (numeros.length > 0) {
                resultado += '-' + numeros.substring(0, 8);
                if (numeros.length > 8) {
                    resultado += '-' + numeros.substring(8, 9);
                }
            }
        }
        $(this).val(resultado);
    });

    $("#modificar_telefono_cuenta").on("keypress", function(e){
        validarKeyPress(/^[0-9]*$/, e);
    });
    $("#modificar_telefono_cuenta").on("keyup", function(){
        validarKeyUp(
            /^\d{4}-\d{3}-\d{4}$/,
            $(this),
            $("#smtelefono_cuenta"),
            "*El teléfono debe tener exactamente 11 dígitos*"
        );
    });
    $("#modificar_telefono_cuenta").on("input", function() {
        let valor = $(this).val().replace(/\D/g, '');
        if(valor.length > 4 && valor.length <= 7)
            valor = valor.slice(0,4) + '-' + valor.slice(4);
        else if(valor.length > 7)
            valor = valor.slice(0,4) + '-' + valor.slice(4,7) + '-' + valor.slice(7,11);
        $(this).val(valor);
    });

    $("#modificar_correo_cuenta").on("keypress", function (e) {
        validarKeyPress(/^[A-Za-zÁÉÍÓÚáéíóúñÑ0-9._%+\-@\b]*$/, e);
    });

    $("#modificar_correo_cuenta").on("keyup", function () {
        validarKeyUp(
        /^[A-Za-z0-9._%+\-ÁÉÍÓÚáéíóúñÑ]+@(gmail\.com|outlook\.com|yahoo\.com|icloud\.com)$/,
        $(this),
        $("#smcorreo_cuenta"),
        "*Debe terminar en @gmail.com, @outlook.com, @yahoo.com o @icloud.com*"
        );
    });

    $("#tipo_moneda_modificar").on("change", function(){
        if ($(this).val()) {
            $(this).removeClass("is-invalid").addClass("is-valid");
        } else {
            $(this).removeClass("is-valid").addClass("is-invalid");
        }
    });

    function validarCuenta(datos) {
        let errores = [];

        // Nombre del banco
        const nombreVal = (datos.nombre_banco || '').trim();
        if (nombreVal === "") {
            errores.push("Verifique el nombre del banco: El campo está vacío.");
        } else if (nombreVal.length < 2) {
            errores.push("Verifique el nombre del banco: Debe tener mínimo 2 caracteres.");
        }

        // Número de cuenta
        const numVal = (datos.numero_cuenta || '').trim();
        if (numVal === "") {
            errores.push("Verifique el número de cuenta: El campo está vacío.");
        } else if (!/^\d{4}-\d{4}-\d{2}-\d{10}$/.test(numVal)) {
            errores.push("Verifique el número de cuenta: Formato inválido (use 0100-0000-00-0000000000).");
        }

        // RIF
        const rifVal = (datos.rif_cuenta || '').trim();
        if (rifVal === "") {
            errores.push("Verifique el RIF: El campo está vacío.");
        } else if (!/^[VEJPG]-\d{8}-\d$/.test(rifVal)) {
            errores.push("Verifique el RIF: Formato inválido (use (VEJPG)-12345678-9).");
        }

        // Teléfono
        const telVal = (datos.telefono_cuenta || '').trim();
        if (telVal === "") {
            errores.push("Verifique el teléfono: El campo está vacío.");
        } else if (!/^\d{4}-\d{3}-\d{4}$/.test(telVal)) {
            errores.push("Verifique el teléfono: Formato inválido (use 0400-000-0000).");
        }

        // Correo
        const correoVal = (datos.correo_cuenta || '').trim();
        if (correoVal === "") {
            errores.push("Verifique el correo: El campo está vacío.");
        } else if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(correoVal)) {
            errores.push("Verifique el correo: Formato inválido (debe terminar en @gmail.com, @outlook.com, @yahoo.com o @icloud.com).");
        }

        const tipoMonedaMod = $('#tipo_moneda_modificar');
        if (!tipoMonedaMod.val()) {
            tipoMonedaMod.removeClass('is-valid').addClass('is-invalid');
            mensajes('error','Verifique el tipo de moneda','Debe seleccionar un tipo de moneda.');
            return;
        } else {
            tipoMonedaMod.removeClass('is-invalid').addClass('is-valid');
        }

        if ($('input[name="metodos_pago[]"]:checked').length === 0) {
            Swal.fire({
                icon: 'error',
                title: 'Verifique los métodos de pago',
                text: 'Debe seleccionar al menos un método de pago.'
            });
            return;
        }

        return errores;
    }

    $(document).on('click', '#btnModificarCuenta', function () {
        $('#modificar_id_cuenta').val($(this).data('id'));
        $('#modificar_nombre_banco').val($(this).data('nombre'));
        $('#modificar_numero_cuenta').val($(this).data('numero'));
        $('#modificar_rif_cuenta').val($(this).data('rif'));
        $('#modificar_telefono_cuenta').val($(this).data('telefono'));
        $('#modificar_correo_cuenta').val($(this).data('correo'));

        $('#smnombre_banco').text('');
        $('#smnumero_cuenta').text('');
        $('#smrif_cuenta').text('');
        $('#smtelefono_cuenta').text('');
        $('#smcorreo_cuenta').text('');

        // Limpia selección de métodos
        $('#pagoMovil_modificar, #transferencia_modificar, #zelle_modificar').prop('checked', false);

        // Inicializa según moneda actual
        const moneda = $('#tipo_moneda_modificar').val();
        if (moneda === 'bs') {
            $('.metodos-bs_modificar').removeClass('d-none');
            $('.metodos-usd_modificar').addClass('d-none');
        } else if (moneda === 'usd') {
            $('.metodos-usd_modificar').removeClass('d-none');
            $('.metodos-bs_modificar').addClass('d-none');
            $('#zelle_modificar').prop('checked', true);
        } else {
            $('.metodos-bs_modificar, .metodos-usd_modificar').addClass('d-none');
        }

        $('#modificarCuentaModal').modal('show');
    });

    $('#modificarCuenta').on('submit', function(e) {
        e.preventDefault();

        const datos = {
            nombre_banco: $('#modificar_nombre_banco').val(),
            numero_cuenta: $('#modificar_numero_cuenta').val(),
            rif_cuenta: $('#modificar_rif_cuenta').val(),
            telefono_cuenta: $('#modificar_telefono_cuenta').val(),
            correo_cuenta: $('#modificar_correo_cuenta').val()
        };

        const errores = validarCuenta(datos);

        if (errores.length > 0) {
            Swal.fire({
                icon: 'error',
                title: 'Error de validación',
                html: errores.join('<br>')
            });
            return;
        }

        var formData = new FormData(this);
        formData.append('accion', 'modificar');

        $.ajax({
            url: '',
            type: 'POST',
            data: formData,
            processData: false,
            contentType: false,
            dataType: 'json',
            success: function(response) {
                if (response.status === 'success') {
                    $('#modificarCuentaModal').modal('hide');
                    Swal.fire({
                        icon: 'success',
                        title: 'Éxito',
                        text: 'La cuenta se ha modificado correctamente'
                    });
                    const tabla = $("#tablaConsultas").DataTable();
                    const id = $("#modificar_id_cuenta").val();
                    const fila = tabla.row(`tr[data-id="${id}"]`);
                    const cuenta = response.cuenta;
                    if (fila.length) {
                        fila.data(buildCuentaRow(cuenta, tabla.table().node())).draw(false);
                        const filaNode = fila.node();
                        const botonModificar = $(filaNode).find(".btn-modificar");
                        botonModificar.data('nombre', cuenta.nombre_banco);
                        botonModificar.data('numero', cuenta.numero_cuenta);
                        botonModificar.data('rif', cuenta.rif_cuenta);
                        botonModificar.data('telefono', cuenta.telefono_cuenta);
                        botonModificar.data('correo', cuenta.correo_cuenta);
                        botonModificar.data('metodos', cuenta.metodos);
                    }
                } else {
                    Swal.fire({
                        icon: 'error',
                        title: 'Error',
                        text: response.message || 'No se pudo modificar la cuenta'
                    });
                }
            },
            error: function(jqXHR, textStatus, errorThrown) {
                console.error('Error al modificar la Cuenta:', textStatus, errorThrown);
                Swal.fire({
                    icon: 'error',
                    title: 'Error',
                    text: 'Error al modificar la cuenta'
                });
            }
        });
    });

    $(document).on('click', '#modificarCuentaModal .close', function() {
        $('#modificarCuentaModal').modal('hide');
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
            confirmButtonText: 'Sí, eliminarla!'
        }).then((result) => {
            if (result.isConfirmed) {
                var id_cuenta = $(this).data('id');
                var datos = new FormData();
                datos.append('accion', 'eliminar');
                datos.append('id_cuenta', id_cuenta);
                $.ajax({
                    url: '',
                    type: 'POST',
                    data: datos,
                    processData: false,
                    contentType: false,
                    dataType: 'json',
                    success: function (respuesta) {
                        if (respuesta.status === 'success') {
                            Swal.fire(
                                'Eliminada!',
                                'La cuenta ha sido eliminada.',
                                'success'
                            );
                            eliminarFilaCuenta(id_cuenta);
                        } else {
                            muestraMensaje(respuesta.message);
                        }
                    },
                    error: function () {
                        muestraMensaje('Error en la solicitud AJAX');
                    }
                });
            }
        });
    });

    function eliminarFilaCuenta(id_cuenta) {
        const tabla = $('#tablaConsultas').DataTable();
        const fila = $(`#tablaConsultas tbody tr[data-id="${id_cuenta}"]`);
        tabla.row(fila).remove().draw();
    }

    $(document).on('click', '.campo-estatus', function() {
        const id_cuenta = $(this).data('id');
        cambiarEstado(id_cuenta);
    });

    function cambiarEstado(id_cuenta) {
        const span = $(`span.campo-estatus[data-id="${id_cuenta}"]`);
        const estadoActual = span.text().trim().toLowerCase();
        const nuevoEstado = estadoActual === 'habilitado' ? 'inhabilitado' : 'habilitado';

        span.addClass('cambiando');

        $.ajax({
            url: '',
            type: 'POST',
            dataType: 'json',
            data: {
                accion: 'cambiar_estado',
                id_cuenta: id_cuenta,
                estado: nuevoEstado
            },
            success: function(data) {
                span.removeClass('cambiando');
                if (data.status === 'success') {
                    // Actualizar el texto y las clases del span visible
                    span.text(nuevoEstado);
                    span.removeClass('habilitado inhabilitado').addClass(nuevoEstado);

                    // Sincronizar también los datos internos del DataTable para esta fila
                    const table = $('#tablaConsultas').DataTable();
                    const row = table.row(span.closest('tr'));
                    const rowData = row.data();
                    if (Array.isArray(rowData) && rowData.length > 5) {
                        // La columna de estatus es la 6ª (índice 5) en agregarFilaCuenta
                        rowData[5] = span.prop('outerHTML');
                        row.data(rowData).draw(false);
                    } else {
                        // Como respaldo, invalidar la fila para que tome el contenido actual del DOM
                        table.row(span.closest('tr')).invalidate().draw(false);
                    }

                    Swal.fire({
                        icon: 'success',
                        title: '\u00a1Estatus actualizado!',
                        showConfirmButton: false,
                        timer: 2000
                    });
                } else {
                    span.text(estadoActual);
                    span.removeClass('habilitado inhabilitado').addClass(estadoActual);
                    Swal.fire('Error', data.message || 'Error al cambiar el estatus', 'error');
                }
            },
            error: function() {
                span.removeClass('cambiando');
                span.text(estadoActual);
                span.removeClass('habilitado inhabilitado').addClass(estadoActual);
                Swal.fire('Error', 'Error en la conexi\u00f3n', 'error');
            }
        });
    }

    function validarKeyPress(er, e) {
        key = e.keyCode;
        tecla = String.fromCharCode(key);
        a = er.test(tecla);

        if (!a) {
            e.preventDefault();
        }
    }

    function validarKeyUp(er, etiqueta, etiquetamensaje, mensaje) {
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

    // Event listeners para el formulario de registro
    $('input[name="metodos_pago[]"]').on('change', function() {
        actualizarCampos();
    });

    $('#tipo_moneda').on('change', function () {
        const moneda = $(this).val();

        // Estado visual similar a select de rol en usuario
        if (moneda) {
            $(this).removeClass('is-invalid').addClass('is-valid');
        } else {
            $(this).removeClass('is-valid').addClass('is-invalid');
        }

        if (moneda === 'bs') {
            $('.metodos-bs').removeClass('d-none');
            $('.metodos-usd').addClass('d-none');
            $('#zelle').prop('checked', false);
            $('#pagoMovil, #transferencia').prop('checked', false);
        } else if (moneda === 'usd') {
            $('.metodos-usd').removeClass('d-none');
            $('.metodos-bs').addClass('d-none');
            $('#pagoMovil, #transferencia').prop('checked', false);
            $('#zelle').prop('checked', true); // Selecciona Zelle automáticamente
        } else {
            $('.metodos-bs, .metodos-usd').addClass('d-none');
            $('#pagoMovil, #transferencia, #zelle').prop('checked', false);
        }
    });

    // Event listeners para el formulario de modificación
    $('#modificarCuentaModal').on('shown.bs.modal', function() {
        $('input[name="metodos_pago[]"]', this).on('change', function() {
            actualizarCamposModificar();
        });
    });

    $('#tipo_moneda_modificar').on('change', function () {
        const moneda = $(this).val();
        if (moneda === 'bs') {
            $('.metodos-bs_modificar').removeClass('d-none');
            $('.metodos-usd_modificar').addClass('d-none');
            $('#zelle_modificar').prop('checked', false);
            $('#pagoMovil_modificar, #transferencia_modificar').prop('checked', false);
        } else if (moneda === 'usd') {
            $('.metodos-usd_modificar').removeClass('d-none');
            $('.metodos-bs_modificar').addClass('d-none');
            $('#pagoMovil_modificar, #transferencia_modificar').prop('checked', false);
            $('#zelle_modificar').prop('checked', true); // Selecciona Zelle automáticamente
        } else {
            $('.metodos-bs_modificar, .metodos-usd_modificar').addClass('d-none');
            $('#pagoMovil_modificar, #transferencia_modificar, #zelle_modificar').prop('checked', false);
        }
    });

    // Inicializar estado de los campos
    actualizarCampos();
});

// Modal de detalles
$(document).on('click', '.btn-detallar', function () {
    const modal = document.getElementById('modalDetallesCuenta');
    document.getElementById('detalle-id').textContent = this.dataset.iddtl;
    document.getElementById('detalle-nombre').textContent = this.dataset.nombredtl;
    document.getElementById('detalle-numero').textContent = this.dataset.numerodtl;
    document.getElementById('detalle-rif').textContent = this.dataset.rifdtl;
    document.getElementById('detalle-telefono').textContent = this.dataset.telefonodtl;
    document.getElementById('detalle-correo').textContent = this.dataset.correodtl;
    document.getElementById('detalle-metodo').textContent = this.dataset.metodosdtl;
    document.getElementById('detalle-estatus').textContent = this.dataset.estatusdtl;
    modal.classList.add('mostrar');
});

$('#cerrarModalDetalles').on('click', function () {
    $('#modalDetallesCuenta').removeClass('mostrar');
});

$(window).on('click', function (e) {
    const modal = document.getElementById('modalDetallesCuenta');
    if (e.target === modal) {
        $(modal).removeClass('mostrar');
    }
});

(function() {
    // Esperar a que jQuery esté disponible
    function initModalAyuda() {
        if (typeof $ === 'undefined') {
            setTimeout(initModalAyuda, 100);
            return;
        }
        
        console.log('Inicializando modal de ayuda...');
        
        // Cargar CSS del modal de ayuda
        $('<link>')
            .appendTo('head')
            .attr({
                type: 'text/css',
                rel: 'stylesheet',
                href: 'assets/public/ayuda/css/modal.css'
            });
        
        // Variable global para el modal
        let modalAyudaInstance = null;
        
        // Función para cargar y mostrar el modal de ayuda
        function cargarYMostrarModalAyuda(contexto) {
            console.log('Cargando modal de ayuda...', contexto);
            
            if (modalAyudaInstance) {
                console.log('Modal ya existe, abriendo...');
                modalAyudaInstance.openModal();
                
                // Si hay contexto, ir a la sección específica
                if (contexto) {
                    setTimeout(() => {
                        if (contexto === 'registrar') {
                            modalAyudaInstance.goToSlide(1); // Ir a "Registrar"
                        } else if (contexto === 'modificar') {
                            modalAyudaInstance.goToSlide(3); // Ir a "Modificar"
                        }
                    }, 300);
                }
                return;
            }
            
            // Cargar el contenido del modal
            $.get('assets/public/ayuda/cuenta.php', function(html) {
                console.log('HTML del modal cargado');
                
                // Agregar el modal al body
                $('body').append(html);
                
                // Cargar JavaScript del modal y luego inicializar
                $.getScript('assets/public/ayuda/js/modal.js', function() {
                    console.log('JavaScript del modal cargado');
                    
                    // Inicializar el modal
                    if (typeof inicializarModalAyudaUsuario === 'function') {
                        modalAyudaInstance = inicializarModalAyudaUsuario();
                        
                        // Mostrar el modal
                        modalAyudaInstance.openModal();
                        console.log('Modal abierto correctamente');
                        
                        // Si hay contexto, ir a la sección específica
                        if (contexto) {
                            setTimeout(() => {
                                if (contexto === 'registrar') {
                                    modalAyudaInstance.goToSlide(1); // Ir a "Registrar"
                                } else if (contexto === 'modificar') {
                                    modalAyudaInstance.goToSlide(3); // Ir a "Modificar"
                                }
                            }, 300);
                        }
                    } else {
                        console.error('La función inicializarModalAyudaUsuario no está disponible');
                    }
                });
            }).fail(function() {
                console.error('Error al cargar el HTML del modal');
                Swal.fire({
                    icon: 'error',
                    title: 'Error',
                    text: 'No se pudo cargar el contenido de ayuda'
                });
            });
        }
        
        // Modificar el botón de ayuda existente
        $('.btn-ayuda').off('click.ayuda').on('click.ayuda', function(e) {
            e.preventDefault();
            console.log('Clic en botón de ayuda detectado');
            cargarYMostrarModalAyuda(); // Sin contexto específico
        });
        
        // Botón de ayuda dentro del modal de registrar
        $(document).on('click.ayuda', '.btn-ayuda-modal', function(e) {
            e.preventDefault();
            const contexto = $(this).data('contexto');
            console.log('Clic en botón de ayuda del modal detectado, contexto:', contexto);
            cargarYMostrarModalAyuda(contexto);
        });
        
        // También agregar soporte para botones con clase similar
        $(document).on('click.ayuda', '.btn-ayuda-cuenta, [data-ayuda="cuenta"]', function(e) {
            e.preventDefault();
            cargarYMostrarModalAyuda(); // Sin contexto específico
        });
        
        // Event listeners para debugging
        $(document).on('modal:opened', function(e) {
            console.log('Modal de ayuda abierto', e.detail);
        });
        
        $(document).on('modal:closed', function(e) {
            console.log('Modal de ayuda cerrado', e.detail);
        });
        
        $(document).on('slide:changed', function(e) {
            console.log('Slide cambiado a:', e.detail.slide);
        });
    }
    
    // Inicializar cuando el DOM esté listo
    if (document.readyState === 'loading') {
        document.addEventListener('DOMContentLoaded', initModalAyuda);
    } else {
        initModalAyuda();
    }
})();
}

(function () {
    'use strict';

    const form = document.getElementById('cuentaForm');
    const table = document.getElementById('tablaCuentas');
    if (!form || !table) return;

    const selectProtection = protegerSelects(
        Array.from(document.querySelectorAll('#contenedor-cuentas select, #cuentaForm select'))
    );
    const endpoint = window.location.href.split('#')[0];
    const modalIds = ['cuentaModal', 'cuentaDetailsModal', 'deleteCuentaModal', 'cuentaStatusModal'];
    const textFields = {
        nombre_banco: {
            span: 'snombre_banco',
            keypress: /^[A-Za-zÁÉÍÓÚáéíóúñÑüÜ0-9\s\-.'&]$/,
            pattern: /^[A-Za-zÁÉÍÓÚáéíóúñÑüÜ0-9\s\-.'&]{3,20}$/,
            message: 'Ingrese de 3 a 20 caracteres válidos para el nombre del banco.',
            format: function (value) {
                return value.replace(/[^A-Za-zÁÉÍÓÚáéíóúñÑüÜ0-9\s\-.'&]/g, '').replace(/\s{2,}/g, ' ');
            }
        },
        numero_cuenta: {
            span: 'snumero_cuenta',
            keypress: /^[0-9-]$/,
            pattern: /^\d{4}-\d{4}-\d{2}-\d{10}$/,
            message: 'Use el formato 0100-0000-00-0000000000.',
            format: function (value) {
                const digits = value.replace(/\D/g, '').slice(0, 20);
                return [digits.slice(0, 4), digits.slice(4, 8), digits.slice(8, 10), digits.slice(10)]
                    .filter(Boolean).join('-');
            }
        },
        rif_cuenta: {
            span: 'srif_cuenta',
            keypress: /^[VEJGCPvejgcp0-9-]$/,
            pattern: /^[VEJGCP]-\d{8}(?:-\d)?$/i,
            message: 'Use el formato V-12345678-9 (8 o 9 dígitos después de la letra).',
            format: function (value) {
                const chars = value.toUpperCase().replace(/[^A-Z0-9]/g, '');
                const prefix = 'VEJGCP'.includes(chars.charAt(0)) ? chars.charAt(0) : '';
                const digits = chars.slice(prefix ? 1 : 0).replace(/\D/g, '').slice(0, 9);
                return prefix + (digits ? '-' + digits.slice(0, 8) : '')
                    + (digits.length > 8 ? '-' + digits.slice(8) : '');
            }
        },
        telefono_cuenta: {
            span: 'stelefono_cuenta',
            keypress: /^[0-9-]$/,
            pattern: /^\d{4}-\d{3}-\d{4}$/,
            message: 'Use el formato telefónico 0400-000-0000.',
            format: function (value) {
                const digits = value.replace(/\D/g, '').slice(0, 11);
                return [digits.slice(0, 4), digits.slice(4, 7), digits.slice(7)]
                    .filter(Boolean).join('-');
            }
        },
        correo_cuenta: {
            span: 'scorreo_cuenta',
            keypress: /^[A-Za-z0-9._%+\-@]$/,
            pattern: /^[A-Za-z0-9._%+\-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}$/,
            message: 'Ingrese un correo electrónico válido.',
            format: function (value) {
                return value.replace(/[^A-Za-z0-9._%+\-@]/g, '');
            }
        }
    };

    let activeCuentaId = null;
    let activeStatusControl = null;
    let activeNextStatus = null;
    let helpModalInstance = null;
    let helpLoadPromise = null;

    function byId(id) {
        return document.getElementById(id);
    }

    function escapeHtml(value) {
        const element = document.createElement('span');
        element.textContent = value == null ? '' : String(value);
        return element.innerHTML;
    }

    function getDataTable() {
        const $ = window.jQuery;
        if (!$ || !$.fn || !$.fn.DataTable || !$.fn.DataTable.isDataTable(table)) return null;
        return $(table).DataTable();
    }

    function showModal(id) {
        const modal = byId(id);
        if (!modal) return;
        modal.style.display = 'block';
        modal.setAttribute('aria-hidden', 'false');
        document.body.classList.add('modal-open');
    }

    function closeModal(id) {
        const modal = byId(id);
        if (!modal) return;
        modal.style.display = 'none';
        modal.setAttribute('aria-hidden', 'true');
        if (!modalIds.some(function (modalId) {
            const openModal = byId(modalId);
            return openModal && openModal.style.display === 'block';
        })) {
            document.body.classList.remove('modal-open');
        }
        if (id === 'deleteCuentaModal') activeCuentaId = null;
        if (id === 'cuentaStatusModal') {
            activeCuentaId = null;
            activeStatusControl = null;
            activeNextStatus = null;
        }
    }

    function setFieldError(field, message) {
        const config = textFields[field.name];
        const span = config ? byId(config.span) : null;
        const invalid = Boolean(message);
        field.classList.toggle('is-invalid', invalid);
        field.classList.toggle('is-valid', !invalid);
        field.setAttribute('aria-invalid', String(invalid));
        if (span) span.textContent = message || '';
        return !invalid;
    }

    function validateTextField(field) {
        const config = textFields[field.name];
        if (!config) return true;
        const value = field.value.trim();
        return setFieldError(field, config.pattern.test(value) ? '' : config.message);
    }

    function validateCurrency() {
        const currency = byId('tipo_moneda');
        const span = byId('stipo_moneda');
        const valid = selectProtection.isValid(currency) && Boolean(currency.value);
        currency.classList.toggle('is-invalid', !valid);
        currency.classList.toggle('is-valid', valid);
        currency.setAttribute('aria-invalid', String(!valid));
        if (span) span.textContent = valid ? '' : 'Seleccione el tipo de moneda.';
        return valid;
    }

    function validateMethods() {
        const currency = byId('tipo_moneda').value;
        const methodGroup = currency === 'usd' ? byId('metodosUsd') : byId('metodosBs');
        const checked = methodGroup ? methodGroup.querySelectorAll('input[name="metodos_pago[]"]:checked').length : 0;
        const span = byId('smetodos_pago');
        const valid = Boolean(currency && checked);
        if (span) span.textContent = valid ? '' : 'Seleccione al menos un método de pago.';
        return valid;
    }

    function validateForm() {
        let valid = true;
        let firstInvalid = null;
        Object.keys(textFields).forEach(function (name) {
            const field = form.elements.namedItem(name);
            if (field && !validateTextField(field)) {
                valid = false;
                firstInvalid = firstInvalid || field;
            }
        });
        const currencyValid = validateCurrency();
        const methodsValid = validateMethods();
        if (!currencyValid || !methodsValid) {
            valid = false;
            firstInvalid = firstInvalid || byId('tipo_moneda');
        }
        return { valid: valid, firstInvalid: firstInvalid };
    }

    function applyCurrency() {
        const currency = byId('tipo_moneda').value;
        byId('metodosBs').style.display = currency === 'bs' ? 'flex' : 'none';
        byId('metodosUsd').style.display = currency === 'usd' ? 'flex' : 'none';
        if (currency === 'bs') {
            byId('metodosUsd').querySelectorAll('input').forEach(function (input) { input.checked = false; });
        } else if (currency === 'usd') {
            byId('metodosBs').querySelectorAll('input').forEach(function (input) { input.checked = false; });
            const zelle = byId('metodosUsd').querySelector('input[name="metodos_pago[]"]');
            if (zelle) zelle.checked = true;
        } else {
            form.querySelectorAll('input[name="metodos_pago[]"]').forEach(function (input) { input.checked = false; });
        }
    }

    function clearValidation() {
        form.querySelectorAll('.span-value').forEach(function (span) { span.textContent = ''; });
        form.querySelectorAll('.is-valid, .is-invalid').forEach(function (field) {
            field.classList.remove('is-valid', 'is-invalid');
            field.removeAttribute('aria-invalid');
        });
    }

    function resetForm() {
        form.reset();
        selectProtection.isValid(byId('tipo_moneda'));
        byId('cuentaAccion').value = 'registrar';
        byId('cuentaId').value = '';
        byId('modalTitle').textContent = 'Incluir Cuentas Bancarias';
        byId('modalSubtitle').textContent = 'Complete los datos para incluir una nueva cuenta bancaria';
        const helpButton = byId('btn-ayuda-modal-cuenta');
        helpButton.dataset.contexto = 'registrar';
        helpButton.title = 'Ayuda para Incluir Cuentas Bancarias';
        byId('btn-save-cuenta').innerHTML = '<i class="fas fa-check"></i> Incluir';
        clearValidation();
        applyCurrency();
    }

    function setServerErrors(errors) {
        if (!errors || typeof errors !== 'object') return;
        Object.keys(errors).forEach(function (name) {
            const field = form.elements.namedItem(name);
            if (field && textFields[name]) setFieldError(field, errors[name]);
            else if (name === 'tipo_moneda') {
                const span = byId('stipo_moneda');
                if (span) span.textContent = errors[name];
            } else if (name === 'metodos_pago') {
                const span = byId('smetodos_pago');
                if (span) span.textContent = errors[name];
            }
        });
    }

    async function postCuenta(formData) {
        const response = await fetch(endpoint, {
            method: 'POST',
            headers: { 'X-Requested-With': 'XMLHttpRequest' },
            credentials: 'same-origin',
            body: formData
        });
        let data;
        try {
            data = await response.json();
        } catch (error) {
            throw new Error('El servidor respondió con un formato inesperado.');
        }
        if (!response.ok) {
            throw new Error((data && data.message) || 'No se pudo completar la operación.');
        }
        return data;
    }

    function formatStatus(status) {
        return String(status || 'habilitado').trim().toLowerCase() === 'habilitado'
            ? 'Habilitado'
            : 'Inhabilitado';
    }

    function buildRowData(account) {
        return buildCuentaRow(account, table);
    }

    function findRow(id) {
        return Array.from(table.querySelectorAll('tbody tr[data-id]')).find(function (row) {
            return row.getAttribute('data-id') === String(id);
        }) || null;
    }

    function addRow(account) {
        const dataTable = getDataTable();
        if (dataTable) {
            const row = dataTable.row.add(buildRowData(account));
            row.draw(false);
            const node = row.node();
            if (node) node.setAttribute('data-id', account.id_cuenta);
        } else {
            const row = document.createElement('tr');
            row.dataset.id = account.id_cuenta;
            buildRowData(account).forEach(function (content) {
                const cell = document.createElement('td');
                cell.innerHTML = content;
                row.appendChild(cell);
            });
            table.tBodies[0].prepend(row);
        }
    }

    function updateRow(account) {
        const row = findRow(account.id_cuenta);
        if (!row) throw new Error('No se encontró la cuenta actualizada en la tabla.');
        const dataTable = getDataTable();
        if (dataTable) {
            dataTable.row(row).data(buildRowData(account)).draw(false);
            row.setAttribute('data-id', account.id_cuenta);
            return;
        }
        buildRowData(account).forEach(function (content, index) {
            row.cells[index].innerHTML = content;
        });
    }

    function removeRow(id) {
        const row = findRow(id);
        if (!row) return;
        const dataTable = getDataTable();
        if (dataTable) dataTable.row(row).remove().draw(false);
        else row.remove();
    }

    function getAccountId(button) {
        const row = button.closest('tr[data-id]');
        return button.dataset.id || (row && row.dataset.id) || null;
    }

    async function fetchAccount(id) {
        const data = new FormData();
        data.append('accion', 'obtener_cuenta');
        data.append('id_cuenta', id);
        const account = await postCuenta(data);
        if (!account || account.status === 'error') {
            throw new Error((account && account.message) || 'No se encontró la cuenta bancaria.');
        }
        return account;
    }

    function setDetails(account) {
        const fields = {
            detailNameBanco: account.nombre_banco,
            detailNumeroCuenta: account.numero_cuenta,
            detailRIF: account.rif_cuenta,
            detailTelefono: account.telefono_cuenta,
            detailCorreo: account.correo_cuenta,
            detailMetodosPago: account.metodos || account.metodos_pago,
            detailStatus: account.estado
        };
        Object.keys(fields).forEach(function (id) {
            const element = byId(id);
            if (element) element.textContent = fields[id] || '-';
        });
    }

    async function viewDetails(id) {
        try {
            const account = await fetchAccount(id);
            setDetails(account);
            showModal('cuentaDetailsModal');
        } catch (error) {
            await Swal.fire({ icon: 'error', title: 'No se pudo consultar la cuenta', text: error.message });
        }
    }

    async function editAccount(id) {
        try {
            const account = await fetchAccount(id);
            resetForm();
            byId('cuentaAccion').value = 'modificar';
            byId('cuentaId').value = account.id_cuenta;
            byId('modalTitle').textContent = 'Modificar Cuenta Bancaria';
            byId('modalSubtitle').textContent = 'Actualice los datos de la cuenta bancaria seleccionada';
            byId('btn-save-cuenta').innerHTML = '<i class="fas fa-check"></i> Modificar';
            const helpButton = byId('btn-ayuda-modal-cuenta');
            helpButton.dataset.contexto = 'modificar';
            helpButton.title = 'Ayuda para Modificar Cuentas Bancarias';
            byId('nombre_banco').value = account.nombre_banco || '';
            byId('numero_cuenta').value = account.numero_cuenta || '';
            byId('rif_cuenta').value = account.rif_cuenta || '';
            byId('telefono_cuenta').value = account.telefono_cuenta || '';
            byId('correo_cuenta').value = account.correo_cuenta || '';
            const methods = (account.metodos || account.metodos_pago || '').split(',').map(function (method) {
                return method.trim();
            });
            byId('tipo_moneda').value = methods.includes('Zelle') ? 'usd' : 'bs';
            selectProtection.isValid(byId('tipo_moneda'));
            applyCurrency();
            form.querySelectorAll('input[name="metodos_pago[]"]').forEach(function (input) {
                input.checked = methods.includes(input.value);
            });
            Object.keys(textFields).forEach(function (name) {
                const field = form.elements.namedItem(name);
                if (field) validateTextField(field);
            });
            validateCurrency();
            validateMethods();
            showModal('cuentaModal');
        } catch (error) {
            await Swal.fire({ icon: 'error', title: 'No se pudo abrir la cuenta', text: error.message });
        }
    }

    async function saveAccount() {
        const validation = validateForm();
        if (!validation.valid) {
            if (validation.firstInvalid) validation.firstInvalid.focus();
            await Swal.fire({
                icon: 'error',
                title: 'Verifique los datos',
                text: 'Corrija los campos señalados antes de continuar.'
            });
            return;
        }
        const button = byId('btn-save-cuenta');
        button.disabled = true;
        const action = byId('cuentaAccion').value;
        try {
            const data = new FormData(form);
            data.set('accion', action);
            const result = await postCuenta(data);
            if (!result || result.status !== 'success' || !result.cuenta) {
                setServerErrors(result && result.errors);
                throw new Error((result && result.message) || 'No se pudo guardar la cuenta bancaria.');
            }
            if (action === 'modificar') updateRow(result.cuenta);
            else addRow(result.cuenta);
            closeModal('cuentaModal');
            resetForm();
            await Swal.fire({
                icon: 'success',
                title: action === 'modificar' ? 'Cuenta modificada' : 'Cuenta registrada',
                text: result.message || 'La operación se completó correctamente.',
                timer: 1600,
                showConfirmButton: false
            });
        } catch (error) {
            await Swal.fire({ icon: 'error', title: 'Error', text: error.message });
        } finally {
            button.disabled = false;
        }
    }

    function openDelete(button) {
        const id = getAccountId(button);
        const row = button.closest('tr');
        if (!id || !row) return;
        activeCuentaId = id;
        byId('deleteBancoName').textContent = row.cells[0].textContent.trim();
        byId('deleteCuentaNumero').textContent = row.cells[1].textContent.trim();
        showModal('deleteCuentaModal');
    }

    function openStatus(statusControl) {
        const row = statusControl.closest('tr[data-id]');
        const id = statusControl.dataset.id || (row && row.dataset.id);
        if (!id || !row) return;
        activeCuentaId = id;
        activeStatusControl = statusControl;
        activeNextStatus = statusControl.textContent.trim().toLowerCase() === 'habilitado'
            ? 'inhabilitado' : 'habilitado';
        byId('statusBancoName').textContent = row.cells[0].textContent.trim();
        byId('statusCuentaNumero').textContent = row.cells[1].textContent.trim();
        const nextStatus = byId('statusNuevoEstatus');
        if (nextStatus) nextStatus.textContent = activeNextStatus;
        showModal('cuentaStatusModal');
    }

    function renderDeleteError(data) {
        let html = '<p>' + escapeHtml(data.message || 'No se pudo eliminar la cuenta.') + '</p>';
        if (Array.isArray(data.pagos) && data.pagos.length) {
            html += '<p><strong>Pagos vinculados:</strong></p><ul>';
            data.pagos.forEach(function (payment) {
                const client = [payment.nombre, payment.apellido].filter(Boolean).join(' ');
                html += '<li>' + escapeHtml(client || 'Cliente no disponible') + ' — Factura ' +
                    escapeHtml(payment.numero_factura || '-') + '</li>';
            });
            html += '</ul>';
        } else if (data.total_pagos) {
            html += '<p>Pagos vinculados: ' + escapeHtml(data.total_pagos) + '</p>';
        }
        return html;
    }

    async function confirmDelete() {
        if (!activeCuentaId) return;
        const button = byId('confirmDeleteCuenta');
        button.disabled = true;
        const data = new FormData();
        data.append('accion', 'eliminar');
        data.append('id_cuenta', activeCuentaId);
        try {
            const result = await postCuenta(data);
            if (!result || result.status !== 'success') {
                await Swal.fire({
                    icon: 'error',
                    title: 'No se puede eliminar',
                    html: renderDeleteError(result || {})
                });
                return;
            }
            removeRow(activeCuentaId);
            closeModal('deleteCuentaModal');
            await Swal.fire({
                icon: 'success',
                title: 'Cuenta eliminada',
                text: 'La cuenta bancaria fue eliminada correctamente.',
                timer: 1600,
                showConfirmButton: false
            });
        } catch (error) {
            await Swal.fire({ icon: 'error', title: 'Error al eliminar', text: error.message });
        } finally {
            button.disabled = false;
        }
    }

    async function confirmStatus() {
        const cuentaId = activeCuentaId;
        const nextStatus = activeNextStatus;
        const statusControl = activeStatusControl;
        if (!cuentaId || !nextStatus || !statusControl) return;
        const button = byId('confirmCuentaStatus');
        button.disabled = true;
        const data = new FormData();
        data.append('accion', 'cambiar_estado');
        data.append('id_cuenta', cuentaId);
        data.append('estado', nextStatus);
        try {
            const result = await postCuenta(data);
            if (!result || result.status !== 'success') {
                throw new Error((result && result.message) || 'No se pudo cambiar el estatus.');
            }
            statusControl.textContent = formatStatus(nextStatus);
            statusControl.classList.toggle('active', nextStatus === 'habilitado');
            statusControl.classList.toggle('inactive', nextStatus !== 'habilitado');
            const dataTable = getDataTable();
            if (dataTable) dataTable.row(statusControl.closest('tr')).invalidate('dom').draw(false);
            closeModal('cuentaStatusModal');
            await Swal.fire({
                icon: 'success',
                title: 'Estatus actualizado',
                text: 'La cuenta ahora está ' + (nextStatus === 'habilitado' ? 'habilitada' : 'inhabilitada') + '.',
                timer: 1600,
                showConfirmButton: false
            });
        } catch (error) {
            await Swal.fire({ icon: 'error', title: 'Error al cambiar el estatus', text: error.message });
        } finally {
            button.disabled = false;
        }
    }

    async function loadHelpResources() {
        if (helpLoadPromise) return helpLoadPromise;
        helpLoadPromise = (async function () {
            const cssPath = 'assets/public/ayuda/css/modal.css';
            if (!document.querySelector('link[href*="ayuda/css/modal.css"]')) {
                const link = document.createElement('link');
                link.rel = 'stylesheet';
                link.href = cssPath;
                document.head.appendChild(link);
                await new Promise(function (resolve, reject) {
                    link.onload = resolve;
                    link.onerror = reject;
                });
            }
            if (!byId('modalAyuda')) {
                const response = await fetch('assets/public/ayuda/cuenta.php', { credentials: 'same-origin' });
                if (!response.ok) throw new Error('No se pudo cargar el contenido de ayuda.');
                document.body.insertAdjacentHTML('beforeend', await response.text());
            }
            if (typeof window.inicializarModalAyudaUsuario !== 'function') {
                await new Promise(function (resolve, reject) {
                    const script = document.createElement('script');
                    script.src = 'assets/public/ayuda/js/modal.js';
                    script.onload = resolve;
                    script.onerror = function () { reject(new Error('No se pudo cargar el controlador de ayuda.')); };
                    document.head.appendChild(script);
                });
            }
            if (typeof window.inicializarModalAyudaUsuario !== 'function') {
                throw new Error('El controlador del modal de ayuda no está disponible.');
            }
            helpModalInstance = window.inicializarModalAyudaUsuario();
        })();
        return helpLoadPromise;
    }

    async function openHelp(context) {
        try {
            await loadHelpResources();
            helpModalInstance.openModal();
            if (context && helpModalInstance.mapeoContextos[context] !== undefined) {
                helpModalInstance.goToSlide(helpModalInstance.mapeoContextos[context]);
            }
        } catch (error) {
            helpLoadPromise = null;
            await Swal.fire({ icon: 'error', title: 'Error al cargar la ayuda', text: error.message });
        }
    }

    function validateCurrencyAndMethods() {
        validateCurrency();
        validateMethods();
    }

    form.querySelectorAll('input[name]').forEach(function (field) {
        const config = textFields[field.name];
        if (!config) return;
        field.addEventListener('keypress', function (event) {
            if (event.ctrlKey || event.metaKey || event.altKey || event.key.length !== 1) return;
            if (!config.keypress.test(event.key)) event.preventDefault();
        });
        field.addEventListener('input', function () {
            if (config.format) field.value = config.format(field.value);
            validateTextField(field);
        });
        field.addEventListener('keyup', function () { validateTextField(field); });
        field.addEventListener('blur', function () { validateTextField(field); });
    });

    byId('tipo_moneda').addEventListener('change', function () {
        applyCurrency();
        validateCurrencyAndMethods();
    });
    byId('tipo_moneda').addEventListener('keypress', validateCurrencyAndMethods);
    byId('tipo_moneda').addEventListener('keyup', validateCurrencyAndMethods);
    form.querySelectorAll('input[name="metodos_pago[]"]').forEach(function (checkbox) {
        checkbox.addEventListener('change', validateMethods);
        checkbox.addEventListener('keypress', validateMethods);
        checkbox.addEventListener('keyup', validateMethods);
    });

    byId('btn-add-cuenta').addEventListener('click', function () {
        resetForm();
        showModal('cuentaModal');
    });
    form.addEventListener('submit', function (event) {
        event.preventDefault();
        saveAccount();
    });
    byId('confirmDeleteCuenta').addEventListener('click', confirmDelete);
    byId('confirmCuentaStatus').addEventListener('click', confirmStatus);

    table.tBodies[0].addEventListener('click', function (event) {
        const button = event.target.closest('.btn-detallar, .btn-modificar, .btn-eliminar');
        const status = event.target.closest('.status');
        if (button) {
            const id = getAccountId(button);
            if (button.classList.contains('btn-detallar')) viewDetails(id);
            else if (button.classList.contains('btn-modificar')) editAccount(id);
            else if (button.classList.contains('btn-eliminar')) openDelete(button);
        } else if (status) {
            openStatus(status);
        }
    });

    document.addEventListener('click', function (event) {
        const closeButton = event.target.closest('[data-close-modal]');
        if (closeButton) closeModal(closeButton.dataset.closeModal);

        const helpButton = event.target.closest('.btn-ayuda, .btn-help');
        if (helpButton) {
            event.preventDefault();
            openHelp(helpButton.dataset.contexto || null);
        }
    });

    modalIds.forEach(function (id) {
        const modal = byId(id);
        if (!modal) return;
        modal.addEventListener('click', function (event) {
            if (event.target === modal) closeModal(id);
        });
    });
    document.addEventListener('keydown', function (event) {
        if (event.key === 'Escape') {
            const openId = modalIds.find(function (id) {
                const modal = byId(id);
                return modal && modal.style.display === 'block';
            });
            if (openId) closeModal(openId);
        }
    });

    const statusFilter = byId('filtro-estatus');
    if (statusFilter) statusFilter.addEventListener('change', function () {
        if (!selectProtection.isValid(statusFilter)) return;
        const value = statusFilter.value;
        const dataTable = getDataTable();
        if (dataTable) {
            dataTable.column(3).search(value ? '^\\s*' + value + '\\s*$' : '', true, false).draw();
        } else {
            table.querySelectorAll('tbody tr').forEach(function (row) {
                const status = row.querySelector('.status');
                row.style.display = !value ||
                    (status && status.textContent.trim().toLowerCase() === value) ? '' : 'none';
            });
        }
    });

    async function verifyPermissions() {
        const data = new FormData();
        data.append('accion', 'permisos_tiempo_real');
        try {
            const permissions = await postCuenta(data);
            const message = byId('mensaje-permiso');
            if (!permissions || !permissions.consultar) {
                byId('contenedor-cuentas').style.display = 'none';
                if (message) {
                    message.style.display = 'block';
                    message.textContent = 'No tiene permiso para consultar las cuentas bancarias.';
                }
                return;
            }
            byId('contenedor-cuentas').style.display = '';
            if (message) message.style.display = 'none';
            byId('btn-add-cuenta').style.display = permissions.incluir ? '' : 'none';
            table.querySelectorAll('.btn-modificar').forEach(function (button) {
                button.style.display = permissions.modificar ? '' : 'none';
            });
            table.querySelectorAll('.btn-eliminar').forEach(function (button) {
                button.style.display = permissions.eliminar ? '' : 'none';
            });
        } catch (error) {
            console.error('Error al verificar permisos de cuentas:', error);
            const message = byId('mensaje-permiso');
            if (message) {
                message.style.display = 'block';
                message.textContent = 'No fue posible verificar los permisos de las cuentas bancarias.';
            }
        }
    }

    resetForm();
    verifyPermissions();
    window.setInterval(verifyPermissions, 10000);
})();
