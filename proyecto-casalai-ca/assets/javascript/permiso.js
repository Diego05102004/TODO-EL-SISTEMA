(function () {
    'use strict';

    const ENDPOINT = '?pagina=permiso';
    const selectorRol = document.getElementById('selectorRol');
    let modalAyudaInstance = null;
    let promesaModalAyuda = null;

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
                const validar = validadores.get(select);
                return Boolean(validar && validar());
            }
        };
    }

    const proteccionSelectores = protegerSelects([selectorRol]);

    if (selectorRol) {
        selectorRol.addEventListener('change', function () {
            if (!proteccionSelectores.isValid(selectorRol)) return;
            document.querySelectorAll('.permiso-tabla-rol').forEach(function (tabla) {
                tabla.classList.remove('active');
            });
            const tablaSeleccionada = document.getElementById('tabla-rol-' + this.value);
            if (tablaSeleccionada) tablaSeleccionada.classList.add('active');
        });
    }

    function checksDeFila(fila) {
        return Array.from(fila.querySelectorAll('.permiso-checkbox'));
    }

    function checksOtros(fila) {
        return checksDeFila(fila).filter(function (checkbox) {
            return checkbox.dataset.accion !== 'ingresar';
        });
    }

    function checkTodos(fila) {
        return fila.querySelector('.seleccionar-todos-modulo');
    }

    function sincronizarTodos(fila) {
        const todos = checkTodos(fila);
        if (!todos) return;
        const otros = checksOtros(fila);
        todos.checked = otros.length > 0 && otros.every(function (checkbox) {
            return checkbox.checked;
        });
        todos.indeterminate = !todos.checked && otros.some(function (checkbox) {
            return checkbox.checked;
        });
    }

    function aplicarReglaIngresar(fila) {
        const ingresar = fila.querySelector('.permiso-checkbox[data-accion="ingresar"]');
        const todos = checkTodos(fila);
        if (!ingresar) return;

        const habilitado = ingresar.checked;
        checksOtros(fila).forEach(function (checkbox) {
            if (!habilitado) checkbox.checked = false;
            checkbox.disabled = !habilitado;
        });
        if (todos) todos.disabled = !habilitado;
        sincronizarTodos(fila);
    }

    document.addEventListener('change', function (event) {
        const checkbox = event.target;
        if (!(checkbox instanceof HTMLInputElement) || checkbox.type !== 'checkbox') return;

        if (checkbox.classList.contains('permiso-checkbox')) {
            const fila = checkbox.closest('tr');
            if (!fila) return;
            if (checkbox.dataset.accion === 'ingresar') {
                aplicarReglaIngresar(fila);
            } else {
                sincronizarTodos(fila);
            }
            return;
        }

        if (checkbox.classList.contains('seleccionar-todos-modulo')) {
            const fila = checkbox.closest('tr');
            if (!fila) return;
            checksOtros(fila).forEach(function (otro) {
                otro.checked = checkbox.checked;
            });
            sincronizarTodos(fila);
        }
    });

    document.querySelectorAll('.permisos-table tbody tr').forEach(aplicarReglaIngresar);

    async function guardarTodosPermisos() {
        if (selectorRol && !proteccionSelectores.isValid(selectorRol)) {
            await Swal.fire({
                icon: 'error',
                title: 'Selección no válida',
                text: 'El rol seleccionado fue alterado. Seleccione un rol válido para continuar.'
            });
            return;
        }

        const params = new URLSearchParams();
        params.append('guardarPermisos', '1');

        let total = 0;
        document.querySelectorAll('.permiso-checkbox').forEach(function (checkbox) {
            if (checkbox.checked && !checkbox.disabled) {
                params.append(
                    'permisos[' + checkbox.dataset.rol + '][' + checkbox.dataset.modulo + '][' +
                    checkbox.dataset.accion + ']',
                    'on'
                );
                total++;
            }
        });

        const confirmacion = await Swal.fire({
            title: 'Guardar permisos',
            text: 'Se actualizarán los permisos de los roles. ¿Desea continuar?',
            icon: 'question',
            showCancelButton: true,
            confirmButtonText: 'Sí, guardar'
        });
        if (!confirmacion.isConfirmed) return;

        Swal.fire({
            title: 'Guardando...',
            text: 'Por favor espere...',
            allowOutsideClick: false,
            didOpen: function () { Swal.showLoading(); }
        });

        try {
            const response = await fetch(ENDPOINT, {
                method: 'POST',
                headers: {
                    'X-Requested-With': 'XMLHttpRequest',
                    'Content-Type': 'application/x-www-form-urlencoded; charset=UTF-8'
                },
                credentials: 'same-origin',
                body: params.toString()
            });

            let data;
            try {
                data = await response.json();
            } catch (error) {
                throw new Error('El servidor devolvió una respuesta inválida.');
            }

            if (!response.ok || !data || data.success !== true) {
                let detalle = (data && data.error) || 'Error del servidor';
                if (data && data.errores) {
                    detalle = Object.values(data.errores).join(' ');
                }
                throw new Error(detalle);
            }

            await Swal.fire({
                icon: 'success',
                title: 'Permisos guardados',
                text: data.message || 'Los permisos se actualizaron correctamente'
            });
        } catch (error) {
            console.error('Error al guardar permisos:', error);
            await Swal.fire({
                icon: 'error',
                title: 'Error',
                text: error.message || 'No se pudieron guardar los permisos'
            });
        } finally {
            Swal.close();
        }
    }

    window.guardarTodosPermisos = guardarTodosPermisos;

    function cargarRecursoAyuda(tipo, url) {
        const selector = tipo === 'css'
            ? 'link[href*="ayuda/css/modal.css"]'
            : 'script[src*="ayuda/js/modal.js"]';
        const recursoExistente = document.querySelector(selector);

        if (tipo === 'css' && recursoExistente) return Promise.resolve();
        if (tipo === 'js' && typeof window.inicializarModalAyudaUsuario === 'function') {
            return Promise.resolve();
        }
        if (recursoExistente) {
            return new Promise(function (resolve, reject) {
                recursoExistente.addEventListener('load', resolve, { once: true });
                recursoExistente.addEventListener('error', reject, { once: true });
            });
        }

        return new Promise(function (resolve, reject) {
            const elemento = document.createElement(tipo === 'css' ? 'link' : 'script');
            if (tipo === 'css') {
                elemento.rel = 'stylesheet';
                elemento.href = url;
            } else {
                elemento.src = url;
            }
            elemento.addEventListener('load', resolve, { once: true });
            elemento.addEventListener('error', reject, { once: true });
            document.head.appendChild(elemento);
        });
    }

    async function abrirModalAyuda(contexto) {
        if (promesaModalAyuda) return promesaModalAyuda;

        promesaModalAyuda = (async function () {
            await cargarRecursoAyuda('css', 'assets/public/ayuda/css/modal.css');

            if (!document.getElementById('modalAyuda')) {
                const response = await fetch('assets/public/ayuda/permisos.php', {
                    credentials: 'same-origin'
                });
                if (!response.ok) {
                    throw new Error('No se pudo cargar el contenido de ayuda.');
                }
                const html = await response.text();
                document.body.insertAdjacentHTML('beforeend', html);
            }

            await cargarRecursoAyuda('js', 'assets/public/ayuda/js/modal.js');
            if (typeof window.inicializarModalAyudaUsuario !== 'function') {
                throw new Error('No se pudo inicializar el modal de ayuda.');
            }

            modalAyudaInstance = window.inicializarModalAyudaUsuario();
            modalAyudaInstance.openModal();
            if (contexto && modalAyudaInstance.mapeoContextos[contexto] !== undefined) {
                modalAyudaInstance.goToSlide(modalAyudaInstance.mapeoContextos[contexto]);
            }
        })();

        try {
            await promesaModalAyuda;
        } catch (error) {
            console.error('Error al cargar el modal de ayuda:', error);
            if (window.Swal) {
                await window.Swal.fire({
                    icon: 'error',
                    title: 'Error',
                    text: error.message || 'No se pudo cargar el contenido de ayuda'
                });
            }
        } finally {
            promesaModalAyuda = null;
        }
    }

    const botonAyuda = document.getElementById('btn-ayuda-permisos');
    if (botonAyuda) {
        botonAyuda.addEventListener('click', function (event) {
            event.preventDefault();
            abrirModalAyuda(botonAyuda.dataset.contexto || null);
        });
    }

    const botonGuardar = document.getElementById('btnGuardarPermisos');
    if (botonGuardar) {
        botonGuardar.addEventListener('click', guardarTodosPermisos);
    }
})();