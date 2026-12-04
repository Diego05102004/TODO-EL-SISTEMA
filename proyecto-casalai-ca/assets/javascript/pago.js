(function () {
    'use strict';

    function normalizarTexto(valor) {
        return String(valor || '').trim().toLowerCase();
    }

    function parsearMonto(valor) {
        const normalizado = String(valor || '').trim();
        if (!/^\d{1,9}(?:[.,]\d{1,2})?$/.test(normalizado)) return NaN;
        return Number(normalizado.replace(',', '.'));
    }

    function inicializarFormularioPago() {
        const form = document.getElementById('formularioPago');
        if (!form || form.dataset.initialized === 'true') return;
        form.dataset.initialized = 'true';

        const pagosContainer = document.getElementById('pagos-container');
        const cuentasContainer = document.getElementById('cuentas-list');
        const resumen = document.getElementById('resumen-pagos');
        const mensajeValidacion = document.getElementById('mensaje-validacion');
        const botonRegistrar = document.getElementById('btn-registrar');
        const montoTotal = Number(form.dataset.montoTotal);
        const tasaDolar = Number(form.dataset.tasaDolar);
        const toleranciaPagoCentimos = Math.max(1, Math.round(montoTotal * 100 * 0.01));
        let cuentas;

        try {
            cuentas = JSON.parse(form.dataset.cuentas || '[]');
            if (!Array.isArray(cuentas)) {
                throw new TypeError('Los datos de cuentas no tienen el formato esperado.');
            }
        } catch (error) {
            console.error('No se pudieron cargar las cuentas de pago:', error);
            if (mensajeValidacion) {
                mensajeValidacion.textContent = 'No se pudieron cargar las cuentas bancarias. Recargue la vista e inténtelo de nuevo.';
            }
            botonRegistrar.disabled = true;
            return;
        }

        if (!Number.isFinite(montoTotal) || montoTotal < 0 || !Number.isFinite(tasaDolar)) {
            console.error('La configuración de monto o tasa del formulario de pago no es válida.');
            mensajeValidacion.textContent = 'No se pudo cargar correctamente el monto o la tasa del pago.';
            botonRegistrar.disabled = true;
            return;
        }

        let siguientePago = 0;
        const extensionesComprobante = ['jpg', 'jpeg', 'png', 'gif', 'webp', 'pdf'];
        const metodosPermitidos = ['Pago Movil', 'Transferencia', 'Zelle'];
        const proteccionSelectores = (function () {
            const estados = new WeakMap();

            function copiarOpciones(select) {
                return Array.from(select.options).map(function (option) {
                    return option.cloneNode(true);
                });
            }

            function proteger(selectores) {
                Array.from(selectores || []).forEach(function (select) {
                    if (!(select instanceof HTMLSelectElement) || estados.has(select)) return;

                    const estado = {
                        opciones: copiarOpciones(select),
                        valores: new Set(),
                        ultimoValorValido: ''
                    };
                    let restaurando = false;

                    function actualizarEstado(valorPreferido) {
                        estado.opciones = copiarOpciones(select);
                        estado.valores = new Set(estado.opciones.map(function (option) {
                            return option.value;
                        }));
                        estado.ultimoValorValido = estado.valores.has(valorPreferido)
                            ? valorPreferido
                            : (estado.valores.has(select.value)
                                ? select.value
                                : (estado.opciones[0] ? estado.opciones[0].value : ''));
                    }

                    actualizarEstado(select.value);

                    function opcionesIntactas() {
                        const actuales = Array.from(select.options);
                        return actuales.length === estado.opciones.length &&
                            actuales.every(function (option, index) {
                                return option.isEqualNode(estado.opciones[index]);
                            });
                    }

                    function restaurarOpciones() {
                        if (restaurando) return;
                        restaurando = true;
                        select.replaceChildren.apply(select, estado.opciones.map(function (option) {
                            return option.cloneNode(true);
                        }));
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

                    const observer = new MutationObserver(function () {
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
                    select.addEventListener('change', function (event) {
                        if (validarSeleccion()) return;
                        event.stopImmediatePropagation();
                        console.warn('Se rechazó un valor no permitido en el selector #' + select.id + '.');
                    }, true);

                    estados.set(select, {
                        validar: validarSeleccion,
                        actualizar: actualizarEstado
                    });
                });
            }

            return {
                proteger: proteger,
                actualizar: function (select) {
                    const estado = estados.get(select);
                    if (!estado) {
                        proteger([select]);
                        return;
                    }
                    estado.actualizar(select.value);
                },
                isValid: function (select) {
                    const estado = estados.get(select);
                    return Boolean(estado && estado.validar());
                }
            };
        })();

        function formatearMonto(monto) {
            return monto.toLocaleString('es-VE', {
                minimumFractionDigits: 2,
                maximumFractionDigits: 2
            });
        }

        function crearCampo(labelText, input) {
            const wrapper = document.createElement('div');
            wrapper.className = 'envolver-form';
            const label = document.createElement('label');
            label.htmlFor = input.id;
            label.textContent = labelText;
            const error = document.createElement('span');
            error.className = 'span-value';
            error.dataset.errorFor = input.id;
            error.setAttribute('aria-live', 'polite');
            wrapper.append(label, input, error);
            return wrapper;
        }

        function crearInput(id, name, type, attributes) {
            const input = document.createElement('input');
            input.id = id;
            input.name = name;
            input.type = type;
            Object.entries(attributes || {}).forEach(function (entry) {
                input.setAttribute(entry[0], entry[1]);
            });
            return input;
        }

        function obtenerError(input) {
            const wrapper = input.closest('.envolver-form');
            return wrapper ? wrapper.querySelector('[data-error-for]') : null;
        }

        function mostrarError(input, mensaje) {
            const error = obtenerError(input);
            if (error) error.textContent = mensaje;
            input.classList.toggle('is-invalid', Boolean(mensaje));
            input.setAttribute('aria-invalid', String(Boolean(mensaje)));
        }

        function limitarMontoEntrada(input) {
            if (input.value.includes('.') && !input.value.includes(',')) {
                input.value = input.value.replace('.', ',');
            }
            const valor = input.value;
            if (valor.length <= 12 && (valor === '' || /^\d{1,9}(?:,\d{0,2})?$/.test(valor))) {
                input.dataset.lastValidValue = valor;
                return true;
            }

            input.value = input.dataset.lastValidValue || '';
            mostrarError(input, 'Máximo 9 dígitos y 2 decimales (12 caracteres).');
            return false;
        }

        function metodoDeCuenta(cuenta) {
            return String(cuenta.metodos || '')
                .split(',')
                .map(function (metodo) { return normalizarTexto(metodo); });
        }

        function cuentasPorMetodo(metodo) {
            const metodoNormalizado = normalizarTexto(metodo);
            return cuentas.filter(function (cuenta) {
                return metodoDeCuenta(cuenta).includes(metodoNormalizado);
            });
        }

        function validarCampo(input, mostrarMensaje) {
            if (!input || input.type === 'hidden' || input.disabled) return true;

            const valor = String(input.value || '').trim();
            let valido = true;
            let mensaje = '';

            if (input.classList.contains('metodo-pago')) {
                valido = metodosPermitidos.includes(valor);
                mensaje = 'Seleccione un método de pago.';
            } else if (input.classList.contains('cuenta-pago')) {
                valido = Boolean(valor);
                mensaje = 'Seleccione una cuenta de destino.';
            } else if (input.classList.contains('pago-referencia')) {
                const metodo = input.closest('.bloque-pago').querySelector('.metodo-pago').value;
                valido = metodo === 'Zelle'
                    ? /^[A-Za-z0-9\s]{1,20}$/.test(valor)
                    : /^\d{10,15}$/.test(valor);
                mensaje = metodo === 'Zelle'
                    ? 'Use de 1 a 20 letras, números o espacios.'
                    : 'La referencia debe contener entre 10 y 15 dígitos.';
            } else if (input.classList.contains('pago-propietario')) {
                valido = /^[A-Za-zÁÉÍÓÚáéíóúÑñ\s]{2,80}$/.test(valor);
                mensaje = 'Ingrese el nombre del titular (2 a 80 letras).';
            } else if (input.classList.contains('pago-monto')) {
                const monto = parsearMonto(valor);
                valido = Number.isFinite(monto) && monto > 0 && monto <= 999999999.99;
                mensaje = 'Ingrese un monto mayor a 0, con hasta 2 decimales.';
            } else if (input.classList.contains('comprobante-pago')) {
                const archivo = input.files && input.files[0];
                const extension = archivo ? archivo.name.split('.').pop().toLowerCase() : '';
                valido = Boolean(archivo)
                    && extensionesComprobante.includes(extension)
                    && archivo.size <= 5 * 1024 * 1024;
                mensaje = !archivo
                    ? 'Adjunte el comprobante del pago.'
                    : !extensionesComprobante.includes(extension)
                        ? 'El comprobante debe ser JPG, JPEG, PNG, GIF, WEBP o PDF.'
                        : 'El comprobante no debe exceder los 5 MB.';
            }

            mostrarError(input, valido || !mostrarMensaje ? '' : mensaje);
            return valido;
        }

        function mostrarInformacionCuenta(panel, metodo, cuenta) {
            const tarjeta = document.createElement('div');
            tarjeta.className = 'cuenta-card';
            tarjeta.dataset.cuenta = cuenta.id_cuenta;

            const encabezado = document.createElement('div');
            encabezado.className = 'cuenta-header';
            const banco = document.createElement('span');
            banco.className = 'cuenta-banco';
            banco.textContent = metodo === 'Zelle'
                ? 'Datos para Zelle'
                : (cuenta.nombre_banco || 'Banco');
            encabezado.appendChild(banco);
            tarjeta.appendChild(encabezado);

            const info = document.createElement('div');
            info.className = 'cuenta-info';
            let datos;
            if (metodo === 'Pago Movil') {
                datos = [
                    ['Banco', cuenta.nombre_banco],
                    ['Número de cuenta', cuenta.numero_cuenta],
                    ['Teléfono', cuenta.telefono_cuenta],
                    ['RIF', cuenta.rif_cuenta]
                ];
            } else if (metodo === 'Transferencia') {
                datos = [
                    ['Banco', cuenta.nombre_banco],
                    ['Número de cuenta', cuenta.numero_cuenta],
                    ['RIF', cuenta.rif_cuenta]
                ];
            } else {
                datos = [['Correo electrónico', cuenta.correo_cuenta]];
            }

            datos.forEach(function (dato) {
                const linea = document.createElement('div');
                linea.className = 'cuenta-numero';
                const etiqueta = document.createElement('strong');
                etiqueta.textContent = dato[0] + ': ';
                linea.append(etiqueta, document.createTextNode(dato[1] || 'No disponible'));
                info.appendChild(linea);
            });
            tarjeta.appendChild(info);
            panel.replaceChildren(tarjeta);
        }

        function actualizarResumen() {
            let totalCentimos = 0;
            pagosContainer.querySelectorAll('.bloque-pago').forEach(function (bloque) {
                const valor = parsearMonto(bloque.querySelector('.monto-bs').value);
                if (Number.isFinite(valor)) totalCentimos += Math.round(valor * 100);
            });

            const diferenciaCentimos = Math.round(montoTotal * 100) - totalCentimos;
            const restanteCentimos = Math.max(0, diferenciaCentimos);
            const total = totalCentimos / 100;
            const restante = restanteCentimos / 100;
            document.getElementById('total-registrado').textContent = formatearMonto(total) + ' Bs';
            const restanteElemento = document.getElementById('restante-pagar');
            restanteElemento.textContent = formatearMonto(restante) + ' Bs';
            const montoRequeridoCentimos = Math.round(montoTotal * 100) - toleranciaPagoCentimos;
            const pagoCompleto = totalCentimos >= montoRequeridoCentimos;
            restanteElemento.classList.toggle('success', pagoCompleto);
            restanteElemento.classList.toggle('danger', !pagoCompleto);
            resumen.style.display = pagosContainer.children.length ? 'block' : 'none';
            botonRegistrar.disabled = !pagoCompleto || totalCentimos <= 0;

            if (mensajeValidacion && !mensajeValidacion.dataset.submitError) {
                mensajeValidacion.classList.toggle('payment-success', pagoCompleto);
                mensajeValidacion.textContent = !pagoCompleto
                    ? 'Faltan ' + formatearMonto(restante) + ' Bs por registrar.'
                    : diferenciaCentimos < -toleranciaPagoCentimos
                        ? 'El pago supera el total en ' + formatearMonto(-diferenciaCentimos / 100) + ' Bs.'
                        : 'Los montos coinciden con el total a pagar.';
            }
        }

        function actualizarMontoZelle(bloque) {
            const entradaUsd = parsearMonto(bloque.querySelector('.monto-usd').value);
            const montoBs = Number.isFinite(entradaUsd) ? entradaUsd * tasaDolar : NaN;
            bloque.querySelector('.monto-bs').value = Number.isFinite(montoBs) ? montoBs.toFixed(2) : '';
            const conversion = bloque.querySelector('.conversion-zelle');
            conversion.textContent = Number.isFinite(montoBs) && entradaUsd > 0 && tasaDolar > 0
                ? 'Equivalente: ' + formatearMonto(montoBs) + ' Bs (tasa: ' + formatearMonto(tasaDolar) + ' Bs/USD)'
                : '';
            validarCampo(bloque.querySelector('.monto-usd'), true);
            actualizarResumen();
        }

        function mostrarCamposPago(bloque, id, metodo) {
            const campos = bloque.querySelector('.campos-pago');
            campos.replaceChildren();

            const referencia = crearInput('referencia-' + id, 'pagos[' + id + '][referencia]', 'text', {
                maxlength: metodo === 'Zelle' ? '20' : '15',
                placeholder: metodo === 'Zelle' ? 'ID o referencia de la transacción' : 'Número de referencia',
                required: '',
                autocomplete: 'off',
                inputmode: metodo === 'Zelle' ? 'text' : 'numeric'
            });
            referencia.className = 'control-form input-textnum input-texnum pago-referencia';
            campos.appendChild(crearCampo(
                metodo === 'Zelle' ? 'ID/referencia de transacción *' : 'Número de referencia *',
                referencia
            ));

            if (metodo === 'Zelle') {
                const titular = crearInput('titular-' + id, 'pagos[' + id + '][observaciones]', 'text', {
                    maxlength: '80',
                    placeholder: 'Nombre del titular de la cuenta Zelle',
                    required: '',
                    autocomplete: 'name'
                });
                titular.className = 'control-form input-textnum input-texnum pago-propietario';
                campos.appendChild(crearCampo('Nombre del titular de la cuenta Zelle *', titular));
            }

            const comprobante = crearInput('comprobante-' + id, 'pagos[' + id + '][comprobante]', 'file', {
                accept: 'image/*,.pdf',
                required: ''
            });
            comprobante.className = 'control-form input-select comprobante-pago';
            campos.appendChild(crearCampo('Comprobante del pago *', comprobante));

            const montoBs = crearInput(
                'monto-bs-' + id,
                'pagos[' + id + '][monto]',
                metodo === 'Zelle' ? 'hidden' : 'text',
                metodo === 'Zelle'
                    ? {}
                    : { required: '', inputmode: 'decimal', maxlength: '12', placeholder: '0,00', autocomplete: 'off' }
            );
            montoBs.classList.add('monto-bs');

            if (metodo === 'Zelle') {
                const montoUsd = crearInput('monto-usd-' + id, 'pagos[' + id + '][monto_dolar]', 'text', {
                    required: '',
                    inputmode: 'decimal',
                    maxlength: '12',
                    placeholder: '0,00',
                    autocomplete: 'off'
                });
                montoUsd.className = 'control-form input-textnum input-texnum pago-monto monto-usd';
                montoUsd.dataset.lastValidValue = '';
                const wrapperUsd = crearCampo('Monto (USD) *', montoUsd);
                const conversion = document.createElement('small');
                conversion.className = 'conversion-zelle';
                conversion.setAttribute('aria-live', 'polite');
                wrapperUsd.appendChild(conversion);
                campos.append(wrapperUsd, montoBs);
                montoUsd.addEventListener('input', function () {
                    actualizarMontoZelle(bloque);
                });
            } else {
                montoBs.className = 'control-form input-textnum input-texnum pago-monto monto-bs';
                montoBs.dataset.lastValidValue = '';
                campos.appendChild(crearCampo('Monto (Bs) *', montoBs));
                montoBs.addEventListener('input', function () {
                    validarCampo(montoBs, true);
                    actualizarResumen();
                });
            }

            campos.classList.add('show');
            actualizarResumen();
        }

        function actualizarNumeracion() {
            pagosContainer.querySelectorAll('.bloque-pago h4').forEach(function (titulo, index) {
                titulo.textContent = 'Método ' + (index + 1);
            });
        }

        function agregarPago() {
            if (pagosContainer.children.length >= 5) {
                window.alert('Solo puedes agregar hasta 5 métodos de pago.');
                return;
            }

            const id = siguientePago++;
            const esPrimerPago = pagosContainer.children.length === 0;
            const bloque = document.createElement('div');
            bloque.className = 'bloque-pago';
            bloque.id = 'pago-' + id;

            const titulo = document.createElement('h4');
            titulo.style.cssText = 'margin: 0 0 15px 0; color: #2196F3;';
            titulo.textContent = 'Método ' + (pagosContainer.children.length + 1);
            bloque.appendChild(titulo);

            if (!esPrimerPago) {
                const quitar = document.createElement('button');
                quitar.type = 'button';
                quitar.className = 'btn-quitar-pago';
                quitar.setAttribute('aria-label', 'Quitar método de pago');
                quitar.innerHTML = '<i class="fas fa-times" aria-hidden="true"></i> Quitar Pago';
                quitar.addEventListener('click', function () {
                    const panel = document.getElementById('datos-cuenta-' + id);
                    bloque.remove();
                    if (panel) panel.remove();
                    actualizarNumeracion();
                    actualizarResumen();
                });
                bloque.insertBefore(quitar, titulo);
            }

            const metodoWrapper = document.createElement('div');
            metodoWrapper.className = 'envolver-form';
            const metodoLabel = document.createElement('label');
            metodoLabel.htmlFor = 'tipo-' + id;
            metodoLabel.textContent = 'Método de pago *';
            const tipo = document.createElement('select');
            tipo.id = 'tipo-' + id;
            tipo.name = 'pagos[' + id + '][tipo]';
            tipo.className = 'input-select metodo-pago';
            tipo.required = true;
            [
                ['Seleccione método', ''],
                ['Pago Móvil', 'Pago Movil'],
                ['Transferencia', 'Transferencia'],
                ['Zelle', 'Zelle']
            ].forEach(function (opcion) {
                tipo.add(new Option(opcion[0], opcion[1]));
            });
            const metodoError = document.createElement('span');
            metodoError.className = 'span-value';
            metodoError.dataset.errorFor = tipo.id;
            metodoError.setAttribute('aria-live', 'polite');
            metodoWrapper.append(metodoLabel, tipo, metodoError);
            bloque.appendChild(metodoWrapper);

            const cuentaWrapper = document.createElement('div');
            cuentaWrapper.className = 'envolver-form campo-cuenta';
            cuentaWrapper.hidden = true;
            const cuentaLabel = document.createElement('label');
            cuentaLabel.htmlFor = 'cuenta-' + id;
            cuentaLabel.textContent = 'Cuenta de destino *';
            const cuentaSelect = document.createElement('select');
            cuentaSelect.id = 'cuenta-' + id;
            cuentaSelect.name = 'pagos[' + id + '][cuenta]';
            cuentaSelect.className = 'input-select cuenta-pago';
            cuentaSelect.required = true;
            cuentaSelect.add(new Option('Seleccione una cuenta', ''));
            const cuentaError = document.createElement('span');
            cuentaError.className = 'span-value';
            cuentaError.dataset.errorFor = cuentaSelect.id;
            cuentaError.setAttribute('aria-live', 'polite');
            cuentaWrapper.append(cuentaLabel, cuentaSelect, cuentaError);
            bloque.appendChild(cuentaWrapper);

            const camposPago = document.createElement('div');
            camposPago.className = 'campos-pago';
            bloque.appendChild(camposPago);
            pagosContainer.appendChild(bloque);

            const panel = document.createElement('div');
            panel.id = 'datos-cuenta-' + id;
            cuentasContainer.querySelector('.no-cuentas')?.remove();
            cuentasContainer.appendChild(panel);
            proteccionSelectores.proteger([tipo, cuentaSelect]);

            tipo.addEventListener('change', function () {
                cuentaSelect.replaceChildren(new Option('Seleccione una cuenta', ''));
                panel.replaceChildren();
                camposPago.replaceChildren();
                camposPago.classList.remove('show');
                const metodo = tipo.value;
                cuentaWrapper.hidden = !metodo;

                if (metodo) {
                    cuentasPorMetodo(metodo).forEach(function (cuenta) {
                        let textoOpcion;
                        if (metodo === 'Zelle') {
                            textoOpcion = cuenta.correo_cuenta || cuenta.nombre_banco || 'Cuenta Zelle';
                        } else {
                            textoOpcion = cuenta.nombre_banco || 'Cuenta';
                            if (cuenta.numero_cuenta) textoOpcion += ' - ' + cuenta.numero_cuenta;
                        }
                        cuentaSelect.add(new Option(textoOpcion, cuenta.id_cuenta));
                    });
                    if (cuentaSelect.options.length === 1) {
                        cuentaSelect.options[0].textContent = 'No hay cuentas activas para este método';
                    }
                }
                proteccionSelectores.actualizar(cuentaSelect);
                validarCampo(tipo, true);
                actualizarResumen();
            });

            cuentaSelect.addEventListener('change', function () {
                const cuenta = cuentas.find(function (item) {
                    return String(item.id_cuenta) === cuentaSelect.value;
                });
                panel.replaceChildren();
                camposPago.replaceChildren();
                camposPago.classList.remove('show');
                validarCampo(cuentaSelect, true);
                if (!cuenta) return;
                mostrarInformacionCuenta(panel, tipo.value, cuenta);
                mostrarCamposPago(bloque, id, tipo.value);
            });

            actualizarResumen();
        }

        function validarTecla(event) {
            const input = event.target;
            if (!(input instanceof HTMLInputElement) || event.ctrlKey || event.metaKey || event.altKey || event.key.length !== 1) {
                return;
            }

            let permitido = true;
            if (input.classList.contains('pago-referencia')) {
                const metodo = input.closest('.bloque-pago').querySelector('.metodo-pago').value;
                permitido = metodo === 'Zelle'
                    ? /^[A-Za-z0-9\s]$/.test(event.key)
                    : /^\d$/.test(event.key);
            } else if (input.classList.contains('pago-propietario')) {
                permitido = /^[A-Za-zÁÉÍÓÚáéíóúÑñ\s]$/.test(event.key);
            } else if (input.classList.contains('pago-monto')) {
                const inicio = input.selectionStart || 0;
                const fin = input.selectionEnd || inicio;
                const caracter = event.key === '.' ? ',' : event.key;
                const valorPropuesto = input.value.slice(0, inicio) + caracter + input.value.slice(fin);
                permitido = (valorPropuesto === '' || /^\d{1,9}(?:,\d{0,2})?$/.test(valorPropuesto))
                    && valorPropuesto.length <= 12
                    && (/^\d$/.test(event.key) || event.key === ',' || event.key === '.');
                if (permitido && event.key === '.') {
                    event.preventDefault();
                    input.setRangeText(',', inicio, fin, 'end');
                    input.dispatchEvent(new Event('input', { bubbles: true }));
                    return;
                }
            }
            if (!permitido) event.preventDefault();
        }

        function validarPegadoMonto(event) {
            const input = event.target;
            if (!(input instanceof HTMLInputElement) || !input.classList.contains('pago-monto')) return;

            const textoPegado = (event.clipboardData ? event.clipboardData.getData('text') : '')
                .trim()
                .replace('.', ',');
            const inicio = input.selectionStart || 0;
            const fin = input.selectionEnd || inicio;
            const valorPropuesto = input.value.slice(0, inicio) + textoPegado + input.value.slice(fin);
            if (!/^\d{1,9}(?:,\d{0,2})?$/.test(textoPegado)
                || !/^\d{1,9}(?:,\d{0,2})?$/.test(valorPropuesto)
                || valorPropuesto.length > 12) {
                event.preventDefault();
                mostrarError(input, 'Máximo 9 dígitos y 2 decimales (12 caracteres).');
                return;
            }

            event.preventDefault();
            input.setRangeText(textoPegado, inicio, fin, 'end');
            input.dispatchEvent(new Event('input', { bubbles: true }));
        }

        function validarEntrada(event) {
            const input = event.target;
            if (!(input instanceof HTMLInputElement)) return;
            if (input.classList.contains('pago-monto') && !limitarMontoEntrada(input)) {
                if (mensajeValidacion) delete mensajeValidacion.dataset.submitError;
                return;
            }
            if (input.matches('.pago-referencia, .pago-propietario, .pago-monto, .comprobante-pago')) {
                validarCampo(input, true);
            }
            if (input.classList.contains('pago-monto')) {
                const bloque = input.closest('.bloque-pago');
                if (bloque && bloque.querySelector('.monto-usd') === input) {
                    actualizarMontoZelle(bloque);
                } else {
                    actualizarResumen();
                }
            }
            if (mensajeValidacion) delete mensajeValidacion.dataset.submitError;
        }

        function validarFormulario() {
            const bloques = Array.from(pagosContainer.querySelectorAll('.bloque-pago'));
            const errores = [];

            if (!bloques.length) errores.push('Debe permanecer al menos un método de pago.');
            bloques.forEach(function (bloque, index) {
                const numeroMetodo = index + 1;
                const metodo = bloque.querySelector('.metodo-pago');
                const cuenta = bloque.querySelector('.cuenta-pago');
                if (!proteccionSelectores.isValid(metodo)) {
                    mostrarError(metodo, 'Seleccione un método de pago permitido.');
                    errores.push('Seleccione un método válido para el pago ' + numeroMetodo + '.');
                } else if (!validarCampo(metodo, true)) {
                    errores.push('Seleccione el método del pago ' + numeroMetodo + '.');
                }
                if (!proteccionSelectores.isValid(cuenta)) {
                    mostrarError(cuenta, 'Seleccione una cuenta permitida para este método.');
                    errores.push('Seleccione una cuenta válida para el pago ' + numeroMetodo + '.');
                } else if (!validarCampo(cuenta, true)) {
                    errores.push('Seleccione una cuenta activa para el pago ' + numeroMetodo + '.');
                }
                bloque.querySelectorAll('.campos-pago input').forEach(function (input) {
                    if (input.type !== 'hidden' && !validarCampo(input, true)) {
                        errores.push('Revise el campo "' + input.closest('.envolver-form').querySelector('label').textContent.replace(/\s*\*$/, '') + '" del pago ' + numeroMetodo + '.');
                    }
                });
            });

            const totalCentimos = bloques.reduce(function (suma, bloque) {
                const valor = parsearMonto(bloque.querySelector('.monto-bs').value);
                return suma + (Number.isFinite(valor) ? Math.round(valor * 100) : 0);
            }, 0);
            if (totalCentimos < Math.round(montoTotal * 100) - toleranciaPagoCentimos) {
                errores.push('La suma de los pagos es inferior al total a pagar.');
            }
            if (bloques.some(function (bloque) {
                return bloque.querySelector('.metodo-pago').value === 'Zelle';
            }) && tasaDolar <= 0) {
                errores.push('No se pudo obtener una tasa BCV válida para calcular el pago Zelle.');
            }
            return errores;
        }

        form.addEventListener('keypress', validarTecla);
        form.addEventListener('paste', validarPegadoMonto);
        form.addEventListener('keyup', validarEntrada);
        form.addEventListener('input', validarEntrada);
        form.addEventListener('change', function (event) {
            if (event.target.matches('.metodo-pago, .cuenta-pago')) {
                validarCampo(event.target, true);
            } else if (event.target.classList.contains('comprobante-pago')) {
                validarCampo(event.target, true);
            }
        });

        document.getElementById('agregar-pago').addEventListener('click', agregarPago);
        document.querySelector('.btn-volver-pedidos').addEventListener('click', function () {
            window.location.href = '?pagina=gestionarfactura';
        });
        form.addEventListener('submit', async function (event) {
            event.preventDefault();
            delete mensajeValidacion.dataset.submitError;
            const errores = validarFormulario();
            if (errores.length) {
                mensajeValidacion.textContent = errores.join(' ');
                mensajeValidacion.classList.remove('payment-success');
                mensajeValidacion.dataset.submitError = 'true';
                return;
            }

            botonRegistrar.disabled = true;
            mensajeValidacion.textContent = '';
            try {
                const respuesta = await fetch(window.location.href, {
                    method: 'POST',
                    body: new FormData(form),
                    credentials: 'same-origin'
                });
                const resultado = await respuesta.json();
                if (!respuesta.ok || resultado.status !== 'success') {
                    const detalles = Array.isArray(resultado.errors) ? ' ' + resultado.errors.join(' ') : '';
                    throw new Error((resultado.message || 'No se pudieron incluir los pagos.') + detalles);
                }

                if (window.Swal && typeof window.Swal.fire === 'function') {
                    await window.Swal.fire({
                        icon: 'success',
                        title: 'Pago incluido',
                        text: resultado.message || 'El pago fue incluido correctamente.'
                    });
                } else {
                    window.alert(resultado.message || 'El pago fue incluido correctamente.');
                }
                window.location.href = '?pagina=gestionarfactura';
            } catch (error) {
                console.error('Error al incluir los pagos:', error);
                mensajeValidacion.textContent = error.message || 'Error al incluir los pagos.';
                mensajeValidacion.classList.remove('payment-success');
                mensajeValidacion.dataset.submitError = 'true';
                actualizarResumen();
                botonRegistrar.disabled = false;
            }
        });

        agregarPago();
        actualizarResumen();
    }

    if (document.readyState === 'loading') {
        document.addEventListener('DOMContentLoaded', inicializarFormularioPago, { once: true });
    } else {
        inicializarFormularioPago();
    }
})();
