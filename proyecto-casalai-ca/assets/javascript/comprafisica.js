function crearProtectorSelects() {
    const validadores = new WeakMap();

    function proteger(selectores) {
        Array.from(selectores || []).forEach(function (select) {
            if (!(select instanceof HTMLSelectElement) || validadores.has(select)) return;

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
    }

    return {
        proteger: proteger,
        isValid: function (select) {
            const validate = validadores.get(select);
            return Boolean(validate && validate());
        }
    };
}

const valoresValidosCompraFisica = new WeakMap();
const erroresValidacionCompraFisica = new WeakMap();
const patronesEntradaNoPermitida = [
    /<\s*\/?\s*[a-z!][^>]*>/i,
    /\bjavascript\s*:|\bon[a-z]+\s*=/i,
    /(?:\b(?:union\s+select|select\s+.+\s+from|insert\s+into|update\s+\w+\s+set|delete\s+from|drop\s+(?:table|database))\b|--|\/\*|\*\/|\b(?:or|and)\b\s+['"]?[\w'"]+\s*=\s*['"]?[\w'"]+)/i
];

function esCampoEditable(input) {
    if (!(input instanceof HTMLInputElement || input instanceof HTMLTextAreaElement)) {
        return false;
    }

    return !(input instanceof HTMLInputElement &&
        ['button', 'checkbox', 'color', 'file', 'hidden', 'image', 'radio', 'range', 'reset', 'submit'].includes(input.type));
}

function obtenerErrorValidacion(input) {
    let error = erroresValidacionCompraFisica.get(input);
    if (error) {
        return error;
    }

    error = document.createElement('small');
    error.className = 'comprafisica-input-error';
    error.setAttribute('role', 'alert');
    error.setAttribute('aria-live', 'polite');
    error.style.display = 'block';
    error.style.color = '#b02a37';
    error.hidden = true;
    input.insertAdjacentElement('afterend', error);

    const errorId = 'comprafisica-input-error-' + Math.random().toString(36).slice(2);
    error.id = errorId;
    const describedBy = (input.getAttribute('aria-describedby') || '').split(/\s+/).filter(Boolean);
    describedBy.push(errorId);
    input.setAttribute('aria-describedby', describedBy.join(' '));
    erroresValidacionCompraFisica.set(input, error);
    return error;
}

function validarEntradaCompraFisica(event) {
    const input = event.target;
    if (!esCampoEditable(input)) {
        return;
    }

    const valor = input.value;
    const contieneEntradaNoPermitida = patronesEntradaNoPermitida.some(pattern => pattern.test(valor));
    if (contieneEntradaNoPermitida) {
        input.value = valoresValidosCompraFisica.get(input) || '';
        event.preventDefault();
        event.stopImmediatePropagation();

        const error = obtenerErrorValidacion(input);
        error.textContent = 'El contenido ingresado no está permitido.';
        error.hidden = false;
        input.setAttribute('aria-invalid', 'true');
        return;
    }

    Promise.resolve().then(() => {
        valoresValidosCompraFisica.set(input, input.value);
    });

    const error = erroresValidacionCompraFisica.get(input);
    if (error) {
        error.textContent = '';
        error.hidden = true;
        input.removeAttribute('aria-invalid');
    }
}

document.addEventListener('focusin', function (event) {
    if (esCampoEditable(event.target)) {
        valoresValidosCompraFisica.set(event.target, event.target.value);
    }
}, true);
document.addEventListener('input', validarEntradaCompraFisica, true);

function parsearListaDetalleVenta(valor) {
    if (Array.isArray(valor)) return valor;
    if (valor && typeof valor === 'object') return [valor];
    if (typeof valor !== 'string' || !valor.trim()) return [];

    const texto = valor.trim();
    let datos;
    try {
        datos = JSON.parse(texto);
    } catch (error) {
        try {
            datos = JSON.parse('[' + texto + ']');
        } catch (errorLista) {
            console.error('No se pudo interpretar la información del detalle de venta.', errorLista);
            return [];
        }
    }

    if (typeof datos === 'string') return parsearListaDetalleVenta(datos);
    if (Array.isArray(datos)) return datos;
    return datos && typeof datos === 'object' ? [datos] : [];
}

$(document).ready(function () {

    // Formatea número a formato 1.000,50
    function formatearNumero(numero, decimales = 2, esMoneda = true) {
        if (numero === null || numero === undefined || numero === "") {
            return esMoneda ? '0,00' : '0';
        }
        
        numero = typeof numero === 'string'
            ? parsearNumeroFormateado(numero)
            : Number(numero);
        
        if (!Number.isFinite(numero)) {
            return esMoneda ? '0,00' : '0';
        }

        return numero.toLocaleString('es-VE', {
            minimumFractionDigits: esMoneda ? decimales : 0,
            maximumFractionDigits: decimales,
            useGrouping: true
        });
    }
    // Exponer al ámbito global para uso fuera de este closure
    window.formatearNumero = formatearNumero;

    // Convierte texto formateado a número antes de cálculos (elige el separador decimal por la última aparición)
    function parsearNumeroFormateado(texto) {
        if (texto === null || texto === undefined) return 0;
        let s = String(texto).trim();
        if (s === '') return 0;
        // Quitar etiquetas/monedas/espacios
        s = s.replace(/[^0-9.,\-]/g, '');
        const lastDot = s.lastIndexOf('.');
        const lastComma = s.lastIndexOf(',');
        const decIdx = Math.max(lastDot, lastComma);
        if (decIdx >= 0) {
            const integerPart = s.slice(0, decIdx).replace(/[^0-9\-]/g, '');
            const fracPart = s.slice(decIdx + 1).replace(/[^0-9]/g, '');
            const composed = integerPart + '.' + fracPart;
            const n = parseFloat(composed);
            return isNaN(n) ? 0 : n;
        } else {
            // Sin separador decimal, quitar separadores de miles y parsear entero
            const n = parseFloat(s.replace(/[^0-9\-]/g, ''));
            return isNaN(n) ? 0 : n;
        }
    }
    // Exponer al ámbito global para uso fuera de este closure
    window.parsearNumeroFormateado = parsearNumeroFormateado;

    // Sanitiza mientras se escribe (permite coma o punto; no elimina separadores para no dañar 2,450.00)
    $(document).on("input", ".numerico:not([name='cantidad[]']):not([name='cantidades[]']), .monto, #total_cancelado, #total_restante, #total_cambio", function () {
        let valor = $(this).val();
        // Permitir solo dígitos, coma y punto
        valor = valor.replace(/[^0-9.,]/g, "");
        $(this).val(valor);
    });

    // Al salir del input, aplicar formato 1,234.56
    $(document).on('blur', ".numerico:not([name='cantidad[]']):not([name='cantidades[]']), .monto, #total_cancelado, #total_restante, #total_cambio", function () {
        const num = parsearNumeroFormateado($(this).val());
        $(this).val(formatearNumero(num));
    });

    /**
     * Inicializa el formato de todos los campos numéricos
     */
    function inicializarFormatosNumericos() {
        // Aplicar formato inicial
        aplicarFormatoMonetario();
        
        // Configurar eventos para campos de monto
        $(document).on('blur', '.monto-input, .monto-input-dolar', function() {
            const valor = $(this).val();
            if (valor && !isNaN(parsearNumeroFormateado(valor))) {
                const valorNumerico = parsearNumeroFormateado(valor);
                $(this).val(this.dataset.permiteDecimales === 'true'
                    ? valorNumerico.toFixed(2).replace('.', ',')
                    : String(Math.trunc(valorNumerico)));
            }
        });
        
        // Prevenir solo caracteres no numéricos (permitir múltiples ',' y '.'; se normaliza en blur)
        $(document).on('keypress', '.monto-input, .monto-input-dolar', function(event) {
            const key = event.key;
            const isControl = ['Backspace','Delete','Tab','ArrowLeft','ArrowRight','Home','End'].includes(key);
            if (/\d/.test(key) || key === '.' || key === ',' || isControl) {
                return true;
            }
            event.preventDefault();
            return false;
        });
    }
    // Exponer al ámbito global para uso fuera del closure
    window.marcarProductosAgregados = marcarProductosAgregados;

    /**
     * Aplica formato a todos los campos monetarios
     */
    function aplicarFormatoMonetario() {
        // Campos de totales
        $('#monto_total').val(formatearNumero($('#monto_total').val()));
        $('#monto_faltante').val(formatearNumero($('#monto_faltante').val()));
        $('#cambio_efectivo').val(formatearNumero($('#cambio_efectivo').val()));
        
        // Campo de total de compra (solo el valor numérico)
        const totalCompraTexto = $('#totalCompra').val().replace('Bs. ', '');
        if (totalCompraTexto) {
            $('#totalCompra').val('Bs. ' + formatearNumero(totalCompraTexto));
        }
    }

    // Calcula el total de la compra basado en la tabla principal y actualiza el input totalCompra
    function calcularTotal() {
        let total = 0;
        $('#recepcion1 tr').each(function() {
            const precioTxt = $(this).find('td:eq(6)').text().trim();
            const cantidadVal = $(this).find("input[name='cantidad[]']").val();
            const precio = parsearNumeroFormateado(precioTxt) || 0;
            const cantidad = parsearNumeroFormateado(cantidadVal) || 0;
            const tasa = parseFloat($('#tasa').val().replace(',', '.')) || 0;
            console.log(tasa);
            total += (precio * cantidad * tasa);
        });
        $('#totalCompra').val('Bs. ' + formatearNumero(total));
        if (typeof window.calcularCambio === 'function') { window.calcularCambio(); }
        if (typeof window.actualizarTotalesFormateados === 'function') { window.actualizarTotalesFormateados(); }
        return total;
    }
    // Exponer al ámbito global
    window.calcularTotal = calcularTotal;

    // Clase para el autocomplete de clientes
    class ClienteAutocomplete {
        constructor() {
            this.searchInput = document.getElementById('buscarCliente');
            this.dropdown = document.getElementById('clientesDropdown');
            this.clienteIdInput = document.getElementById('cliente_id');
            this.clienteSeleccionadoDiv = document.getElementById('clienteSeleccionado');
            this.clienteNombreSpan = document.getElementById('clienteNombre');
            this.clienteCedulaSpan = document.getElementById('clienteCedula');
            this.btnCambiarCliente = document.getElementById('btnCambiarCliente');
            
            this.debounceTimer = null;
            this.minSearchLength = 2;
            this.clientesCache = [];
            
            this.initEvents();
        }
        
        initEvents() {
            // Evento de búsqueda con debounce
            this.searchInput.addEventListener('input', (e) => {
                clearTimeout(this.debounceTimer);
                const query = e.target.value.trim();
                
                if (query.length >= this.minSearchLength) {
                    this.debounceTimer = setTimeout(() => {
                        this.buscarClientes(query);
                    }, 300);
                } else {
                    this.ocultarDropdown();
                }
            });
            
            // Evento para mostrar todos los clientes al hacer focus
            this.searchInput.addEventListener('focus', () => {
                if (this.searchInput.value.length >= this.minSearchLength) {
                    this.buscarClientes(this.searchInput.value);
                }
            });
            
            // Evento para cambiar cliente
            this.btnCambiarCliente.addEventListener('click', () => {
                this.limpiarSeleccion();
            });
            
            // Cerrar dropdown al hacer clic fuera
            document.addEventListener('click', (e) => {
                if (!this.searchInput.contains(e.target) && !this.dropdown.contains(e.target)) {
                    this.ocultarDropdown();
                }
            });
            
            // Navegación con teclado
            this.searchInput.addEventListener('keydown', (e) => {
                this.manejarTeclado(e);
            });
        }
        
        async buscarClientes(query) {
            try {
                this.mostrarLoading();
                
                const response = await fetch('?pagina=comprafisica', {
                    method: 'POST',
                    headers: {
                        'Content-Type': 'application/x-www-form-urlencoded',
                    },
                    body: `accion=buscar_clientes&query=${encodeURIComponent(query)}`
                });
                
                const clientes = await response.json();
                this.mostrarResultados(clientes);
                
            } catch (error) {
                console.error('Error buscando clientes:', error);
                this.mostrarError();
            }
        }
        
        mostrarResultados(clientes) {
            if (clientes.length === 0) {
                this.dropdown.innerHTML = '<div class="no-results">No se encontraron clientes</div>';
                this.mostrarDropdown();
                return;
            }
            
            let html = '';
            clientes.forEach((cliente, index) => {
                html += `
                    <div class="cliente-item" 
                         data-id="${cliente.id_clientes}" 
                         data-nombre="${this.escapeHtml(cliente.nombre)}" 
                         data-cedula="${this.escapeHtml(cliente.cedula)}"
                         data-telefono="${this.escapeHtml(cliente.telefono || '')}"
                         tabindex="0">
                        <span class="cliente-nombre">${this.resaltarCoincidencia(this.escapeHtml(cliente.nombre), this.searchInput.value)}</span>
                        <span class="cliente-cedula">C.I. ${this.escapeHtml(cliente.cedula)}</span>
                        ${cliente.telefono ? `<span class="cliente-telefono">📞 ${this.escapeHtml(cliente.telefono)}</span>` : ''}
                    </div>
                `;
            });
            
            this.dropdown.innerHTML = html;
            this.mostrarDropdown();
            this.agregarEventosItems();
        }
        
        resaltarCoincidencia(texto, busqueda) {
            if (!busqueda) return texto;
            
            const regex = new RegExp(`(${this.escapeRegex(busqueda)})`, 'gi');
            return texto.replace(regex, '<mark>$1</mark>');
        }
        
        escapeRegex(string) {
            return string.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
        }
        
        escapeHtml(unsafe) {
            if (!unsafe) return '';
            return unsafe
                .replace(/&/g, "&amp;")
                .replace(/</g, "&lt;")
                .replace(/>/g, "&gt;")
                .replace(/"/g, "&quot;")
                .replace(/'/g, "&#039;");
        }
        
        agregarEventosItems() {
            const items = this.dropdown.querySelectorAll('.cliente-item');
            
            items.forEach((item, index) => {
                item.addEventListener('click', () => {
                    this.seleccionarCliente(item);
                });
                
                item.addEventListener('keydown', (e) => {
                    if (e.key === 'Enter' || e.key === ' ') {
                        e.preventDefault();
                        this.seleccionarCliente(item);
                    }
                });
            });
        }
        
        seleccionarCliente(item) {
            const id = item.getAttribute('data-id');
            const nombre = item.getAttribute('data-nombre');
            const cedula = item.getAttribute('data-cedula');
            
            this.clienteIdInput.value = id;
            this.clienteNombreSpan.textContent = nombre;
            this.clienteCedulaSpan.textContent = `C.I. ${cedula}`;
            
            this.clienteSeleccionadoDiv.style.display = 'block';
            this.searchInput.style.display = 'none';
            const nuevoClienteButton = document.getElementById('btnNuevoCliente');
            if (nuevoClienteButton) {
                nuevoClienteButton.hidden = true;
                nuevoClienteButton.style.display = 'none';
            }
            this.ocultarDropdown();
            
            // Validar el campo cliente después de seleccionar
            this.validarCampoCliente();
            
            // Disparar evento personalizado para notificar la selección
            this.searchInput.dispatchEvent(new CustomEvent('clienteSeleccionado', {
                detail: { id, nombre, cedula }
            }));
        }
        
        limpiarSeleccion() {
            this.clienteIdInput.value = '';
            this.clienteSeleccionadoDiv.style.display = 'none';
            this.searchInput.style.display = 'block';
            const nuevoClienteButton = document.getElementById('btnNuevoCliente');
            if (nuevoClienteButton) {
                nuevoClienteButton.hidden = false;
                nuevoClienteButton.style.display = '';
            }
            this.searchInput.value = '';
            this.searchInput.focus();
            this.ocultarDropdown();
            
            // Limpiar validación
            $("#scliente").text("");
        }
        
        validarCampoCliente() {
            if (this.clienteIdInput.value) {
                $("#scliente").text("");
                return true;
            } else {
                $("#scliente").text("*Debe seleccionar un cliente*");
                return false;
            }
        }
        
        mostrarLoading() {
            this.dropdown.innerHTML = '<div class="loading-indicator">Buscando clientes...</div>';
            this.mostrarDropdown();
        }
        
        mostrarError() {
            this.dropdown.innerHTML = '<div class="no-results">Error al buscar clientes</div>';
            this.mostrarDropdown();
        }
        
        mostrarDropdown() {
            this.dropdown.style.display = 'block';
        }
        
        ocultarDropdown() {
            this.dropdown.style.display = 'none';
        }
        
        manejarTeclado(e) {
            if (!this.dropdown.style.display || this.dropdown.style.display === 'none') {
                return;
            }
            
            const items = this.dropdown.querySelectorAll('.cliente-item');
            const currentFocus = this.dropdown.querySelector('.cliente-item.focused');
            let index = Array.from(items).indexOf(currentFocus);
            
            switch(e.key) {
                case 'ArrowDown':
                    e.preventDefault();
                    index = index === -1 ? 0 : (index + 1) % items.length;
                    this.actualizarFoco(items, index);
                    break;
                    
                case 'ArrowUp':
                    e.preventDefault();
                    index = index === -1 ? items.length - 1 : (index - 1 + items.length) % items.length;
                    this.actualizarFoco(items, index);
                    break;
                    
                case 'Enter':
                    if (currentFocus) {
                        e.preventDefault();
                        this.seleccionarCliente(currentFocus);
                    }
                    break;
                    
                case 'Escape':
                    this.ocultarDropdown();
                    break;
            }
        }
        
        actualizarFoco(items, index) {
            items.forEach(item => item.classList.remove('focused'));
            if (items[index]) {
                items[index].classList.add('focused');
                items[index].focus();
            }
        }
    }

    // Inicializar autocomplete de clientes
    let clienteAutocomplete;
    if (document.getElementById('buscarCliente')) {
        clienteAutocomplete = new ClienteAutocomplete();
    }


    if($.trim($("#mensajes").text()) != ""){
        mensajes("warning", "Atención", $("#mensajes").html());
    }

    // Validación del campo cliente (usando el nuevo sistema)
    function validarCliente() {
        const clienteId = $("#cliente_id").val();
        if (!clienteId) {
            $("#scliente").text("*Debe seleccionar un cliente*");
            return false;
        } else {
            $("#scliente").text("");
            return true;
        }
    }

    // Validación de entrada para el campo buscarCliente (letras, números y espacios para buscar por nombre o cédula)
    $("#buscarCliente").on("keypress", function (e) {
        validarKeyPress(/^[a-zA-Z0-9ÁÉÍÓÚáéíóúñÑ\s.]*$/, e);
    });

    $("#buscarCliente").on("keyup", function () {
        validarKeyUp(
            /^[a-zA-Z0-9ÁÉÍÓÚáéíóúñÑ\s.]{2,50}$/,
            $(this),
            $("#scliente"),
            "*Solo letras, números y puntos, de 2 a 50 caracteres*"
        );
    });

    const cantidadesValidas = new WeakMap();
    const selectorCantidadesEnteras = 'input[name="cantidad[]"], input[name="cantidades[]"]';
    const montosValidos = new WeakMap();
    const selectorMontosPago = '.monto-input, .monto-input-dolar';
    document.addEventListener('focusin', function(event) {
        if (event.target.matches(selectorCantidadesEnteras)) {
            cantidadesValidas.set(event.target, event.target.value);
        }
        if (event.target.matches(selectorMontosPago)) {
            montosValidos.set(event.target, event.target.value);
        }
    }, true);

    document.addEventListener('keydown', function(event) {
        if (event.target.matches(selectorCantidadesEnteras) &&
            ['.', ',', 'e', 'E', '+', '-'].includes(event.key)) {
            event.preventDefault();
        }
        if (!event.target.matches(selectorMontosPago) || event.ctrlKey || event.metaKey ||
            event.altKey || event.key.length !== 1) {
            return;
        }

        const permiteDecimales = event.target.dataset.permiteDecimales === 'true';
        if (!/[0-9]/.test(event.key) && !(permiteDecimales && [',', '.'].includes(event.key))) {
            event.preventDefault();
        }
    }, true);

    document.addEventListener('input', function(event) {
        const input = event.target;
        if (input.matches(selectorCantidadesEnteras)) {
            const esCantidadValida = /^\d{0,9}$/.test(input.value) &&
                (input.value === '' || Number(input.value) <= 999999999);
            if (esCantidadValida) {
                cantidadesValidas.set(input, input.value);
                input.setCustomValidity('');
            } else {
                input.value = cantidadesValidas.get(input) || '';
                input.setCustomValidity('La cantidad debe ser un entero de hasta 9 dígitos.');
            }
            calcularTotal();
            return;
        }

        if (!input.matches(selectorMontosPago)) {
            return;
        }

        const permiteDecimales = input.dataset.permiteDecimales === 'true';
        const montoValido = permiteDecimales
            ? /^\d*(?:[.,]\d{0,2})?$/.test(input.value)
            : /^\d*$/.test(input.value);
        if (montoValido) {
            montosValidos.set(input, input.value);
            input.setCustomValidity('');
        } else {
            input.value = montosValidos.get(input) || '';
            input.setCustomValidity(permiteDecimales
                ? 'Ingrese un monto con un máximo de dos decimales.'
                : 'Este método de pago solo acepta montos enteros.');
        }
    }, true);

    document.addEventListener('blur', function(event) {
        if (event.target.matches(selectorCantidadesEnteras) && event.target.value !== '') {
            event.target.setCustomValidity('');
        }
        if (event.target.matches(selectorMontosPago) && event.target.value !== '') {
            event.target.setCustomValidity('');
        }
    }, true);

    // Tipo de pago (select)
    $(document).on("change blur", ".tipo-pago", function () {
        validarKeyUp(
            /^.+$/,
            $(this),
            $("#stipopago"),
            "*Debe seleccionar un tipo de pago*"
        );
    });

    // Cuenta (select)
    $(document).on("change blur", ".cuenta-pago", function () {
        validarKeyUp(
            /^.+$/,
            $(this),
            $("#scuentapago"),
            "*Debe seleccionar una cuenta*"
        );
    });

    // Referencia (solo números, 10 a 15 dígitos)
    $(document).on("keypress", "input[id^='referencia_']", function (e) {
        // Solo dígitos 0-9
        validarKeyPress(/^[0-9]$/, e);
    });
    $(document).on("keyup blur", "input[id^='referencia_']", function () {
        // Solo números y longitud entre 10 y 15
        validarKeyUp(
            /^[0-9]{10,15}$/,
            $(this),
            $("#sreferencia"),
            "*Solo números, entre 10 y 15 dígitos*"
        );
    });

    // Imagen (archivo obligatorio)
    $(document).on("change blur", ".comprobante-pago", function () {
        if (this.files.length > 0) {
            $("#simagen").text("");
        } else {
            $("#simagen").text("*Debe subir una imagen*");
        }
    });

    $(document).on('keypress', '.monto-input, .monto-input-dolar', function(event) {
        const key = event.key;
        const permiteDecimales = this.dataset.permiteDecimales === 'true';
        const isControl = ['Backspace', 'Delete', 'Tab', 'ArrowLeft', 'ArrowRight', 'Home', 'End'].includes(key);
        if (isControl || /^\d$/.test(key) || (permiteDecimales && [',', '.'].includes(key))) {
            return;
        }
        event.preventDefault();
    });

    function validarEnvioVenta() {
        // Cliente (nuevo sistema)
        if (!validarCliente()) {
            mensajes('error', 'Verifique el cliente', 'Debe seleccionar un cliente');
            return false;
        }

        // Tipo de pago
        if ($(".tipo-pago").val() === null || $(".tipo-pago").val() === "") {
            $("#stipopago").text("*Debe seleccionar un tipo de pago*");
            mensajes('error', 'Verifique el tipo de pago', 'El campo está vacío');
            return false;
        } else {
            $("#stipopago").text("");
        }

        // Cuenta
        if ($(".cuenta-pago").val() === null || $(".cuenta-pago").val() === "") {
            $("#scuentapago").text("*Debe seleccionar una cuenta*");
            mensajes('error', 'Verifique la cuenta', 'El campo está vacío');
            return false;
        } else {
            $("#scuentapago").text("");
        }

        // Referencia (10 a 15 dígitos)
        let referencia = $("input[id^='referencia_']");
        referencia.val(space(referencia.val()).trim());
        if (validarKeyUp(
            /^[0-9]{10,15}$/,
            referencia,
            $("#sreferencia"),
            "*Debe contener entre 10 y 15 dígitos*"
        ) == 0) {
            mensajes('error', 'Verifique la referencia', 'Debe contener entre 10 y 15 dígitos');
            return false;
        }

        // Imagen (obligatoria)
        let imagen = $(".comprobante-pago")[0];
        if (!imagen || imagen.files.length === 0) {
            $("#simagen").text("*Debe subir una imagen*");
            mensajes('error', 'Verifique el comprobante', 'Debe adjuntar la imagen del comprobante');
            return false;
        } else {
            $("#simagen").text("");
        }

        // Monto (numérico mayor a 0)
        let monto = $("input[id^='monto_']");
        const regexMonto = /^(?!0*(?:[.,]0+)?$)(\d{1,3}(?:[.,]?\d{3})*|\d+)([.,]\d{1,2})?$/;
        if (validarKeyUp(
            regexMonto,
            monto,
            $("#smonto"),
            "*Debe ingresar un monto válido*"
        ) == 0) {
            mensajes('error', 'Verifique el monto', 'Debe ser un número mayor que 0');
            return false;
        }

        return true; // Todo válido
    }



    // Función para marcar productos ya agregados al abrir el modal
    function marcarProductosAgregados() {
        // Obtener IDs de productos ya en la lista principal
        let idsAgregados = [];
        $('#recepcion1 input[name="producto[]"]').each(function() {
            idsAgregados.push($(this).val());
        });

        // Marcar filas en el modal
        $('#modalp #listadop tr').each(function() {
            const idProducto = $(this).find('td:eq(0)').text().trim(); // ID del producto
            if (idsAgregados.includes(idProducto)) {
                $(this).addClass('agregado');
                $(this).find('.btn-agregar-prod').prop('disabled', true).text('Agregado');
            } else {
                $(this).removeClass('agregado');
                $(this).find('.btn-agregar-prod').prop('disabled', false).text('Agregar');
            }
        });
    }

    function actualizarMensajeProductosVacios() {
        const tbody = document.getElementById('recepcion1');
        if (!tbody) return;
        const tieneProductos = Boolean(tbody.querySelector('input[name="producto[]"]'));
        const mensaje = tbody.querySelector('[data-empty-products]');

        if (tieneProductos) {
            if (mensaje) mensaje.remove();
            return;
        }

        if (!mensaje) {
            const fila = document.createElement('tr');
            fila.dataset.emptyProducts = '';
            const celda = document.createElement('td');
            celda.colSpan = 7;
            celda.className = 'text-center';
            celda.textContent = 'No hay productos agregados';
            fila.appendChild(celda);
            tbody.appendChild(fila);
        }
    }
    window.actualizarMensajeProductosVacios = actualizarMensajeProductosVacios;

    setInterval(marcarProductosAgregados, 500); // Revisa cada 2 segundos

    // Evento para agregar productos desde el modal
    $(document).on('click', '.btn-agregar-prod', function() {
        const $btn = $(this);
        const $fila = $btn.closest('tr');
        
        // Verificar si ya está agregado
        if ($fila.hasClass('agregado')) {
            return;
        }

        // Agregar producto a la tabla principal
        colocaproducto($fila);
        marcarProductosAgregados();
        // Feedback visual y bloqueo
        $fila.addClass('agregado');
        $btn.prop('disabled', true).text('Agregado');

        // SweetAlert de confirmación
        Swal.fire({
            icon: 'success',
            title: '¡Producto agregado!',
            text: 'El producto ha sido agregado a la lista de venta.',
            timer: 2000,
            showConfirmButton: false,
            position: 'top-end'
        });
    });

    // Actualizar estado de productos al abrir el modal
    $('#modalp').on('show.bs.modal', function() {
        // Pequeño delay para asegurar que el contenido esté cargado
        setTimeout(marcarProductosAgregados, 100);
    });

    // También actualizar cuando se eliminen productos de la lista principal
    $(document).on('click', '.btn-eliminar-pr', function(event) {
        event.preventDefault();
        const filaProducto = this.closest('#recepcion1 tr');
        if (!filaProducto) {
            console.error('No se encontró la fila del producto que se intenta eliminar.');
            return;
        }

        filaProducto.remove();
        actualizarMensajeProductosVacios();
        recalcularTotalCompra();
        marcarProductosAgregados();
    });

    function formatearFecha(fechaStr) {
        // fechaStr: '2025-09-08'
        const partes = fechaStr.split('-');
        if (partes.length === 3) {
            const anio = partes[0];
            const mes = partes[1].padStart(2, '0');
            const dia = partes[2].padStart(2, '0');
            return `${dia}/${mes}/${anio}`;
        }
        return fechaStr;
    }

    function resetVenta() {
        // Limpiar selección de cliente
        if (clienteAutocomplete) {
            clienteAutocomplete.limpiarSeleccion();
        }
        
        $('.tipo-pago').val('');
        $('.cuenta-pago').val('');
        $('input[id^="referencia_"]').val('');
        $('.comprobante-pago').val('');
        $('#stipopago').text('');
        $('#scuentapago').text('');
        $('#sreferencia').text('');
        $('#simagen').text('');
        $('#smonto').text('');
    };

    // Evento para el botón de nuevo cliente
    $(document).on("click", "#btnNuevoCliente", function() {
        window.location.href = "?pagina=cliente&accion=registrar";
    });

    // Ocultar todos los campos de pago inicialmente
    $('.campos-pago').hide();
    
    // Evento para mostrar campos según método de pago seleccionado
    $(document).on('change', '.tipo-pago', function() {
        const idx = $(this).attr('id').split('_')[1];
        const tipoSeleccionado = $(this).val();
        
        // Ocultar todos los campos primero
        $(`#campos_pago_${idx} .campo-pago`).hide();
        
        // Mostrar campos según el método seleccionado
        if (tipoSeleccionado) {
            $(`#campos_pago_${idx}`).show();
            
            if (tipoSeleccionado === "Pago Movil" || tipoSeleccionado === "Transferencia") {
                $(`#campos_pago_${idx} .campo-referencia`).show();
                $(`#campos_pago_${idx} .campo-comprobante`).show();
            }
            
            if (tipoSeleccionado === "Efectivo") {
                $(`#campos_pago_${idx} .campo-efectivo`).show();
            }
            
            $(`#campos_pago_${idx} .campo-monto`).show();
            
            // Habilitar select de cuentas
            $(`#cuenta_${idx}`).prop('disabled', false);
        } else {
            $(`#campos_pago_${idx}`).hide();
            $(`#cuenta_${idx}`).prop('disabled', true);
        }
    });
    
    // Eventos para cerrar modales
    $(document).on("click", "#registrarCompraFisicaModal .close", function () {
        if (window.compraFisicaNueva) {
            window.compraFisicaNueva.closeRegisterModal();
        }
    });

    // Carga inicial de productos
    carga_productos();

    // Evento click para mostrar el modal de productos
    $("#listado").on("click", function () {
        if (window.compraFisicaNueva) {
            window.compraFisicaNueva.openProductsModal();
        }
    });

    // Validación del campo descripción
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

    // Evento click para registrar la venta presencial
    $("#registrar").on("click", function () {
        if (!validarFormularioCompra()) {
            return;
        }

        if (!verificaproductos()) {
            muestraMensaje("info", "Debe colocar algun producto");
            return;
        }

        if (!validarPagos()) {
            return;
        }

        // Normalizar montos antes de enviar: quitar separadores y dejar punto decimal
        $('input[name^="pagos"][name$="[monto]"]').each(function () {
            const monto = parsearNumeroFormateado($(this).val()) || 0;
            const tipo = $(this).closest('.bloque-pago').find('.tipo-pago').val();
            $(this).val(tipo === 'Efectivo'
                ? String(Math.trunc(monto))
                : monto.toFixed(2).replace('.', ','));
        });

        $("#accion").val("registrar");
        var datos = new FormData($("#f")[0]);
        datos.append("descripcion", $("#descripcion").val());

        enviaAjax(datos, function (respuesta) {
            console.log("Respuesta completa:", respuesta);

            if (respuesta.resultado === "registrar") {
                if (respuesta.venta) {
                    agregarFilaVenta(respuesta.venta);
                    muestraMensaje("success", "REGISTRAR", respuesta.mensaje);
                    resetModalCompraFisica();
                } else {
                    console.error("No se recibió objeto venta:", respuesta);
                    muestraMensaje("error", "Error", "No se recibieron los datos de la venta");
                }
            } else if (respuesta.resultado === "error" || respuesta.status === "error") {
                muestraMensaje("error", "Error", respuesta.mensaje || respuesta.message || "No se pudo incluir la venta");
            } else {
                console.error("Respuesta inesperada:", respuesta);
                muestraMensaje("warning", "Aviso", "Respuesta inesperada del servidor");
            }
        });
    });

    function agregarFilaVenta(compra) {
        let montoTotal = Number(compra.total) || 0;
        const productos = parsearListaDetalleVenta(compra.productos);
        const pagos = parsearListaDetalleVenta(compra.pagos);
        if (!montoTotal && productos.length) {
            montoTotal = 0;
            productos.forEach(p => {
                montoTotal += (Number(p.precio) || 0) * (Number(p.cantidad) || 0);
            });
        }
        const tasaDolar = parseFloat($('#tasa').val()) || 0;
        const montoTotalBsActual = Number(compra.total_bs) || montoTotal * tasaDolar;
        const cambio = Number(compra.cambio) || 0;

        const escaparHtml = valor => String(valor ?? '').replace(/[&<>"']/g, caracter => ({
            '&': '&amp;',
            '<': '&lt;',
            '>': '&gt;',
            '"': '&quot;',
            "'": '&#39;'
        })[caracter]);
        const fechaOriginal = compra.fecha_factura || compra.fecha || '';
        const fechaMostrada = fechaOriginal ? formatearFecha(fechaOriginal) : '';

        const nuevaFila = [
            `<span class="campo-texto">${escaparHtml(fechaMostrada)}</span>`,
            `<span class="campo-texto">${escaparHtml(compra.nombre_cliente)}</span><br>
            <span class="campo-texto"><strong>(${escaparHtml(compra.cedula)})</strong></span>`,
            `<span class="campo-texto">
                <strong style="color: green;">${formatearNumero(montoTotal)} $</strong>
                <strong>/ ${formatearNumero(montoTotalBsActual)} Bs</strong>
            </span>`,
            `<ul>
                <button type="button" class="btn-action btn-detallar"
                    data-user-action="details"
                    title="Detallar Ventas Presenciales"
                    data-id="${escaparHtml(compra.id_factura)}"
                    data-cliente="${escaparHtml(compra.nombre_cliente)}"
                    data-cedula="${escaparHtml(compra.cedula)}"
                    data-telefono="${escaparHtml(compra.telefono)}"
                    data-correo="${escaparHtml(compra.correo)}"
                    data-fecha="${escaparHtml(fechaOriginal)}"
                    data-total-bs="${escaparHtml(montoTotalBsActual)}"
                    data-cambio="${escaparHtml(cambio)}">
                    <img src="assets/img/eye.svg">
                </button>
            </ul>`
        ];

        const tableElement = document.getElementById('tablaConsultas');
        if (tableElement && tableElement.hidden) {
            return;
        }
        if (!tableElement || !tableElement.tBodies[0]) {
            throw new Error('No se encontró la tabla de ventas presenciales.');
        }

        let row;
        if ($.fn.DataTable && $.fn.DataTable.isDataTable(tableElement)) {
            const tabla = $(tableElement).DataTable();
            const rowIdx = tabla.row.add(nuevaFila).draw(false).index();
            row = tabla.row(rowIdx).node();
            tabla.page('last').draw('page');
        } else {
            row = document.createElement('tr');
            nuevaFila.forEach(function (contenido) {
                const cell = document.createElement('td');
                cell.innerHTML = contenido;
                row.appendChild(cell);
            });
            tableElement.tBodies[0].appendChild(row);
        }

        $(row).attr('data-id', compra.id_factura).find('.btn-detallar').data({
            productos: productos,
            pagos: pagos
        });
    }
    window.agregarFilaVenta = agregarFilaVenta;

    // Función para verificar permisos en tiempo real
    let accesoRevocadoPorPermisos = false;
    let intervaloPermisosTiempoReal = null;

    function bloquearVistaPorPermisoIngresar() {
        if (accesoRevocadoPorPermisos) {
            return;
        }

        accesoRevocadoPorPermisos = true;
        if (intervaloPermisosTiempoReal !== null) {
            clearInterval(intervaloPermisosTiempoReal);
        }

        Swal.fire({
            icon: 'warning',
            title: 'Acceso revocado',
            text: 'Ya no tienes permiso para ingresar a esta vista. Serás redirigido al panel principal.',
            allowOutsideClick: false,
            allowEscapeKey: false,
            confirmButtonText: 'Ir al panel'
        }).then(function () {
            window.location.replace('?pagina=dashboard');
        });
    }

    function verificarPermisosEnTiempoRealRecepcion() {
        var datos = new FormData();
        datos.append("accion", "permisos_tiempo_real");
        enviarAjax(datos, function (permisos) {
            if (permisos.ingresar !== true) {
                bloquearVistaPorPermisoIngresar();
                return;
            }

            if (!permisos.consultar) {
                $("#tablaConsultas").prop("hidden", true);
                if ($("#mensaje-permiso").length === 0) {
                    $(".table-section").prepend(
                        '<div id="mensaje-permiso" role="status" style="color:#b02a37; text-align:center; margin:20px 0;">No tienes permiso para consultar las ventas presenciales.</div>'
                    );
                }
            } else {
                $("#tablaConsultas").prop("hidden", false);
                $(".space-btn-incluir-comprafisica").show();
                $("#mensaje-permiso").remove();
            }

            if (permisos.incluir) {
                if ($('#btnIncluirVenta').length === 0) {
                    var $filter = $('.dataTables_filter');

                    var $btnWrapper = $('<div>', { 'class': 'space-btn-incluir-comprafisica' });
                    var $btn = $('<button>', {
                        id: 'btnIncluirVenta',
                        'class': 'btn-incluir',
                        type: 'button',
                        title: 'Incluir Venta Presencial'
                    }).append($('<img>', { src: 'assets/img/plus.svg' }));
                    $btnWrapper.append($btn);

                    if ($filter.length) {
                        $filter.css({
                            display: 'flex',
                            'align-items': 'center',
                            'justify-content': 'flex-end',
                            gap: '10px'
                        });
                        $filter.find('label').css({ 'margin-bottom': '0' });
                        $filter.append($btnWrapper);
                    } else {
                        $('.contenedor-tabla').prepend($btnWrapper);
                    }
                }
                $("#btnIncluirVenta").show();
            } else {
                $("#btnIncluirVenta").hide();
            }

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

            if (!permisos.modificar && !permisos.eliminar) {
                $("#tablaConsultas th:first-child, #tablaConsultas td:first-child").hide();
            } else {
                $("#tablaConsultas th:first-child, #tablaConsultas td:first-child").show();
            }
        });
    }

    // Verificar permisos al cargar y cada 10 segundos
    verificarPermisosEnTiempoRealRecepcion();
    intervaloPermisosTiempoReal = setInterval(verificarPermisosEnTiempoRealRecepcion, 10000);

    // Calcular cambio para efectivo
    $(document).on('input', '#monto_efectivo', function() {
        const montoRecibido = parseFloat($(this).val()) || 0;
        const totalCompra = parsearNumeroFormateado($('#totalCompra').val().replace('Bs. ', '')) || 0;
        const cambio = montoRecibido - totalCompra;
        
        $('#cambio_efectivo').val(formatearNumero(cambio));
    });

    // Ocultar todos los campos de métodos de pago al cargar
    $('.metodo-campos').removeClass('active');

    // Evento para calcular total cuando cambia la cantidad de productos
    $(document).on('input change', 'input[name="cantidad[]"]', function() {
        calcularTotal();
    });

    // Función para enviar AJAX
    function enviarAjax(datos, callback) {
        $.ajax({
            async: true,
            url: "",
            type: "POST",
            data: datos,
            contentType: false,
            processData: false,
            cache: false,
            success: function (respuesta) {
                if (typeof respuesta === "string") {
                    respuesta = (typeof respuesta === "object") ? respuesta : JSON.parse(respuesta);
                }
                if (callback) callback(respuesta);
            },
            error: function () {
                Swal.fire("Error", "Error en la solicitud AJAX", "error");
            },
        });
    }

    // Función para validar el envío del formulario
    function validarFormularioRegistro() {

        let cliente = $("#cliente");
        if (!cliente.val()) {
            cliente.addClass("is-invalid");
            $("#scliente").text("*Este campo es obligatorio*");
            mensajes('error','Verifique el cliente','Debe seleccionar un cliente.');
            return false;
        } else {
            cliente.removeClass("is-invalid");
            $("#scliente").text("");
        }

        let formValido = true;
        let mensajesError = [];

        // 1. Validar campos obligatorios básicos
        if (!validarCliente()) {
            mensajesError.push("El campo cliente es obligatorio.");
            formValido = false;
        }

        // 2. Validar que hay al menos un producto en la tabla
        const filasProductos = document.querySelectorAll('#recepcion1 input[name="producto[]"]');
        if (filasProductos.length === 0) {
            mensajesError.push("Debe agregar al menos un producto a la compra.");
            formValido = false;
        }

        // 3. Validar pagos
        let montoTotal = parsearNumeroFormateado(document.querySelector("#monto_total").value) || 0;
        let montoPagado = 0;
        let pagoCompleto = false;

        document.querySelectorAll(".bloque-pago").forEach((bloque, idx) => {
            const tipo = bloque.querySelector(`.tipo-pago`)?.value.trim();
            const cuenta = bloque.querySelector(`.cuenta-pago`)?.value.trim();
            const referencia = bloque.querySelector(`input[name="pagos[${idx}][referencia]"]`)?.value.trim();
            const monto = parseFloat(bloque.querySelector(`input[name="pagos[${idx}][monto]"]`)?.value) || 0;
            const comprobante = bloque.querySelector(`input[name="pagos[${idx}][comprobante]"]`);

            if (tipo) {
                // Solo validar cuenta si NO es efectivo
                if (tipo !== "Efectivo" && tipo !== "Efectivo en $" && !cuenta) {
                    mensajesError.push(`En el pago ${idx + 1}: Debe seleccionar una cuenta.`);
                    formValido = false;
                }

                if (monto <= 0) {
                    mensajesError.push(`En el pago ${idx + 1}: El monto debe ser mayor que 0.`);
                    formValido = false;
                }

                if ((tipo === "Pago Movil" || tipo === "Transferencia") && !referencia) {
                    mensajesError.push(`En el pago ${idx + 1}: La referencia es obligatoria para ${tipo}.`);
                    formValido = false;
                }

                if (tipo === "Pago Movil" && comprobante && !comprobante.files[0]) {
                    mensajesError.push(`En el pago ${idx + 1}: El comprobante es obligatorio para Pago Móvil.`);
                    formValido = false;
                }

                montoPagado += monto;

                if (tipo && (tipo === "Efectivo" || tipo === "Efectivo en $" || cuenta) && monto > 0) {
                    if (tipo === "Pago Movil" || tipo === "Transferencia") {
                        if (referencia) pagoCompleto = true;
                    } else {
                        pagoCompleto = true;
                    }
                }
            }
        });

        // 4. Validar que monto pagado sea igual o mayor al monto total
        if (montoPagado < montoTotal) {
            mensajesError.push(`El monto pagado (${formatearNumero(montoPagado)}) no puede ser menor al monto total (${formatearNumero(montoTotal)}).`);
            formValido = false;
        }

        // 5. Validar que exista al menos un pago completo
        if (!pagoCompleto) {
            mensajesError.push("Debe existir al menos un pago completo con todos sus campos llenos.");
            formValido = false;
        }

        // 6. Mostrar mensajes y cancelar envío si hay errores
        if (!formValido) {
            Swal.fire({
                icon: "error",
                title: "Validación fallida",
                html: mensajesError.join("<br>"),
                confirmButtonText: "Corregir"
            });
        }

        return formValido;
    }

    // Función para cargar productos
    function carga_productos() {
        const tablaConsultas = document.getElementById('tablaConsultas');
        if (tablaConsultas && tablaConsultas.hidden) {
            return;
        }

        var datos = new FormData();
        datos.append("accion", "listado");
        enviaAjax(datos);
    }

    // Función para verificar si hay productos seleccionados
    function verificaproductos() {
            return $("#recepcion1 input[name='producto[]']").length > 0;
    }

    setInterval(calcularTotal, 1000); // Recalcula el total cada segundo
    setInterval(calcularCambio, 1000);

    // Función para limpiar el formulario
    function borrar() {
        $("#recepcion1 tr").remove();
        if (typeof window.actualizarMensajeProductosVacios === 'function') {
            window.actualizarMensajeProductosVacios();
        }
        $("#descripcion").val("");
    }

    // Función para mostrar mensajes
    function muestraMensaje(
        tipo = "success",
        titulo = "",
        mensaje = ""
    ) {
        Swal.fire({
            icon: tipo,
            title: titulo,
            text: mensaje,
            showConfirmButton: true,
            confirmButtonText: 'Aceptar',
        });
    }

    // Función para validar por Keypress
    function validarkeypress(er, e) {
        key = e.keyCode;
        tecla = String.fromCharCode(key);
        a = er.test(tecla);

        if (!a) {
            e.preventDefault();
        }
    }

    // Función para validar por keyup
    function validarkeyup(er, etiqueta, etiquetamensaje, mensaje) {
        a = er.test(etiqueta.val());

        if (a) {
            etiquetamensaje.text("");
            return 1;
        } else {
            etiquetamensaje.text(mensaje);
    }
    return existe;
}

setInterval(calcularTotal, 1000); // Recalcula el total cada segundo
setInterval(calcularCambio, 1000);

// Función para limpiar el formulario
function borrar() {
    $("#recepcion1 tr").remove();
    $("#descripcion").val("");
}

// Función para mostrar mensajes
function muestraMensaje(
    tipo = "success",
    titulo = "",
    mensaje = ""
) {
    Swal.fire({
        icon: tipo,
        title: titulo,
        text: mensaje,
        showConfirmButton: true,
        confirmButtonText: 'Aceptar',
    });
}

// Función para validar por Keypress
function validarkeypress(er, e) {
    key = e.keyCode;
    tecla = String.fromCharCode(key);
    a = er.test(tecla);

    if (!a) {
        e.preventDefault();
    }
}

// Función para validar por keyup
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

// Función para enviar AJAX
function enviaAjax(datos, callback) {
    $.ajax({
        async: true,
        url: "", // Verifica que este valor se esté seteando dinámicamente antes de llamar a enviaAjax
        type: "POST",
        contentType: false,
        data: datos,
        processData: false,
        cache: false,
        timeout: 4000,
        beforeSend: function () {
            console.log("%c[AJAX] Enviando datos al servidor...", "color: #007bff; font-weight: bold;");
        },

        success: function (respuesta) {
            console.group("%c[AJAX] Respuesta recibida", "color: green; font-weight: bold;");
            console.log("Respuesta bruta del servidor:", respuesta);

            try {
                var lee = (typeof respuesta === "object") ? respuesta : JSON.parse(respuesta);
                console.log("JSON parseado:", lee);

                if (typeof callback === "function") {
                    callback(lee);
                } else {
                    switch (lee.resultado) {
                        case "listado":
                            var listadoProductos = document.createElement('tbody');
                            listadoProductos.innerHTML = lee.mensaje;
                            listadoProductos.querySelectorAll('tr').forEach(function (fila) {
                                const celdaPrecio = fila.cells[fila.cells.length - 1];
                                if (celdaPrecio && window.formatearNumero && window.parsearNumeroFormateado) {
                                    celdaPrecio.textContent = window.formatearNumero(
                                        window.parsearNumeroFormateado(celdaPrecio.textContent)
                                    );
                                }
                            });
                            $("#listadop").html(listadoProductos.innerHTML);
                            $("#modalp .modal-dialog")
                                .removeClass("modal-md modal-lg modal-xl")
                                .addClass(lee.modalSize);
                            console.info("✅ Listado cargado correctamente.");
                            break;

                        case "registrar":
                            muestraMensaje("success", "REGISTRAR", lee.mensaje);
                            resetModalCompraFisica();
                            console.info("✅ Registro completado correctamente.");
                            break;

                        case "encontro":
                            muestraMensaje("warning", "Atención", lee.mensaje);
                            console.warn("⚠️ Duplicado detectado:", lee.mensaje);
                            break;

                        case "error":
                            muestraMensaje("error", "Error", lee.mensaje);
                            console.error("❌ Error recibido desde PHP:", lee.mensaje);
                            break;

                        default:
                            console.warn("⚠️ Resultado desconocido:", lee.resultado);
                            muestraMensaje("warning", "Aviso", "Respuesta inesperada del servidor.");
                    }
                }
            } catch (e) {
                console.groupEnd();
                console.error("❌ Error al parsear JSON:", e);
                muestraMensaje("error", "Error en JSON", "El servidor devolvió una respuesta no válida. Revisa la consola.");
                console.log("Posible causa: echo o var_dump en PHP que rompe el JSON.");
            }

            console.groupEnd();
        },

        error: function (xhr, status, error) {
            console.error("Error AJAX:", status, error);
            muestraMensaje("error", "Error AJAX", "Error en la comunicación con el servidor");
            console.group("%c[AJAX] Error detectado", "color: red; font-weight: bold;");
            console.error("🧩 Estado:", status);
            console.error("🧩 Error:", error);
            console.error("🧩 Respuesta del servidor:", xhr.responseText);

            let mensaje = "Error desconocido. Revise la consola.";
            if (status === "timeout") mensaje = "El servidor tardó demasiado en responder.";
            else if (xhr.status === 404) mensaje = "Archivo no encontrado (404). Verifique la URL.";
            else if (xhr.status === 500) mensaje = "Error interno del servidor (500). Revise los logs PHP.";
            else if (xhr.status === 0) mensaje = "No hay conexión con el servidor. Verifique su red.";

            muestraMensaje("error", "Error AJAX", mensaje);
            console.groupEnd();
        },

        complete: function () {
            console.log("%c[AJAX] Petición finalizada.", "color: gray;");
        }
    });
}

    function validarKeyPress(er, e) {
        let tecla = String.fromCharCode(e.which);
        if (!er.test(tecla)) {
            e.preventDefault();
        }
    }

    function validarKeyUp(er, input, span, mensaje) {
        let val = input.val();
        if (er.test(val)) {
            span.text("");
            return true;
        } else {
            span.text(mensaje);
            return false;
        }
    }

    function space(str) {
        const regex = /\s{2,}/g;
        var str = str.replace(regex, ' ');
        return str;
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
        $.get('assets/public/ayuda/comprafisica.php')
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
                                modalAyudaInstance = inicializarModalAyudaUsuario();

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
    $(document).on('click.ayuda-modal', '.btn-ayuda-modal, .btn-help[data-contexto]', function(e) {
        e.preventDefault();
        const contexto = $(this).data('contexto');
        console.log('Clic en botón de ayuda modal con contexto:', contexto);
        cargarYMostrarModalAyuda(contexto);
    });
});

function resetModalCompraFisica() {
    if (window.compraFisicaNueva) {
        window.compraFisicaNueva.closeRegisterModal();
    } else if (window.jQuery && typeof window.jQuery.fn.modal === 'function') {
        window.jQuery('#registrarCompraFisicaModal').modal('hide');
    } else {
        const modal = document.getElementById('registrarCompraFisicaModal');
        if (modal) {
            modal.style.display = 'none';
            modal.setAttribute('aria-hidden', 'true');
            if (!document.querySelector('.modal-container[style*="display: block"]')) {
                document.body.classList.remove('modal-open');
            }
        }
    }

    const form = document.getElementById('ventaForm') || document.getElementById('f');
    if (form) form.reset();

    $('#recepcion1').empty();

    $('#monto_total').val('0,00');
    $('#monto_faltante').val('0,00');
    $('#cambio_efectivo').val('0,00');
    $('#totalCompra').val('Bs. 0,00');
    if (typeof window.actualizarMensajeProductosVacios === 'function') {
        window.actualizarMensajeProductosVacios();
    }

    if (window.compraFisicaNueva) {
        window.compraFisicaNueva.resetPayments();
        window.compraFisicaNueva.clearValidation();
        window.compraFisicaNueva.clearClient();
    } else if (typeof pagosCount !== 'undefined' && typeof agregarPagoBloque === 'function') {
        pagosCount = 0;
        agregarPagoBloque();
    }

    recalcularTotalCompra();
    calcularCambio();
}

function recalcularTotalCompra() {
    if (typeof window.calcularTotal === 'function') {
        window.calcularTotal();
    }
}

// Función para colocar productos en la tabla
function colocaproducto(linea) {
    var id = $(linea).find("td:eq(0)").text().trim();
    var encontro = false;

    $("#recepcion1 tr").each(function () {
        var existingId = $(this).find("input[name='producto[]']").val();
        if (id === existingId) {
            encontro = true;
            var cantidadInput = $(this).find("input[name='cantidad[]']");
            let cantidadActual = parsearNumeroFormateado(cantidadInput.val()) || 0;
            if (cantidadActual >= 999999999) {
                Swal.fire('Límite alcanzado', 'La cantidad máxima por producto es de 9 dígitos.', 'warning');
                return false;
            }
            let nuevaCantidad = cantidadActual + 1;
            cantidadInput.val(String(nuevaCantidad));
            recalcularTotalCompra();
            return false;
        }
    });

    if (!encontro) {
        $('#recepcion1 [data-empty-products]').remove();
        var l = `
            <tr>
                <td style="display: flex; justify-content: center;">
                    <button type="button" class="btn-confirmar btn-danger btn-eliminar-pr">Eliminar</button>
                </td>
                <td style="display:none">
                    <input type="text" name="producto[]" style="display:none" value="${id}"/>
                    ${id}
                </td>
                <td>${$(linea).find("td:eq(1)").text()}</td>
                <td>${$(linea).find("td:eq(2)").text()}</td>
                <td>${$(linea).find("td:eq(3)").text()}</td>
                <td>${$(linea).find("td:eq(4)").text()}</td>
                <td>${$(linea).find("td:eq(5)").text()}</td>
                <td>
                    <input type="number" class="numerico cantidad-venta" name="cantidad[]" value="1" min="1" max="999999999" step="1" inputmode="numeric" required>
                    <span class="span-value" data-error-for="cantidad"></span>
                </td>
            </tr>`;
        $("#recepcion1").append(l);
        $("#sproductos").text("");
        recalcularTotalCompra();
    }
    
    if (typeof window.actualizarMensajeProductosVacios === 'function') {
        window.actualizarMensajeProductosVacios();
    }
    marcarProductosAgregados();
}

// Recalcula el total al modificar productos/cantidades
$(document).on('input change', 'input[name="cantidad[]"]', recalcularTotalCompra);
$(document).on('DOMNodeInserted DOMNodeRemoved', '#recepcion1', recalcularTotalCompra);

// Calcula el cambio cuando el usuario ingresa el monto recibido en efectivo
$(document).on('change', 'input[id^="monto_"]', function() {
    // Solo si es efectivo
    if ($(this).attr('id').includes('efectivo')) {
    const montoRecibido = parsearNumeroFormateado($(this).val()) || 0;
    const total = parsearNumeroFormateado($("#monto_total").val()) || 0;
        const cambio = montoRecibido - total;
        $("#cambio_efectivo").val(formatearNumero(cambio));
    }
});

// Calcula el cambio considerando todos los pagos realizados
function calcularCambio() {
    let totalCompraTexto = $('#totalCompra').val().replace('Bs. ', '');
    const totalCompra = parsearNumeroFormateado(totalCompraTexto) || 0;
    
    const totalCancelado = calcularMontoTotalCancelado();

    let cambio = totalCancelado - totalCompra;
    let montoFaltante = totalCompra - totalCancelado;
    
    if (cambio < 0) cambio = 0;
    if (montoFaltante < 0) montoFaltante = 0;

    // Actualizar campos formateados - USANDO formatearNumero para TODOS
    $('#monto_total').val(formatearNumero(totalCancelado));
    $('#monto_faltante').val(formatearNumero(montoFaltante));
    $('#cambio_efectivo').val(formatearNumero(cambio));

    return cambio;
}

// Recalcula el cambio cada vez que se modifica un monto en cualquier pago
$(document).on('input', 'input[name^="pagos"][name$="[monto]"]', function() {
    calcularCambio();
});

// También recalcula el cambio cuando se agrega o elimina un bloque de pago
$(document).on('DOMNodeInserted DOMNodeRemoved', '#pagos-container', calcularCambio);

// Recalcula el cambio cuando el monto total cambia
$(document).on('input', '#monto_total', calcularCambio);

// Inicializa el cambio al cargar
$(document).ready(function() {
    calcularCambio();
});

// Inicializa el total al cargar
$(document).ready(function() {
    recalcularTotalCompra();
});

/**
 * Valida el formulario completo de compra antes de enviarlo
 * @returns {boolean} true si el formulario es válido, false si hay errores
 */
function validarFormularioCompra() {
    // 1. Validar campos básicos obligatorios
    if (!validarCamposObligatorios()) {
        return false;
    }
    if (!validarPagos()) return false;
    // 2. Validar que al menos hay un producto
    if ($('#recepcion1 input[name="producto[]"]').length === 0) {
        Swal.fire('Error', 'Debe agregar al menos un producto', 'error');
        return false;
    }

    const cantidadInvalida = $('#recepcion1 input[name="cantidad[]"]').filter(function() {
        const cantidad = Number(this.value);
        return !/^\d{1,9}$/.test(this.value) || !Number.isSafeInteger(cantidad) || cantidad < 1 || cantidad > 999999999;
    }).first();
    if (cantidadInvalida.length) {
        Swal.fire('Error', 'La cantidad de cada producto debe ser un número entero mayor que cero.', 'error');
        cantidadInvalida.trigger('focus');
        return false;
    }

    // 3. Validar montos y pagos
    if (!validarMontosYPagos()) {
        return false;
    }

    // 4. Validar referencias numéricas
    if (!validarReferenciasNumericas()) {
        return false;
    }

    return true;
}

/**
 * Valida que todos los campos obligatorios estén completos
 */
function validarCamposObligatorios() {
    const clienteId = $('#cliente_id').val();
    if (!clienteId) {
        Swal.fire('Error', 'El campo cliente es obligatorio', 'error');
        $('#buscarCliente').focus();
        return false;
    }

    return true;
}

/**
 * Valida los montos y los pagos
 */
function validarMontosYPagos() {
    // Obtener monto total de la compra (usando parsearNumeroFormateado)
    const montoTotalTexto = $('#totalCompra').val().replace('Bs. ', '');
    const montoTotal = parsearNumeroFormateado(montoTotalTexto) || 0;
    
    // Validar que el monto total sea mayor que 0
    if (montoTotal <= 0) {
        Swal.fire('Error', 'El monto total debe ser mayor a 0', 'error');
        return false;
    }

    // Validar cada bloque de pago
    let totalPagado = 0;
    let pagosValidos = 0;
    let errorEncontrado = false;
    let mensajeError = '';
    
    $('.bloque-pago').each(function(index) {
        if (errorEncontrado) return; // Salir si ya hay error
        
        const $bloque = $(this);
        const tipoPago = $bloque.find('.tipo-pago').val();
        const cuenta = $bloque.find('.cuenta-pago').val();
        const montoInput = $bloque.find('input[name$="[monto]"]');
        const montoTexto = montoInput.val();
        const montoEnBs = parsearNumeroFormateado(montoTexto) || 0;
        const montoIngresadoInput = $bloque.find('.monto-input, .monto-input-dolar').first();
        const montoIngresado = montoIngresadoInput.length
            ? parsearNumeroFormateado(montoIngresadoInput.val())
            : 0;
        const referenciaInput = $bloque.find('input[name$="[referencia]"]');
        const referencia = referenciaInput.length ? (referenciaInput.val() || '').trim() : '';


        // Si no hay método de pago seleccionado, saltar este bloque
        if (!tipoPago) {
            return true; // Continuar con siguiente iteración
        }

        // Solo validar cuenta si NO es efectivo ni efectivo en $
        if (tipoPago !== 'Efectivo' && tipoPago !== 'Efectivo en $') {
            if (!cuenta) {
                errorEncontrado = true;
                mensajeError = `En el pago ${index + 1}: Debe seleccionar una cuenta para ${tipoPago}.`;
                $bloque.find('.cuenta-pago').focus();
                return false;
            }
        }
        
        // Validar monto
        if (montoIngresado <= 0) {
            errorEncontrado = true;
            mensajeError = `En el pago ${index + 1}: El monto ingresado debe ser mayor que 0.`;
            montoIngresadoInput.focus();
            return false;
        }

        // Validar referencias para métodos que las requieren
        if (tipoPago === 'Pago Movil' || tipoPago === 'Transferencia' || tipoPago === 'Zelle') {
            if (!referencia) {
                errorEncontrado = true;
                mensajeError = `En el pago ${index + 1}: La referencia es obligatoria para ${tipoPago}.`;
                referenciaInput.focus();
                return false;
            }
            
            // Validar formato de referencia para Pago Movil y Transferencia
            if ((tipoPago === 'Pago Movil' || tipoPago === 'Transferencia') && !/^\d{10,15}$/.test(referencia)) {
                errorEncontrado = true;
                mensajeError = `En el pago ${index + 1}: La referencia debe contener entre 10 y 15 dígitos para ${tipoPago}.`;
                referenciaInput.focus();
                return false;
            }
        }

        // Si llegamos aquí, el pago es válido
        totalPagado += montoEnBs;
        pagosValidos++;
    });

    // Si hubo error en la validación de algún pago
    if (errorEncontrado) {
        Swal.fire('Error', mensajeError, 'error');
        return false;
    }
    
    // Validar que haya al menos un pago completo
    if (pagosValidos === 0) {
        Swal.fire('Error', 'Debe agregar al menos un pago completo', 'error');
        return false;
    }
    
    // Validar que el total pagado sea suficiente
    if (totalPagado < montoTotal) {
        Swal.fire({
            icon: 'error',
            title: 'Pago insuficiente',
            html: `El total pagado (<strong>${formatearNumero(totalPagado)}</strong>) es menor al monto total (<strong>${formatearNumero(montoTotal)}</strong>)<br>Faltan: <strong>${formatearNumero(montoTotal - totalPagado)}</strong>`
        });
        return false;
    }
    
    return true;
}

function validarPagos() {
    let esValido = true;
    let mensajeError = "";

    $(".bloque-pago").each(function (idx) {
        const tipo = $(this).find(".tipo-pago").val();
        const montoIngresado = $(this).find('.monto-input, .monto-input-dolar').first();
        const cuenta = $(this).find(".cuenta-pago").val();
        const referencia = $(this).find('input[name^="pagos"][name$="[referencia]"]').val();
        const comprobante = $(this).find('input[type="file"].comprobante-pago')[0];

        // Validar tipo de pago
        if (!tipo) {
            esValido = false;
            mensajeError = `Debe seleccionar el tipo de pago en el pago #${idx + 1}.`;
            return false;
        }

        const admiteDecimales = ["Pago Movil", "Transferencia", "Zelle"].includes(tipo);
        const formatoMonto = admiteDecimales
            ? /^(?:\d+(?:[.,]\d{1,2})?|[.,]\d{1,2})$/
            : /^\d+$/;
        if (!montoIngresado.length || !formatoMonto.test(montoIngresado.val().trim())) {
            esValido = false;
            mensajeError = admiteDecimales
                ? `El monto ingresado en el pago #${idx + 1} debe ser positivo y tener como máximo dos decimales.`
                : `El monto del pago #${idx + 1} debe ser un número entero positivo.`;
            montoIngresado.trigger('focus');
            return false;
        }
        if (parsearNumeroFormateado(montoIngresado.val()) <= 0) {
            esValido = false;
            mensajeError = `El monto ingresado en el pago #${idx + 1} debe ser mayor que 0.`;
            montoIngresado.trigger('focus');
            return false;
        }

        // Validar cuenta solo si el método lo requiere
        if (["Pago Movil", "Transferencia", "Zelle"].includes(tipo) && !cuenta) {
            esValido = false;
            mensajeError = `Debe seleccionar una cuenta para el pago #${idx + 1}.`;
            return false;
        }

        // Validar referencia solo si el método lo requiere
        if (["Pago Movil", "Transferencia", "Zelle"].includes(tipo) && (!referencia || referencia.trim() === "")) {
            esValido = false;
            mensajeError = `Debe ingresar la referencia para el pago #${idx + 1}.`;
            return false;
        }

        // Validar comprobante solo si el método lo requiere
        if (["Pago Movil", "Transferencia", "Zelle"].includes(tipo)) {
            if (!comprobante || !comprobante.files || comprobante.files.length === 0) {
                esValido = false;
                mensajeError = `Debe adjuntar el comprobante para el pago #${idx + 1}.`;
                return false;
            }
        }

        // Para efectivo y efectivo en $, no se valida comprobante ni referencia ni cuenta
    });

    if (!esValido) {
        Swal.fire({
            icon: "warning",
            title: "Validación de pago",
            text: mensajeError,
        });
    }

    return esValido;
}

function actualizarTotalesFormateados() {
    // Total cancelado
    let totalCancelado = calcularMontoTotalCancelado();
    $('#monto_total').val(formatearNumero(totalCancelado));

    // Total restante
    let totalCompra = parsearNumeroFormateado($('#totalCompra').val().replace('Bs. ', '')) || 0;
    let restante = totalCompra - totalCancelado;
    if (restante < 0) restante = 0;
    $('#monto_faltante').val(formatearNumero(restante));

    // Cambio
    let cambio = totalCancelado - totalCompra;
    if (cambio < 0) cambio = 0;
    $('#cambio_efectivo').val(formatearNumero(cambio));
}

// Llama a esta función después de cada cambio relevante:
$(document).on('input', '.monto-input, .monto-input-dolar, input[name="cantidad[]"]', function() {
    actualizarTotalesFormateados();
});
$(document).ready(function() {
    actualizarTotalesFormateados();
});

$(document).on('blur', '.monto-input, .monto-input-dolar', function () {
    let valor = $(this).val();
    if (valor && !isNaN(parsearNumeroFormateado(valor))) {
        const valorNumerico = parsearNumeroFormateado(valor);
        $(this).val(this.dataset.permiteDecimales === 'true'
            ? valorNumerico.toFixed(2).replace('.', ',')
            : String(Math.trunc(valorNumerico)));
    }
});
/**
 * Valida que las referencias solo contengan números
 */
function validarReferenciasNumericas() {
    let esValido = true;
    
    $('input[name$="[referencia]"]').each(function() {
        const $input = $(this);
        const tipoPago = $input.closest('.bloque-pago').find('.tipo-pago').val();
        
        // No validar si es pago con Zelle
        if (tipoPago === 'Zelle') {
            return true; // Continuar con la siguiente iteración
        }
        
        const referencia = $input.val().trim();
        if (referencia && !/^\d+$/.test(referencia)) {
            Swal.fire('Error', 'Las referencias de pago solo pueden contener números (excepto para Zelle)', 'error');
            $input.focus();
            esValido = false;
            return false; // Salir del each
        }
    });
    
    return esValido;
}

/**
 * Configura validación para inputs numéricos (no negativos)
 */
function configurarValidacionNumerosPositivos() {
    // Para inputs de tipo number
    $('input[type="number"]').on('input', function() {
        const value = parseFloat($(this).val());
        if (value < 0) {
            $(this).val(0);
        }
    });
    
    // Para inputs de texto que deben ser números
    $('input.numeric-positive').on('input', function() {
        $(this).val($(this).val().replace(/[^0-9.]/g, ''));
        const value = parseFloat($(this).val());
        if (value < 0) {
            $(this).val(0);
        }
    });
}

function actualizarConversionDolar(montoDolar, idx) {
    const tasaElement = document.getElementById('tasa');
    const tasa = parseFloat(tasaElement ? (tasaElement.value || tasaElement.textContent) : 0) || 0;
    const montoBs = (montoDolar * tasa);
    
    // Mostrar conversión formateada
    $('#bolivares_' + idx).text('Equivalente: Bs. ' + formatearNumero(montoBs));
    // Guardar el valor convertido en el input hidden (sin formato para cálculos)
    $('#monto_bs_' + idx).val(montoBs.toFixed(2));
}

// Modificar el evento de input para montos en dólares (no re-formatear aquí para evitar saltos de cursor)
$(document).on('input', '.monto-input-dolar', function () {
    const idx = $(this).attr('id').split('_')[1];
    const montoDolar = parsearNumeroFormateado($(this).val());
    const tasaElement = document.getElementById('tasa');
    const tasa = parseFloat(tasaElement ? (tasaElement.value || tasaElement.textContent) : 0) || 0;
    const montoBs = (montoDolar * tasa).toFixed(2);

    // Mostrar conversión formateada
    $('#bolivares_' + idx).text('Equivalente: Bs. ' + formatearNumero(montoBs));

    // Guardar el valor convertido en el input hidden (sin formato para cálculos)
    $('#monto_bs_' + idx).val(montoBs);

    // Recalcular
    calcularCambio();
});

// ...

// 4. Calcular el monto faltante (total compra - monto cancelado)
function calcularMontoFaltante() {
    const totalCompra = parsearNumeroFormateado($('#totalCompra').val().replace('Bs. ', '')) || 0;
    const totalCancelado = calcularMontoTotalCancelado();

    let faltante = totalCompra - totalCancelado;
    if (faltante < 0) faltante = 0; // Si se pagó de más, no hay faltante
    
    // USAR formatearNumero en lugar de toFixed(2)
    $('#monto_faltante').val(formatearNumero(faltante));
    return faltante;
}

// 5. Función que actualiza todos los cálculos
function actualizarTodosLosCalculos() {
    calcularMontoTotalCancelado();
    calcularCambio();
    calcularMontoFaltante();
}

// Eventos que deben disparar los cálculos
$(document).on('input', '.monto-input, .monto-input-dolar', function() {
    actualizarTodosLosCalculos();
});

function calcularMontoTotalCancelado() {
    let totalCancelado = 0;

    // Busca todos los inputs de montos en los bloques de pagos dinámicos
    $('input[name^="pagos"][name$="[monto]"]').each(function () {
        const valorNumerico = parsearNumeroFormateado($(this).val());
        totalCancelado += valorNumerico;
    });

    // Actualiza el campo correspondiente en la vista (formateado como TEXTO)
    $('#monto_total').val(formatearNumero(totalCancelado));

    return totalCancelado;
}

(function (window, document, $) {
    'use strict';

    const form = document.getElementById('ventaForm');
    const modal = document.getElementById('registrarCompraFisicaModal');
    const detailsModal = document.getElementById('modalDetallesVenta');
    const productsModal = document.getElementById('modalp');
    const receiptModal = document.getElementById('modalComprobanteVenta');
    const receiptImage = document.getElementById('imagenComprobanteVenta');
    const configElement = document.getElementById('comprafisica-config');
    if (!form || !modal) {
        console.error('No se pudo inicializar el formulario de ventas presenciales: faltan elementos requeridos.');
        return;
    }

    let cuentas = [];
    let pagosCount = 0;
    let guardando = false;
    const metodosPago = ['Pago Movil', 'Transferencia', 'Efectivo', 'Efectivo en $', 'Zelle'];
    const selectProtection = crearProtectorSelects();

    if (!configElement) {
        console.error('Falta la configuración de cuentas para las ventas presenciales.');
    } else {
        try {
            const configuracion = JSON.parse(configElement.textContent || '{}');
            cuentas = Array.isArray(configuracion.cuentas) ? configuracion.cuentas : [];
        } catch (error) {
            console.error('No se pudo leer la configuración de cuentas de ventas presenciales.', error);
        }
    }

    function byId(id) {
        return document.getElementById(id);
    }

    function resolverUrlImagen(ruta, carpetaPorDefecto) {
        let valor = String(ruta == null ? '' : ruta).trim().replace(/\\/g, '/');
        if (!valor) return '';
        if (/^(?:https?:)?\/\//i.test(valor) || /^(?:data|blob):/i.test(valor)) return valor;

        valor = valor.replace(/^(?:\.\.\/)+/, '').replace(/^(?:\.\/)+/, '');
        if (/^\/assets\//i.test(valor)) valor = valor.slice(1);
        if (/^img\//i.test(valor)) valor = 'assets/' + valor;
        if (!/^assets\//i.test(valor)) {
            valor = carpetaPorDefecto + valor.replace(/^\/+/, '');
        }
        return valor.split('/').map(encodeURIComponent).join('/');
    }

    function escaparHtml(value) {
        return String(value == null ? '' : value).replace(/[&<>"']/g, function (char) {
            return {
                '&': '&amp;',
                '<': '&lt;',
                '>': '&gt;',
                '"': '&quot;',
                "'": '&#39;'
            }[char];
        });
    }

    function mostrarModal(element) {
        if (!element) return;
        element.style.display = 'block';
        element.setAttribute('aria-hidden', 'false');
        document.body.classList.add('modal-open');
    }

    function cerrarModal(element) {
        if (!element) return;
        if (element === modal) limpiarVistasPreviasComprobante(form);
        element.style.display = 'none';
        element.setAttribute('aria-hidden', 'true');
        if (!document.querySelector('.modal-container[style*="display: block"]')) {
            document.body.classList.remove('modal-open');
        }
    }

    function mostrarComprobante(src) {
        if (!receiptModal || !receiptImage) {
            console.error('No se encontraron los elementos para mostrar el comprobante.');
            return;
        }
        receiptImage.src = src;
        receiptModal.classList.add('mostrar');
        receiptModal.setAttribute('aria-hidden', 'false');
    }

    function cerrarComprobante() {
        if (!receiptModal || !receiptImage) return;
        receiptModal.classList.remove('mostrar');
        receiptModal.setAttribute('aria-hidden', 'true');
        receiptImage.removeAttribute('src');
    }

    function obtenerCuentas(metodo) {
        return cuentas.filter(function (cuenta) {
            const metodos = String(cuenta.metodos || '')
                .split(',')
                .map(function (value) { return value.trim(); });
            return metodos.includes(metodo);
        });
    }

    function crearOpcionesCuenta(metodo, index) {
        const opciones = obtenerCuentas(metodo).map(function (cuenta) {
            const etiqueta = [cuenta.nombre_banco, cuenta.numero_cuenta].filter(Boolean).join(' - ');
            return '<option value="' + escaparHtml(cuenta.id_cuenta) + '">' +
                escaparHtml(etiqueta) + '</option>';
        }).join('');

        return '<div class="envolver-form">' +
            '<label for="cuenta_' + index + '">Cuenta*</label>' +
            '<select class="form-select cuenta-pago" name="pagos[' + index + '][cuenta]" id="cuenta_' + index + '" required>' +
            '<option value="">Seleccione una cuenta</option>' + opciones +
            '</select><span class="span-value" data-error-for="cuenta"></span></div>';
    }

    function crearCampoMonto(index, tipo) {
        const esDolar = tipo === 'Efectivo en $' || tipo === 'Zelle';
        const permiteDecimales = ['Pago Movil', 'Transferencia', 'Zelle'].includes(tipo);
        const id = 'monto_' + index;
        const label = esDolar ? 'Monto recibido ($)*' : 'Monto recibido (Bs)*';
        const input = esDolar
            ? '<input type="text" class="control-form monto-input-dolar pago-monto" name="pagos[' + index +
                '][monto_dolar]" id="' + id + '" maxlength="12" inputmode="' +
                (permiteDecimales ? 'decimal' : 'numeric') + '" data-permite-decimales="' +
                String(permiteDecimales) + '" required>' +
                '<input type="hidden" name="pagos[' + index + '][monto]" id="monto_bs_' + index + '">'
            : '<input type="text" class="control-form monto-input pago-monto" name="pagos[' + index +
                '][monto]" id="' + id + '" maxlength="12" inputmode="' +
                (permiteDecimales ? 'decimal' : 'numeric') + '" data-permite-decimales="' +
                String(permiteDecimales) + '" required>';

        return '<div class="envolver-form"><label for="' + id + '">' + label + '</label>' + input +
            '<span class="text-muted bolivares-conversion" id="bolivares_' + index + '"></span>' +
            '<br><span class="span-value" data-error-for="monto"></span>' +
            '</div>';
    }

    function crearCamposPago(tipo, index) {
        if (!tipo) return '';

        let campos = '';
        const requiereCuenta = ['Pago Movil', 'Transferencia', 'Zelle'].includes(tipo);
        if (requiereCuenta) campos += crearOpcionesCuenta(tipo, index);

        if (tipo === 'Zelle') {
            campos += '<div class="envolver-form"><label for="propietario_' + index + '">Propietario del Zelle*</label>' +
                '<input type="text" class="control-form pago-propietario" name="pagos[' + index +
                '][descripcion]" id="propietario_' + index + '" maxlength="80" required>' +
                '<span class="span-value" data-error-for="propietario"></span></div>';
        }

        if (['Pago Movil', 'Transferencia', 'Zelle'].includes(tipo)) {
            const esZelle = tipo === 'Zelle';
            const idReferencia = esZelle ? 'refzelle_' + index : 'referencia_' + index;
            campos += '<div class="envolver-form"><label for="' + idReferencia + '">Referencia*</label>' +
                '<input type="text" class="control-form pago-referencia" name="pagos[' + index +
                '][referencia]" id="' + idReferencia + '" maxlength="' + (esZelle ? '20' : '15') + '" required>' +
                '<span class="span-value" data-error-for="referencia"></span></div>';
        }

        campos += crearCampoMonto(index, tipo);

        if (['Pago Movil', 'Transferencia', 'Zelle'].includes(tipo)) {
            campos += '<div class="envolver-form"><label for="comprobante_' + index + '">Comprobante (imagen)*</label>' +
                '<input type="file" class="control-form comprobante-pago" name="pagos[' + index +
                '][comprobante]" id="comprobante_' + index + '" accept="image/*" required>' +
                '<div class="preview-comprobante" id="preview_comprobante_' + index + '" hidden>' +
                '<img alt="Vista previa del comprobante seleccionado">' +
                '<div class="preview-comprobante-info"><strong>Vista previa del comprobante</strong>' +
                '<span class="preview-comprobante-nombre"></span></div></div>' +
                '<span class="span-value" data-error-for="comprobante"></span></div>';
        } else {
            const comprobante = tipo === 'Efectivo'
                ? 'assets/img/uploads/comprobantes/bolivar.png'
                : 'assets/img/uploads/comprobantes/dolar.png';
            campos += '<input type="hidden" name="pagos[' + index + '][comprobante]" value="' +
                escaparHtml(comprobante) + '">';
        }

        return campos;
    }

    function crearBloquePago(index) {
        return '<div class="bloque-pago form-section" data-payment-index="' + index + '">' +
            '<button type="button" style="margin-bottom: 10px;" class="btn-quitar-pago"' +
            (index === 0 ? ' hidden' : '') + '><i class="fas fa-times"></i> Quitar Pago</button>' +
            '<div class="envolver-form"><label for="tipo_' + index + '">Tipo de pago*</label>' +
            '<select class="form-select tipo-pago" name="pagos[' + index + '][tipo]" id="tipo_' + index + '" required>' +
            '<option value="">Seleccione</option>' + metodosPago.map(function (metodo) {
                return '<option value="' + escaparHtml(metodo) + '">' + escaparHtml(metodo) + '</option>';
            }).join('') +
            '</select><span class="span-value" data-error-for="tipo"></span></div>' +
            '<div class="campos-pago" id="campos_pago_' + index + '" style="display:none"></div></div>';
    }

    function agregarPago() {
        const container = byId('pagos-container');
        if (!container) return;
        const index = pagosCount;
        container.insertAdjacentHTML('beforeend', crearBloquePago(index));
        selectProtection.proteger([byId('tipo_' + index)]);
        pagosCount += 1;
    }

    function reiniciarPagos() {
        const container = byId('pagos-container');
        if (!container) return;
        limpiarVistasPreviasComprobante(container);
        container.innerHTML = '';
        pagosCount = 0;
        agregarPago();
    }

    function mostrarCamposPago(select) {
        if (!selectProtection.isValid(select)) return;
        const index = select.id.split('_')[1];
        const campos = byId('campos_pago_' + index);
        if (!campos) return;
        limpiarVistasPreviasComprobante(campos);
        campos.innerHTML = crearCamposPago(select.value, index);
        selectProtection.proteger(campos.querySelectorAll('select'));
        campos.style.display = select.value ? 'block' : 'none';
        if (window.calcularCambio) window.calcularCambio();
    }

    function limpiarVistaPreviaComprobante(preview) {
        if (!preview) return;
        const image = preview.querySelector('img');
        if (image) {
            if (image.dataset.objectUrl) {
                URL.revokeObjectURL(image.dataset.objectUrl);
                delete image.dataset.objectUrl;
            }
            image.removeAttribute('src');
        }
        const filename = preview.querySelector('.preview-comprobante-nombre');
        if (filename) filename.textContent = '';
        preview.hidden = true;
    }

    function limpiarVistasPreviasComprobante(container) {
        if (!container) return;
        container.querySelectorAll('.preview-comprobante').forEach(limpiarVistaPreviaComprobante);
    }

    function actualizarVistaPreviaComprobante(input) {
        const wrapper = input.parentElement;
        const preview = wrapper ? wrapper.querySelector('.preview-comprobante') : null;
        if (!preview) {
            console.error('No se encontró el contenedor de vista previa del comprobante.');
            return;
        }
        limpiarVistaPreviaComprobante(preview);

        const file = input.files && input.files[0];
        if (!file || !file.type || !file.type.startsWith('image/')) return;

        const image = preview.querySelector('img');
        const filename = preview.querySelector('.preview-comprobante-nombre');
        if (!image || !filename) {
            console.error('Faltan elementos de imagen o nombre en la vista previa del comprobante.');
            return;
        }

        const objectUrl = URL.createObjectURL(file);
        image.dataset.objectUrl = objectUrl;
        image.src = objectUrl;
        filename.textContent = file.name;
        preview.hidden = false;
    }

    function obtenerError(field) {
        if (field.id === 'buscarCliente') return byId('scliente');
        const wrapper = field.parentElement;
        return wrapper ? wrapper.querySelector('[data-error-for]') : null;
    }

    function validarCampo(field) {
        if (!field || field.disabled || field.type === 'hidden') return true;

        let valido = true;
        let mensaje = '';
        const valor = String(field.value || '').trim();
        const tipoPago = $(field).closest('.bloque-pago').find('.tipo-pago').val();

        if (field.id === 'buscarCliente') {
            valido = Boolean(byId('cliente_id').value) ||
                /^[A-Za-z0-9ÁÉÍÓÚáéíóúñÑ.\s]{2,50}$/.test(valor);
            mensaje = 'Ingrese al menos 2 caracteres para buscar un cliente.';
        } else if (field.classList.contains('cantidad-venta')) {
            valido = /^\d{1,9}$/.test(valor) && Number(valor) >= 1 && Number(valor) <= 999999999;
            mensaje = 'La cantidad debe ser un entero positivo.';
        } else if (field.classList.contains('tipo-pago')) {
            valido = selectProtection.isValid(field) && metodosPago.includes(valor);
            mensaje = 'Debe seleccionar un tipo de pago.';
        } else if (field.classList.contains('cuenta-pago')) {
            valido = selectProtection.isValid(field) && Boolean(valor);
            mensaje = 'Debe seleccionar una cuenta.';
        } else if (field.classList.contains('pago-referencia')) {
            valido = tipoPago === 'Zelle'
                ? /^[A-Za-z0-9\s]{1,20}$/.test(valor)
                : /^\d{10,15}$/.test(valor);
            mensaje = tipoPago === 'Zelle'
                ? 'Use de 1 a 20 letras, números o espacios.'
                : 'La referencia debe contener entre 10 y 15 dígitos.';
        } else if (field.classList.contains('pago-propietario')) {
            valido = /^[A-Za-zÁÉÍÓÚáéíóúñÑ\s]{2,80}$/.test(valor);
            mensaje = 'Ingrese el nombre del propietario (2 a 80 letras).';
        } else if (field.classList.contains('pago-monto')) {
            const decimales = field.dataset.permiteDecimales === 'true';
            const regexMonto = decimales
                ? /^\d+(?:[.,]\d{1,2})?$/
                : /^\d+$/;
            valido = regexMonto.test(valor) && (window.parsearNumeroFormateado(valor) || 0) > 0;
            mensaje = decimales
                ? 'Ingrese un monto mayor que cero, con hasta 2 decimales.'
                : 'Ingrese un monto mayor que cero.';
        } else if (field.classList.contains('comprobante-pago')) {
            valido = Boolean(field.files && field.files.length);
            mensaje = 'Debe adjuntar una imagen como comprobante.';
        }

        const error = obtenerError(field);
        if (error) error.textContent = valido ? '' : mensaje;
        field.classList.toggle('is-invalid', !valido);
        field.classList.toggle('is-valid', valido);
        field.setAttribute('aria-invalid', String(!valido));
        return valido;
    }

    function limpiarValidacion() {
        form.querySelectorAll('.span-value').forEach(function (span) {
            span.textContent = '';
        });
        form.querySelectorAll('.is-valid, .is-invalid').forEach(function (field) {
            field.classList.remove('is-valid', 'is-invalid');
            field.removeAttribute('aria-invalid');
        });
        const productsError = byId('sproductos');
        if (productsError) productsError.textContent = '';
    }

    function limpiarCliente() {
        byId('cliente_id').value = '';
        byId('buscarCliente').value = '';
        byId('buscarCliente').style.display = '';
        byId('btnNuevoCliente').hidden = false;
        byId('btnNuevoCliente').style.display = '';
        byId('clienteSeleccionado').style.display = 'none';
        byId('clientesDropdown').style.display = 'none';
        byId('scliente').textContent = '';
    }

    function validarMontoFaltante(mostrarError) {
        const error = byId('smonto_faltante');
        const input = byId('monto_faltante');
        if (!error || !input) return true;
        if (!mostrarError && !error.textContent.trim()) return true;

        const montoTotal = window.parsearNumeroFormateado(
            byId('totalCompra').value.replace(/^Bs\.\s*/, '')
        ) || 0;
        const montoPagado = window.calcularMontoTotalCancelado
            ? window.calcularMontoTotalCancelado()
            : 0;
        const faltante = Math.max(0, Math.round((montoTotal - montoPagado) * 100) / 100);
        const incompleto = faltante > 0;
        error.textContent = incompleto
            ? 'El pago está incompleto. Faltan ' + window.formatearNumero(faltante) + ' Bs.'
            : '';
        input.classList.toggle('is-invalid', incompleto);
        input.setAttribute('aria-invalid', String(incompleto));
        return !incompleto;
    }

    function validarFormulario() {
        let valido = true;
        const clienteId = byId('cliente_id');
        if (!clienteId.value) {
            byId('scliente').textContent = 'Debe seleccionar un cliente.';
            valido = false;
        } else {
            byId('scliente').textContent = '';
        }

        const productos = document.querySelectorAll('#recepcion1 input[name="producto[]"]');
        byId('sproductos').textContent = productos.length ? '' : 'Debe agregar al menos un producto.';
        if (!productos.length) valido = false;
        form.querySelectorAll('.cantidad-venta').forEach(function (field) {
            if (!validarCampo(field)) valido = false;
        });

        form.querySelectorAll('.bloque-pago').forEach(function (block) {
            const tipo = block.querySelector('.tipo-pago');
            if (!tipo || !validarCampo(tipo)) {
                valido = false;
                return;
            }

            const campos = block.querySelector('.campos-pago');
            campos.querySelectorAll('input, select').forEach(function (field) {
                if (field.type === 'hidden') return;
                if (field.classList.contains('cuenta-pago') && tipo.value === 'Efectivo') return;
                if (field.classList.contains('cuenta-pago') && tipo.value === 'Efectivo en $') return;
                if (field.classList.contains('pago-referencia') ||
                    field.classList.contains('pago-propietario') ||
                    field.classList.contains('pago-monto') ||
                    field.classList.contains('comprobante-pago') ||
                    field.classList.contains('cuenta-pago')) {
                    if (!validarCampo(field)) valido = false;
                }
            });
        });

        if (!validarMontoFaltante(true)) valido = false;

        return valido;
    }

    function prepararMontos() {
        form.querySelectorAll('.bloque-pago').forEach(function (block) {
            const tipo = block.querySelector('.tipo-pago').value;
            const montoInput = block.querySelector('.pago-monto');
            if (!montoInput) return;

            const monto = window.parsearNumeroFormateado(montoInput.value) || 0;
            if (montoInput.classList.contains('monto-input-dolar')) {
                const hidden = block.querySelector('input[name$="[monto]"]');
                if (hidden) hidden.value = (monto * (Number(byId('tasa').value) || 0)).toFixed(2);
            } else {
                montoInput.value = tipo === 'Efectivo'
                    ? String(Math.trunc(monto))
                    : monto.toFixed(2).replace('.', ',');
            }
        });
    }

    async function guardarVenta() {
        if (guardando) return;
        limpiarValidacion();
        if (!validarFormulario() ||
            (typeof window.validarFormularioCompra === 'function' && !window.validarFormularioCompra())) {
            const firstInvalid = form.querySelector('.is-invalid');
            if (firstInvalid) firstInvalid.focus();
            await window.Swal.fire({
                icon: 'error',
                title: 'Revisa los datos de la venta',
                text: 'Corrige los campos señalados antes de continuar.',
                confirmButtonText: 'Entendido'
            });
            return;
        }

        prepararMontos();
        const button = form.querySelector('.btn-save');
        guardando = true;
        if (button) button.disabled = true;
        try {
            const formData = new FormData(form);
            formData.set('accion', 'registrar');
            formData.set(
                'monto_total',
                window.parsearNumeroFormateado(byId('monto_total').value).toFixed(2)
            );
            formData.set(
                'cambio_efectivo',
                window.parsearNumeroFormateado(byId('cambio_efectivo').value).toFixed(2)
            );
            const response = await fetch(window.location.href.split('#')[0], {
                method: 'POST',
                body: formData,
                credentials: 'same-origin',
                headers: { 'X-Requested-With': 'XMLHttpRequest' }
            });
            const result = await response.json();
            if (!response.ok || result.resultado !== 'registrar' || !result.venta) {
                throw new Error(result.mensaje || result.message || 'No se pudo incluir la venta.');
            }
            if (typeof window.agregarFilaVenta !== 'function') {
                throw new Error('No se pudo actualizar la lista de ventas.');
            }

            result.venta.cambio = window.parsearNumeroFormateado(byId('cambio_efectivo').value);
            result.venta.total_bs = window.parsearNumeroFormateado(
                byId('totalCompra').value.replace(/^Bs\.\s*/, '')
            );
            window.agregarFilaVenta(result.venta);
            await window.Swal.fire({
                icon: 'success',
                title: 'Venta incluida',
                text: result.mensaje || 'La venta presencial se incluyó correctamente.',
                confirmButtonText: 'Aceptar'
            });
            if (typeof window.resetModalCompraFisica === 'function') {
                window.resetModalCompraFisica();
            }
        } catch (error) {
            console.error('Error al incluir venta presencial:', error);
            await window.Swal.fire({
                icon: 'error',
                title: 'No se pudo incluir la venta',
                text: error.message || 'Ocurrió un error al guardar la venta.',
                confirmButtonText: 'Aceptar'
            });
        } finally {
            guardando = false;
            if (button) button.disabled = false;
        }
    }

    function abrirVentaModal() {
        mostrarModal(modal);
        form.reset();
        const productosBody = byId('recepcion1');
        if (productosBody) productosBody.innerHTML = '';
        if (typeof window.actualizarMensajeProductosVacios === 'function') {
            window.actualizarMensajeProductosVacios();
        }
        limpiarCliente();
        limpiarValidacion();
        reiniciarPagos();
        if (window.calcularTotal) window.calcularTotal();
    }

    function abrirDetalleVenta(button) {
        const obtenerDato = function (nombre) {
            const atributo = button.getAttribute('data-' + nombre);
            return atributo !== null ? atributo : $(button).data(nombre);
        };
        let venta = {};
        try {
            const json = obtenerDato('venta');
            venta = typeof json === 'string' ? JSON.parse(json) : (json || {});
        } catch (error) {
            console.error('No se pudieron leer los detalles de la venta.', error);
            return;
        }
        venta = Object.assign({}, venta, {
            nombre_cliente: venta.nombre_cliente || obtenerDato('cliente'),
            cedula: venta.cedula || obtenerDato('cedula'),
            telefono: venta.telefono || obtenerDato('telefono'),
            correo: venta.correo || obtenerDato('correo'),
            fecha_factura: venta.fecha_factura || obtenerDato('fecha'),
            cambio: venta.cambio != null ? venta.cambio : obtenerDato('cambio'),
            total_bs: venta.total_bs != null ? venta.total_bs : obtenerDato('total-bs'),
            productos: parsearListaDetalleVenta(obtenerDato('productos') ?? venta.productos),
            pagos: parsearListaDetalleVenta(obtenerDato('pagos') ?? venta.pagos)
        });
        const cambioExplicito = venta.cambio !== undefined && venta.cambio !== null && venta.cambio !== '';
        const pagos = venta.pagos;
        const totalPagado = pagos.reduce(function (total, pago) {
            return total + (window.parsearNumeroFormateado(pago.monto) || 0);
        }, 0);
        const totalBs = Number(venta.total_bs);
        const cambio = cambioExplicito
            ? Math.max(0, window.parsearNumeroFormateado(venta.cambio) || 0)
            : Number.isFinite(totalBs) && totalBs > 0
                ? Math.max(0, totalPagado - totalBs)
                : 0;
        let cambioPendiente = cambio;
        const pagosMostrados = pagos.map(function (pago) {
            return Object.assign({}, pago, {
                monto: window.parsearNumeroFormateado(pago.monto) || 0
            });
        });
        for (let index = pagosMostrados.length - 1; index >= 0 && cambioPendiente > 0.009; index -= 1) {
            const tipo = String(pagosMostrados[index].tipo || '').trim().toLowerCase();
            if (tipo !== 'efectivo' && tipo !== 'efectivo en $') continue;
            const descuento = Math.min(pagosMostrados[index].monto, cambioPendiente);
            pagosMostrados[index].monto -= descuento;
            cambioPendiente -= descuento;
        }

        const setText = function (id, value) {
            const element = byId(id);
            if (element) element.textContent = value == null || value === '' ? '-' : String(value);
        };
        const fecha = venta.fecha_factura || venta.fecha || '';
        setText('detalleFecha', fecha ? (window.formatearFecha ? window.formatearFecha(fecha) : fecha) : '-');
        setText('detalleCliente', venta.nombre_cliente || venta.cliente);
        setText('detalleCedula', venta.cedula);
        setText('detalleTelefono', venta.telefono);
        setText('detalleCorreo', venta.correo);

        const productos = venta.productos;
        const productosBody = byId('detalleProductos');
        if (!productosBody) {
            console.error('No se encontró la tabla de productos del detalle de venta.');
            return;
        }
        productosBody.replaceChildren();
        const cantidadProductos = byId('cantidadDetalleProductos');
        if (cantidadProductos) cantidadProductos.textContent = productos.length + ' producto(s)';
        productos.forEach(function (producto) {
            const fila = document.createElement('tr');
            const total = (Number(producto.precio) || 0) * (Number(producto.cantidad) || 0);
            const celdaImagen = document.createElement('td');
            const urlImagen = resolverUrlImagen(producto.imagen, 'assets/img/productos/');
            if (urlImagen) {
                const imagen = document.createElement('img');
                imagen.className = 'detalle-imagen-producto';
                imagen.src = urlImagen;
                imagen.alt = 'Imagen de ' + (producto.nombre || producto.nombre_producto || 'producto');
                imagen.loading = 'lazy';
                imagen.onerror = function () {
                    celdaImagen.textContent = 'Imagen no disponible';
                };
                celdaImagen.appendChild(imagen);
            } else {
                celdaImagen.textContent = '-';
            }
            fila.appendChild(celdaImagen);
            [
                producto.codigo || producto.id_producto,
                producto.nombre || producto.nombre_producto,
                producto.modelo,
                producto.marca,
                producto.serial,
                producto.cantidad,
                window.formatearNumero(Number(producto.precio) || 0),
                window.formatearNumero(total)
            ].forEach(function (valor) {
                const celda = document.createElement('td');
                celda.textContent = valor == null ? '' : String(valor);
                fila.appendChild(celda);
            });
            productosBody.appendChild(fila);
        });

        const pagosBody = byId('detallePagos');
        if (!pagosBody) {
            console.error('No se encontró la tabla de pagos del detalle de venta.');
            return;
        }
        pagosBody.replaceChildren();
        const cantidadPagos = byId('cantidadDetallePagos');
        if (cantidadPagos) cantidadPagos.textContent = pagosMostrados.length + ' pago(s)';
        pagosMostrados.forEach(function (pago) {
            const fila = document.createElement('tr');
            [
                pago.tipo,
                pago.cuenta,
                pago.referencia,
                pago.monto == null ? '' : window.formatearNumero(pago.monto),
                pago.fecha ? (window.formatearFecha ? window.formatearFecha(pago.fecha) : pago.fecha) : '',
                pago.estatus
            ].forEach(function (valor) {
                const celda = document.createElement('td');
                celda.textContent = valor == null || valor === '' ? '-' : String(valor);
                fila.appendChild(celda);
            });
            const comprobante = document.createElement('td');
            if (pago.comprobante) {
                const urlComprobante = resolverUrlImagen(
                    pago.comprobante,
                    'assets/img/uploads/comprobantes/'
                );
                const imagen = document.createElement('img');
                imagen.className = 'detalle-imagen-comprobante';
                imagen.src = urlComprobante;
                imagen.alt = 'Comprobante del pago';
                imagen.loading = 'lazy';
                const tipoPago = String(pago.tipo || '').trim().toLowerCase();
                if (tipoPago === 'efectivo' || tipoPago === 'efectivo en $') {
                    imagen.classList.add('comprobante-no-interactivo');
                    imagen.onerror = function () {
                        comprobante.textContent = 'Imagen no disponible';
                    };
                    comprobante.appendChild(imagen);
                } else {
                    const boton = document.createElement('button');
                    boton.type = 'button';
                    boton.className = 'btn-ver-comprobante';
                    boton.setAttribute('aria-label', 'Ver comprobante de pago');
                    imagen.onerror = function () {
                        boton.textContent = 'Imagen no disponible';
                        boton.disabled = true;
                    };
                    boton.appendChild(imagen);
                    boton.addEventListener('click', function () {
                        mostrarComprobante(urlComprobante);
                    });
                    comprobante.appendChild(boton);
                }
            } else {
                comprobante.textContent = '-';
            }
            fila.appendChild(comprobante);
            pagosBody.appendChild(fila);
        });
        if (!productos.length) {
            const fila = document.createElement('tr');
            const celda = document.createElement('td');
            celda.colSpan = 9;
            celda.textContent = 'No hay productos registrados.';
            fila.appendChild(celda);
            productosBody.appendChild(fila);
        }
        if (!pagosMostrados.length) {
            const fila = document.createElement('tr');
            const celda = document.createElement('td');
            celda.colSpan = 7;
            celda.textContent = 'No hay pagos registrados.';
            fila.appendChild(celda);
            pagosBody.appendChild(fila);
        }
        mostrarModal(detailsModal);
    }

    function validarTecla(event) {
        const field = event.target;
        if (!field.matches('#buscarCliente, .cantidad-venta, .pago-referencia, .pago-propietario, .pago-monto')) return;
        if (event.ctrlKey || event.metaKey || event.altKey || event.key.length !== 1) return;

        let permitido;
        if (field.id === 'buscarCliente') {
            permitido = /^[A-Za-z0-9ÁÉÍÓÚáéíóúñÑ.\s]$/.test(event.key);
        } else if (field.classList.contains('cantidad-venta')) {
            permitido = /^\d$/.test(event.key);
        } else if (field.classList.contains('pago-referencia')) {
            permitido = $(field).closest('.bloque-pago').find('.tipo-pago').val() === 'Zelle'
                ? /^[A-Za-z0-9\s]$/.test(event.key)
                : /^\d$/.test(event.key);
        } else if (field.classList.contains('pago-propietario')) {
            permitido = /^[A-Za-zÁÉÍÓÚáéíóúñÑ\s]$/.test(event.key);
        } else {
            permitido = /^\d$/.test(event.key) ||
                (field.dataset.permiteDecimales === 'true' && /^[.,]$/.test(event.key) &&
                !/[.,]/.test(field.value));
        }
        if (!permitido) event.preventDefault();
    }

    function validarTeclaArriba(event) {
        if (event.target.matches(
            '#buscarCliente, .cantidad-venta, .pago-referencia, .pago-propietario, .pago-monto, .tipo-pago, .cuenta-pago'
        )) {
            validarCampo(event.target);
        }
    }

    function initializeModalEvents() {
        document.addEventListener('click', function (event) {
            if (!(event.target instanceof Element)) return;
            if (event.target.closest('#btnIncluirVenta')) {
                abrirVentaModal();
                return;
            }
            if (event.target.closest('#cerrarModalDetallesVenta')) {
                cerrarModal(detailsModal);
                return;
            }
            if (
                event.target.closest('#cerrarModalComprobanteVenta') ||
                event.target === receiptModal
            ) {
                cerrarComprobante();
                return;
            }
            if (event.target.closest('#modalp .close-2')) {
                cerrarModal(productsModal);
                return;
            }
            if (event.target.closest('#ventaForm .btn-cancel')) {
                cerrarModal(modal);
                return;
            }
            const actionElement = event.target.closest('#tablaConsultas [data-user-action="details"]');
            if (actionElement) {
                abrirDetalleVenta(actionElement);
                return;
            }
            if (event.target === modal) cerrarModal(modal);
            if (event.target === detailsModal) cerrarModal(detailsModal);
            if (event.target === productsModal) cerrarModal(productsModal);
        });

        document.addEventListener('keydown', function (event) {
            if (event.key === 'Escape') {
                if (receiptModal && receiptModal.classList.contains('mostrar')) {
                    cerrarComprobante();
                    return;
                }
                cerrarModal(modal);
                cerrarModal(detailsModal);
                cerrarModal(productsModal);
            }
        });
    }

    if (document.readyState === 'loading') {
        document.addEventListener('DOMContentLoaded', initializeModalEvents, { once: true });
    } else {
        initializeModalEvents();
    }

    $(function () {
        form.querySelector('.btn-save').addEventListener('click', guardarVenta);
        form.addEventListener('submit', function (event) {
            event.preventDefault();
            guardarVenta();
        });

        form.addEventListener('keypress', validarTecla);
        form.addEventListener('keyup', validarTeclaArriba);
        form.addEventListener('input', validarTeclaArriba);
        form.addEventListener('input', function () {
            if (byId('smonto_faltante').textContent.trim()) {
                window.setTimeout(function () { validarMontoFaltante(false); }, 0);
            }
        });
        form.addEventListener('change', function () {
            if (byId('smonto_faltante').textContent.trim()) {
                window.setTimeout(function () { validarMontoFaltante(false); }, 0);
            }
        });
        form.addEventListener('change', function (event) {
            if (event.target.matches('.tipo-pago')) {
                mostrarCamposPago(event.target);
                validarCampo(event.target);
            }
            if (event.target.matches('.comprobante-pago')) {
                actualizarVistaPreviaComprobante(event.target);
                validarCampo(event.target);
            }
            if (event.target.matches('.cuenta-pago')) validarCampo(event.target);
            if (event.target.matches('.pago-monto')) validarCampo(event.target);
        });
        form.addEventListener('blur', validarTeclaArriba, true);

        byId('agregarPago').addEventListener('click', agregarPago);
        form.addEventListener('click', function (event) {
            const button = event.target.closest('.btn-quitar-pago');
            if (button) {
                const paymentBlock = button.closest('.bloque-pago');
                limpiarVistasPreviasComprobante(paymentBlock);
                if (paymentBlock) paymentBlock.remove();
                if (window.calcularCambio) window.calcularCambio();
            }
        });
        reiniciarPagos();
    });

    window.compraFisicaNueva = {
        openRegisterModal: abrirVentaModal,
        closeRegisterModal: function () { cerrarModal(modal); },
        openProductsModal: function () {
            mostrarModal(productsModal);
            if (typeof window.marcarProductosAgregados === 'function') {
                window.marcarProductosAgregados();
            }
        },
        closeProductsModal: function () { cerrarModal(productsModal); },
        resetPayments: reiniciarPagos,
        clearValidation: limpiarValidacion,
        clearClient: limpiarCliente
    };
})(window, document, window.jQuery);