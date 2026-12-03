function crearProtectorSelectsProducto() {
    const estados = new WeakMap();

    function capturar(select, valorPreferido) {
        const opciones = Array.from(select.options).map(option => option.cloneNode(true));
        const valores = new Set(opciones.map(option => option.value));
        const valor = valores.has(valorPreferido) ? valorPreferido : select.value;
        return {
            opciones: opciones,
            valores: valores,
            ultimoValorValido: valores.has(valor) ? valor : (opciones[0] ? opciones[0].value : '')
        };
    }

    function normalizarOpcion(option) {
        const clon = option.cloneNode(true);
        clon.removeAttribute('disabled');
        clon.removeAttribute('hidden');
        return clon;
    }

    function proteger(selectores) {
        Array.from(selectores || []).forEach(select => {
            if (!(select instanceof HTMLSelectElement) || estados.has(select)) return;

            const estado = capturar(select, select.value);
            let restaurando = false;

            function opcionesIntactas() {
                const actuales = Array.from(select.options);
                return actuales.length === estado.opciones.length &&
                    actuales.every((option, index) => normalizarOpcion(option).isEqualNode(
                        normalizarOpcion(estado.opciones[index])
                    ));
            }

            function restaurarOpciones() {
                if (restaurando) return;
                restaurando = true;
                select.replaceChildren(...estado.opciones.map(option => option.cloneNode(true)));
                select.value = estado.ultimoValorValido;
                restaurando = false;
            }

            function validarSeleccion() {
                if (!opcionesIntactas()) {
                    restaurarOpciones();
                    return false;
                }
                if (!estado.valores.has(select.value)) {
                    select.value = estado.ultimoValorValido;
                    return false;
                }
                estado.ultimoValorValido = select.value;
                return true;
            }

            const observer = new MutationObserver(() => {
                if (opcionesIntactas()) return;
                restaurarOpciones();
                console.warn('Se restauraron las opciones alteradas del selector #' + select.id + '.');
            });
            observer.observe(select, {
                attributes: true,
                childList: true,
                characterData: true,
                subtree: true
            });
            select.addEventListener('change', event => {
                if (validarSeleccion()) return;
                event.stopImmediatePropagation();
                console.warn('Se rechazó un valor no permitido en el selector #' + select.id + '.');
            }, true);

            estados.set(select, {
                validar: validarSeleccion,
                actualizarOpciones: valorPreferido => {
                    const nuevoEstado = capturar(select, valorPreferido);
                    estado.opciones = nuevoEstado.opciones;
                    estado.valores = nuevoEstado.valores;
                    estado.ultimoValorValido = nuevoEstado.ultimoValorValido;
                }
            });
        });
    }

    return {
        proteger: proteger,
        isValid: select => {
            const estado = estados.get(select);
            return Boolean(estado && estado.validar());
        },
        refresh: (select, valorPreferido) => {
            const estado = estados.get(select);
            if (!estado) {
                proteger([select]);
                return;
            }
            estado.actualizarOpciones(valorPreferido);
        }
    };
}

const proteccionSelectsProducto = crearProtectorSelectsProducto();

// Helper functions for validation
function validarkeypress(er, e) {
    const key = e.key;
    const keyCode = e.keyCode || e.which;
    const tecla = String.fromCharCode(keyCode);
    const specials = [8, 37, 39, 46]; // Backspace, left arrow, right arrow, delete
    
    if (specials.includes(keyCode)) return true;
    
    const regex = new RegExp(er);
    if (!regex.test(tecla)) {
        e.preventDefault();
        return false;
    }
    return true;
}

function space(str) {
    return str.replace(/\s+/g, ' ').trim();
}

function soloTextoPermitido(e) {
    // Si es el campo de cláusula de garantía, permitir espacios sin restricciones
    if (e.target.id === 'Clausula_garantia') {
        return true; // No aplicar restricciones de caracteres
    }
    
    // Para otros campos: permite letras, números, espacio, @, . y -
    const regex = /^[a-zA-Z0-9@\.\-\s]+$/;
    let valor = e.target.value;
    // Si el valor no cumple, elimina el último caracter ingresado
    if (!regex.test(valor)) {
        e.target.value = valor.replace(/[^a-zA-Z0-9@\.\-\s]/g, '');
    }
}

// Agregar después de la función soloTextoPermitido

const regexNombreProducto = /^[a-zA-ZÁÉÍÓÚñÑáéíóúüÜ\s\b]{3,40}$/;
const regexDescripcionProducto = /^[a-zA-ZÁÉÍÓÚñÑáéíóúüÜ0-9,\-\s\b]{2,50}$/;
const regexSerialesProducto = /^[a-zA-Z0-9-]{1,20}$/;
const regexPrecioProducto = /^\d+(\.\d{1,2})?$/;
const regexCaracteristicasTexto = /^[a-zA-Z0-9@\.\-\sÁÉÍÓÚáéíóúñÑ]+$/;

const productoFormConfigs = {
    registrar: {
        tipo: 'registrar',
        formSelector: '#incluirProductoForm',
        campos: {
            nombre: { selector: '#nombre_producto', span: '#snombre_producto', label: 'nombre del producto' },
            descripcion: { selector: '#descripcion_producto', span: '#sdescripcion_producto', label: 'descripción del producto' },
            modelo: { selector: '#modelo', span: '#smodelo', label: 'modelo' },
            imagen: { selector: '#imagen', span: '#simagen', label: 'imagen del producto' },
            stockActual: { selector: '#Stock_Actual', span: '#sStock_Actual', label: 'stock actual' },
            stockMaximo: { selector: '#Stock_Maximo', span: '#sStock_Maximo', label: 'stock máximo' },
            stockMinimo: { selector: '#Stock_Minimo', span: '#sStock_Minimo', label: 'stock mínimo' },
            clausula: { selector: '#Clausula_garantia', span: '#sClausula_garantia', label: 'cláusula de garantía' },
            categoria: { selector: '#Categoria', span: '#sCategoria', label: 'categoría' },
            seriales: { selector: '#Seriales', span: '#sSeriales', label: 'seriales' },
            precio: { selector: '#Precio', span: '#sPrecio', label: 'precio' }
        },
        caracteristicasContenedor: '#caracteristicasCategoria',
        tablaCategoriaHidden: '#tabla_categoria'
    },
    modificar: {
        tipo: 'modificar',
        formSelector: '#modificarProductoForm',
        campos: {
            nombre: { selector: '#modificarNombreProducto', span: '#smodificarNombreProducto', label: 'nombre del producto' },
            descripcion: { selector: '#modificarDescripcionProducto', span: '#smodificarDescripcionProducto', label: 'descripción del producto' },
            modelo: { selector: '#modificarModelo', span: '#smodificarModelo', label: 'modelo' },
            imagen: { selector: '#modificarImagen', span: '#smodificarImagen', label: 'imagen del producto' },
            stockActual: { selector: '#modificarStockActual', span: '#smodificarStockActual', label: 'stock actual' },
            stockMaximo: { selector: '#modificarStockMaximo', span: '#smodificarStockMaximo', label: 'stock máximo' },
            stockMinimo: { selector: '#modificarStockMinimo', span: '#smodificarStockMinimo', label: 'stock mínimo' },
            clausula: { selector: '#modificarClausulaGarantia', span: '#smodificarClausulaGarantia', label: 'cláusula de garantía' },
            categoria: { selector: '#modificarCategoria', span: '#smodificarCategoria', label: 'categoría' },
            seriales: { selector: '#modificarSeriales', span: '#smodificarSeriales', label: 'seriales' },
            precio: { selector: '#modificarPrecio', span: '#smodificarPrecio', label: 'precio' }
        },
        caracteristicasContenedor: '#caracteristicasCategoriaModificar',
        tablaCategoriaHidden: '#modificar_tabla_categoria'
    }
};

function obtenerCampoConfig(campoConfig) {
    return {
        $campo: $(campoConfig.selector),
        $span: campoConfig.span ? $(campoConfig.span) : $()
    };
}

function marcarCampoValido($campo, $span) {
    $campo.removeClass('is-invalid').addClass('is-valid');
    if ($span.length) $span.text('');
}

function marcarCampoInvalido($campo, $span, mensaje) {
    $campo.removeClass('is-valid').addClass('is-invalid');
    if ($span.length) $span.text(mensaje);
}

function validarNombreProductoCampo(campoConfig) {
    const { $campo, $span } = obtenerCampoConfig(campoConfig);
    const valor = $campo.val().trim();
    let error = null;

    if (valor === '') {
        marcarCampoInvalido($campo, $span, '*El nombre del producto es obligatorio*');
        error = 'El nombre del producto es obligatorio';
    } else if (!regexNombreProducto.test(valor)) {
        marcarCampoInvalido($campo, $span, '*Solo letras, de 3 a 20 caracteres*');
        error = 'El nombre del producto solo puede contener letras y espacios (3-20 caracteres)';
    } else {
        marcarCampoValido($campo, $span);
    }

    return error;
}

function validarDescripcionProductoCampo(campoConfig) {
    const { $campo, $span } = obtenerCampoConfig(campoConfig);
    const valor = $campo.val().trim();
    let error = null;

    if (valor === '') {
        marcarCampoInvalido($campo, $span, '*La descripción es obligatoria*');
        error = 'La descripción del producto es obligatoria';
    } else if (!regexDescripcionProducto.test(valor)) {
        marcarCampoInvalido($campo, $span, '*Máximo 50 caracteres*');
        error = 'La descripción debe tener entre 2 y 50 caracteres';
    } else {
        marcarCampoValido($campo, $span);
    }

    return error;
}

function validarModeloCampo(campoConfig) {
    const { $campo, $span } = obtenerCampoConfig(campoConfig);
    const valor = $campo.val();
    let error = null;

    if (!valor) {
        marcarCampoInvalido($campo, $span, '*Debe seleccionar un modelo*');
        error = 'Debe seleccionar un modelo';
    } else {
        marcarCampoValido($campo, $span);
    }

    return error;
}

function validarImagenCampo(campoConfig, requerida = true) {
    const { $campo, $span } = obtenerCampoConfig(campoConfig);
    const tieneArchivo = ($campo[0] && $campo[0].files && $campo[0].files.length > 0) || ($campo.val() && $campo.val().trim() !== '');
    let error = null;

    if (!tieneArchivo && requerida) {
        marcarCampoInvalido($campo, $span, '*Debe seleccionar una imagen*');
        error = 'Debe seleccionar una imagen';
    } else if (!tieneArchivo && !requerida) {
        // Si no es requerida y no hay archivo, limpiar validación
        marcarCampoValido($campo, $span);
    } else if (tieneArchivo) {
        marcarCampoValido($campo, $span);
    }

    return error;
}

function validarNumeroNoNegativo(campoConfig, reglas = {}) {
    const { $campo, $span } = obtenerCampoConfig(campoConfig);
    const valor = $campo.val().trim();
    const numero = Number(valor);
    const minimo = Number.isFinite(reglas.minimo) ? reglas.minimo : 0;
    const requiereEntero = reglas.entero === true;

    if (valor === '' || !Number.isFinite(numero) || numero < minimo || (requiereEntero && !Number.isInteger(numero))) {
        const mensaje = requiereEntero
            ? `*Ingrese un número entero (${minimo} o mayor)*`
            : `*Ingrese un valor válido (${minimo} o mayor)*`;
        marcarCampoInvalido($campo, $span, mensaje);
        return `El ${campoConfig.label} debe ser ${requiereEntero ? 'un número entero' : 'un número válido'} (${minimo} o mayor)`;
    }

    marcarCampoValido($campo, $span);
    return { numero, error: null };
}

function validarStockCampo(campoConfig, extra = {}) {
    const resultado = validarNumeroNoNegativo(campoConfig, extra);

    if (typeof resultado === 'string') {
        return resultado;
    }

    if (extra.compare && typeof extra.compare === 'function') {
        const compareResult = extra.compare(resultado.numero);
        if (compareResult) {
            const { $campo, $span } = obtenerCampoConfig(campoConfig);
            marcarCampoInvalido($campo, $span, compareResult.spanMensaje || '*Valor inválido*');
            return compareResult.errorMensaje || `El ${campoConfig.label} es inválido`;
        }
    }

    return null;
}

function validarClausulaCampo(campoConfig) {
    const { $campo, $span } = obtenerCampoConfig(campoConfig);
    const valor = $campo.val();
    const longitud = valor.trim().length;
    let error = null;

    if (valor === '') {
        marcarCampoInvalido($campo, $span, '*La cláusula de garantía es obligatoria*');
        error = 'La cláusula de garantía es obligatoria';
    } else if (longitud < 10 || longitud > 200) {
        marcarCampoInvalido($campo, $span, '*La cláusula debe tener entre 10 y 200 caracteres*');
        error = 'La cláusula de garantía debe tener entre 10 y 200 caracteres';
    } else {
        marcarCampoValido($campo, $span);
    }

    return error;
}

function validarCategoriaCampo(campoConfig, hiddenSelector) {
    const { $campo, $span } = obtenerCampoConfig(campoConfig);
    const valor = $campo.val();
    let error = null;

    if (!valor) {
        marcarCampoInvalido($campo, $span, '*Debe seleccionar una categoría*');
        error = 'Debe seleccionar una categoría';
    } else {
        marcarCampoValido($campo, $span);
        if (hiddenSelector) {
            $(hiddenSelector).val(valor);
        }
    }

    return error;
}

function validarSerialesCampo(campoConfig) {
    const { $campo, $span } = obtenerCampoConfig(campoConfig);
    const valor = $campo.val().trim();
    let error = null;

    if (valor === '') {
        marcarCampoInvalido($campo, $span, '*El campo de seriales es obligatorio*');
        error = 'El campo de seriales es obligatorio';
    } else if (!regexSerialesProducto.test(valor)) {
        marcarCampoInvalido($campo, $span, '*Solo letras, números y guiones*');
        error = 'Los seriales solo pueden contener letras, números y guiones (máx. 20 caracteres)';
    } else {
        marcarCampoValido($campo, $span);
    }

    return error;
}

function validarPrecioCampo(campoConfig) {
    const { $campo, $span } = obtenerCampoConfig(campoConfig);
    const valor = $campo.val().trim().replace(',', '.');
    const numero = parseFloat(valor);
    let error = null;

    if (valor === '') {
        marcarCampoInvalido($campo, $span, '*El precio es obligatorio*');
        error = 'El precio es obligatorio';
    } else if (isNaN(numero) || !regexPrecioProducto.test(valor) || numero <= 0) {
        marcarCampoInvalido($campo, $span, '*Ingrese un precio válido (ej: 10.99)*');
        error = 'Ingrese un precio válido (ej: 10.99)';
    } else {
        marcarCampoValido($campo, $span);
    }

    return error;
}

function validarCaracteristicasProducto(config, errores = null) {
    const contenedor = $(config.caracteristicasContenedor);
    if (!contenedor.length) return;

    let numerosInvalidos = false;
    let textosInvalidos = false;

    contenedor.find('input[type="number"]').each(function() {
        const $input = $(this);
        const valor = $input.val().trim();
        const numero = parseFloat(valor);
        const $span = $('#s' + $input.attr('id'));

        const requiereEntero = $input.attr('step') !== 'any';
        if (valor === '' || isNaN(numero) || numero < 0 || (requiereEntero && !Number.isInteger(numero))) {
            $input.removeClass('is-valid').addClass('is-invalid');
            if ($span.length) {
                $span.text(requiereEntero
                    ? '*Ingrese un número entero válido (0 o mayor)*'
                    : '*Ingrese un valor válido (0 o mayor)*');
            }
            numerosInvalidos = true;
        } else {
            $input.removeClass('is-invalid').addClass('is-valid');
            if ($span.length) $span.text('');
        }
    });

    contenedor.find('input[type="text"]').each(function() {
        const $input = $(this);
        const valor = $input.val().trim();
        const $span = $('#s' + $input.attr('id'));

        if (valor === '') {
            $input.removeClass('is-valid').addClass('is-invalid');
            if ($span.length) $span.text('*Este campo es obligatorio*');
            textosInvalidos = true;
        } else if (!regexCaracteristicasTexto.test(valor)) {
            $input.removeClass('is-valid').addClass('is-invalid');
            if ($span.length) $span.text('*Solo letras, números, espacios, @, punto y guion*');
            textosInvalidos = true;
        } else {
            $input.removeClass('is-invalid').addClass('is-valid');
            if ($span.length) $span.text('');
        }
    });

    if (errores) {
        if (numerosInvalidos && !errores.includes('Hay campos de características con valores numéricos inválidos')) {
            errores.push('Hay campos de características con valores numéricos inválidos');
        }
        if (textosInvalidos && !errores.includes('Los campos de características de texto solo permiten letras, números, espacios, @, punto y guion')) {
            errores.push('Los campos de características de texto solo permiten letras, números, espacios, @, punto y guion');
        }
    }
}

function validarFormularioProducto(config) {
    if (!config) {
        return { valido: true, errores: [] };
    }

    const errores = [];
    const campos = config.campos;

    if (campos.nombre) {
        const error = validarNombreProductoCampo(campos.nombre);
        if (error) errores.push(error);
    }

    if (campos.descripcion) {
        const error = validarDescripcionProductoCampo(campos.descripcion);
        if (error) errores.push(error);
    }

    if (campos.modelo) {
        const error = validarModeloCampo(campos.modelo);
        if (error) errores.push(error);
    }

    if (campos.imagen) {
        const esRequerida = config.tipo === 'registrar'; // Solo requerida en registro
        const error = validarImagenCampo(campos.imagen, esRequerida);
        if (error) errores.push(error);
    }

    if (campos.stockActual) {
        const error = validarStockCampo(campos.stockActual, config.reglasStock || {});
        if (error) errores.push(error);
    }

    if (campos.stockMinimo) {
        const error = validarStockCampo(campos.stockMinimo, config.reglasStock || {});
        if (error) errores.push(error);
    }

    if (campos.stockMaximo) {
        const error = validarStockCampo(campos.stockMaximo, {
            ...(config.reglasStock || {}),
            compare: (valorActual) => {
                const minimo = parseInt($(campos.stockMinimo.selector).val(), 10);
                if (!isNaN(minimo) && valorActual <= minimo) {
                    return {
                        spanMensaje: '*Debe ser mayor al stock mínimo*',
                        errorMensaje: 'El stock máximo debe ser mayor al stock mínimo'
                    };
                }
                return null;
            }
        });
        if (error) errores.push(error);
    }

    if (campos.clausula) {
        const error = validarClausulaCampo(campos.clausula);
        if (error) errores.push(error);
    }

    if (campos.categoria) {
        const error = validarCategoriaCampo(campos.categoria, config.tablaCategoriaHidden);
        if (error) errores.push(error);
    }

    if (campos.seriales) {
        const error = validarSerialesCampo(campos.seriales);
        if (error) errores.push(error);
    }

    if (campos.precio) {
        const error = validarPrecioCampo(campos.precio);
        if (error) errores.push(error);
    }

    if (config.caracteristicasContenedor) {
        validarCaracteristicasProducto(config, errores);
    }

    return {
        valido: errores.length === 0,
        errores
    };
}

function configurarValidacionesTiempoRealProducto() {
    Object.values(productoFormConfigs).forEach((config) => {
        if (!config || !$(config.formSelector).length) return;
        const campos = config.campos;

        if (campos.nombre) {
            $(campos.nombre.selector).on('input blur', () => validarNombreProductoCampo(campos.nombre));
        }

        if (campos.descripcion) {
            $(campos.descripcion.selector).on('input blur', () => validarDescripcionProductoCampo(campos.descripcion));
        }

        if (campos.modelo) {
            $(campos.modelo.selector).on('change blur', () => validarModeloCampo(campos.modelo));
        }

        if (campos.imagen) {
            $(campos.imagen.selector).on('change blur', () => validarImagenCampo(campos.imagen));
        }

        if (campos.stockActual) {
            $(campos.stockActual.selector).on('input blur', () => validarStockCampo(campos.stockActual));
        }

        if (campos.stockMinimo) {
            $(campos.stockMinimo.selector).on('input blur', () => {
                validarStockCampo(campos.stockMinimo);
                if (campos.stockMaximo) {
                    validarStockCampo(campos.stockMaximo, {
                        compare: (valorActual) => {
                            const minimo = parseInt($(campos.stockMinimo.selector).val(), 10);
                            if (!isNaN(minimo) && valorActual <= minimo) {
                                return {
                                    spanMensaje: '*Debe ser mayor al stock mínimo*',
                                    errorMensaje: 'El stock máximo debe ser mayor al stock mínimo'
                                };
                            }
                            return null;
                        }
                    });
                }
            });
        }

        if (campos.stockMaximo) {
            $(campos.stockMaximo.selector).on('input blur', () => {
                validarStockCampo(campos.stockMaximo, {
                    compare: (valorActual) => {
                        const minimo = parseInt($(campos.stockMinimo.selector).val(), 10);
                        if (!isNaN(minimo) && valorActual <= minimo) {
                            return {
                                spanMensaje: '*Debe ser mayor al stock mínimo*',
                                errorMensaje: 'El stock máximo debe ser mayor al stock mínimo'
                            };
                        }
                        return null;
                    }
                });
            });
        }

        if (campos.clausula) {
            $(campos.clausula.selector).on('input blur', () => validarClausulaCampo(campos.clausula));
        }

        if (campos.categoria) {
            $(campos.categoria.selector).on('change blur', () => validarCategoriaCampo(campos.categoria, config.tablaCategoriaHidden));
        }

        if (campos.seriales) {
            $(campos.seriales.selector).on('input blur', () => validarSerialesCampo(campos.seriales));
        }

        if (campos.precio) {
            $(campos.precio.selector).on('input blur', () => validarPrecioCampo(campos.precio));
        }

        if (config.caracteristicasContenedor) {
            $(document).on('input blur', `${config.caracteristicasContenedor} input`, () => validarCaracteristicasProducto(config));
        }
    });
}

function limpiarValidacionesFormulario(config) {
    if (!config) return;
    Object.values(config.campos).forEach((campo) => {
        const { $campo, $span } = obtenerCampoConfig(campo);
        $campo.removeClass('is-valid is-invalid');
        if ($span.length) $span.text('');
    });

    if (config.caracteristicasContenedor) {
        const $contenedor = $(config.caracteristicasContenedor);
        $contenedor.find('input').removeClass('is-valid is-invalid');
        $contenedor.find('.span-value').text('');
    }
}

$(document).ready(function () {
    var $tabla = $('#tablaConsultas');
    var tablaProductos;

    if ($tabla.length) {
        if (!$.fn.DataTable.isDataTable('#tablaConsultas')) {
            tablaProductos = $tabla.DataTable({
                language: {
                    url: 'assets/public/js/es-ES.json'
                },
                scrollX: true,
                scrollCollapse: true,
                order: [[0, 'desc']],
                initComplete: function () {
                    var api = this.api();
                    var $wrapper = $(api.table().container());

                    api.columns.adjust();

                    var $filter = $wrapper.find('.dataTables_filter');
                    if (!$filter.length) return;
                    // Evitar duplicar el botón si ya existe
                    if ($filter.find('#btnIncluirProducto').length) return;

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
                        id: 'btnIncluirProducto',
                        'class': 'btn-incluir',
                        type: 'button',
                        title: 'Incluir Productos'
                    }).append($('<img>', { src: 'assets/img/plus.svg' }));

                    $btnWrapper.append($btn);
                    $filter.append($btnWrapper);
                }
            });
        } else {
            tablaProductos = $tabla.DataTable();
        }

        // Filtro de estatus (Todos / habilitado / inhabilitado)
        var estatusColIndex = $tabla.find('thead th').filter(function () {
            return $(this).text().trim().toLowerCase() === 'estatus';
        }).index();
        if (estatusColIndex < 0) estatusColIndex = 8;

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

        var $filtroEstatus = $('#filtro-estatus-productos');
        if ($filtroEstatus.length) {
            $filtroEstatus.off('change.estatus').on('change.estatus', function () {
                var val = ($(this).val() || 'todos').toLowerCase();
                $tabla.data('estatusFilterValue', val);
                if (!tablaProductos) {
                    tablaProductos = $tabla.DataTable();
                }
                tablaProductos.draw();
            });

            $tabla.data('estatusFilterValue', ($filtroEstatus.val() || 'todos').toLowerCase());
            if (!tablaProductos) {
                tablaProductos = $tabla.DataTable();
            }
            tablaProductos.draw();
        }
    }

    if (!document.getElementById('productModal')) {
    configurarValidacionesTiempoRealProducto();

    // Warranty clause validation - sin trim() para permitir espacios
    $("#Clausula_garantia").on("keyup blur", function() {
        const value = $(this).val(); // Eliminado trim() para preservar espacios
        if (value === '') {
            $(this).removeClass('is-valid').addClass('is-invalid');
            $("#sClausula_garantia").text('*La cláusula de garantía es obligatoria*');
        } else if (value.trim().length < 10 || value.trim().length > 200) {
            $(this).removeClass('is-valid').addClass('is-invalid');
            $("#sClausula_garantia").text('*La cláusula debe tener entre 10 y 200 caracteres (sin contar espacios al inicio/fin)*');
        } else {
            $(this).removeClass('is-invalid').addClass('is-valid');
            $("#sClausula_garantia").text('');
        }
    });

    // Stock fields validation
    $("#Stock_Actual, #Stock_Minimo, #Stock_Maximo").on("keyup blur", function() {
        const value = $(this).val().trim();
        const id = $(this).attr('id');
        const spanId = 's' + id;
        
        if (value === '') {
            $(this).removeClass('is-valid').addClass('is-invalid');
            $("#" + spanId).text('*Campo obligatorio*');
        } else if (!/^\d+$/.test(value)) {
            $(this).removeClass('is-valid').addClass('is-invalid');
            $("#" + spanId).text('*Solo números enteros*');
        } else {
            const numValue = parseInt(value);
            if (numValue < 0) {
                $(this).removeClass('is-valid').addClass('is-invalid');
                $("#" + spanId).text('*El valor no puede ser negativo*');
            } else {
                $(this).removeClass('is-invalid').addClass('is-valid');
                $("#" + spanId).text('');
            }
        }
    });

    // Price field validation
    $("#Precio").on("keyup blur", function() {
        const value = $(this).val().trim().replace(',', '.');
        if (value === '') {
            $(this).removeClass('is-valid').addClass('is-invalid');
            $("#sPrecio").text('*El precio es obligatorio*');
        } else if (!/^\d+(\.\d{1,2})?$/.test(value)) {
            $(this).removeClass('is-valid').addClass('is-invalid');
            $("#sPrecio").text('*Formato inválido (ej: 10.99)*');
        } else if (parseFloat(value) <= 0) {
            $(this).removeClass('is-valid').addClass('is-invalid');
            $("#sPrecio").text('*El precio debe ser mayor a 0*');
        } else {
            $(this).removeClass('is-invalid').addClass('is-valid');
            $("#sPrecio").text('');
        }
    });

    // Category validation on change
    $("#Categoria").on("change", function() {
        const value = $(this).val();
        if (!value) {
            $(this).removeClass('is-valid').addClass('is-invalid');
            $("#sCategoria").text('*Debe seleccionar una categoría*');
        } else {
            $(this).removeClass('is-invalid').addClass('is-valid');
            $("#sCategoria").text('');
        }
    });

    // Serial number validation
    $("#Seriales").on("keyup blur", function() {
        const value = $(this).val().trim();
        if (value === '') {
            $(this).removeClass('is-valid').addClass('is-invalid');
            $("#sSeriales").text('*Campo obligatorio*');
        } else if (!/^[a-zA-Z0-9-]+$/.test(value)) {
            $(this).removeClass('is-valid').addClass('is-invalid');
            $("#sSeriales").text('*Solo letras, números y guiones*');
        } else {
            $(this).removeClass('is-invalid').addClass('is-valid');
            $("#sSeriales").text('');
        }
    });

    // Product name validation
    $("#nombre_producto").on("keypress", function(e){
        return validarkeypress(/^[a-zA-ZÁÉÍÓÚñÑáéíóúüÜ\s\b]*$/, e);
    });

    $("#nombre_producto").on("keyup", function(){
        const value = $(this).val().trim();
        if (value === '') {
            $(this).removeClass('is-valid').addClass('is-invalid');
            $("#snombre_producto").text('*El nombre del producto es obligatorio*');
        } else if (!/^[a-zA-ZÁÉÍÓÚñÑáéíóúüÜ\s\b]{3,40}$/.test(value)) {
            $(this).removeClass('is-valid').addClass('is-invalid');
            $("#snombre_producto").text('*Solo letras, de 3 a 40 caracteres*');
        } else {
            $(this).removeClass('is-invalid').addClass('is-valid');
            $("#snombre_producto").text('');
        }
    });

    // Model validation
    $("#modelo").on("change blur", function() {
        const value = $(this).val();
        if (!value) {
            $(this).removeClass('is-valid').addClass('is-invalid');
            $("#smodelo").text('*Debe seleccionar un modelo*');
        } else {
            $(this).removeClass('is-invalid').addClass('is-valid');
            $("#smodelo").text('');
        }
    });

    // Image validation
    $("#imagen").on("change blur", function() {
        const value = $(this).val();
        if (!value) {
            $(this).removeClass('is-valid').addClass('is-invalid');
            $("#simagen").text('*Debe seleccionar una imagen*');
        } else {
            $(this).removeClass('is-invalid').addClass('is-valid');
            $("#simagen").text('');
        }
    });

    // Description validation
    $("#descripcion_producto").on("keypress", function(e){
        return validarkeypress(/^[a-zA-ZÁÉÍÓÚñÑáéíóúüÜ0-9,-\s\b]*$/, e);
    });

    $("#descripcion_producto").on("keyup", function(){
        const value = $(this).val().trim();
        if (value === '') {
            $(this).removeClass('is-valid').addClass('is-invalid');
            $("#sdescripcion_producto").text('*La descripción es obligatoria*');
        } else if (!/^[a-zA-ZÁÉÍÓÚñÑáéíóúüÜ0-9,-\s\b]{2,50}$/.test(value)) {
            $(this).removeClass('is-valid').addClass('is-invalid');
            $("#sdescripcion_producto").text('*Máximo 50 caracteres*');
        } else {
            $(this).removeClass('is-invalid').addClass('is-valid');
            $("#sdescripcion_producto").text('');
        }
    });

    $("#Stock_Actual").on("keypress", function (e) {
        validarkeypress(/^[0-9]*$/, e); 
    });

    $("#Stock_Actual").on("keyup", function () {
        validarkeyup(
            /^[0-9]{1,3}$/,
            $(this),
            $("#sStock_Actual"),
            "*El formato solo permite números*"
        );
    });

    $("#Stock_Maximo").on("keypress", function (e) {
        validarkeypress(/^[0-9]*$/, e); 
    });

    $("#Stock_Maximo").on("keyup", function () {
        validarkeyup(
            /^[0-9]{1,3}$/,
            $(this),
            $("#sStock_Maximo"),
            "*El formato solo permite números*"
        );
    });

    $("#Stock_Minimo").on("keypress", function (e) {
        validarkeypress(/^[0-9]*$/, e); 
    });

    $("#Stock_Minimo").on("keyup", function () {
        validarkeyup(
            /^[0-9]{1,3}$/,
            $(this),
            $("#sStock_Minimo"),
            "*El formato solo permite números*"
        );
    });

    $("#Clausula_garantia").on("keypress", function(e){
        validarkeypress(/^[a-zA-ZÁÉÍÓÚñÑáéíóúüÜ0-9,-\s\b]*$/, e);
        let descripcion = document.getElementById("Clausula_garantia");
    });

    $("#Clausula_garantia").on("keyup", function(){
        validarkeyup(
            /^[a-zA-ZÁÉÍÓÚñÑáéíóúüÜ0-9,\-\s]{2,50}$/,
            $(this),
            $("#smodificarClausulaGarantia"),
            "*El formato permite letras y números*"
        );
    });

    $("#Categoria").on("change blur", function() {
        validarkeyup(
            /^.+$/,
            $(this),
            $("#sCategoria"),
            "*Debe seleccionar una categoria*"
        );
    });

    $("#Seriales").on("keypress", function (e) {
        validarkeypress(/^[a-zA-Z0-9\b]*$/, e); 
    });

    $("#Seriales").on("keyup", function () {
        validarkeyup(
            /^[A-Z0-9]{1,20}$/,
            $(this),
            $("#sSeriales"),
            "*El formato solo permite letras y números*"
        );
    });
    $("#Seriales").on("input", function () {
        const limpio = this.value
            .toUpperCase()
            .replace(/[^A-Z0-9]/g, '');
        this.value = limpio;
    });

    $("#Precio").on("keypress", function (e) {
        validarkeypress(/^[0-9.]$/, e);
    });

    $("#Precio").on("keyup", function () {
        validarkeyup(
            /^\d{1,7}(\.\d{1,2})?$/,
            $(this),
            $("#sPrecio"),
            "*Formato: números con hasta 2 decimales*"
        );
    });

    // Abrir modal de registro (botón Incluir Producto dentro del DataTable)
    $(document).on('click', '#btnIncluirProducto', function() {
        const config = productoFormConfigs.registrar;
        if (config) {
            $('#incluirProductoForm')[0].reset();
            
            validarFormularioProducto(config);
            limpiarValidacionesFormulario(config);
        }
        $('#registrarProductoModal').modal('show');
    });

    $(document).on('click', '#registrarProductoModal .close, #registrarProductoModal [data-dismiss="modal"]', function() {
        $('#registrarProductoModal').modal('hide');
    });

    // Al abrir el modal de modificar, carga los datos del producto y sus características
    $(document).on('click', '.btn-modificar', function () {
        // 1. Resetear el formulario primero
        $('#modificarProductoForm')[0].reset();
    
    // 2. Datos generales
        const $this = $(this);
        const dataset = $this.data();
    
        // Establecer los valores de los campos
        $('#modificarIdProducto').val(dataset.id);
        $('#modificarNombreProducto').val(dataset.nombre);
        $('#modificarDescripcionProducto').val(dataset.descripcion);
        $('#modificarMarca').val(dataset.marca);
        $('#modificarStockActual').val(dataset.stockactual);
        $('#modificarStockMaximo').val(dataset.stockmaximo);
        $('#modificarStockMinimo').val(dataset.stockminimo);
        $('#modificarClausulaGarantia').val(dataset.clausula);
        $('#modificarSeriales').val(dataset.seriales);
        $('#modificarPrecio').val(dataset.precio);
        
    // Establecer el valor del modelo usando el ID del modelo
    setTimeout(() => {
        const $selectModelo = $('#modificarModelo');
        const modeloId = dataset.modeloid; // Usamos el ID del modelo del data-attribute
        
        if (modeloId) {
            // Buscar la opción que coincida con el ID del modelo
            $selectModelo.val(modeloId).trigger('change');
        }
    }, 100);

    // 3. Categoría y tabla dinámica
    const tablaCategoria = dataset.tabla_categoria || dataset.categoria;
    $('#modificarCategoria').val(tablaCategoria).trigger('change');
    $('#modificar_tabla_categoria').val(tablaCategoria);

    // 4. Imagen
    const preview = document.getElementById('modificarImagenPreview');
    if (dataset.imagen) {
        preview.src = dataset.imagen;
        preview.style.display = 'block';
    } else {
        preview.src = '#';
        preview.style.display = 'none';
    }

    // 5. Cargar características dinámicas
    const categoriaObj = categoriasDinamicas.find(cat => cat.tabla === tablaCategoria);
    if (categoriaObj) {
        // Esperar un momento para que se generen los campos dinámicos
        setTimeout(() => {
            categoriaObj.caracteristicas.forEach(carac => {
                // Procesar el nombre para que coincida con el dataset (camelCase)
                const camelName = carac.nombre.replace(/_([a-z])/g, g => g[1].toUpperCase());
                const valor = dataset[camelName];
                const $campo = $(`#modificar_${carac.nombre}`);
                
                if ($campo.length && valor !== undefined) {
                    // Manejar campos de voltaje específicamente
                    if (carac.nombre.toLowerCase().includes('voltaje')) {
                        // Asegurarse de que el valor sea numérico y tenga el formato correcto
                        const valorNumerico = parseFloat(valor);
                        if (!isNaN(valorNumerico)) {
                            $campo.val(valorNumerico);
                        }
                    } else {
                        $campo.val(valor);
                    }
                }
            });
        }, 200);
    }
    
    // Mostrar el modal
    $('#modificarProductoModal').modal('show');
});

let productPermissionRequestPending = false;

function verificarPermisosEnTiempoRealProductos() {
    const permissionState = document.getElementById('productModal');
    if (!permissionState || productPermissionRequestPending) return;

    productPermissionRequestPending = true;
    const data = new FormData();
    data.append('accion', 'permisos_tiempo_real');

    $.ajax({
        url: window.location.href,
        type: 'POST',
        data: data,
        contentType: false,
        processData: false,
        cache: false,
        dataType: 'json',
        success: function (permissions) {
            const permissionAttributes = {
                consultar: 'canConsult',
                incluir: 'canInclude',
                modificar: 'canModify',
                eliminar: 'canDelete',
                'generar reporte': 'canGenerateReport'
            };
            const permissionNames = ['ingresar', ...Object.keys(permissionAttributes)];
            if (!permissions || permissionNames.some(name => typeof permissions[name] !== 'boolean')) {
                console.error('El servidor devolvió permisos de productos con un formato inválido.');
                return;
            }

            if (!permissions.ingresar) return;

            const consultationChanged =
                permissions.consultar !== (permissionState.dataset.canConsult === 'true');
            const inclusionGranted =
                permissions.incluir && permissionState.dataset.canInclude !== 'true';
            if (consultationChanged || inclusionGranted) {
                window.location.reload();
                return;
            }

            const inclusionRevoked =
                !permissions.incluir && permissionState.dataset.canInclude === 'true';
            const modificationRevoked =
                !permissions.modificar && permissionState.dataset.canModify === 'true';
            const productFormAction = document.getElementById('productAction');
            const productModalIsOpen = permissionState.style.display === 'block';

            if (inclusionRevoked && productModalIsOpen && productFormAction.value === 'ingresar') {
                permissionState.style.display = 'none';
            } else if (modificationRevoked && productModalIsOpen && productFormAction.value === 'modificar') {
                permissionState.style.display = 'none';
            }

            permissionState.dataset.canConsult = String(permissions.consultar);
            permissionState.dataset.canInclude = String(permissions.incluir);
            permissionState.dataset.canModify = String(permissions.modificar);
            permissionState.dataset.canDelete = String(permissions.eliminar);
            permissionState.dataset.canGenerateReport = String(permissions['generar reporte']);

            document.querySelectorAll('[data-product-action="register"]').forEach(button => {
                button.hidden = !permissions.incluir;
            });
            const includeWithoutConsult = document.getElementById('productIncludeWithoutConsult');
            if (includeWithoutConsult) {
                includeWithoutConsult.hidden = permissions.consultar || !permissions.incluir;
            }

            document.querySelectorAll(
                '[data-product-action="edit"], [data-product-action="toggle-estatus"], #trainAnalytics'
            ).forEach(button => {
                button.hidden = !permissions.modificar;
            });
            document.querySelectorAll('.product-estatus-label').forEach(label => {
                label.hidden = permissions.modificar;
            });
            document.querySelectorAll('[data-product-action="delete"]').forEach(button => {
                button.hidden = !permissions.eliminar;
            });
            document.querySelectorAll('.add-combo-btn').forEach(button => {
                button.hidden = !permissions.modificar;
            });

            const analyticsActions = document.getElementById('analyticsActions');
            if (analyticsActions) {
                analyticsActions.dataset.canCreateCombo = permissions.modificar ? '1' : '0';
            }
        },
        error: function (xhr, status, error) {
            console.error('No se pudieron verificar los permisos de productos:', status, error);
        },
        complete: function () {
            productPermissionRequestPending = false;
        }
    });
}

$(document).ready(function() {
    verificarPermisosEnTiempoRealProductos();
    setInterval(verificarPermisosEnTiempoRealProductos, 10000);
});
    
$('#modificarProductoForm').on('submit', function(e) {
    e.preventDefault();
    
    const config = productoFormConfigs.modificar;
    const resultado = validarFormularioProducto(config);

    if (!resultado.valido) {
        const $primerError = $(`${config.formSelector} .is-invalid`).first();
        if ($primerError.length) {
            $('html, body').animate({ scrollTop: $primerError.offset().top - 120 }, 500);
            $primerError.focus();
        }

        Swal.fire({
            icon: 'error',
            title: 'Error en el formulario',
            html: resultado.errores.join('<br>'),
            confirmButtonText: 'Aceptar'
        });
        return;
    }

    $(config.tablaCategoriaHidden).val($(config.campos.categoria.selector).val());

    Swal.fire({
        title: 'Procesando...',
        text: 'Por favor espere',
        allowOutsideClick: false,
        didOpen: () => {
            Swal.showLoading();
        }
    });

    // Preparar datos del formulario
    var formData = new FormData(this);
    formData.append('accion', 'modificar');


    // Enviar petición AJAX
    $.ajax({
        url: '',
        type: 'POST',
        data: formData,
        contentType: false,
        processData: false,
        cache: false,
        dataType: 'json',
        success: function(response) {
            console.log('Respuesta del servidor (modificación):', response);
            if (response && response.status === 'success') {
                Swal.fire({
                    title: 'Éxito',
                    text: 'Producto ingresado exitosamente',
                    icon: 'success',
                    confirmButtonText: 'Aceptar'
                }).then(() => {
                    location.reload();
                });
            } else {
                console.error('Error al registrar producto:', response && response.message);
                console.log('Datos completos recibidos (modificación):', response);
                console.log('¿Tiene errors? (modificación)', response && response.errors);
                // Mostrar errores específicos si están disponibles
                if (response && response.errors && Object.keys(response.errors).length > 0) {
                    const erroresHtml = Object.entries(response.errors)
                        .map(([campo, mensaje]) => `<strong>${campo}:</strong> ${mensaje}`)
                        .join('<br>');
                    Swal.fire({
                        icon: 'error',
                        title: 'Error en los datos del producto',
                        html: erroresHtml,
                        confirmButtonText: 'Aceptar'
                    });
                } else {
                    Swal.fire({
                        icon: 'error',
                        title: 'Error',
                        text: (response && response.message) || 'No se pudo registrar el producto'
                    });
                }
            }
        },
error: function(xhr, status, error) {
    console.error("Error AJAX:", status, error, xhr.responseText);
}
    });
});
$('#incluirProductoForm').on('submit', function(e) {
    console.log('🚀 Formulario de registro enviado');
    e.preventDefault();
    
    const config = productoFormConfigs.registrar;
    console.log('📋 Configuración del formulario:', config);
    const resultado = validarFormularioProducto(config);

    if (!resultado.valido) {
        const $primerError = $(`${config.formSelector} .is-invalid`).first();
        if ($primerError.length) {
            $('html, body').animate({ scrollTop: $primerError.offset().top - 120 }, 500);
            $primerError.focus();
        }

        Swal.fire({
            icon: 'error',
            title: 'Error en el formulario',
            html: resultado.errores.join('<br>'),
            confirmButtonText: 'Aceptar'
        });
        return;
    }

    $(config.tablaCategoriaHidden).val($(config.campos.categoria.selector).val());

    Swal.fire({
        title: 'Procesando...',
        text: 'Por favor espere',
        allowOutsideClick: false,
        didOpen: () => {
            Swal.showLoading();
        }
    });

    // Preparar datos del formulario
    var formData = new FormData(this);
    formData.append('accion', 'ingresar');
    
    // Depuración: mostrar datos que se enviarán
    console.log(' Enviando datos al servidor:');
    for (let pair of formData.entries()) {
        console.log(`  ${pair[0]}: ${pair[1]}`);
    }

    // Enviar petición AJAX
    console.log(' Iniciando petición AJAX...');
    $.ajax({
        url: '',
        type: 'POST',
        data: formData,
        contentType: false,
        processData: false,
        cache: false,
        dataType: 'json',
        success: function(response) {
            console.log('Respuesta del servidor (registro):', response);
            if (response && response.status === 'success') {
                Swal.fire({
                    title: 'Éxito',
                    text: 'Producto ingresado exitosamente',
                    icon: 'success',
                    confirmButtonText: 'Aceptar'
                }).then(() => {
                    location.reload();
                });
            } else {
                console.error('Error al registrar producto:', response && response.message);
                console.log('Datos completos recibidos (registro):', response);
                console.log('¿Tiene errors? (registro)', response && response.errors);
                // Mostrar errores específicos si están disponibles
                if (response && response.errors && Object.keys(response.errors).length > 0) {
                    const erroresHtml = Object.entries(response.errors)
                        .map(([campo, mensaje]) => `<strong>${campo}:</strong> ${mensaje}`)
                        .join('<br>');
                    Swal.fire({
                        icon: 'error',
                        title: 'Error en los datos del producto',
                        html: erroresHtml,
                        confirmButtonText: 'Aceptar'
                    });
                } else {
                    Swal.fire({
                        icon: 'error',
                        title: 'Error',
                        text: (response && response.message) || 'No se pudo registrar el producto'
                    });
                }
            }
        },
error: function(xhr, status, error) {
    console.error("Error AJAX:", status, error, xhr.responseText);
}
    });
});
/**
 * Actualiza una fila en la tabla de productos con los nuevos datos
 * @param {Object} producto - Objeto con los datos actualizados del producto
 */
document.getElementById('imagen').addEventListener('change', function (event) {
  const input = event.target;
  const preview = document.getElementById('imagenPreview');

  if (input.files && input.files[0]) {
    const reader = new FileReader();

    reader.onload = function (e) {
      preview.src = e.target.result;
      preview.style.display = 'block';
    };

    reader.readAsDataURL(input.files[0]);
  } else {
    preview.src = '#';
    preview.style.display = 'none';
  }
});

$('#Precio').on('input', function() {
    let precioInput = $(this).val().trim().replace(',', '.');
    const precioRegex = /^\d+(\.\d{0,2})?$/;
    if (!precioRegex.test(precioInput) && precioInput !== "") {
        $(this).addClass('is-invalid');
    } else {
        $(this).removeClass('is-invalid');
    }
});
    // Cerrar modal de modificación
    $(document).on('click', '#modificarProductoModal .close', function() {
        $('#modificarProductoModal').modal('hide');
    });
    
    // Delegación para el despliegue de opciones (modificar/eliminar)
    $('#tablaConsultas').on('click', '.vertical', function(e) {
        e.stopPropagation(); // Prevenir cierre inmediato

        // Cerrar todos los menús primero
        $('.desplegable').not($(this).next('.desplegable')).hide();

        // Alternar el menú actual
        const menuActual = $(this).next('.desplegable');
        menuActual.toggle();
    });

    // Cerrar el menú si se hace clic fuera
    $(document).on('click', function() {
        $('.desplegable').hide();
    });
    }
});

/**
 * Actualiza una fila en la tabla de productos con los nuevos datos
 * @param {Object} producto - Objeto con los datos actualizados del producto
 */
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
function cambiarEstatus(idUsuario) {
    const span = $(`span[onclick*="cambiarEstatus(${idUsuario}"]`);
    const estatusActual = span.text().trim().toLowerCase();
    const nuevoEstatus = estatusActual === 'habilitado' ? 'inhabilitado' : 'habilitado';
    
    // Feedback visual inmediato
    span.addClass('cambiando');
    
    $.ajax({
        url: '',
        type: 'POST',
        dataType: 'json',
        data: {
            accion: 'cambiar_estatus',
            id_producto: idUsuario,
            nuevo_estatus: nuevoEstatus
        },
        success: function(data) {
            span.removeClass('cambiando');
            
            if (data.status === 'success') {
                span.text(nuevoEstatus);
                span.removeClass('habilitado inhabilitado').addClass(nuevoEstatus);
                
                Swal.fire({
                    icon: 'success',
                    title: '¡Estatus actualizado!',
                    showConfirmButton: false,
                    timer: 2000
                });
                var table = $('#tablaConsultas').DataTable();
                table.row(span.closest('tr')).invalidate();
                table.draw(false);
            } else {
                // Revertir visualmente
                span.text(estatusActual);
                span.removeClass('habilitado inhabilitado').addClass(estatusActual);
                Swal.fire('Error', data.message || 'Error al cambiar el estatus', 'error');
            }
        },
        error: function(xhr, status, error) {
            span.removeClass('cambiando');
            // Revertir visualmente
            span.text(estatusActual);
            span.removeClass('habilitado inhabilitado').addClass(estatusActual);
            Swal.fire('Error', 'Error en la conexión', 'error');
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

document.addEventListener('DOMContentLoaded', function () {
    const modal = document.getElementById('modalDetallesProducto');
    const cerrar = document.getElementById('cerrarModalDetalles');

    if (modal && cerrar) {
        document.querySelectorAll('.btn-detalle').forEach(btn => {
            btn.addEventListener('click', function () {
                const imagen = this.dataset.imagendtl;
                const contenedorImagen = document.getElementById('detalle-imagen');
                contenedorImagen.innerHTML = imagen
                    ? `<img src="${imagen}" alt="Imagen del Producto" style="width: 150px; height: 150px;">`
                    : 'Sin imagen';
                document.getElementById('detalle-id').textContent = this.dataset.iddtl;
                document.getElementById('detalle-nombre').textContent = this.dataset.nombredtl;
                document.getElementById('detalle-modelo').textContent = this.dataset.modelodtl;
                document.getElementById('detalle-marca').textContent = this.dataset.marcadtl;
                document.getElementById('detalle-descripcion').textContent = this.dataset.descripciondtl;
                document.getElementById('detalle-stockactual').textContent = this.dataset.stockactualdtl;
                document.getElementById('detalle-stockmaximo').textContent = this.dataset.stockmaximodtl;
                document.getElementById('detalle-stockminimo').textContent = this.dataset.stockminimodtl;
                document.getElementById('detalle-serial').textContent = this.dataset.serialdtl;
                document.getElementById('detalle-clausula').textContent = this.dataset.clausuladtl;
                document.getElementById('detalle-categoria').textContent = this.dataset.categoriadtl;
                document.getElementById('detalle-precio').textContent = this.dataset.preciodtl;
                document.getElementById('detalle-estatus').textContent = this.dataset.estatusdtl;
                modal.classList.add('mostrar');
            });
        });

        cerrar.addEventListener('click', () => {
            modal.classList.remove('mostrar');
        });

        window.addEventListener('click', event => {
            if (event.target === modal) {
                modal.classList.remove('mostrar');
            }
        });
    }

    let modalAyudaInstance = null;

    // Función para cargar y mostrar el modal de ayuda con contexto específico
    function cargarYMostrarModalAyuda(contexto = null) {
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
        $.get('assets/public/ayuda/producto.php')
            .done(function(html) {
                // Solo agregar modal si no existe
                if (!$('#modalAyuda').length) {
                    $('body').append(html);
                }

                // Cargar JS del modal si no está cargado
                if (!$('script[src*="ayuda/js/modal.js"]').length) {
                    $.getScript('assets/public/ayuda/js/modal.js')
                        .done(function() {
                            if (typeof inicializarModalAyudaUsuario === 'function') {
                                modalAyudaInstance = inicializarModalAyudaUsuario();
                                if (contexto) {
                                    setTimeout(() => {
                                        const slideIndex = modalAyudaInstance.mapeoContextos[contexto];
                                        if (slideIndex !== undefined) modalAyudaInstance.goToSlide(slideIndex);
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
                } else if (typeof inicializarModalAyudaUsuario === 'function') {
                    modalAyudaInstance = inicializarModalAyudaUsuario();
                    if (contexto) {
                        setTimeout(() => {
                            const slideIndex = modalAyudaInstance.mapeoContextos[contexto];
                            if (slideIndex !== undefined) modalAyudaInstance.goToSlide(slideIndex);
                        }, 300);
                    }
                    modalAyudaInstance.openModal();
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

    $('.btn-ayuda').off('click.ayuda-modal').on('click.ayuda-modal', function(event) {
        event.preventDefault();
        cargarYMostrarModalAyuda();
    });

    $(document).on('click.ayuda-modal', '.btn-ayuda-modal', function(event) {
        event.preventDefault();
        cargarYMostrarModalAyuda($(this).data('contexto'));
    });
});
// Evento para eliminar producto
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
            var id_producto = $(this).data('id');
            var datos = new FormData();
            datos.append('accion', 'eliminar');
            datos.append('id_producto', id_producto);
            
            $.ajax({
                url: '',
                type: 'POST',
                data: datos,
                contentType: false,
                processData: false,
                cache: false,
                success: function(respuesta) {
                    if (typeof respuesta === "string") {
                        respuesta = JSON.parse(respuesta);
                    }
                    if (respuesta.status === 'success') {
                        Swal.fire(
                            'Eliminado!',
                            'El producto ha sido eliminado.',
                            'success'
                        );
                        eliminarFilaProducto(id_producto);
                    } else {
                        // Mostrar mensaje específico si hay error
                        Swal.fire('Error', respuesta.message || 'Error al eliminar el producto', 'error');
                    }
                },
                error: function() {
                    Swal.fire('Error', 'Error en la conexión', 'error');
                }
            });
        }
    });
});

// Función para eliminar la fila de la tabla
function eliminarFilaProducto(id_producto) {
    var table = $('#tablaConsultas').DataTable();
    var row = table.row(`tr[data-id="${id_producto}"]`);
    if (row) {
        row.remove().draw(false);
    }
}

/**
 * Actualiza una fila en la tabla de productos con los nuevos datos
 * @param {Object} producto - Objeto con los datos actualizados del producto
 */
(function initializeVistaNewProducts() {
    function initialize() {
        const productModal = document.getElementById('productModal');
        if (!productModal) return;

        const productForm = document.getElementById('productForm');
        const categoriasDinamicasProducto = JSON.parse(productModal.dataset.categories || '[]');
        let productosDisponibles = JSON.parse(productModal.dataset.products || '[]');
        const productCategory = document.getElementById('productCategory');
        const productCategoryTable = document.getElementById('productCategoryTable');
        const productCategoryFields = document.getElementById('productCategoryFields');
        const productDetailsModal = document.getElementById('productDetailsModal');
        const productImageInput = document.getElementById('productImage');
        const productImagePreview = document.getElementById('productImagePreview');
        const productImagePreviewPlaceholder = document.getElementById('productImagePreviewPlaceholder');
        let temporaryProductImageUrl = null;
        const allowedModelValues = new Set(Array.from(productForm.querySelector('#modelo').options, option => option.value));
        const allowedCategoryValues = new Set(categoriasDinamicasProducto.map(category => category.tabla));
        proteccionSelectsProducto.proteger([
            productForm.querySelector('#modelo'),
            productCategory,
            document.getElementById('analyticsProduct'),
            document.getElementById('analyticsCategory'),
            document.getElementById('analyticsFrequency'),
            document.getElementById('analyticsHorizon')
        ]);
        const productFormConfig = {
            tipo: 'registrar',
            formSelector: '#productForm',
            campos: {
                nombre: { selector: '#nombre_producto', span: '#snombre_producto', label: 'nombre del producto' },
                descripcion: { selector: '#descripcion_producto', span: '#sdescripcion_producto', label: 'descripción del producto' },
                modelo: { selector: '#modelo', span: '#smodelo', label: 'modelo' },
                imagen: { selector: '#productImage', span: '#simagen', label: 'imagen del producto' },
                stockActual: { selector: '#Stock_Actual', span: '#sStock_Actual', label: 'stock actual' },
                stockMaximo: { selector: '#Stock_Maximo', span: '#sStock_Maximo', label: 'stock máximo' },
                stockMinimo: { selector: '#Stock_Minimo', span: '#sStock_Minimo', label: 'stock mínimo' },
                clausula: { selector: '#Clausula_garantia', span: '#sClausula_garantia', label: 'cláusula de garantía' },
                categoria: { selector: '#productCategory', span: '#sCategoria', label: 'categoría' },
                seriales: { selector: '#Seriales', span: '#sSeriales', label: 'seriales' },
                precio: { selector: '#Precio', span: '#sPrecio', label: 'precio' }
            },
            reglasStock: { minimo: 1, entero: true },
            caracteristicasContenedor: '#productCategoryFields',
            tablaCategoriaHidden: '#productCategoryTable'
        };

        function validateProductForm() {
            const result = validarFormularioProducto(productFormConfig);
            let valido = result.valido;
            const modelSelect = productForm.querySelector('#modelo');
            const modelValue = modelSelect.value;
            const categoryValue = productCategory.value;

            if (!proteccionSelectsProducto.isValid(modelSelect) ||
                (modelValue && !allowedModelValues.has(modelValue))) {
                const { $campo, $span } = obtenerCampoConfig(productFormConfig.campos.modelo);
                marcarCampoInvalido($campo, $span, '*Seleccione un modelo válido*');
                result.errores.push('Seleccione un modelo válido');
                valido = false;
            }

            if (!proteccionSelectsProducto.isValid(productCategory) ||
                (categoryValue && !allowedCategoryValues.has(categoryValue))) {
                const { $campo, $span } = obtenerCampoConfig(productFormConfig.campos.categoria);
                marcarCampoInvalido($campo, $span, '*Seleccione una categoría válida*');
                result.errores.push('Seleccione una categoría válida');
                valido = false;
            }

            if (!valido) {
                const firstInvalid = productForm.querySelector('.is-invalid');
                if (firstInvalid) firstInvalid.focus();
                Swal.fire({
                    icon: 'error',
                    title: 'Revisa los datos del producto',
                    text: result.errores.join('. ')
                });
            }
            return valido;
        }

        const textInputRules = [
            ['#nombre_producto', /^[a-zA-ZÁÉÍÓÚñÑáéíóúüÜ\s\b]*$/, validarNombreProductoCampo, productFormConfig.campos.nombre],
            ['#descripcion_producto', /^[a-zA-ZÁÉÍÓÚñÑáéíóúüÜ0-9,\-\s\b]*$/, validarDescripcionProductoCampo, productFormConfig.campos.descripcion],
            ['#Clausula_garantia', /^[a-zA-ZÁÉÍÓÚñÑáéíóúüÜ0-9,\-\s\b]*$/, validarClausulaCampo, productFormConfig.campos.clausula],
            ['#Seriales', /^[a-zA-Z0-9-]*$/, validarSerialesCampo, productFormConfig.campos.seriales]
        ];
        textInputRules.forEach(([selector, keypressPattern, validate, config]) => {
            const input = productForm.querySelector(selector);
            input.addEventListener('keypress', event => validarkeypress(keypressPattern, event));
            input.addEventListener('keyup', () => validate(config));
            input.addEventListener('blur', () => validate(config));
        });

        [
            ['#Stock_Actual', productFormConfig.campos.stockActual],
            ['#Stock_Maximo', productFormConfig.campos.stockMaximo],
            ['#Stock_Minimo', productFormConfig.campos.stockMinimo],
            ['#Precio', productFormConfig.campos.precio]
        ].forEach(([selector, config]) => {
            const input = productForm.querySelector(selector);
            const esPrecio = config === productFormConfig.campos.precio;
            input.addEventListener('keypress', event => validarkeypress(esPrecio ? /^[0-9.]$/ : /^[0-9\b]*$/, event));
            input.addEventListener('keyup', () => {
                if (config === productFormConfig.campos.precio) {
                    validarPrecioCampo(config);
                } else {
                    validarStockCampo(config, productFormConfig.reglasStock);
                    if (config === productFormConfig.campos.stockMinimo) {
                        validarStockCampo(productFormConfig.campos.stockMaximo, {
                            ...productFormConfig.reglasStock,
                            compare: maximo => maximo <= Number(input.value)
                                ? { spanMensaje: '*Debe ser mayor al stock mínimo*', errorMensaje: 'El stock máximo debe ser mayor al stock mínimo' }
                                : null
                        });
                    }
                }
            });
            input.addEventListener('blur', () => {
                if (config === productFormConfig.campos.precio) validarPrecioCampo(config);
                else validarStockCampo(config, productFormConfig.reglasStock);
            });
        });

        productForm.querySelector('#modelo').addEventListener('change', () => validarModeloCampo(productFormConfig.campos.modelo));
        productCategory.addEventListener('change', () => validarCategoriaCampo(productFormConfig.campos.categoria, productFormConfig.tablaCategoriaHidden));
        productImageInput.addEventListener('change', () => validarImagenCampo(productFormConfig.campos.imagen, productFormConfig.tipo === 'registrar'));
        productForm.addEventListener('input', event => {
            if (event.target.closest('#productCategoryFields')) validarCaracteristicasProducto(productFormConfig);
        });

        function showProductImagePreview(source) {
            if (!source) {
                productImagePreview.removeAttribute('src');
                productImagePreview.hidden = true;
                productImagePreviewPlaceholder.hidden = false;
                return;
            }

            productImagePreview.src = source;
            productImagePreview.hidden = false;
            productImagePreviewPlaceholder.hidden = true;
        }

        function clearTemporaryProductImageUrl() {
            if (temporaryProductImageUrl) {
                URL.revokeObjectURL(temporaryProductImageUrl);
                temporaryProductImageUrl = null;
            }
        }

        productImageInput.addEventListener('change', function () {
            clearTemporaryProductImageUrl();
            const selectedImage = this.files && this.files[0];
            if (!selectedImage) {
                return;
            }
            temporaryProductImageUrl = URL.createObjectURL(selectedImage);
            showProductImagePreview(temporaryProductImageUrl);
        });

        function renderProductCategoryFields(tabla, valores = {}) {
            const categoria = categoriasDinamicasProducto.find(item => item.tabla === tabla);
            productCategoryFields.replaceChildren();
            productCategoryTable.value = tabla || '';

            if (!categoria) {
                return;
            }

            categoria.caracteristicas.forEach(caracteristica => {
                const group = document.createElement('div');
                group.className = 'form-group';

                const label = document.createElement('label');
                label.htmlFor = `productCaracteristica_${caracteristica.nombre}`;
                label.textContent = caracteristica.nombre.replace(/_/g, ' ');

                const input = document.createElement('input');
                input.id = label.htmlFor;
                input.name = `carac[${caracteristica.nombre}]`;
                input.type = ['int', 'float'].includes(caracteristica.tipo) ? 'number' : 'text';
                input.className = 'input-textnum';
                input.required = true;
                if (input.type === 'number') {
                    input.min = '0';
                    if (caracteristica.tipo === 'float') input.step = 'any';
                } else {
                    input.maxLength = Number(caracteristica.max) || 255;
                }
                input.addEventListener('keypress', event => {
                    const allowed = input.type === 'number' ? /^[0-9\b]*$/ : /^[a-zA-Z0-9@.\-\sÁÉÍÓÚáéíóúñÑ]*$/;
                    validarkeypress(allowed, event);
                });
                input.addEventListener('keyup', () => validarCaracteristicasProducto(productFormConfig));
                if (Object.prototype.hasOwnProperty.call(valores, caracteristica.nombre)) {
                    input.value = valores[caracteristica.nombre] ?? '';
                }

                const error = document.createElement('span');
                error.id = `s${input.id}`;
                error.className = 'span-value';
                group.append(label, input, error);
                productCategoryFields.appendChild(group);
            });
        }

        productCategory.addEventListener('change', function () {
            renderProductCategoryFields(this.value);
        });

        function openModal(type, productId = null) {
            clearTemporaryProductImageUrl();
            productForm.reset();
            const helpButton = productModal.querySelector('.btn-ayuda-modal');
            const modalSubtitle = productModal.querySelector('.modal-title-content p');
            productFormConfig.tipo = type === 'editar' ? 'modificar' : 'registrar';
            document.getElementById('productId').value = '';
            document.getElementById('productAction').value = 'ingresar';
            productCategoryFields.replaceChildren();
            productCategoryTable.value = '';
            showProductImagePreview('');
            limpiarValidacionesFormulario(productFormConfig);

            if (type === 'registrar') {
                document.getElementById('modalTitle').textContent = 'Incluir Productos';
                if (modalSubtitle) modalSubtitle.textContent = 'Complete los datos para incluir un nuevo producto';
                if (helpButton) helpButton.title = 'Ayuda para Incluir Productos';
                productImageInput.required = true;
                document.querySelector('#productModal .btn-confirmar.btn-save').innerHTML = '<i class="fas fa-check"></i> Incluir';
            } else if (type === 'editar') {
                const producto = productosDisponibles.find(item => Number(item.id_producto) === Number(productId));
                if (!producto) {
                    Swal.fire({ icon: 'error', title: 'Producto no encontrado', text: 'Actualiza la página e inténtalo de nuevo.' });
                    return;
                }

                document.getElementById('modalTitle').textContent = 'Modificar Productos';
                if (modalSubtitle) modalSubtitle.textContent = 'Actualice los datos del producto seleccionado';
                if (helpButton) helpButton.title = 'Ayuda para Modificar Productos';
                productImageInput.required = false;
                document.querySelector('#productModal .btn-confirmar.btn-save').innerHTML = '<i class="fas fa-check"></i> Modificar';
                document.getElementById('productId').value = producto.id_producto;
                document.getElementById('productAction').value = 'modificar';
                document.getElementById('nombre_producto').value = producto.nombre_producto || '';
                document.getElementById('descripcion_producto').value = producto.descripcion_producto || '';
                document.getElementById('modelo').value = producto.id_modelo || '';
                document.getElementById('Precio').value = producto.precio || '';
                document.getElementById('Stock_Actual').value = producto.stock_actual ?? producto.stock ?? 0;
                document.getElementById('Stock_Minimo').value = producto.stock_minimo ?? 0;
                document.getElementById('Stock_Maximo').value = producto.stock_maximo ?? 0;
                document.getElementById('Clausula_garantia').value = producto.clausula_garantia || '';
                document.getElementById('Seriales').value = producto.serial || '';
                showProductImagePreview(producto.imagen || '');

                const normalizarCategoria = value => String(value || '')
                    .normalize('NFD')
                    .replace(/[\u0300-\u036f]/g, '')
                    .toLowerCase()
                    .replace(/[\s_-]+/g, '');
                const categoria = categoriasDinamicasProducto.find(item => normalizarCategoria(item.nombre_categoria) === normalizarCategoria(producto.nombre_categoria));
                productCategory.value = categoria ? categoria.tabla : '';
                productForm.querySelector('#modelo').dispatchEvent(new Event('change'));
                productCategory.dispatchEvent(new Event('change'));
                renderProductCategoryFields(productCategory.value, producto.caracteristicas || {});
            }
            productModal.style.display = 'block';
        }

        function closeModal() {
            productModal.style.display = 'none';
            clearTemporaryProductImageUrl();
            productForm.reset();
            productCategoryFields.replaceChildren();
            productCategoryTable.value = '';
            showProductImagePreview('');
        }

        async function enviarAccionProducto(datos) {
            const response = await fetch(window.location.href, {
                method: 'POST',
                body: datos,
                credentials: 'same-origin'
            });
            const responseText = await response.text();
            let resultado;
            try {
                resultado = JSON.parse(responseText);
            } catch (error) {
                throw new Error('El servidor devolvió una respuesta no válida. Inténtalo nuevamente.');
            }
            if (!response.ok || resultado.status === 'error') {
                throw new Error(resultado.message || resultado.mensaje || 'No se pudo completar la operación.');
            }
            return resultado;
        }

        function readImageAsDataUrl(file) {
            return new Promise((resolve, reject) => {
                const reader = new FileReader();
                reader.onload = () => resolve(reader.result);
                reader.onerror = () => reject(new Error('No se pudo leer la imagen seleccionada.'));
                reader.readAsDataURL(file);
            });
        }

        function makeProductFromForm(existingProduct, idProducto, result) {
            const modelSelect = productForm.querySelector('#modelo');
            const modelOption = modelSelect.options[modelSelect.selectedIndex];
            const modelParts = modelOption.textContent.match(/^(.*?)\s+\((.*)\)$/);
            const categoryOption = productCategory.options[productCategory.selectedIndex];
            const product = {
                ...(existingProduct || {}),
                id_producto: idProducto,
                nombre_producto: productForm.querySelector('#nombre_producto').value.trim(),
                descripcion_producto: productForm.querySelector('#descripcion_producto').value.trim(),
                id_modelo: modelSelect.value,
                nombre_modelo: modelParts ? modelParts[1] : modelOption.textContent,
                nombre_marca: modelParts ? modelParts[2] : '',
                stock_actual: Number(productForm.querySelector('#Stock_Actual').value),
                stock: Number(productForm.querySelector('#Stock_Actual').value),
                stock_maximo: Number(productForm.querySelector('#Stock_Maximo').value),
                stock_minimo: Number(productForm.querySelector('#Stock_Minimo').value),
                clausula_garantia: productForm.querySelector('#Clausula_garantia').value,
                serial: productForm.querySelector('#Seriales').value.trim(),
                precio: Number(productForm.querySelector('#Precio').value),
                nombre_categoria: (categoriasDinamicasProducto.find(item => item.tabla === productCategory.value) || {}).nombre_categoria || categoryOption.textContent,
                caracteristicas: Object.fromEntries(Array.from(productCategoryFields.querySelectorAll('input')).map(input => [
                    input.name.match(/^carac\[(.+)\]$/)?.[1] || input.name,
                    input.value
                ])),
                estado: (existingProduct && existingProduct.estado) || 'habilitado'
            };
            const selectedImage = productImageInput.files && productImageInput.files[0];
            product.imagen = result.imagen || (existingProduct && existingProduct.imagen) || '';
            return selectedImage ? readImageAsDataUrl(selectedImage).then(image => ({ ...product, imagen: image })) : Promise.resolve(product);
        }

        function createProductAction(action, id) {
            const button = document.createElement('button');
            button.type = 'button';
            button.className = `btn-action btn-${action}`;
            button.dataset.productAction = action;
            button.dataset.productId = String(id);
            const titles = { edit: 'Modificar Productos', delete: 'Eliminar Productos', view: 'Ver Producto' };
            const icons = { edit: 'fa-edit', delete: 'fa-trash', view: 'fa-eye' };
            button.title = titles[action];
            button.setAttribute('aria-label', titles[action]);
            const icon = document.createElement('i');
            icon.className = `fas ${icons[action]}`;
            button.appendChild(icon);
            return button;
        }

        function updateProductCard(product) {
            const grid = document.querySelector('.products-grid');
            const id = String(product.id_producto);
            let card = grid.querySelector(`.product-card[data-product-id="${id}"]`);
            if (!card) {
                card = document.createElement('div');
                card.className = 'product-card';
                card.dataset.productId = id;
                const imageFrame = document.createElement('div');
                imageFrame.className = 'product-image';
                const info = document.createElement('div');
                info.className = 'product-info';
                const name = document.createElement('h3');
                const category = document.createElement('p');
                category.className = 'product-category';
                const brand = document.createElement('p');
                brand.className = 'product-brand';
                const price = document.createElement('div');
                price.className = 'product-price';
                const estatus = document.createElement('button');
                estatus.type = 'button';
                estatus.className = 'product-estatus product-estatus-toggle';
                estatus.dataset.productAction = 'toggle-estatus';
                estatus.hidden = productModal.dataset.canModify !== 'true';
                const estatusLabel = document.createElement('span');
                estatusLabel.className = 'product-estatus product-estatus-label';
                estatusLabel.hidden = productModal.dataset.canModify === 'true';
                const stock = document.createElement('div');
                stock.className = 'product-stock';
                stock.innerHTML = '<span class="stock-label">Stock:</span> <span class="stock-value"></span>';
                const actions = document.createElement('div');
                actions.className = 'product-actions';
                const editButton = createProductAction('edit', id);
                editButton.hidden = productModal.dataset.canModify !== 'true';
                actions.append(editButton);
                const deleteButton = createProductAction('delete', id);
                deleteButton.hidden = productModal.dataset.canDelete !== 'true';
                actions.append(deleteButton);
                actions.append(createProductAction('view', id));
                info.append(name, category, brand, price, estatus, estatusLabel, stock, actions);
                card.append(imageFrame, info);
            }

            card.dataset.productId = id;
            const imageFrame = card.querySelector('.product-image');
            imageFrame.replaceChildren();
            if (product.imagen) {
                const image = document.createElement('img');
                image.src = product.imagen;
                image.alt = product.nombre_producto || 'Producto';
                image.className = 'product-img';
                imageFrame.appendChild(image);
            } else {
                const placeholder = document.createElement('div');
                placeholder.className = 'image-placeholder';
                placeholder.innerHTML = '<i class="fas fa-box"></i>';
                imageFrame.appendChild(placeholder);
            }

            const stockActual = Number(product.stock_actual ?? product.stock ?? 0);
            const stockMinimo = Number(product.stock_minimo || 0);
            if (stockActual <= stockMinimo || stockActual < 10) {
                const badge = document.createElement('span');
                badge.className = `product-badge ${stockActual <= stockMinimo ? 'low-stock' : 'critical'}`;
                badge.textContent = stockActual <= stockMinimo ? 'Stock Bajo' : 'Crítico';
                imageFrame.appendChild(badge);
            }

            card.querySelector('h3').textContent = product.nombre_producto || '';
            card.querySelector('.product-category').textContent = product.nombre_categoria || 'Sin categoría';
            card.querySelector('.product-brand').textContent = product.nombre_marca || 'Sin marca';
            card.querySelector('.product-price').textContent = `$${Number(product.precio || 0).toFixed(2)}`;

            // Estado del producto (habilitado/inhabilitado)
            const estadoProd = product.estado || 'habilitado';
            let estatusButton = card.querySelector('.product-estatus-toggle');
            let estatusLabel = card.querySelector('.product-estatus-label');
            if (!estatusButton || !estatusLabel) {
                estatusButton = document.createElement('button');
                estatusButton.type = 'button';
                estatusButton.className = 'product-estatus product-estatus-toggle';
                estatusButton.dataset.productAction = 'toggle-estatus';
                estatusLabel = document.createElement('span');
                estatusLabel.className = 'product-estatus product-estatus-label';
                const stockEl = card.querySelector('.product-stock');
                if (stockEl) stockEl.before(estatusButton, estatusLabel);
                else card.querySelector('.product-info')?.append(estatusButton, estatusLabel);
            }
            const estadoLabel = estadoProd === 'habilitado' ? 'Habilitado' : 'Inhabilitado';
            estatusButton.className = `product-estatus product-estatus-toggle ${estadoProd}`;
            estatusButton.dataset.estado = estadoProd;
            estatusButton.dataset.productId = id;
            estatusButton.title = estadoProd === 'habilitado'
                ? 'Clic para inhabilitar el producto'
                : 'Clic para habilitar el producto';
            estatusButton.innerHTML = `<i class="fas fa-power-off"></i> ${estadoLabel}`;
            estatusButton.hidden = productModal.dataset.canModify !== 'true';
            estatusLabel.className = `product-estatus product-estatus-label ${estadoProd}`;
            estatusLabel.textContent = estadoLabel;
            estatusLabel.hidden = productModal.dataset.canModify === 'true';
            card.classList.toggle('producto-inhabilitado', estadoProd !== 'habilitado');

            const stockValue = card.querySelector('.stock-value');
            stockValue.textContent = `${stockActual} unidades`;
            stockValue.className = `stock-value ${stockActual <= stockMinimo ? 'low' : stockActual < 10 ? 'critical' : stockActual > 30 ? 'high' : 'medium'}`;
            card.querySelectorAll('[data-product-id]').forEach(button => { button.dataset.productId = id; });
            if (!card.isConnected) {
                grid.querySelector('.no-products')?.remove();
                grid.appendChild(card);
            }
        }

        function updateAnalyticsProductOptions() {
            const selectedValue = analyticsProduct.value;
            analyticsProduct.replaceChildren(new Option('Seleccionar producto', ''));
            productosDisponibles.forEach(product => {
                analyticsProduct.add(new Option(product.nombre_producto || 'Producto', String(product.id_producto)));
            });
            analyticsProduct.value = productosDisponibles.some(product => String(product.id_producto) === selectedValue) ? selectedValue : '';
            proteccionSelectsProducto.refresh(analyticsProduct, analyticsProduct.value);
        }

        function updateStockSummary() {
            const total = productosDisponibles.length;
            const low = productosDisponibles.filter(product => Number(product.stock_actual ?? product.stock ?? 0) <= Number(product.stock_minimo || 0)).length;
            const stable = productosDisponibles.filter(product => {
                const stock = Number(product.stock_actual ?? product.stock ?? 0);
                return stock > Number(product.stock_minimo || 0) && stock < Number(product.stock_maximo || 0);
            }).length;
            const exceeded = productosDisponibles.filter(product => Number(product.stock_actual ?? product.stock ?? 0) >= Number(product.stock_maximo || 0)).length;
            const metrics = [low, stable, exceeded];
            const cards = document.querySelectorAll('.summary-card');
            metrics.forEach((value, index) => {
                const card = cards[index];
                if (!card) return;
                card.querySelector('.card-value').textContent = String(value);
                const percentage = total ? Math.round(value / total * 100) : 0;
                card.querySelector('.percentage').textContent = `${percentage}%`;
                card.querySelector('.circle').setAttribute('stroke-dasharray', `${percentage}, 100`);
            });
        }

        function updateCategorySummary() {
            const normalize = value => String(value || '')
                .normalize('NFD')
                .replace(/[\u0300-\u036f]/g, '')
                .toLowerCase()
                .replace(/[\s_-]+/g, '');
            document.querySelectorAll('.category-card').forEach(card => {
                const category = normalize(card.querySelector('h3').textContent);
                const count = productosDisponibles.filter(product => normalize(product.nombre_categoria) === category).length;
                card.querySelector('p').textContent = `${count} productos`;
            });
        }

        productForm.addEventListener('submit', async function (event) {
            event.preventDefault();
            if (!validateProductForm()) return;

            productCategoryTable.value = productCategory.value;
            const datos = new FormData(productForm);
            datos.set('tabla_categoria', productCategory.value);
            const submitButton = document.querySelector('#productModal .btn-save');
            const action = document.getElementById('productAction').value;
            const editing = action === 'modificar';
            const productId = document.getElementById('productId').value;
            const existingProduct = productosDisponibles.find(product => String(product.id_producto) === String(productId));
            if (submitButton) submitButton.disabled = true;
            try {
                const productDraft = await makeProductFromForm(existingProduct, productId, {});
                const resultado = await enviarAccionProducto(datos);
                const savedId = editing ? productId : resultado.id_producto;
                const savedProduct = {
                    ...productDraft,
                    id_producto: savedId,
                    imagen: resultado.imagen || productDraft.imagen
                };
                if (productModal.dataset.canConsult === 'true') {
                    const existingIndex = productosDisponibles.findIndex(product => String(product.id_producto) === String(savedId));
                    if (existingIndex < 0) productosDisponibles.unshift(savedProduct);
                    else productosDisponibles[existingIndex] = savedProduct;
                    productModal.dataset.products = JSON.stringify(productosDisponibles);
                    updateProductCard(savedProduct);
                    updateAnalyticsProductOptions();
                    updateStockSummary();
                    updateCategorySummary();
                }
                closeModal();
                await Swal.fire({
                    icon: 'success',
                    title: editing ? 'Producto modificado' : 'Producto registrado',
                    text: resultado.mensaje || resultado.message || 'Los cambios se guardaron correctamente.'
                });
                loadAnalytics();
            } catch (error) {
                Swal.fire({ icon: 'error', title: 'No se pudo guardar', text: error.message });
            } finally {
                if (submitButton) submitButton.disabled = false;
            }
        });

        async function deleteProduct(productId) {
            const confirmacion = await Swal.fire({
                icon: 'warning',
                title: '¿Eliminar producto?',
                text: 'La operación será validada por el sistema antes de aplicarse.',
                showCancelButton: true,
                confirmButtonText: 'Eliminar',
                cancelButtonText: 'Cancelar'
            });
            if (!confirmacion.isConfirmed) return;

            const datos = new FormData();
            datos.append('accion', 'eliminar');
            datos.append('id_producto', String(productId));
            try {
                const resultado = await enviarAccionProducto(datos);
                productosDisponibles = productosDisponibles.filter(product => String(product.id_producto) !== String(productId));
                productModal.dataset.products = JSON.stringify(productosDisponibles);
                Array.from(document.querySelectorAll('.product-card')).find(card => card.dataset.productId === String(productId))?.remove();
                if (!productosDisponibles.length) {
                    const empty = document.createElement('div');
                    empty.className = 'no-products';
                    empty.innerHTML = '<i class="fas fa-box-open"></i><p>No hay productos registrados en el sistema</p>';
                    document.querySelector('.products-grid').appendChild(empty);
                }
                updateAnalyticsProductOptions();
                updateStockSummary();
                updateCategorySummary();
                await Swal.fire({ icon: 'success', title: 'Producto eliminado', text: resultado.message || 'Se eliminó correctamente.' });
                loadAnalytics();
            } catch (error) {
                Swal.fire({ icon: 'error', title: 'No se pudo eliminar', text: error.message });
            }
        }

        async function toggleProductEstatus(productId, button) {
            const producto = productosDisponibles.find(item => String(item.id_producto) === String(productId));
            if (!producto) return;
            const estadoActual = producto.estado || 'habilitado';
            const nuevoEstado = estadoActual === 'habilitado' ? 'inhabilitado' : 'habilitado';
            if (button) button.disabled = true;
            try {
                const datos = new FormData();
                datos.append('accion', 'cambiar_estatus');
                datos.append('id_producto', String(productId));
                datos.append('nuevo_estatus', nuevoEstado);
                const resultado = await enviarAccionProducto(datos);
                producto.estado = nuevoEstado;
                productModal.dataset.products = JSON.stringify(productosDisponibles);
                updateProductCard(producto);
                await Swal.fire({
                    icon: 'success',
                    title: 'Estatus actualizado',
                    text: resultado.message || `El producto ahora está ${nuevoEstado}.`,
                    timer: 2000,
                    showConfirmButton: false
                });
            } catch (error) {
                Swal.fire({ icon: 'error', title: 'No se pudo cambiar el estatus', text: error.message });
            } finally {
                if (button) button.disabled = false;
            }
        }

        function viewProduct(productId) {
            const producto = productosDisponibles.find(item => Number(item.id_producto) === Number(productId));
            if (!producto) return;

            const setDetail = (id, value) => {
                document.getElementById(id).textContent = value === null || value === undefined || value === '' ? '-' : String(value);
            };

            document.getElementById('detailProductTitle').textContent = producto.nombre_producto || 'Detaller Productos';
            setDetail('detailProductId', producto.id_producto);
            setDetail('detailProductName', producto.nombre_producto);
            setDetail('detailProductCategory', producto.nombre_categoria);
            setDetail('detailProductModel', producto.nombre_modelo);
            setDetail('detailProductBrand', producto.nombre_marca);
            setDetail('detailProductPrice', `$${Number(producto.precio || 0).toFixed(2)}`);
            setDetail('detailProductStock', producto.stock_actual ?? producto.stock);
            setDetail('detailProductMinStock', producto.stock_minimo);
            setDetail('detailProductMaxStock', producto.stock_maximo);
            setDetail('detailProductSerial', producto.serial);
            setDetail('detailProductStatus', producto.estado);
            setDetail('detailProductDescription', producto.descripcion_producto);
            setDetail('detailProductWarranty', producto.clausula_garantia);

            const image = document.getElementById('detailProductImage');
            const placeholder = document.getElementById('detailProductImagePlaceholder');
            if (producto.imagen) {
                image.src = producto.imagen;
                image.hidden = false;
                placeholder.hidden = true;
            } else {
                image.removeAttribute('src');
                image.hidden = true;
                placeholder.hidden = false;
            }

            const characteristics = document.getElementById('detailProductCharacteristics');
            characteristics.replaceChildren();
            Object.entries(producto.caracteristicas || {}).forEach(([name, value]) => {
                if (['id', 'id_producto'].includes(name)) return;
                const item = document.createElement('div');
                item.className = 'product-detail';
                const label = document.createElement('span');
                label.textContent = name.replace(/_/g, ' ');
                const detailValue = document.createElement('strong');
                detailValue.textContent = value === null || value === '' ? '-' : String(value);
                item.append(label, detailValue);
                characteristics.appendChild(item);
            });

            productDetailsModal.style.display = 'block';
            productDetailsModal.setAttribute('aria-hidden', 'false');
        }

        function closeProductDetails() {
            productDetailsModal.style.display = 'none';
            productDetailsModal.setAttribute('aria-hidden', 'true');
        }

        function openFilterModal() {
            Swal.fire({
                title: 'Filtrar productos',
                input: 'text',
                inputPlaceholder: 'Nombre, categoría, modelo o marca',
                showCancelButton: true,
                confirmButtonText: 'Filtrar',
                cancelButtonText: 'Limpiar'
            }).then(result => {
                const filtro = result.isConfirmed ? (result.value || '').trim().toLocaleLowerCase() : '';
                document.querySelectorAll('.product-card').forEach(card => {
                    card.hidden = filtro !== '' && !card.textContent.toLocaleLowerCase().includes(filtro);
                });
            });
        }

        function clearProductForm() {
            const action = document.getElementById('productAction').value;
            const productId = document.getElementById('productId').value;
            productForm.reset();
            document.getElementById('productAction').value = action;
            document.getElementById('productId').value = productId;
            productCategoryFields.replaceChildren();
            productCategoryTable.value = '';
            showProductImagePreview('');
            clearTemporaryProductImageUrl();
            limpiarValidacionesFormulario(productFormConfig);
        }

        document.addEventListener('click', function (event) {
            const button = event.target.closest('[data-product-action]');
            if (!button) return;

            const productId = button.dataset.productId;
            switch (button.dataset.productAction) {
                case 'register':
                    openModal('registrar');
                    break;
                case 'edit':
                    openModal('editar', productId);
                    break;
                case 'delete':
                    deleteProduct(productId);
                    break;
                case 'toggle-estatus':
                    toggleProductEstatus(productId, button);
                    break;
                case 'view':
                    viewProduct(productId);
                    break;
                case 'filter':
                    openFilterModal();
                    break;
                case 'clear':
                    clearProductForm();
                    break;
            }
        });

        const analyticsProduct = document.getElementById('analyticsProduct');
        const analyticsCategory = document.getElementById('analyticsCategory');
        const analyticsFrequency = document.getElementById('analyticsFrequency');
        const analyticsHorizon = document.getElementById('analyticsHorizon');
        const analyticsStatus = document.getElementById('analyticsStatus');
        const analyticsResults = document.getElementById('analyticsResults');
        const analyticsKpis = document.getElementById('analyticsKpis');
        const analyticsRecommendations = document.getElementById('analyticsRecommendations');
        const analyticsCanvas = document.getElementById('analyticsChart');
        const cainAssistant = document.getElementById('cainAssistant');
        const cainPortrait = document.getElementById('cainPortrait');
        const cainPortraitFrame = document.getElementById('cainPortraitFrame');
        const cainMessage = document.getElementById('cainMessage');
        const cainFrozenStock = document.getElementById('cainFrozenStock');
        const cainFrozenProducts = document.getElementById('cainFrozenProducts');
        const cainMoodImages = cainAssistant ? JSON.parse(cainAssistant.dataset.images || '{}') : {};
        let analyticsChart = null;
        let analyticsActivated = false;
        let globalFrozenProducts = null;
        let globalStrategicCombos = [];

        function setCainMood(mood, message) {
            if (!cainAssistant) return;
            cainAssistant.dataset.mood = mood;
            cainMessage.textContent = message;
            const imagePath = cainMoodImages[mood];
            if (imagePath) {
                cainPortrait.src = imagePath;
                cainPortrait.hidden = false;
                cainPortraitFrame.querySelector('.cain-fallback').hidden = true;
            } else {
                cainPortrait.hidden = true;
                cainPortraitFrame.querySelector('.cain-fallback').hidden = false;
            }
        }

        function renderFrozenProducts(products) {
            if (!cainFrozenStock || !cainFrozenProducts) return;
            cainFrozenProducts.replaceChildren();
            if (!Array.isArray(products) || products.length === 0) {
                cainFrozenStock.hidden = true;
                return;
            }

            products.forEach(product => {
                const item = document.createElement('li');
                const stock = Number(product.stock_actual);
                const excess = Number(product.stock_excedente);
                const rotation = Number(product.rotacion_mensual);
                const lastSale = Number(product.dias_sin_venta);
                const details = [
                    Number.isFinite(stock) ? `${stock} en stock` : null,
                    Number.isFinite(excess) ? `${excess} sobre el mínimo` : null,
                    Number.isFinite(rotation) ? `rotación ${rotation.toFixed(2)}/mes` : null,
                    Number.isFinite(lastSale) ? `${lastSale} días sin venta` : null
                ].filter(Boolean);
                item.textContent = `${product.nombre || 'Producto'}${details.length ? ` · ${details.join(' · ')}` : ''}`;
                cainFrozenProducts.appendChild(item);
            });
            cainFrozenStock.hidden = false;
        }

        if (cainPortrait) {
            cainPortrait.addEventListener('error', function () {
                this.hidden = true;
                cainPortraitFrame.querySelector('.cain-fallback').hidden = false;
            });
        }
        setCainMood('alegre', 'Buenos días, Mi señor@. Estoy listo para analizar el inventario.');

        function setAnalyticsStatus(message, type = '') {
            analyticsStatus.textContent = message;
            analyticsStatus.className = `analytics-status ${type}`.trim();
        }

        async function postAnalytics(action, values = {}) {
            const form = new FormData();
            form.append('accion', action);
            Object.entries(values).forEach(([key, value]) => form.append(key, String(value)));
            const response = await fetch(window.location.href, { method: 'POST', body: form });
            let result;
            try {
                result = JSON.parse(await response.text());
            } catch {
                throw new Error('El servidor devolvió una respuesta no JSON. Revise los errores PHP del controlador.');
            }
            if (!response.ok) {
                throw new Error(result.detail || result.message || 'No se pudo completar la solicitud.');
            }
            return result;
        }

        const cainFeedbackReasonLabels = {
            productos_no_adecuados: 'Los productos no son adecuados para combinarlos',
            descuento_alto: 'El descuento sugerido es demasiado alto',
            cantidad_inadecuada: 'La cantidad o proporción no es adecuada',
            combo_existente: 'Ya existe un combo similar',
            otro: 'Otro motivo'
        };

        async function requestCainFeedbackReason() {
            const reasonForm = document.createElement('div');
            reasonForm.className = 'analytics-feedback-reason-form';
            const introduction = document.createElement('p');
            introduction.textContent = 'Lamento si mi sugerencia no fue de su agrado, Mi señor@. ¿Podría indicarme qué no le convence?';
            const reasonLabel = document.createElement('label');
            reasonLabel.textContent = '¿Cuál es el motivo principal?';
            const reasonSelect = document.createElement('select');
            reasonSelect.setAttribute('aria-label', 'Motivo principal del rechazo');
            const placeholder = document.createElement('option');
            placeholder.value = '';
            placeholder.textContent = 'Seleccione un motivo';
            placeholder.disabled = true;
            placeholder.selected = true;
            reasonSelect.appendChild(placeholder);
            Object.entries(cainFeedbackReasonLabels).forEach(([value, label]) => {
                const option = document.createElement('option');
                option.value = value;
                option.textContent = label;
                reasonSelect.appendChild(option);
            });
            proteccionSelectsProducto.proteger([reasonSelect]);

            const detailLabel = document.createElement('label');
            detailLabel.textContent = 'Detalle opcional';
            const reasonInput = document.createElement('textarea');
            reasonInput.maxLength = 500;
            reasonInput.placeholder = 'Si lo desea, agregue un comentario…';
            reasonInput.setAttribute('aria-label', 'Detalle del rechazo');
            reasonForm.append(introduction, reasonLabel, reasonSelect, detailLabel, reasonInput);

            const response = await Swal.fire({
                title: 'CAIN · Su opinión',
                html: reasonForm,
                imageUrl: cainMoodImages.triste,
                imageWidth: 112,
                imageHeight: 112,
                imageAlt: 'CAIN triste',
                showCancelButton: true,
                confirmButtonText: 'Enviar respuesta',
                cancelButtonText: 'Cancelar',
                focusConfirm: false,
                preConfirm: () => {
                    if (!reasonSelect.value) {
                        Swal.showValidationMessage('Seleccione el motivo principal para continuar.');
                        return false;
                    }
                    const reason = reasonInput.value.trim();
                    if (reasonSelect.value === 'otro' && !reason) {
                        Swal.showValidationMessage('Describa brevemente el otro motivo.');
                        return false;
                    }
                    return { reasonCode: reasonSelect.value, reason };
                }
            });
            if (response.isConfirmed) {
                return {
                    submitted: true,
                    reasonCode: response.value.reasonCode,
                    reason: response.value.reason
                };
            }
            return { submitted: false, reasonCode: '', reason: '' };
        }

        async function postControllerAction(url, values) {
            const form = new FormData();
            Object.entries(values).forEach(([key, value]) => {
                if (Array.isArray(value)) {
                    value.forEach((item, index) => {
                        Object.entries(item).forEach(([itemKey, itemValue]) => {
                            form.append(`${key}[${index}][${itemKey}]`, String(itemValue));
                        });
                    });
                } else {
                    form.append(key, String(value));
                }
            });
            const response = await fetch(url, { method: 'POST', body: form });
            let result;
            try {
                result = JSON.parse(await response.text());
            } catch {
                throw new Error('El servidor devolvió una respuesta no JSON.');
            }
            if (!response.ok || result.status === 'error') {
                throw new Error(result.message || 'No se pudo completar la solicitud.');
            }
            return result;
        }

        function cainAlertOptions(mood, title, text, options = {}) {
            setCainMood(mood, text);
            const alertOptions = {
                title,
                text,
                imageUrl: cainMoodImages[mood],
                imageWidth: 112,
                imageHeight: 112,
                imageAlt: `CAIN ${mood}`,
                confirmButtonText: 'Entendido',
                ...options
            };
            if (Object.prototype.hasOwnProperty.call(options, 'html')) delete alertOptions.text;
            return Swal.fire(alertOptions);
        }

        function isCatalogComboNameValid(name) {
            const namePattern = /^[\p{L}\p{N}][\p{L}\p{N}\s._'-]{0,99}$/u;
            const forbiddenPatterns = [
                /<\s*\/?\s*[a-z!][^>]*>/i,
                /\bjavascript\s*:|\bon[a-z]+\s*=/i,
                /(?:\b(?:union\s+select|select\s+.+\s+from|insert\s+into|update\s+\w+\s+set|delete\s+from|drop\s+(?:table|database))\b|--|\/\*|\*\/|\b(?:or|and)\b\s+['"]?[\w'"]+\s*=\s*['"]?[\w'"]+)/i
            ];
            return namePattern.test(name) && !forbiddenPatterns.some(pattern => pattern.test(name));
        }

        async function requestSuggestedComboName() {
            setCainMood('pensativo', 'Excelente elección, Mi señor@. ¿Qué nombre desea darle a este nuevo combo antes de registrarlo?');
            const result = await Swal.fire({
                title: 'CAIN · Nuevo combo',
                html: '<p class="cain-swal-message">Excelente elección, Mi señor@. ¿Qué nombre desea darle a este nuevo combo antes de registrarlo?</p>',
                imageUrl: cainMoodImages.pensativo,
                imageWidth: 112,
                imageHeight: 112,
                imageAlt: 'CAIN pensativo',
                input: 'text',
                inputPlaceholder: 'Nombre del combo',
                inputAttributes: { maxlength: '100', autocomplete: 'off', 'aria-label': 'Nombre del combo' },
                showCancelButton: true,
                confirmButtonText: 'Continuar',
                cancelButtonText: 'Cancelar',
                inputValidator: value => {
                    const name = String(value || '').trim();
                    if (!name) return 'El nombre del combo es obligatorio.';
                    if (!isCatalogComboNameValid(name)) {
                        return 'Use entre 1 y 100 caracteres: letras, números, espacios, punto, guion, apóstrofo o guion bajo.';
                    }
                    return undefined;
                },
                preConfirm: async value => {
                    const name = String(value || '').trim();
                    try {
                        const validation = await postControllerAction('?pagina=combo', {
                            accion: 'validar_nombre_combo',
                            nombre_combo: name
                        });
                        if (validation.status !== 'success') {
                            Swal.getImage()?.setAttribute('src', cainMoodImages.triste || '');
                            Swal.showValidationMessage(validation.message || 'Ese nombre no está disponible.');
                            return false;
                        }
                        return name;
                    } catch (error) {
                        Swal.getImage()?.setAttribute('src', cainMoodImages.triste || '');
                        Swal.showValidationMessage(error.message);
                        return false;
                    }
                }
            });
            return result.isConfirmed ? result.value : null;
        }

        async function showExistingSuggestedCombo(combo) {
            const message = 'Un momento, Mi señor@. Según mis registros, ya existe un combo con exactamente estos mismos productos. En lugar de duplicarlo, debemos analizar cómo ha sido recibido por el público: comparemos sus ventas actuales para verificar si conviene ajustar el descuento o decidir si desea habilitarlo o deshabilitarlo.';
            const content = document.createElement('div');
            content.className = 'cain-duplicate-dialog';
            const messageElement = document.createElement('p');
            messageElement.textContent = message;
            const comboName = document.createElement('strong');
            comboName.textContent = combo.nombre_combo;
            const comboInfo = document.createElement('p');
            comboInfo.append('Combo existente: ', comboName);
            const actions = document.createElement('div');
            actions.className = 'cain-duplicate-actions';
            const availableActions = [['estadisticas', 'Ver ventas del combo']];
            if (document.getElementById('analyticsActions').dataset.canCreateCombo === '1') {
                availableActions.push(
                    ['descuento', 'Ajustar descuento'],
                    ['estado', Number(combo.activo) === 1 ? 'Deshabilitar combo' : 'Habilitar combo']
                );
            }
            availableActions.forEach(([action, label]) => {
                const actionButton = document.createElement('button');
                actionButton.type = 'button';
                actionButton.className = 'cain-duplicate-action';
                actionButton.dataset.action = action;
                actionButton.textContent = label;
                actions.appendChild(actionButton);
            });
            content.append(messageElement, comboInfo, actions);

            await Swal.fire({
                title: 'CAIN · Combo ya registrado',
                html: content,
                imageUrl: cainMoodImages.pensativo,
                imageWidth: 112,
                imageHeight: 112,
                imageAlt: 'CAIN pensativo',
                showConfirmButton: false,
                showCloseButton: true,
                didOpen: () => {
                    actions.querySelectorAll('button').forEach(actionButton => {
                        actionButton.addEventListener('click', async () => {
                            const action = actionButton.dataset.action;
                            actionButton.disabled = true;
                            Swal.close();
                            try {
                                if (action === 'estadisticas') await showSuggestedComboStatistics(combo);
                                if (action === 'descuento') await adjustExistingComboDiscount(combo);
                                if (action === 'estado') await toggleExistingCombo(combo);
                            } catch (error) {
                                await cainAlertOptions('triste', 'No se pudo completar la acción', error.message);
                            }
                        });
                    });
                }
            });
        }

        async function showSuggestedComboStatistics(combo) {
            const response = await postControllerAction('?pagina=combo', {
                accion: 'obtener_estadisticas_combo',
                id_combo: combo.id_combo
            });
            const stats = response.estadisticas || {};
            const details = document.createElement('div');
            const intro = document.createElement('p');
            intro.textContent = `Ventas registradas de «${combo.nombre_combo}»:`;
            const list = document.createElement('ul');
            [
                `Facturas pagadas: ${Number(stats.facturas || 0).toLocaleString('es-VE')}`,
                `Unidades de componentes: ${Number(stats.unidades_componentes || 0).toLocaleString('es-VE')}`,
                `Ingresos registrados: ${Number(stats.ingresos || 0).toLocaleString('es-VE', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`
            ].forEach(text => {
                const item = document.createElement('li');
                item.textContent = text;
                list.appendChild(item);
            });
            details.append(intro, list);
            await cainAlertOptions('pensativo', 'Ventas del combo', '', { html: details });
        }

        async function adjustExistingComboDiscount(combo) {
            const response = await Swal.fire({
                title: 'CAIN · Ajustar descuento',
                text: `El descuento actual de «${combo.nombre_combo}» es ${combo.descuento}%.`,
                imageUrl: cainMoodImages.pensativo,
                imageWidth: 112,
                imageHeight: 112,
                imageAlt: 'CAIN pensativo',
                input: 'number',
                inputValue: combo.descuento,
                inputAttributes: { min: '0', max: '100', step: '0.01', 'aria-label': 'Nuevo descuento porcentual' },
                showCancelButton: true,
                confirmButtonText: 'Guardar descuento',
                cancelButtonText: 'Cancelar',
                inputValidator: value => {
                    const discount = String(value || '');
                    if (!/^\d{1,3}(?:\.\d{1,2})?$/.test(discount) || Number(discount) > 100) {
                        return 'Ingresa un descuento entre 0 y 100, con hasta dos decimales.';
                    }
                    return undefined;
                }
            });
            if (!response.isConfirmed) return;

            const detailsResponse = await postControllerAction('?pagina=catalogo', {
                accion: 'obtener_detalles_combo',
                id_combo: combo.id_combo
            });
            const profitabilityResponse = await postControllerAction('?pagina=catalogo', {
                accion: 'analizar_rentabilidad_combo',
                id_combo: combo.id_combo,
                descuento: response.value
            });
            const profitability = profitabilityResponse.analisis;
            const analysisContent = document.createElement('div');
            const introduction = document.createElement('p');
            introduction.textContent = profitability.genera_perdida
                ? 'Cuidado, Mi señor@: con este descuento al menos un producto quedaría por debajo del costo unitario de su última recepción.'
                : !profitability.costos_completos
                    ? 'Mi señor@, faltan costos de recepción para verificar todos los productos. Revise el detalle antes de continuar.'
                    : 'Según las recepciones registradas, el descuento no dejaría el combo por debajo de su costo de compra.';
            analysisContent.appendChild(introduction);
            const tableWrapper = document.createElement('div');
            tableWrapper.className = 'analytics-profitability-table-wrap';
            const comparisonTable = document.createElement('table');
            comparisonTable.className = 'analytics-profitability-table';
            const caption = document.createElement('caption');
            caption.textContent = 'Comparativa por producto. Margen unitario = precio con descuento menos costo de recepción.';
            comparisonTable.appendChild(caption);

            const tableHead = document.createElement('thead');
            const headerRow = document.createElement('tr');
            ['Producto', 'Cant.', 'Precio actual', 'Costo recepción', 'Precio con descuento', 'Margen unitario', 'Resultado']
                .forEach(label => {
                    const header = document.createElement('th');
                    header.scope = 'col';
                    header.textContent = label;
                    headerRow.appendChild(header);
                });
            tableHead.appendChild(headerRow);
            comparisonTable.appendChild(tableHead);

            const tableBody = document.createElement('tbody');
            let totalQuantity = 0;
            profitability.productos.forEach(product => {
                totalQuantity += Number(product.cantidad) || 0;
                const hasCost = product.costo_recepcion_unitario !== null;
                const difference = hasCost
                    ? Math.round((Number(product.precio_con_descuento_unitario) - Number(product.costo_recepcion_unitario)) * 100) / 100
                    : null;
                const row = document.createElement('tr');
                row.className = !hasCost
                    ? 'is-unknown'
                    : difference < 0
                        ? 'is-loss'
                        : difference === 0
                            ? 'is-break-even'
                            : 'is-profitable';

                const nameCell = document.createElement('th');
                nameCell.scope = 'row';
                nameCell.textContent = product.nombre;
                row.appendChild(nameCell);

                const quantityCell = document.createElement('td');
                quantityCell.textContent = String(product.cantidad);
                row.appendChild(quantityCell);

                [
                    product.precio_venta_unitario,
                    product.costo_recepcion_unitario,
                    product.precio_con_descuento_unitario
                ].forEach((value, index) => {
                    const cell = document.createElement('td');
                    cell.textContent = value === null ? 'Sin dato' : formatMoney(value);
                    if (index === 1 && hasCost && product.fecha_ultima_recepcion) {
                        const date = document.createElement('small');
                        date.textContent = `Última: ${product.fecha_ultima_recepcion}`;
                        cell.appendChild(date);
                    }
                    row.appendChild(cell);
                });

                const differenceCell = document.createElement('td');
                differenceCell.textContent = difference === null
                    ? 'Sin dato'
                    : `${difference > 0 ? '+' : difference < 0 ? '−' : ''}${formatMoney(Math.abs(difference))}`;
                row.appendChild(differenceCell);

                const statusCell = document.createElement('td');
                statusCell.textContent = !hasCost
                    ? 'Sin recepción'
                    : difference < 0
                        ? 'Bajo costo'
                        : difference === 0
                            ? 'En equilibrio'
                            : 'Sobre costo';
                row.appendChild(statusCell);
                tableBody.appendChild(row);
            });
            comparisonTable.appendChild(tableBody);

            const tableFoot = document.createElement('tfoot');
            const totalsRow = document.createElement('tr');
            const totalsLabel = document.createElement('th');
            totalsLabel.colSpan = 2;
            totalsLabel.scope = 'row';
            totalsLabel.textContent = `Totales del combo (${totalQuantity} unidades)`;
            totalsRow.appendChild(totalsLabel);
            [
                profitability.precio_base_combo,
                profitability.costo_total_recepcion,
                profitability.ingreso_proyectado,
                profitability.ganancia_bruta_proyectada
            ].forEach(value => {
                const cell = document.createElement('td');
                cell.textContent = value === null ? 'Sin dato' : formatMoney(value);
                totalsRow.appendChild(cell);
            });
            const totalStatus = document.createElement('td');
            totalStatus.textContent = profitability.genera_perdida
                ? 'Revisar pérdidas'
                : !profitability.costos_completos
                    ? 'Incompleto'
                    : 'Con margen';
            totalsRow.appendChild(totalStatus);
            tableFoot.appendChild(totalsRow);
            comparisonTable.appendChild(tableFoot);
            tableWrapper.appendChild(comparisonTable);
            analysisContent.appendChild(tableWrapper);

            const summary = document.createElement('p');
            summary.textContent = `Ingreso proyectado con ${response.value}% de descuento: ${formatMoney(profitability.ingreso_proyectado)}.`;
            analysisContent.appendChild(summary);

            const hasIncompleteCosts = !profitability.costos_completos;
            const causesLoss = profitability.genera_perdida;
            if (profitability.costos_completos) {
                const margin = document.createElement('p');
                margin.textContent = `Costo total según las últimas recepciones habilitadas: ${formatMoney(profitability.costo_total_recepcion)}. Ganancia bruta proyectada: ${formatMoney(profitability.ganancia_bruta_proyectada)}.`;
                analysisContent.appendChild(margin);

                const breakEven = document.createElement('p');
                if (profitability.descuento_maximo_sin_perdidas < 0) {
                    breakEven.textContent = 'El precio actual de al menos un producto ya está por debajo de su costo de recepción, incluso sin aplicar descuento.';
                } else {
                    breakEven.textContent = `Descuento máximo aproximado antes de que algún producto quede por debajo del costo: ${displayMetric(profitability.descuento_maximo_sin_perdidas, '%')}.`;
                }
                analysisContent.appendChild(breakEven);
            } else {
                const missingCosts = document.createElement('p');
                missingCosts.textContent = 'No encontré recepciones habilitadas para todos los productos. No puedo confirmar la rentabilidad total del combo.';
                analysisContent.appendChild(missingCosts);
            }
            const note = document.createElement('p');
            note.textContent = 'El cálculo considera precios actuales y costo unitario de la última recepción habilitada; no incluye impuestos ni otros gastos operativos.';
            analysisContent.appendChild(note);

            const riskConfirmation = await Swal.fire({
                title: causesLoss
                    ? 'CAIN · Advertencia de pérdidas'
                    : hasIncompleteCosts
                        ? 'CAIN · Rentabilidad no confirmada'
                        : 'CAIN · Análisis de rentabilidad',
                html: analysisContent,
                imageUrl: causesLoss || hasIncompleteCosts ? cainMoodImages.triste : cainMoodImages.pensativo,
                imageWidth: 112,
                imageHeight: 112,
                imageAlt: causesLoss || hasIncompleteCosts ? 'CAIN triste' : 'CAIN pensativo',
                width: 'min(980px, 96vw)',
                showCancelButton: true,
                confirmButtonText: causesLoss || hasIncompleteCosts ? 'Guardar de todos modos' : 'Confirmar descuento',
                cancelButtonText: 'Revisar descuento'
            });
            if (!riskConfirmation.isConfirmed) return;

            const form = new FormData();
            form.append('accion', 'actualizar_combo');
            form.append('id_combo', String(combo.id_combo));
            form.append('nombre_combo', combo.nombre_combo);
            const updatedDescription = (combo.descripcion || 'Combo actualizado desde CAIN.')
                .replace(/Descuento aplicado:\s*[\d.,]+\s*%/gi, `Descuento aplicado: ${response.value}%`);
            form.append('descripcion', updatedDescription);
            form.append('descuento', String(response.value));
            (detailsResponse.detalles || []).forEach((detail, index) => {
                form.append(`productos[${index}][id]`, String(detail.id_producto));
                form.append(`productos[${index}][cantidad]`, String(detail.cantidad));
            });
            const updateResponse = await fetch('?pagina=catalogo', { method: 'POST', body: form });
            const result = JSON.parse(await updateResponse.text());
            if (!updateResponse.ok || result.status !== 'success') {
                throw new Error(result.message || 'No se pudo actualizar el descuento.');
            }
            await cainAlertOptions('entusiasmado', 'Descuento actualizado', `He actualizado el descuento de «${combo.nombre_combo}» al ${response.value}%, Mi señor@.`);
        }

        function formatMoney(value) {
            return Number(value).toLocaleString('es-VE', {
                minimumFractionDigits: 2,
                maximumFractionDigits: 2
            });
        }

        async function toggleExistingCombo(combo) {
            const response = await postControllerAction('?pagina=catalogo', {
                accion: 'cambiar_estado_combo',
                id_combo: combo.id_combo
            });
            const enabled = Number(response.nuevo_estado) === 1;
            await cainAlertOptions(
                enabled ? 'entusiasmado' : 'pensativo',
                enabled ? 'Combo habilitado' : 'Combo deshabilitado',
                `El combo «${combo.nombre_combo}» ahora está ${enabled ? 'habilitado' : 'deshabilitado'}, Mi señor@.`
            );
        }

        function displayMetric(value, suffix = '') {
            if (value === null || value === undefined || !Number.isFinite(Number(value))) {
                return 'No disponible';
            }
            return `${Number(value).toLocaleString('es-VE', { maximumFractionDigits: 2 })}${suffix}`;
        }

        function renderStrategicExplanation(explanation) {
            const sectionDefinitions = {
                'PROBLEMA IDENTIFICADO': { title: 'Problema de inventario', key: 'problem' },
                'SOLUCIÓN ESTRATÉGICA': { title: 'Propuesta de combo', key: 'solution' },
                'EVIDENCIA HISTÓRICA': { title: 'Evidencia de ventas', key: 'evidence' },
                'ANÁLISIS DE MERCADO': { title: 'Análisis de mercado', key: 'evidence' },
                'IMPACTO FINANCIERO': { title: 'Impacto esperado', key: 'impact' },
                'RECOMENDACIÓN DE EJECUCIÓN': { title: 'Cómo ponerlo en marcha', key: 'execution' },
                'MÉTRICAS DE SEGUIMIENTO': { title: 'Seguimiento', key: 'metrics' }
            };
            const grid = document.createElement('div');
            grid.className = 'analytics-explanation-grid';
            const sections = String(explanation || '').split(/\n(?=[^\n]*\*\*[^*]+:\*\*)/);

            sections.forEach(sectionText => {
                const match = sectionText.match(/^([^\n]*?)\*\*([^*]+):\*\*\s*([\s\S]*)$/);
                if (!match) return;
                const definition = sectionDefinitions[match[2]];
                const section = document.createElement('section');
                section.className = 'analytics-explanation-section';
                section.dataset.section = definition?.key || 'details';
                const heading = document.createElement('h5');
                const icon = document.createElement('span');
                icon.className = 'analytics-explanation-icon';
                icon.setAttribute('aria-hidden', 'true');
                icon.textContent = match[1].trim();
                heading.append(icon, document.createTextNode(definition?.title || match[2]));
                const content = document.createElement('p');
                content.textContent = match[3].trim();
                section.append(heading, content);
                grid.appendChild(section);
            });

            if (!grid.childElementCount) {
                const fallback = document.createElement('section');
                fallback.className = 'analytics-explanation-section';
                const content = document.createElement('p');
                content.textContent = explanation || 'Consulte los datos de inventario para conocer más detalles.';
                fallback.appendChild(content);
                grid.appendChild(fallback);
            }
            return grid;
        }

        function renderExistingComboCard(combo) {
            const panel = document.createElement('section');
            panel.className = 'analytics-existing-combo';
            const heading = document.createElement('h5');
            heading.textContent = `Combo registrado: ${combo.nombre_combo}`;
            const status = document.createElement('span');
            status.className = `analytics-existing-combo-status ${Number(combo.activo) === 1 ? 'is-active' : 'is-inactive'}`;
            status.textContent = Number(combo.activo) === 1 ? 'Habilitado' : 'Deshabilitado';
            const description = document.createElement('p');
            const currentDiscountLabel = `Descuento actual: ${displayMetric(combo.descuento, '%')}`;
            description.textContent = (combo.descripcion || 'Sin descripción registrada.')
                .replace(/Descuento aplicado:\s*[\d.,]+\s*%/gi, currentDiscountLabel);

            const products = document.createElement('ul');
            products.className = 'analytics-existing-combo-products';
            (combo.productos || []).forEach(product => {
                const line = document.createElement('li');
                line.textContent = `${product.cantidad} × ${product.nombre_producto}`;
                products.appendChild(line);
            });

            const stats = combo.ventas || {};
            const metrics = document.createElement('div');
            metrics.className = 'analytics-existing-combo-metrics';
            [
                ['Descuento', displayMetric(combo.descuento, '%')],
                ['Facturas pagadas', Number(stats.facturas || 0).toLocaleString('es-VE')],
                ['Unidades de componentes', Number(stats.unidades_componentes || 0).toLocaleString('es-VE')],
                ['Ingresos registrados', Number(stats.ingresos || 0).toLocaleString('es-VE', { minimumFractionDigits: 2, maximumFractionDigits: 2 })]
            ].forEach(([label, value]) => {
                const metric = document.createElement('div');
                metric.className = 'analytics-existing-combo-metric';
                const metricLabel = document.createElement('span');
                metricLabel.textContent = label;
                const metricValue = document.createElement('strong');
                metricValue.textContent = value;
                metric.append(metricLabel, metricValue);
                metrics.appendChild(metric);
            });

            panel.append(heading, status, description, products, metrics);
            if (document.getElementById('analyticsActions').dataset.canCreateCombo === '1') {
                const actions = document.createElement('div');
                actions.className = 'analytics-existing-combo-actions';
                [
                    ['descuento', 'Ajustar descuento'],
                    ['estado', Number(combo.activo) === 1 ? 'Deshabilitar combo' : 'Habilitar combo']
                ].forEach(([action, label]) => {
                    const button = document.createElement('button');
                    button.type = 'button';
                    button.className = 'analytics-existing-combo-action';
                    button.textContent = label;
                    button.addEventListener('click', async () => {
                        button.disabled = true;
                        try {
                            if (action === 'descuento') await adjustExistingComboDiscount(combo);
                            else await toggleExistingCombo(combo);
                            await loadAnalytics();
                        } catch (error) {
                            await cainAlertOptions('triste', 'No se pudo actualizar el combo', error.message);
                        } finally {
                            button.disabled = false;
                        }
                    });
                    actions.appendChild(button);
                });
                panel.appendChild(actions);
            }
            return panel;
        }

        function renderAnalyticsChart(data) {
            if (typeof Chart === 'undefined') {
                setAnalyticsStatus('Chart.js no está disponible; los datos del análisis sí se recibieron.', 'error');
                return;
            }
            const historical = Array.isArray(data.historico) ? data.historico : [];
            const forecast = Array.isArray(data.prediccion) ? data.prediccion : [];
            const labels = [...historical.map(item => item.fecha), ...forecast.map(item => item.fecha)];
            const empty = Array(historical.length).fill(null);
            const missingForecast = Array(forecast.length).fill(null);
            const datasets = [
                {
                    label: 'Ventas reales',
                    data: [...historical.map(item => item.valor), ...missingForecast],
                    borderColor: '#2563eb',
                    backgroundColor: '#2563eb',
                    borderWidth: 2,
                    pointRadius: 1,
                    tension: 0.2
                },
                {
                    label: 'Demanda estimada',
                    data: [...empty, ...forecast.map(item => item.valor)],
                    borderColor: '#f97316',
                    backgroundColor: '#f97316',
                    borderWidth: 2,
                    borderDash: [7, 5],
                    pointRadius: 1,
                    tension: 0.2
                },
                {
                    label: 'Límite inferior',
                    data: [...empty, ...forecast.map(item => item.limite_inferior)],
                    borderColor: 'rgba(249, 115, 22, 0)',
                    pointRadius: 0,
                    fill: false
                },
                {
                    label: 'Intervalo estimado',
                    data: [...empty, ...forecast.map(item => item.limite_superior)],
                    borderColor: 'rgba(249, 115, 22, 0)',
                    backgroundColor: 'rgba(249, 115, 22, 0.15)',
                    pointRadius: 0,
                    fill: 2
                }
            ];

            if (analyticsChart) analyticsChart.destroy();
            analyticsChart = new Chart(analyticsCanvas.getContext('2d'), {
                type: 'line',
                data: { labels, datasets },
                options: {
                    responsive: true,
                    maintainAspectRatio: false,
                    interaction: { mode: 'index', intersect: false },
                    plugins: {
                        legend: { position: 'bottom' },
                        tooltip: {
                            callbacks: {
                                label: context => `${context.dataset.label}: ${context.parsed.y === null ? '—' : `${context.parsed.y.toLocaleString('es-VE', { maximumFractionDigits: 2 })} unidades`}`
                            }
                        }
                    },
                    scales: {
                        y: { beginAtZero: true, title: { display: true, text: 'Unidades' } },
                        x: { title: { display: true, text: `Fecha · horizonte ${data.horizonte_dias} días` } }
                    }
                }
            });
        }

        function renderAnalyticsRecommendations(items) {
            analyticsRecommendations.replaceChildren();
            if (!items.length) {
                const row = document.createElement('tr');
                const cell = document.createElement('td');
                cell.colSpan = 6;  // 6 columnas (sin explicación)
                cell.textContent = 'No hay acciones recomendadas con la información disponible.';
                row.appendChild(cell);
                analyticsRecommendations.appendChild(row);
                return;
            }

            items.forEach(item => {
                const existingCombo = item.tipo === 'combo_estrategico' ? item.combo_existente : null;
                const row = document.createElement('tr');
                row.className = 'analytics-recommendation-row';
                row.dataset.recommendationType = item.tipo || 'reposicion';
                const values = [
                    existingCombo?.nombre_combo || item.producto || 'Producto',
                    existingCombo
                        ? `${Number(existingCombo.activo) === 1 ? 'Habilitado' : 'Deshabilitado'} · Ya existe este combo`
                        : item.senal || '—',
                    existingCombo
                        ? (existingCombo.productos || []).map(product => `${product.cantidad} × ${product.nombre_producto}`).join(' + ')
                        : item.cantidad_sugerida === null || item.cantidad_sugerida === undefined ? '—' : item.cantidad_sugerida,
                    existingCombo
                        ? 'Combo registrado'
                        : `${item.nivel_confianza || '—'} (${Math.round((item.confianza || 0) * 100)}%)`,
                    item.calculado_en ? new Date(item.calculado_en).toLocaleString('es-VE') : '—'
                ];
                values.forEach(value => {
                    const cell = document.createElement('td');
                    cell.textContent = value;
                    row.appendChild(cell);
                });

                const ratingCell = document.createElement('td');
                const rating = document.createElement('div');
                rating.className = 'analytics-rating';
                rating.setAttribute('role', 'group');
                rating.setAttribute('aria-label', `Valorar ${item.producto || 'recomendación'}`);
                for (let stars = 1; stars <= 5; stars += 1) {
                    const button = document.createElement('button');
                    button.type = 'button';
                    button.textContent = '★';
                    button.dataset.recommendationId = item.recomendacion_id;
                    button.dataset.recommendationType = item.tipo;
                    button.dataset.stars = String(stars);
                    button.setAttribute('aria-label', `${stars} estrellas`);
                    button.title = `${stars} estrellas`;
                    rating.appendChild(button);
                }
                ratingCell.appendChild(rating);
                row.appendChild(ratingCell);
                analyticsRecommendations.appendChild(row);

                const detailRow = document.createElement('tr');
                detailRow.className = 'analytics-recommendation-detail';
                const detailCell = document.createElement('td');
                detailCell.colSpan = 6;
                const card = document.createElement('article');
                card.className = 'analytics-recommendation-card';
                const title = document.createElement('h4');
                const labels = {
                    combo_estrategico: 'Combo para stock congelado',
                    combo: 'Oportunidad de venta cruzada',
                    reposicion: 'Recomendación de reposición'
                };
                title.textContent = existingCombo
                    ? `Combo existente · ${existingCombo.nombre_combo}`
                    : labels[item.tipo] || 'Recomendación de inventario';
                const explanation = document.createElement('p');
                if (existingCombo) {
                    card.append(title, renderExistingComboCard(existingCombo));
                } else if (item.tipo === 'combo_estrategico') {
                    card.append(title, renderStrategicExplanation(item.explicacion || item.senal));
                    if (item.retroalimentacion?.decision_usuario === 'rechazada') {
                        const personalizedFeedback = document.createElement('p');
                        personalizedFeedback.className = 'analytics-personal-feedback-note';
                        const reasonLabel = cainFeedbackReasonLabels[item.retroalimentacion.motivo_codigo];
                        const reduction = Math.round(
                            (1 - Number(item.retroalimentacion.factor_prioridad_personal || 0.5)) * 100
                        );
                        personalizedFeedback.textContent = `Tomé en cuenta su rechazo anterior${reasonLabel ? `: ${reasonLabel.toLowerCase()}` : ''}. Reduje la prioridad de esta combinación para usted en ${reduction}%.`;
                        card.appendChild(personalizedFeedback);
                    }
                } else {
                    explanation.textContent = item.explicacion || item.senal || 'Consulte los datos de inventario para conocer más detalles.';
                    card.append(title, explanation);
                }

                if (item.tipo === 'combo_estrategico' && !existingCombo) {
                    const feedbackPanel = document.createElement('div');
                    feedbackPanel.className = 'analytics-feedback';
                    const decisionCard = document.createElement('section');
                    decisionCard.className = 'analytics-feedback-card analytics-feedback-decision';
                    const decisionTitle = document.createElement('h5');
                    decisionTitle.textContent = 'Su opinión sobre el combo';
                    const decisionQuestion = document.createElement('p');
                    decisionQuestion.textContent = '¿Le parece adecuada esta combinación para descongelar el producto?';
                    const decisionActions = document.createElement('div');
                    decisionActions.className = 'analytics-feedback-actions';

                    const createButton = document.createElement('button');
                    createButton.type = 'button';
                    createButton.className = 'analytics-approve add-combo-btn';
                    createButton.textContent = 'Aprobar y crear combo';
                    createButton.hidden = document.getElementById('analyticsActions').dataset.canCreateCombo !== '1';
                    createButton.dataset.comboInfo = JSON.stringify({
                        productos: item.productos,
                        producto_congelado_id: item.producto_congelado?.id,
                        producto_popular_id: item.producto_popular?.id,
                        cantidad_congelada: item.cantidad_congelada,
                        cantidad_popular: item.cantidad_popular,
                        descuento: item.descuento_sugerido,
                        recomendacion_id: item.recomendacion_id
                    });
                    decisionActions.appendChild(createButton);

                    const rejectButton = document.createElement('button');
                    rejectButton.type = 'button';
                    rejectButton.className = 'analytics-reject';
                    rejectButton.textContent = 'No me convence';
                    rejectButton.dataset.feedbackAction = 'rechazada';
                    rejectButton.dataset.recommendationId = item.recomendacion_id;
                    rejectButton.dataset.recommendationType = item.tipo;
                    rejectButton.dataset.suggestedDiscount = String(item.descuento_sugerido ?? '');
                    decisionActions.appendChild(rejectButton);
                    decisionCard.append(decisionTitle, decisionQuestion, decisionActions);

                    const discountCard = document.createElement('section');
                    discountCard.className = 'analytics-feedback-card analytics-feedback-discount';
                    const discountTitle = document.createElement('h5');
                    discountTitle.textContent = 'Ajuste del descuento';
                    const discountQuestion = document.createElement('p');
                    discountQuestion.textContent = `Descuento sugerido: ${displayMetric(item.descuento_sugerido, '%')}. ¿Cómo lo considera?`;
                    const discountActions = document.createElement('div');
                    discountActions.className = 'analytics-feedback-actions';
                    [
                        ['mucho', 'Es mucho'],
                        ['adecuado', 'Es adecuado'],
                        ['poco', 'Es poco']
                    ].forEach(([value, label]) => {
                        const discountButton = document.createElement('button');
                        discountButton.type = 'button';
                        discountButton.textContent = label;
                        discountButton.dataset.feedbackAction = 'descuento';
                        discountButton.dataset.discountFeedback = value;
                        discountButton.dataset.recommendationId = item.recomendacion_id;
                        discountButton.dataset.recommendationType = item.tipo;
                        discountButton.dataset.suggestedDiscount = String(item.descuento_sugerido ?? '');
                        discountActions.appendChild(discountButton);
                    });
                    discountCard.append(discountTitle, discountQuestion, discountActions);
                    feedbackPanel.append(decisionCard, discountCard);
                    card.appendChild(feedbackPanel);
                }

                detailCell.appendChild(card);
                detailRow.appendChild(detailCell);
                analyticsRecommendations.appendChild(detailRow);
            });
        }

        async function loadAnalytics() {
            if (!analyticsActivated) return false;

            const productId = analyticsProduct.value;
            const categoryId = analyticsCategory.value;
            const selectoresAnalitica = [
                analyticsProduct,
                analyticsCategory,
                analyticsFrequency,
                analyticsHorizon
            ];
            if (!selectoresAnalitica.every(select => proteccionSelectsProducto.isValid(select))) {
                setAnalyticsStatus('Se detectó una selección no válida. Revisa los filtros e inténtalo de nuevo.', 'error');
                return false;
            }

            if (productId && categoryId) {
                setAnalyticsStatus('Selecciona un producto o una categoría, pero no ambos.', 'error');
                return false;
            }

            const button = document.getElementById('runAnalytics');
            button.disabled = true;
            setAnalyticsStatus('Consultando ventas y calculando el análisis…');
            setCainMood('pensativo', 'Permítame revisar las ventas, la rotación y el stock, Mi señor@.');
            try {
                const result = await postAnalytics('analitica_dashboard', {
                    producto_id: productId || '',
                    categoria_id: categoryId || '',
                    frecuencia: analyticsFrequency.value,
                    horizonte: analyticsHorizon.value,
                });
                analyticsResults.hidden = false;
                const filteredAnalysis = Boolean(productId || categoryId);
                const responseFrozenProducts = Array.isArray(result.productos_congelados)
                    ? result.productos_congelados
                    : [];
                let recommendations = result.recomendaciones || [];
                if (!filteredAnalysis) {
                    globalFrozenProducts = responseFrozenProducts;
                    globalStrategicCombos = recommendations.filter(item => item.tipo === 'combo_estrategico');
                }

                const frozenSource = responseFrozenProducts.length
                    ? responseFrozenProducts
                    : (globalFrozenProducts || []);
                const frozenProducts = filteredAnalysis
                    ? frozenSource.filter(product => {
                        if (productId) return Number(product.id) === Number(productId);
                        return Number(product.categoria_id) === Number(categoryId);
                    })
                    : frozenSource;
                if (filteredAnalysis && frozenProducts.length) {
                    const frozenIds = new Set(frozenProducts.map(product => Number(product.id)));
                    const strategicById = new Map();
                    [...globalStrategicCombos, ...recommendations]
                        .filter(item =>
                            item.tipo === 'combo_estrategico' &&
                            frozenIds.has(Number(item.producto_congelado?.id))
                        )
                        .forEach(item => strategicById.set(item.recomendacion_id, item));
                    recommendations = [...strategicById.values()]
                        .sort((first, second) => second.prioridad_ajustada - first.prioridad_ajustada);
                }
                renderFrozenProducts(frozenProducts);
                const crossSellCombo = recommendations.find(item => item.tipo === 'combo');
                if (frozenProducts.length) {
                    setCainMood(
                        'pensativo',
                        `Mi señor@, detecté ${frozenProducts.length} producto(s) con stock congelado. La lista completa aparece aquí y priorizaré estos productos antes de otras oportunidades.`
                    );
                } else if (filteredAnalysis && globalFrozenProducts?.length) {
                    setCainMood(
                        'alegre',
                        `Mi señor@, el producto seleccionado no figura entre los congelados. Mantengo el análisis general del inventario y aquí le muestro oportunidades aplicables a su selección.`
                    );
                } else if (crossSellCombo) {
                    setCainMood(
                        'alegre',
                        'Discúlpeme, Mi señor@. Según mi última revisión no he encontrado productos congelados en el stock, pero si busca optimizar las ventas podemos colocar los siguientes productos juntos, ya que según mi razonamiento, como se suelen comprar a menudo juntos, el agruparlos podría generar más ventas.'
                    );
                } else {
                    setCainMood('alegre', 'No detecté productos congelados ni combos confiables, Mi señor@. Puede revisar las ventas históricas o entrenar el modelo.');
                }
                if (result.calidad?.estado === 'sin_datos') {
                    analyticsKpis.hidden = true;
                    renderAnalyticsRecommendations([]);
                    setCainMood('alegre', 'No encontré productos activos para este filtro, Mi señor@. Pruebe otra selección.');
                    setAnalyticsStatus('El producto o categoría seleccionado no tiene productos activos.');
                    return true;
                }
                if (result.calidad?.estado === 'sin_ventas') {
                    analyticsKpis.hidden = true;
                    renderAnalyticsChart(result);
                    renderAnalyticsRecommendations(recommendations);
                    if (!frozenProducts.length) {
                        setCainMood('alegre', 'No hay ventas pagadas suficientes para el pronóstico de esta selección, Mi señor@. La vista general de inventario sigue disponible.');
                    }
                    setAnalyticsStatus(
                        frozenProducts.length && recommendations.length === 0
                            ? 'Este producto está identificado como stock congelado, pero no hay una pareja con ventas para formar un combo estratégico. No se muestran combos de venta cruzada para este filtro.'
                            : recommendations.length
                                ? 'No hay ventas suficientes para el pronóstico de esta selección. Se conservan las recomendaciones estratégicas del análisis general del inventario.'
                                : 'No hay ventas de facturas pagadas para este filtro en los últimos 365 días.'
                    );
                    return true;
                }

                analyticsKpis.hidden = false;
                const metrics = result.metricas || {};
                analyticsKpis.querySelector('[data-metric="venta_proyectada"]').textContent = displayMetric(metrics.venta_proyectada);
                analyticsKpis.querySelector('[data-metric="dias_estimados_agotamiento"]').textContent = displayMetric(metrics.dias_estimados_agotamiento, ' días');
                analyticsKpis.querySelector('[data-metric="punto_reorden"]').textContent = displayMetric(metrics.punto_reorden, ' unidades');
                analyticsKpis.querySelector('[data-metric="cantidad_sugerida_compra"]').textContent = displayMetric(metrics.cantidad_sugerida_compra, ' unidades');
                analyticsKpis.querySelector('[data-metric="rotacion_proyectada"]').textContent = displayMetric(metrics.rotacion_proyectada, 'x');

                // Mostrar explicaciones de manera especial
                /*
                const explicacionesElement = analyticsKpis.querySelector('[data-metric="explicaciones"]');
                if (metrics.explicaciones && typeof metrics.explicaciones === 'object') {
                    // Crear un tooltip o texto expandible con las explicaciones
                    const explicacionesText = Object.values(metrics.explicaciones).filter(e => e).join('\n\n');
                    explicacionesElement.textContent = explicacionesText.length > 100 ? explicacionesText.substring(0, 100) + '...' : explicacionesText;
                    explicacionesElement.title = explicacionesText; // Tooltip completo
                    explicacionesElement.style.cursor = 'help';
                } else {
                    explicacionesElement.textContent = 'No disponible';
                }
                    */
                renderAnalyticsChart(result);
                renderAnalyticsRecommendations(recommendations);

                const quality = result.calidad || {};
                if (frozenProducts.length && recommendations.length === 0) {
                    setAnalyticsStatus('Los productos de este filtro están identificados como stock congelado, pero no hay una pareja que cumpla los criterios del combo estratégico. No se muestran combos de venta cruzada para este filtro.');
                } else if (quality.estado === 'insuficiente_historial') {
                    setAnalyticsStatus('Historial insuficiente: se requieren al menos 24 semanas y seis semanas con ventas para entrenar el modelo.');
                } else if (quality.estado === 'modelo_pendiente') {
                    setAnalyticsStatus('Se muestran ventas reales. Entrena el modelo local para habilitar predicciones.');
                } else {
                    setAnalyticsStatus(`Modelo ${quality.modelo || ''} · entrenamiento ${quality.fecha_entrenamiento || 'sin fecha'} · ${result.horizonte_dias} días.`);
                }
                return true;
            } catch (error) {
                setAnalyticsStatus(error.message, 'error');
                return false;
            } finally {
                button.disabled = false;
            }
        }

        document.getElementById('runAnalytics').addEventListener('click', function () {
            analyticsActivated = true;
            loadAnalytics();
        });

        async function createSuggestedCombo(button) {
            const comboInfo = JSON.parse(button.dataset.comboInfo);
            const descuentoSugerido = Number(comboInfo.descuento);
            const frozenId = Number(comboInfo.producto_congelado_id ?? comboInfo.productos?.[0]);
            const popularId = Number(comboInfo.producto_popular_id ?? comboInfo.productos?.[1]);
            if (
                comboInfo.descuento === null ||
                comboInfo.descuento === undefined ||
                String(comboInfo.descuento).trim() === '' ||
                !Number.isFinite(descuentoSugerido) ||
                descuentoSugerido < 0 ||
                descuentoSugerido > 100 ||
                !Number.isInteger(frozenId) ||
                !Number.isInteger(popularId) ||
                frozenId <= 0 ||
                popularId <= 0 ||
                frozenId === popularId
            ) {
                const message = 'La sugerencia no contiene un descuento o una composición válidos. Consulte de nuevo el análisis.';
                setAnalyticsStatus(message, 'error');
                await cainAlertOptions('triste', 'Sugerencia no válida', message);
                return;
            }

            button.disabled = true;
            let comboCreated = false;
            try {
                const nombreCombo = await requestSuggestedComboName();
                if (!nombreCombo) return;
                const descripcion = `Combo especial: ${comboInfo.cantidad_popular} unidad(es) del producto popular y ${comboInfo.cantidad_congelada} unidad(es) del producto con stock congelado. Descuento aplicado: ${descuentoSugerido}%.`;
                const productosFormateados = [
                    { id: popularId, cantidad: comboInfo.cantidad_popular },
                    { id: frozenId, cantidad: comboInfo.cantidad_congelada }
                ];
                const result = await postControllerAction('?pagina=combo', {
                    accion: 'crear_combo',
                    nombre_combo: nombreCombo,
                    descripcion,
                    descuento: descuentoSugerido,
                    productos: JSON.stringify(productosFormateados)
                });
                if (result.status === 'duplicate') {
                    await showExistingSuggestedCombo(result.combo);
                    return;
                }
                if (result.status !== 'success') throw new Error(result.message || 'No se pudo crear el combo.');
                comboCreated = true;
                setCainMood('entusiasmado', `¡Excelente decisión, Mi señor@! El combo «${nombreCombo.trim()}» se creó correctamente. Su respuesta me ayudará a afinar el descuento.`);
                setAnalyticsStatus(`Combo «${nombreCombo.trim()}» creado. Ahora puede indicar si el descuento fue adecuado, mucho o poco.`, 'success');

                try {
                    await postAnalytics('analitica_feedback', {
                        recomendacion_id: comboInfo.recomendacion_id,
                        tipo: 'combo_estrategico',
                        decision: 'aprobada',
                        descuento_sugerido: descuentoSugerido,
                        descuento_aplicado: descuentoSugerido
                    });
                } catch (feedbackError) {
                    const message = `El combo se creó, pero no se pudo guardar la aprobación de CAIN: ${feedbackError.message}`;
                    setAnalyticsStatus(message, 'error');
                    await cainAlertOptions('triste', 'Combo creado; feedback pendiente', message);
                }
                await cainAlertOptions('entusiasmado', '¡Combo creado!', `¡Excelente decisión, Mi señor@! El combo «${nombreCombo}» se creó correctamente.`);
            } catch (error) {
                setAnalyticsStatus(`No se pudo crear el combo: ${error.message}`, 'error');
                await cainAlertOptions('triste', 'No se pudo crear el combo', error.message);
            } finally {
                if (!comboCreated) button.disabled = false;
            }
        }

        document.addEventListener('click', async function(event) {
            const button = event.target.closest('.add-combo-btn');
            if (button && !button.disabled) await createSuggestedCombo(button);
        });

        analyticsProduct.addEventListener('change', function () {
            if (this.value) analyticsCategory.value = '';
        });
        analyticsCategory.addEventListener('change', function () {
            if (this.value) analyticsProduct.value = '';
        });

        const trainAnalyticsButton = document.getElementById('trainAnalytics');
        if (trainAnalyticsButton) {
            trainAnalyticsButton.addEventListener('click', async function () {
                this.disabled = true;
                setAnalyticsStatus('Entrenando el modelo local con las 24 semanas completas más recientes…');
                setCainMood('pensativo', 'Estoy actualizando mis cálculos con las ventas recientes, Mi señor@.');
                try {
                    const result = await postAnalytics('analitica_entrenar');
                    if (result.estado === 'insuficiente_historial') {
                        setAnalyticsStatus('No se actualizó el modelo: ningún producto alcanzó seis semanas con ventas dentro de la ventana. El modelo anterior se conservó.');
                    } else {
                        setAnalyticsStatus(
                            `Entrenamiento completado: ${result.modelos_entrenados} modelos guardados; ${result.productos_sin_historial_suficiente} productos sin historial suficiente.`,
                            'success'
                        );
                    }
                    if (analyticsProduct.value || analyticsCategory.value) await loadAnalytics();
                } catch (error) {
                    setAnalyticsStatus(error.message, 'error');
                } finally {
                    this.disabled = false;
                }
            });
        }

        analyticsRecommendations.addEventListener('click', async function (event) {
            const feedbackButton = event.target.closest('button[data-feedback-action]');
            if (feedbackButton && !feedbackButton.disabled) {
                const feedbackPanel = feedbackButton.closest('.analytics-feedback');
                const feedbackButtons = feedbackPanel.querySelectorAll('button[data-feedback-action]');
                const payload = {
                    recomendacion_id: feedbackButton.dataset.recommendationId,
                    tipo: feedbackButton.dataset.recommendationType,
                    descuento_sugerido: feedbackButton.dataset.suggestedDiscount || ''
                };
                const feedbackAction = feedbackButton.dataset.feedbackAction;
                try {
                    if (feedbackAction === 'rechazada') {
                        const reasonResponse = await requestCainFeedbackReason();
                        if (!reasonResponse.submitted) return;
                        payload.decision = 'rechazada';
                        payload.motivo_codigo = reasonResponse.reasonCode;
                        payload.motivo = reasonResponse.reason;
                    } else {
                        payload.descuento_feedback = feedbackButton.dataset.discountFeedback;
                    }

                    feedbackButtons.forEach(actionButton => { actionButton.disabled = true; });
                    await postAnalytics('analitica_feedback', payload);
                    if (feedbackAction === 'rechazada') {
                        setCainMood('triste', 'Lamento si mi sugerencia no fue de su agrado, Mi señor@. ¿Podría indicarme qué no le agrada de mi sugerencia?');
                        setAnalyticsStatus('Rechazo y motivo guardados. Ajustaré la prioridad de recomendaciones futuras.', 'success');
                    } else {
                        const discountResponse = feedbackButton.dataset.discountFeedback;
                        const messages = {
                            mucho: 'Comprendo, Mi señor@. Tendré en cuenta que el descuento sugerido le pareció demasiado alto.',
                            adecuado: 'Anotado, Mi señor@. Mantendré este nivel como referencia para futuras sugerencias.',
                            poco: 'Comprendo, Mi señor@. Consideraré un descuento algo mayor en futuras recomendaciones.'
                        };
                        setCainMood('pensativo', messages[discountResponse]);
                        setAnalyticsStatus('Preferencia de descuento guardada y aplicada a futuras sugerencias.', 'success');
                    }
                    feedbackButtons.forEach(actionButton => actionButton.remove());
                    if (feedbackAction === 'rechazada') {
                        feedbackPanel.querySelector('.add-combo-btn')?.remove();
                    }
                    const feedbackResult = document.createElement('p');
                    feedbackResult.className = 'analytics-feedback-result';
                    feedbackResult.textContent = feedbackAction === 'rechazada'
                        ? payload.motivo_codigo === 'descuento_alto'
                            ? 'Rechazo guardado. Reduciré el descuento y la prioridad de esta combinación en su próximo análisis.'
                            : 'Rechazo guardado. Retiraré esta combinación de sus próximas recomendaciones.'
                        : 'Respuesta guardada. Puede continuar con la creación del combo.';
                    feedbackPanel.appendChild(feedbackResult);
                    if (feedbackAction === 'rechazada') {
                        const refreshed = await loadAnalytics();
                        if (refreshed) {
                            const removePair = payload.motivo_codigo !== 'descuento_alto';
                            setCainMood('pensativo', removePair
                                ? 'He considerado su respuesta, Mi señor@. Retiré esta pareja de sus recomendaciones y revisaré otras combinaciones.'
                                : 'He considerado su respuesta, Mi señor@. Actualicé la sugerencia y reduciré el descuento y la prioridad de esta combinación.');
                            setAnalyticsStatus(removePair
                                ? 'Rechazo aplicado. Esta pareja ya no aparecerá en sus recomendaciones; se mostrarán otras alternativas disponibles.'
                                : 'Rechazo aplicado. La prioridad personalizada ya se refleja en este análisis.', 'success');
                        }
                    }
                } catch (error) {
                    feedbackButtons.forEach(actionButton => { actionButton.disabled = false; });
                    setAnalyticsStatus(error.message, 'error');
                }
                return;
            }

            const button = event.target.closest('button[data-recommendation-id]');
            if (!button || button.disabled) return;
            const group = button.parentElement;
            const stars = Number(button.dataset.stars);
            const feedback = {
                recomendacion_id: button.dataset.recommendationId,
                tipo: button.dataset.recommendationType,
                estrellas: button.dataset.stars
            };
            try {
                if (stars <= 2) {
                    const reasonResponse = await requestCainFeedbackReason();
                    if (!reasonResponse.submitted) return;
                    feedback.decision = 'rechazada';
                    feedback.motivo_codigo = reasonResponse.reasonCode;
                    feedback.motivo = reasonResponse.reason;
                }
                group.querySelectorAll('button').forEach(star => { star.disabled = true; });
                await postAnalytics('analitica_feedback', feedback);
                group.querySelectorAll('button').forEach(star => {
                    if (Number(star.dataset.stars) <= stars) star.classList.add('selected');
                });
                if (stars <= 2) {
                    setCainMood('triste', 'Lamento si mi sugerencia no fue de su agrado, Mi señor@. ¿Podría indicarme qué no le agrada de mi sugerencia?');
                }
                setAnalyticsStatus('Valoración guardada. Se tendrá en cuenta al priorizar futuras recomendaciones.', 'success');
                if (stars <= 2) {
                    const refreshed = await loadAnalytics();
                    if (refreshed) {
                        setCainMood('pensativo', 'He considerado su valoración y actualicé la prioridad de las recomendaciones para usted, Mi señor@.');
                        setAnalyticsStatus('Valoración aplicada. La prioridad personalizada ya se refleja en este análisis.', 'success');
                    }
                }
            } catch (error) {
                group.querySelectorAll('button').forEach(star => { star.disabled = false; });
                setAnalyticsStatus(error.message, 'error');
            }
        });

        const closeProductModalButton = productModal.querySelector('.close-modal');
        if (closeProductModalButton) {
            closeProductModalButton.addEventListener('click', closeModal);
        }
        const cancelProductModalButton = productModal.querySelector('.btn-cancel');
        if (cancelProductModalButton) {
            cancelProductModalButton.addEventListener('click', closeModal);
        }
        const closeProductDetailsButton = productDetailsModal.querySelector('.close-modal');
        if (closeProductDetailsButton) {
            closeProductDetailsButton.addEventListener('click', closeProductDetails);
        }
        const closeProductDetailsFooterButton = document.getElementById('closeProductDetails');
        if (closeProductDetailsFooterButton) {
            closeProductDetailsFooterButton.addEventListener('click', closeProductDetails);
        }

        window.addEventListener('click', function(event) {
            if (event.target === productModal) {
                closeModal();
            }
            if (event.target === productDetailsModal) {
                closeProductDetails();
            }
        });

    }

    if (document.readyState === 'loading') {
        document.addEventListener('DOMContentLoaded', initialize, { once: true });
    } else {
        initialize();
    }
})();
