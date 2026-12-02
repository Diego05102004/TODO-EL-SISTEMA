(function () {
    'use strict';

    const ENDPOINT = '?pagina=bitacora&ajax=registros&limite=100';
    const PERMISSIONS_ENDPOINT = '?pagina=bitacora';
    const POLL_INTERVAL_MS = 15000;
    const PERMISSIONS_INTERVAL_MS = 10000;
    const MAX_ROWS = 600;

    const table = document.getElementById('tablaBitacora');
    const section = document.querySelector('.table-section');
    const canConsultInitially = Boolean(section && section.dataset.bitacoraCanConsult === 'true');
    const tableContainer = table ? table.closest('.table-container') : null;
    const liveStatus = document.getElementById('bitacora-live-status');
    const lastUpdate = document.getElementById('bitacora-last-update');
    const seenIds = new Set();
    let permissionCheckInProgress = false;
    let permissionStateUncertain = false;
    const moduleAliases = {
        'ventas-presenciales': ['Compra Fisica', 'Ventas Presenciales'],
        'ordenes-despacho': ['Ordenes de despacho', 'Orden de Despacho'],
        'cuentas-bancarias': ['Cuentas bancarias'],
        recepcion: ['Recepcion'],
        usuario: ['Usuario'],
        marcas: ['Marcas'],
        modelos: ['Modelos'],
        productos: ['Productos'],
        categorias: ['Categorias'],
        proveedores: ['Proveedores'],
        clientes: ['Clientes'],
        catalogo: ['Catalogo'],
        carrito: ['Carrito'],
        pagos: ['Pagos'],
        pedidos: ['Pedidos'],
        despacho: ['Despacho'],
        finanzas: ['Finanzas'],
        permisos: ['Permisos'],
        roles: ['Roles'],
        bitacora: ['Bitacora'],
        respaldo: ['Respaldo'],
        perfil: ['Perfil de Usuario'],
        notificaciones: ['Notificaciones']
    };
    const actionAliases = {
        ingresar: ['INGRESAR', 'ACCESAR'],
        incluir: ['INCLUIR', 'CREAR', 'REGISTRAR'],
        agregar: ['AGREGAR', 'INCLUIR', 'CREAR', 'REGISTRAR'],
        anular: ['ANULAR', 'CANCELAR'],
        cancelar: ['CANCELAR', 'ANULAR'],
        generar: ['GENERAR', 'EXPORTAR']
    };

    function escapeHtml(value) {
        const element = document.createElement('span');
        element.textContent = value == null ? '' : String(value);
        return element.innerHTML;
    }

    function escapeRegex(value) {
        return String(value).replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    }

    function formatDate(value) {
        if (!value) return '';
        const match = String(value).match(/^(\d{4})-(\d{2})-(\d{2})[ T](\d{2}):(\d{2}):(\d{2})/);
        if (match) {
            const hour = Number(match[4]);
            const meridiem = hour >= 12 ? 'PM' : 'AM';
            const hour12 = hour % 12 || 12;
            return match[3] + '/' + match[2] + '/' + match[1] + ' ' +
                String(hour12).padStart(2, '0') + ':' + match[5] + ':' + match[6] + ' ' + meridiem;
        }

        const date = new Date(value);
        if (Number.isNaN(date.getTime())) return String(value);
        return new Intl.DateTimeFormat('en-GB', {
            day: '2-digit',
            month: '2-digit',
            year: 'numeric',
            hour: '2-digit',
            minute: '2-digit',
            second: '2-digit',
            hour12: true
        }).format(date).replace(',', '').replace(/\bam\b/i, 'AM').replace(/\bpm\b/i, 'PM');
    }

    function celdasRegistro(record) {
        return [
            '<span class="campo-texto">' + escapeHtml(formatDate(record.fecha_hora)) + '</span>',
            '<span class="campo-texto">' + escapeHtml(record.username || 'N/A') + '</span>',
            '<span class="role-badge">' + escapeHtml(record.accion || '') + '</span>',
            '<span class="role-badge">' + escapeHtml(record.modulo || record.nombre_modulo || '') + '</span>',
            '<span class="campo-texto">' + escapeHtml(record.descripcion || '') + '</span>'
        ];
    }

    function createRecordRow(record) {
        const row = document.createElement('tr');
        row.dataset.id = String(record.id_bitacora);
        celdasRegistro(record).forEach(function (cellContent) {
            const cell = document.createElement('td');
            cell.innerHTML = cellContent;
            row.appendChild(cell);
        });
        return row;
    }

    function getDataTable() {
        const $ = window.jQuery;
        if (!$ || !$.fn || !$.fn.DataTable || !table || !$.fn.DataTable.isDataTable(table)) return null;
        return $(table).DataTable();
    }

    function applyFilters() {
        const dataTable = getDataTable();
        if (!dataTable) return;

        const moduleSelect = document.getElementById('filtro-modulo');
        const actionSelect = document.getElementById('filtro-accion');
        const moduleValue = moduleSelect ? moduleSelect.value : '';
        const actionValue = actionSelect ? actionSelect.value : '';
        const moduleNames = moduleAliases[moduleValue];
        const actions = actionAliases[actionValue] || (actionValue ? [actionValue] : []);
        const modulePattern = moduleNames
            ? '^(?:' + moduleNames.map(escapeRegex).join('|') + ')$'
            : '';
        const actionPattern = actions.length
            ? '^(?:' + actions.map(escapeRegex).join('|') + ')$'
            : '';

        dataTable.column(3).search(modulePattern, true, false);
        dataTable.column(2).search(actionPattern, true, false);
        dataTable.draw();
    }

    function markUpdated() {
        if (!lastUpdate) return;
        const time = new Intl.DateTimeFormat('en-US', {
            hour: 'numeric',
            minute: '2-digit',
            second: '2-digit',
            hour12: true
        }).format(new Date());
        lastUpdate.textContent = 'Actualizado ' + time;
    }

    function markOnline(online) {
        if (!liveStatus) return;
        liveStatus.classList.toggle('offline', !online);
        liveStatus.innerHTML = online
            ? '<i class="fas fa-circle"></i> En vivo'
            : '<i class="fas fa-circle"></i> Sin conexión';
    }

    function setConsultDataVisible(visible, showError) {
        if (tableContainer) tableContainer.hidden = !visible;
        document.querySelectorAll('.filters-section, #bitacora-live-status, #bitacora-last-update')
            .forEach(function (element) {
                element.hidden = !visible;
            });
        const notice = document.getElementById('bitacora-no-consult-notice');
        const permissionError = document.getElementById('bitacora-permission-error');
        if (!visible && showError && permissionError) permissionError.hidden = false;
        if (!visible && !showError && notice) notice.hidden = false;
    }

    async function verifyConsultPermission() {
        const body = new URLSearchParams({ accion: 'permisos_tiempo_real' });
        const response = await fetch(PERMISSIONS_ENDPOINT, {
            method: 'POST',
            headers: {
                'X-Requested-With': 'XMLHttpRequest',
                'Content-Type': 'application/x-www-form-urlencoded; charset=UTF-8'
            },
            credentials: 'same-origin',
            cache: 'no-store',
            body: body.toString()
        });
        const permissions = await response.json();
        if (!response.ok || !permissions || typeof permissions.consultar !== 'boolean') {
            throw new Error(permissions && permissions.error
                ? permissions.error
                : 'No se recibió una respuesta válida de permisos.');
        }
        if (permissions.consultar !== canConsultInitially || permissionStateUncertain) {
            if (!permissions.consultar) setConsultDataVisible(false, false);
            window.location.reload();
        }
    }

    async function pollRecords() {
        try {
            const response = await fetch(ENDPOINT, {
                method: 'GET',
                headers: { 'X-Requested-With': 'XMLHttpRequest' },
                credentials: 'same-origin'
            });
            const data = await response.json();
            if (response.status === 403) {
                setConsultDataVisible(false, false);
                window.location.reload();
                return;
            }
            if (!response.ok || !data || data.status !== 'success') {
                markOnline(false);
                return;
            }
            markOnline(true);

            const records = Array.isArray(data.registros) ? data.registros : [];
            const newRecords = records.filter(function (record) {
                return record && record.id_bitacora && !seenIds.has(String(record.id_bitacora));
            });
            if (newRecords.length) {
                newRecords.forEach(function (record) {
                    seenIds.add(String(record.id_bitacora));
                });
                const dataTable = getDataTable();
                newRecords.slice().reverse().forEach(function (record) {
                    const row = createRecordRow(record);
                    if (dataTable) dataTable.row.add(row);
                    else if (table) table.tBodies[0].insertBefore(row, table.tBodies[0].firstChild);
                });
                if (dataTable) {
                    dataTable.draw(false);
                    while (dataTable.rows().count() > MAX_ROWS) {
                        const rowIndexes = dataTable.rows({ order: 'applied', search: 'none' }).indexes();
                        if (!rowIndexes.length) break;
                        dataTable.row(rowIndexes[rowIndexes.length - 1]).remove();
                    }
                    dataTable.draw(false);
                    applyFilters();
                }
                if (tableContainer) {
                    tableContainer.classList.remove('flash');
                    void tableContainer.offsetWidth;
                    tableContainer.classList.add('flash');
                }
            }
            markUpdated();
        } catch (error) {
            console.error('Error al actualizar la bitácora:', error);
            markOnline(false);
        }
    }

    function ensureHelpStyle() {
        if (document.querySelector('link[href*="ayuda/css/modal.css"]')) return Promise.resolve();
        return new Promise(function (resolve, reject) {
            const link = document.createElement('link');
            link.rel = 'stylesheet';
            link.href = 'assets/public/ayuda/css/modal.css';
            link.addEventListener('load', resolve, { once: true });
            link.addEventListener('error', function () {
                reject(new Error('No se pudieron cargar los estilos de ayuda.'));
            }, { once: true });
            document.head.appendChild(link);
        });
    }

    function ensureHelpScript() {
        if (typeof window.inicializarModalAyudaUsuario === 'function') return Promise.resolve();
        const existingScript = document.querySelector('script[src*="ayuda/js/modal.js"]');
        return new Promise(function (resolve, reject) {
            const script = existingScript || document.createElement('script');
            if (!existingScript) script.src = 'assets/public/ayuda/js/modal.js';
            script.addEventListener('load', resolve, { once: true });
            script.addEventListener('error', function () {
                reject(new Error('No se pudo cargar el comportamiento del modal de ayuda.'));
            }, { once: true });
            if (!existingScript) document.body.appendChild(script);
        });
    }

    let helpModalInstance = null;
    let helpLoadPromise = null;

    async function openHelpModal() {
        if (helpModalInstance) {
            helpModalInstance.openModal();
            return;
        }
        if (!helpLoadPromise) {
            helpLoadPromise = (async function () {
                await ensureHelpStyle();
                if (!document.getElementById('modalAyuda')) {
                    const response = await fetch('assets/public/ayuda/bitacora.php', {
                        credentials: 'same-origin'
                    });
                    if (!response.ok) throw new Error('No se pudo cargar el contenido de ayuda.');
                    document.body.insertAdjacentHTML('beforeend', await response.text());
                }
                await ensureHelpScript();
                if (typeof window.inicializarModalAyudaUsuario !== 'function') {
                    throw new Error('No se pudo inicializar el modal de ayuda.');
                }
                helpModalInstance = window.inicializarModalAyudaUsuario();
            })();
        }
        try {
            await helpLoadPromise;
            helpModalInstance.openModal();
        } catch (error) {
            console.error('Error al cargar la ayuda de Bitácora:', error);
            if (window.Swal) {
                window.Swal.fire({
                    icon: 'error',
                    title: 'No se pudo abrir la ayuda',
                    text: error.message || 'Intente nuevamente.',
                    confirmButtonText: 'Entendido'
                });
            }
        } finally {
            helpLoadPromise = null;
        }
    }

    document.addEventListener('click', function (event) {
        if (!(event.target instanceof Element)) return;
        const helpButton = event.target.closest('.btn-ayuda');
        if (helpButton) {
            event.preventDefault();
            openHelpModal();
        }
    });

    const moduleFilter = document.getElementById('filtro-modulo');
    const actionFilter = document.getElementById('filtro-accion');
    if (moduleFilter) moduleFilter.addEventListener('change', applyFilters);
    if (actionFilter) actionFilter.addEventListener('change', applyFilters);

    async function checkPermissions() {
        if (permissionCheckInProgress) return;
        permissionCheckInProgress = true;
        try {
            await verifyConsultPermission();
        } catch (error) {
            permissionStateUncertain = true;
            setConsultDataVisible(false, true);
            console.error('No se pudieron verificar los permisos de Bitácora:', error);
        } finally {
            permissionCheckInProgress = false;
        }
    }

    checkPermissions();
    window.setInterval(checkPermissions, PERMISSIONS_INTERVAL_MS);

    if (canConsultInitially && table) {
        table.querySelectorAll('tr[data-id]').forEach(function (row) {
            seenIds.add(row.dataset.id);
        });

        const initializationStartedAt = Date.now();
        const initializationCheck = window.setInterval(function () {
            const dataTable = getDataTable();
            if (dataTable || Date.now() - initializationStartedAt > 20000) {
                window.clearInterval(initializationCheck);
                applyFilters();
                markUpdated();
                pollRecords();
                window.setInterval(pollRecords, POLL_INTERVAL_MS);
            }
        }, 250);
    }
})();
