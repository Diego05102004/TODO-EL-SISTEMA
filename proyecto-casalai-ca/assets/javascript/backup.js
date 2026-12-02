(function () {
    'use strict';

    const BACKUP_ENDPOINT = '?pagina=backup&accion=';
    const table = document.querySelector('.backups-table');
    const tbody = table ? table.tBodies[0] : null;
    const typeFilter = document.getElementById('filtro-respaldo');
    const deleteModal = document.getElementById('deleteBackupModal');
    const deleteName = document.getElementById('deleteBackupName');
    const deleteButton = document.getElementById('confirmDeleteBackup');
    let activeBackup = null;
    let helpModalInstance = null;
    let helpLoadPromise = null;

    if (!table || !tbody) return;

    function escapeHtml(value) {
        return String(value == null ? '' : value).replace(/[&<>"']/g, function (character) {
            return {
                '&': '&amp;',
                '<': '&lt;',
                '>': '&gt;',
                '"': '&quot;',
                "'": '&#39;'
            }[character];
        });
    }

    function normalizeBackupType(value) {
        const type = String(value || '').trim().toLowerCase();
        if (type.includes('seguridad')) return 'Seguridad';
        if (type.includes('principal')) return 'Principal';
        return 'Desconocido';
    }

    function formatBytes(value) {
        const bytes = Number(value);
        if (!Number.isFinite(bytes) || bytes < 0) return 'N/A';
        if (bytes === 0) return '0 Bytes';
        const units = ['Bytes', 'KB', 'MB', 'GB', 'TB'];
        const unit = Math.min(Math.floor(Math.log(bytes) / Math.log(1024)), units.length - 1);
        return parseFloat((bytes / Math.pow(1024, unit)).toFixed(2)) + ' ' + units[unit];
    }

    function formatDate(value) {
        if (!value) return 'N/A';
        const text = String(value);
        const isoMatch = text.match(/^(\d{4})-(\d{2})-(\d{2})[ T](\d{2}):(\d{2}):(\d{2})/);
        const localMatch = text.match(/^(\d{2})\/(\d{2})\/(\d{4})\s+(\d{2}):(\d{2}):(\d{2})$/);
        const match = isoMatch
            ? [isoMatch[0], isoMatch[1], isoMatch[2], isoMatch[3], isoMatch[4], isoMatch[5], isoMatch[6]]
            : localMatch
                ? [localMatch[0], localMatch[3], localMatch[2], localMatch[1], localMatch[4], localMatch[5], localMatch[6]]
                : null;
        if (match) {
            const hour = Number(match[4]);
            const meridiem = hour >= 12 ? 'PM' : 'AM';
            const hour12 = String(hour % 12 || 12).padStart(2, '0');
            return match[3] + '/' + match[2] + '/' + match[1] + ' ' +
                hour12 + ':' + match[5] + ':' + match[6] + ' ' + meridiem;
        }

        return text;
    }

    function backupSize(backup) {
        const value = backup.tamano;
        if (typeof value === 'number' || (value != null && /^\d+(?:\.\d+)?$/.test(String(value)))) {
            return formatBytes(value);
        }
        return value || backup.tamano_text || 'N/A';
    }

    function crearFilaBackupHtml(backup) {
        const name = String(backup.nombre || '');
        const type = normalizeBackupType(backup.tipo);
        const typeClass = type === 'Seguridad' ? 'security' : 'primary';
        const size = backupSize(backup);
        const date = formatDate(backup.fecha_modificacion || backup.fecha || '');
        const escapedName = escapeHtml(name);

        return '<tr>' +
            '<td><span class="campo-texto">' + escapedName + '</span></td>' +
            '<td><span class="role-badge ' + typeClass + '">' + type + '</span></td>' +
            '<td><span class="campo-texto">' + escapeHtml(size) + '</span></td>' +
            '<td><span class="campo-texto">' + escapeHtml(date) + '</span></td>' +
            '<td class="action-buttons">' +
                '<button type="button" class="btn-action btn-more btn-restore" data-archivo="' + escapedName + '" title="Restaurar Respaldo"><img src="assets/img/rotate-ccw.svg" alt=""></button>' +
                '<button type="button" class="btn-action btn-more btn-download" data-archivo="' + escapedName + '" title="Descargar Respaldo"><img src="assets/img/download.svg" alt=""></button>' +
                '<button type="button" class="btn-action btn-eliminar btn-delete" data-archivo="' + escapedName + '" title="Eliminar Respaldo"><img src="assets/img/circle-x.svg" alt=""></button>' +
            '</td>' +
        '</tr>';
    }

    function getDataTable() {
        const $ = window.jQuery;
        if (!$ || !$.fn || !$.fn.DataTable || !$.fn.DataTable.isDataTable(table)) return null;
        return $(table).DataTable();
    }

    function applyBackupFilter() {
        const selectedType = typeFilter ? typeFilter.value : '';
        const dataTable = getDataTable();
        if (dataTable) {
            const pattern = selectedType
                ? '^' + (selectedType === 'seguridad' ? 'Seguridad' : 'Principal') + '$'
                : '';
            dataTable.column(1).search(pattern, true, false).draw();
            return;
        }

        Array.from(tbody.querySelectorAll('tr')).forEach(function (row) {
            const type = (row.cells[1] ? row.cells[1].textContent : '').trim().toLowerCase();
            row.hidden = Boolean(selectedType) && type !== selectedType;
        });
    }

    function renderBackups(backups) {
        const dataTable = getDataTable();
        if (!dataTable) {
            tbody.innerHTML = backups.map(crearFilaBackupHtml).join('');
            applyBackupFilter();
            return;
        }

        dataTable.clear();
        backups.forEach(function (backup) {
            const template = document.createElement('template');
            template.innerHTML = crearFilaBackupHtml(backup).trim();
            const row = template.content.firstElementChild;
            if (!row) throw new Error('No se pudo crear la fila del respaldo.');
            dataTable.row.add(row);
        });
        dataTable.draw(false);
        applyBackupFilter();
    }

    function updateCounters(backups) {
        const total = document.getElementById('backup-count-total');
        const principal = document.getElementById('backup-count-principal');
        const security = document.getElementById('backup-count-seguridad');
        if (total) total.textContent = String(backups.length);
        if (principal) {
            principal.textContent = String(backups.filter(function (backup) {
                return normalizeBackupType(backup.tipo) === 'Principal';
            }).length);
        }
        if (security) {
            security.textContent = String(backups.filter(function (backup) {
                return normalizeBackupType(backup.tipo) === 'Seguridad';
            }).length);
        }
    }

    async function fetchJson(url) {
        const response = await fetch(url, {
            method: 'GET',
            headers: { 'X-Requested-With': 'XMLHttpRequest' },
            credentials: 'same-origin'
        });
        const text = await response.text();
        let data;
        try {
            data = JSON.parse(text);
        } catch (error) {
            throw new Error('El servidor devolvió una respuesta inválida (HTTP ' + response.status + ').');
        }
        if (!response.ok || (data && data.success === false)) {
            throw new Error((data && (data.error || data.message)) || 'No se pudo completar la operación.');
        }
        return data;
    }

    function getBackupList(response) {
        if (Array.isArray(response)) return response;
        if (response && Array.isArray(response.data)) return response.data;
        throw new Error('El servidor devolvió una lista de respaldos inválida.');
    }

    async function loadBackups() {
        try {
            const response = await fetchJson(BACKUP_ENDPOINT + 'listar');
            const backups = getBackupList(response);
            renderBackups(backups);
            updateCounters(backups);
        } catch (error) {
            console.error('Error al cargar los respaldos:', error);
            if (window.Swal) {
                await window.Swal.fire({
                    icon: 'error',
                    title: 'No se pudieron cargar los respaldos',
                    text: error.message,
                    confirmButtonText: 'Entendido'
                });
            }
        }
    }

    function showModal(modal) {
        if (!modal) return;
        modal.style.display = 'block';
        modal.setAttribute('aria-hidden', 'false');
        document.body.classList.add('modal-open');
    }

    function closeModal(id) {
        const modal = document.getElementById(id);
        if (modal) {
            modal.style.display = 'none';
            modal.setAttribute('aria-hidden', 'true');
        }
        const hasOpenModal = Array.from(document.querySelectorAll('.modal-container')).some(function (element) {
            return element.style.display === 'block';
        });
        if (!hasOpenModal) document.body.classList.remove('modal-open');
    }

    function openDeleteModal(fileName) {
        activeBackup = fileName;
        if (deleteName) deleteName.textContent = fileName;
        showModal(deleteModal);
    }

    async function confirmDeleteBackup() {
        if (!activeBackup || !deleteButton) return;
        deleteButton.disabled = true;
        if (window.Swal) {
            window.Swal.fire({
                title: 'Eliminando respaldo...',
                allowOutsideClick: false,
                didOpen: function () { window.Swal.showLoading(); }
            });
        }
        try {
            const response = await fetchJson(
                BACKUP_ENDPOINT + 'eliminar&archivo=' + encodeURIComponent(activeBackup)
            );
            if (!response || response.success !== true) {
                throw new Error('El servidor no confirmó la eliminación del respaldo.');
            }
            closeModal('deleteBackupModal');
            activeBackup = null;
            await window.Swal.fire({
                icon: 'success',
                title: 'Respaldo eliminado',
                text: response.message || 'El respaldo se eliminó correctamente.',
                confirmButtonText: 'Entendido'
            });
            await loadBackups();
        } catch (error) {
            console.error('Error al eliminar el respaldo:', error);
            if (window.Swal) {
                await window.Swal.fire({
                    icon: 'error',
                    title: 'No se pudo eliminar el respaldo',
                    text: error.message,
                    confirmButtonText: 'Entendido'
                });
            }
        } finally {
            if (window.Swal) window.Swal.close();
            deleteButton.disabled = false;
        }
    }

    async function generateBackup(type) {
        const isSecurity = type === 'seguridad';
        const backendType = isSecurity ? 'S' : 'P';
        const displayType = isSecurity ? 'de seguridad' : 'principal';
        const confirmation = await window.Swal.fire({
            title: 'Generar respaldo ' + displayType,
            text: '¿Está seguro de generar un respaldo ' + displayType + '?',
            icon: 'question',
            showCancelButton: true,
            confirmButtonText: 'Sí, generar',
            cancelButtonText: 'Cancelar'
        });
        if (!confirmation.isConfirmed) return;

        window.Swal.fire({
            title: 'Generando respaldo...',
            allowOutsideClick: false,
            didOpen: function () { window.Swal.showLoading(); }
        });
        try {
            const response = await fetchJson(BACKUP_ENDPOINT + 'generar&tipo=' + backendType);
            await window.Swal.fire({
                icon: 'success',
                title: 'Respaldo generado',
                text: response.message || 'El respaldo se generó correctamente.',
                confirmButtonText: 'Entendido'
            });
            await loadBackups();
        } catch (error) {
            console.error('Error al generar respaldo:', error);
            await window.Swal.fire({
                icon: 'error',
                title: 'No se pudo generar el respaldo',
                text: error.message,
                confirmButtonText: 'Entendido'
            });
        } finally {
            window.Swal.close();
        }
    }

    async function restoreBackup(fileName) {
        const confirmation = await window.Swal.fire({
            title: '¿Restaurar respaldo?',
            text: '¿Desea restaurar ' + fileName + '? Esta acción sobrescribirá los datos actuales.',
            icon: 'warning',
            showCancelButton: true,
            confirmButtonText: 'Sí, restaurar',
            cancelButtonText: 'Cancelar'
        });
        if (!confirmation.isConfirmed) return;

        window.Swal.fire({
            title: 'Restaurando respaldo...',
            allowOutsideClick: false,
            didOpen: function () { window.Swal.showLoading(); }
        });
        try {
            const response = await fetchJson(
                BACKUP_ENDPOINT + 'restaurar&archivo=' + encodeURIComponent(fileName)
            );
            await window.Swal.fire({
                icon: 'success',
                title: 'Respaldo restaurado',
                text: response.message || 'La base de datos se restauró correctamente.',
                confirmButtonText: 'Entendido'
            });
            await loadBackups();
        } catch (error) {
            console.error('Error al restaurar el respaldo:', error);
            await window.Swal.fire({
                icon: 'error',
                title: 'No se pudo restaurar el respaldo',
                text: error.message,
                confirmButtonText: 'Entendido'
            });
        } finally {
            window.Swal.close();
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
                reject(new Error('No se pudo cargar el modal de ayuda.'));
            }, { once: true });
            if (!existingScript) document.body.appendChild(script);
        });
    }

    function showHelp(context) {
        helpModalInstance.openModal();
        if (context) {
            window.setTimeout(function () {
                const slide = typeof helpModalInstance.getSlideIndex === 'function'
                    ? helpModalInstance.getSlideIndex(context)
                    : helpModalInstance.mapeoContextos[context];
                if (slide > 0) helpModalInstance.goToSlide(slide);
            }, 300);
        }
    }

    async function openHelp(context) {
        if (helpModalInstance) {
            showHelp(context);
            return;
        }
        if (!helpLoadPromise) {
            helpLoadPromise = (async function () {
                await ensureHelpStyle();
                if (!document.getElementById('modalAyuda')) {
                    const response = await fetch('assets/public/ayuda/backup.php', {
                        credentials: 'same-origin'
                    });
                    if (!response.ok) throw new Error('No se pudo cargar el contenido de ayuda.');
                    document.body.insertAdjacentHTML('beforeend', await response.text());
                }
                await ensureHelpScript();
                if (typeof window.inicializarModalAyudaUsuario !== 'function') {
                    throw new Error('No se pudo inicializar la ayuda de respaldos.');
                }
                helpModalInstance = window.inicializarModalAyudaUsuario();
            })();
        }
        try {
            await helpLoadPromise;
            showHelp(context);
        } catch (error) {
            console.error('Error al abrir la ayuda de respaldos:', error);
            await window.Swal.fire({
                icon: 'error',
                title: 'No se pudo abrir la ayuda',
                text: error.message,
                confirmButtonText: 'Entendido'
            });
        } finally {
            helpLoadPromise = null;
        }
    }

    document.addEventListener('click', function (event) {
        if (!(event.target instanceof Element)) return;

        const closeButton = event.target.closest('[data-close-modal]');
        if (closeButton) {
            closeModal(closeButton.dataset.closeModal);
            return;
        }

        const backupButton = event.target.closest('[data-backup-type]');
        if (backupButton) {
            generateBackup(backupButton.dataset.backupType);
            return;
        }

        const helpButton = event.target.closest('.btn-ayuda, .btn-help');
        if (helpButton) {
            event.preventDefault();
            openHelp(helpButton.dataset.contexto || '');
            return;
        }

        const restoreButton = event.target.closest('.btn-restore');
        const downloadButton = event.target.closest('.btn-download');
        const deleteRowButton = event.target.closest('.btn-delete');
        const rowAction = restoreButton || downloadButton || deleteRowButton;
        if (rowAction) {
            const fileName = rowAction.dataset.archivo;
            if (!fileName) {
                window.Swal.fire({
                    icon: 'error',
                    title: 'Respaldo inválido',
                    text: 'No se encontró el nombre del archivo.'
                });
                return;
            }
            if (restoreButton) restoreBackup(fileName);
            else if (downloadButton) {
                window.location.href = BACKUP_ENDPOINT + 'descargar&archivo=' + encodeURIComponent(fileName);
            } else openDeleteModal(fileName);
            return;
        }

        if (event.target === deleteModal) closeModal('deleteBackupModal');
    });

    if (typeFilter) typeFilter.addEventListener('change', applyBackupFilter);
    if (deleteButton) deleteButton.addEventListener('click', confirmDeleteBackup);

    document.addEventListener('keydown', function (event) {
        if (event.key === 'Escape') closeModal('deleteBackupModal');
    });

    function waitForDataTable() {
        if (getDataTable()) {
            applyBackupFilter();
            return;
        }
        const start = Date.now();
        const timer = window.setInterval(function () {
            if (getDataTable() || Date.now() - start > 20000) {
                window.clearInterval(timer);
                applyBackupFilter();
            }
        }, 250);
    }

    loadBackups();
    waitForDataTable();
})();
