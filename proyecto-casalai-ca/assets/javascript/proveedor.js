(function () {
    'use strict';

    const form = document.getElementById('providerForm');
    const tableElement = document.getElementById('tabla-proveedores');
    if (!form || !tableElement) return;

    const modalIds = [
        'providerModal',
        'providerDetailsModal',
        'providerDeleteModal',
        'providerStatusModal'
    ];
    const requiredFields = new Set([
        'nombre_proveedor',
        'rif_proveedor',
        'nombre_representante',
        'rif_representante'
    ]);
    const fieldRules = {
        nombre_proveedor: {
            pattern: /^[a-zA-Z0-9áéíóúÁÉÍÓÚñÑüÜ\s\-.&']{2,200}$/,
            message: 'Ingrese entre 2 y 200 caracteres válidos.',
            keypress: /^[a-zA-Z0-9áéíóúÁÉÍÓÚñÑüÜ\s\-.&']$/
        },
        rif_proveedor: {
            pattern: /^[a-zA-Z0-9-]{5,20}$/,
            message: 'El RIF debe contener entre 5 y 20 letras, números o guiones.',
            keypress: /^[a-zA-Z0-9-]$/
        },
        nombre_representante: {
            pattern: /^[a-zA-Z0-9áéíóúÁÉÍÓÚñÑüÜ\s\-.&']{2,200}$/,
            message: 'Ingrese entre 2 y 200 caracteres válidos.',
            keypress: /^[a-zA-Z0-9áéíóúÁÉÍÓÚñÑüÜ\s\-.&']$/
        },
        rif_representante: {
            pattern: /^[a-zA-Z0-9-]{5,20}$/,
            message: 'El RIF debe contener entre 5 y 20 letras, números o guiones.',
            keypress: /^[a-zA-Z0-9-]$/
        },
        correo_proveedor: {
            pattern: /^[^\s@]+@[^\s@]+\.[^\s@]+$/,
            message: 'Ingrese un correo con formato válido.',
            keypress: /^[A-Za-z0-9._%+\-@]$/
        },
        telefono_1: {
            pattern: /^[0-9+\-()\s]{7,20}$/,
            message: 'El teléfono debe tener entre 7 y 20 caracteres válidos.',
            keypress: /^[0-9+\-()\s]$/
        },
        telefono_2: {
            pattern: /^[0-9+\-()\s]{7,20}$/,
            message: 'El teléfono debe tener entre 7 y 20 caracteres válidos.',
            keypress: /^[0-9+\-()\s]$/
        }
    };

    let providerPermissions = readInitialPermissions();
    let activeProvider = null;
    let helpModalInstance = null;
    let helpLoadPromise = null;
    let permissionPollTimer = null;
    let accessRevoked = false;

    function byId(id) {
        return document.getElementById(id);
    }

    function readInitialPermissions() {
        const config = byId('providerPermissionConfig');
        if (!config) {
            throw new Error('No se encontró la configuración inicial de permisos de Proveedores.');
        }
        return {
            ingresar: config.dataset.ingresar === 'true',
            consultar: config.dataset.consultar === 'true',
            incluir: config.dataset.incluir === 'true',
            modificar: config.dataset.modificar === 'true',
            eliminar: config.dataset.eliminar === 'true'
        };
    }

    function normalizePermissions(permissions) {
        const source = permissions && typeof permissions === 'object' ? permissions : {};
        function isAllowed(value) {
            return value === true || value === 1 || value === '1' || value === 'true';
        }
        return {
            ingresar: isAllowed(source.ingresar),
            consultar: isAllowed(source.consultar),
            incluir: isAllowed(source.incluir),
            modificar: isAllowed(source.modificar),
            eliminar: isAllowed(source.eliminar)
        };
    }

    function getDataTable() {
        const $ = window.jQuery;
        if (!$ || !$.fn || !$.fn.DataTable || !$.fn.DataTable.isDataTable(tableElement)) {
            return null;
        }
        return $(tableElement).DataTable();
    }

    function getProviderRows() {
        const dataTable = getDataTable();
        return dataTable
            ? dataTable.rows().nodes().toArray()
            : Array.from(tableElement.tBodies[0].querySelectorAll('tr[data-id]'));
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
        if (modal) {
            modal.style.display = 'none';
            modal.setAttribute('aria-hidden', 'true');
        }
        if (!modalIds.some(function (modalId) {
            const element = byId(modalId);
            return element && element.style.display === 'block';
        })) {
            document.body.classList.remove('modal-open');
        }
    }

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

    function displayValue(value) {
        const text = value == null ? '' : String(value).trim();
        return text ? escapeHtml(text) : '-';
    }

    function normalizeStatus(status) {
        return String(status || '').trim().toLowerCase() === 'habilitado'
            ? 'habilitado'
            : 'inhabilitado';
    }

    function formatStatus(status) {
        return normalizeStatus(status) === 'habilitado' ? 'Habilitado' : 'Inhabilitado';
    }

    function getActionButtons() {
        const actions = [];
        if (providerPermissions.consultar) {
            actions.push(
                '<button type="button" class="btn-action btn-detallar" data-provider-action="details" title="Detallar Proveedor" aria-label="Detallar Proveedor"><img src="assets/img/eye.svg" alt=""></button>'
            );
        }
        if (providerPermissions.modificar) {
            actions.push(
                '<button type="button" class="btn-action btn-modificar" data-provider-action="edit" title="Modificar Proveedor" aria-label="Modificar Proveedor"><img src="assets/img/pencil.svg" alt=""></button>'
            );
        }
        if (providerPermissions.eliminar) {
            actions.push(
                '<button type="button" class="btn-action btn-eliminar" data-provider-action="delete" title="Eliminar Proveedor" aria-label="Eliminar Proveedor"><img src="assets/img/circle-x.svg" alt=""></button>'
            );
        }
        return '<div class="action-buttons">' + actions.join('') + '</div>';
    }

    function getProviderCells(provider) {
        const status = normalizeStatus(provider.estado);
        const statusAction = providerPermissions.modificar
            ? ' data-provider-action="status" title="Cambiar estatus" role="button" tabindex="0"'
            : ' data-provider-action="status"';
        return [
            '<span class="campo-texto">' + displayValue(provider.nombre_proveedor) + '</span>',
            '<span class="campo-texto">' + displayValue(provider.rif_proveedor) + '</span>',
            '<span class="campo-texto">' + displayValue(provider.nombre_representante) + '</span>',
            '<span class="campo-texto">' + displayValue(provider.correo_proveedor) + '</span>',
            '<span class="campo-texto">' + displayValue(provider.direccion_proveedor) + '</span>',
            '<span class="campo-texto">' + displayValue(provider.telefono_1) + '</span>',
            '<span class="status ' + (status === 'habilitado' ? 'active' : 'inactive') + '"' +
                statusAction + '>' + formatStatus(status) + '</span>',
            getActionButtons()
        ];
    }

    function updateSummaryCards() {
        let active = 0;
        let inactive = 0;
        getProviderRows().forEach(function (row) {
            const status = row.querySelector('.status');
            if (!status) return;
            if (normalizeStatus(status.textContent) === 'habilitado') active += 1;
            else inactive += 1;
        });

        const total = active + inactive;
        const activePercentage = total ? Math.round((active / total) * 100) : 0;
        const inactivePercentage = total ? Math.round((inactive / total) * 100) : 0;

        if (byId('totalProvidersCount')) byId('totalProvidersCount').textContent = String(total);
        if (byId('activeProvidersCount')) byId('activeProvidersCount').textContent = String(active);
        if (byId('inactiveProvidersCount')) byId('inactiveProvidersCount').textContent = String(inactive);
        if (byId('activeProvidersPercentage')) {
            byId('activeProvidersPercentage').textContent = activePercentage + '%';
        }
        if (byId('inactiveProvidersPercentage')) {
            byId('inactiveProvidersPercentage').textContent = inactivePercentage + '%';
        }
        if (byId('activeProvidersCircle')) {
            byId('activeProvidersCircle').setAttribute('stroke-dasharray', activePercentage + ', 100');
        }
        if (byId('inactiveProvidersCircle')) {
            byId('inactiveProvidersCircle').setAttribute('stroke-dasharray', inactivePercentage + ', 100');
        }
    }

    function applyProviderFilters(preservePage = false) {
        const dataTable = getDataTable();
        if (!dataTable) return;
        const value = byId('filtro-estatus').value;
        const pattern = value ? '^\\s*' + value + '\\s*$' : '';
        dataTable.column(6).search(pattern, Boolean(value), false, true);
        if (preservePage) dataTable.draw(false);
        else dataTable.draw();
    }

    function renderProviderPermissions() {
        const section = byId('providerTableSection');
        const summaryCards = byId('providerSummaryCards');
        const filters = section && section.querySelector('.filters-section');
        const tableWrapper = tableElement.closest('.dataTables_wrapper, .dt-container');
        const permissionMessage = byId('providerPermissionMessage');
        const includeButton = byId('btn-incluir-proveedor');

        if (summaryCards) summaryCards.hidden = !providerPermissions.consultar;
        if (filters) filters.hidden = !providerPermissions.consultar;
        if (tableWrapper) tableWrapper.hidden = !providerPermissions.consultar;
        tableElement.hidden = !providerPermissions.consultar;
        if (permissionMessage) permissionMessage.hidden = providerPermissions.consultar;
        if (includeButton) includeButton.hidden = !providerPermissions.incluir;

        tableElement.querySelectorAll('[data-provider-action="details"]').forEach(function (element) {
            element.hidden = !providerPermissions.consultar;
        });
        tableElement.querySelectorAll('[data-provider-action="edit"]').forEach(function (element) {
            element.hidden = !providerPermissions.modificar;
        });
        tableElement.querySelectorAll('.status[data-provider-action="status"]').forEach(function (element) {
            if (providerPermissions.modificar) {
                element.setAttribute('role', 'button');
                element.setAttribute('tabindex', '0');
                element.title = 'Cambiar estatus';
            } else {
                element.removeAttribute('role');
                element.removeAttribute('tabindex');
                element.removeAttribute('title');
            }
        });
        tableElement.querySelectorAll('[data-provider-action="delete"]').forEach(function (element) {
            element.hidden = !providerPermissions.eliminar;
        });
    }

    function clearProviderRecords() {
        const dataTable = getDataTable();
        if (dataTable) dataTable.clear().draw();
        else tableElement.tBodies[0].replaceChildren();
        updateSummaryCards();
    }

    function findProviderRow(providerId) {
        const expectedId = String(Number(providerId));
        return getProviderRows().find(function (row) {
            return row.dataset.id === expectedId;
        }) || null;
    }

    function saveProviderRow(provider) {
        const providerId = Number(provider && provider.id_proveedor);
        if (!providerId) {
            throw new Error('El servidor no devolvió los datos necesarios para actualizar la lista.');
        }

        const dataTable = getDataTable();
        const selector = 'tr[data-id="' + providerId + '"]';
        const cells = getProviderCells(provider);
        let isNewProvider = false;
        if (dataTable) {
            const existing = dataTable.row(selector);
            if (existing.length) {
                existing.data(cells).draw(false);
                existing.node().setAttribute('data-id', String(providerId));
            } else {
                isNewProvider = true;
                const row = dataTable.row.add(cells).draw(false).node();
                row.setAttribute('data-id', String(providerId));
            }
        } else {
            let row = tableElement.querySelector(selector);
            if (!row) {
                isNewProvider = true;
                row = tableElement.tBodies[0].insertRow();
                row.dataset.id = String(providerId);
            }
            row.innerHTML = cells.map(function (cell) {
                return '<td>' + cell + '</td>';
            }).join('');
        }
        updateSummaryCards();
        applyProviderFilters(!isNewProvider);
        renderProviderPermissions();
    }

    function updateProviderStatus(providerId, status) {
        const row = findProviderRow(providerId);
        const badge = row && row.querySelector('.status');
        if (!badge) {
            throw new Error('No se encontró el proveedor para actualizar su estatus.');
        }
        const normalizedStatus = normalizeStatus(status);
        badge.textContent = formatStatus(normalizedStatus);
        badge.classList.toggle('active', normalizedStatus === 'habilitado');
        badge.classList.toggle('inactive', normalizedStatus !== 'habilitado');
        const dataTable = getDataTable();
        if (dataTable) dataTable.row(row).invalidate('dom').draw(false);
        updateSummaryCards();
        applyProviderFilters(true);
    }

    function removeProviderRow(providerId) {
        const row = findProviderRow(providerId);
        if (!row) {
            throw new Error('No se encontró el proveedor para quitarlo de la lista.');
        }
        const dataTable = getDataTable();
        if (dataTable) dataTable.row(row).remove().draw(false);
        else row.remove();
        updateSummaryCards();
    }

    async function postProviderAction(action, values) {
        const formData = new FormData();
        formData.append('accion', action);
        Object.entries(values || {}).forEach(function (entry) {
            formData.append(entry[0], entry[1] == null ? '' : String(entry[1]));
        });

        const response = await fetch(window.location.href.split('#')[0], {
            method: 'POST',
            body: formData,
            credentials: 'same-origin',
            headers: { 'X-Requested-With': 'XMLHttpRequest' }
        });
        let result;
        try {
            result = await response.json();
        } catch (error) {
            throw new Error('El servidor respondió con un formato inesperado. Intente nuevamente.');
        }
        if (!response.ok || !result || result.status === 'error') {
            if (result && result.field_errors) showServerFieldErrors(result.field_errors);
            const serverErrors = result && (result.field_errors || result.errors);
            const errorText = serverErrors && typeof serverErrors === 'object'
                ? Object.values(serverErrors).join('\n')
                : '';
            throw new Error(errorText || (result && result.message) || 'La operación no pudo completarse.');
        }
        return result;
    }

    function clearValidation() {
        form.querySelectorAll('.span-value').forEach(function (span) {
            span.textContent = '';
        });
        form.querySelectorAll('.is-valid, .is-invalid').forEach(function (field) {
            field.classList.remove('is-valid', 'is-invalid');
            field.removeAttribute('aria-invalid');
        });
    }

    function setFieldState(field, message) {
        const span = byId('s' + field.id);
        const isValid = !message;
        field.classList.toggle('is-valid', isValid);
        field.classList.toggle('is-invalid', !isValid);
        field.setAttribute('aria-invalid', String(!isValid));
        if (span) span.textContent = message || '';
        return isValid;
    }

    function validateField(field) {
        const value = field.value.trim();
        let message = '';
        if (!value && requiredFields.has(field.name)) {
            message = '*Este campo es obligatorio.*';
        } else if (value && fieldRules[field.name] && !fieldRules[field.name].pattern.test(value)) {
            message = fieldRules[field.name].message;
        } else if (field.name === 'direccion_proveedor' && value.length > 500) {
            message = 'La dirección no puede exceder 500 caracteres.';
        } else if (field.name === 'observacion' && value.length > 1000) {
            message = 'La observación no puede exceder 1000 caracteres.';
        }
        return setFieldState(field, message);
    }

    function validateForm() {
        let firstInvalidField = null;
        form.querySelectorAll('input[name], textarea[name]').forEach(function (field) {
            if (field.name === 'id_proveedor') return;
            if (!validateField(field) && !firstInvalidField) firstInvalidField = field;
        });
        return { valid: !firstInvalidField, firstInvalidField: firstInvalidField };
    }

    function showServerFieldErrors(errors) {
        Object.entries(errors).forEach(function (entry) {
            const field = form.elements.namedItem(entry[0]);
            if (!(field instanceof HTMLElement) || !field.id) return;
            const message = Array.isArray(entry[1]) ? entry[1].join(' ') : String(entry[1]);
            setFieldState(field, message);
        });
    }

    function showError(title, error) {
        return window.Swal.fire({
            icon: 'error',
            title: title,
            text: error && error.message ? error.message : 'Intente nuevamente.',
            confirmButtonText: 'Entendido'
        });
    }

    function getProviderName(row) {
        return row && row.cells[0] ? row.cells[0].textContent.trim() : '';
    }

    function setHelpContext(context) {
        const helpButton = document.querySelector('#providerModal [data-contexto]');
        if (helpButton) {
            helpButton.dataset.contexto = context;
            helpButton.title = context === 'modificar'
                ? 'Ayuda para Modificar Proveedores'
                : 'Ayuda para Incluir Proveedores';
        }
    }

    function resetProviderForm() {
        form.reset();
        byId('providerId').value = '';
        clearValidation();
        const title = byId('providerModalTitle');
        const subtitle = byId('providerModalSubtitle');
        const saveButton = byId('btn-save-provider');
        if (title) title.textContent = 'Incluir Proveedor';
        if (subtitle) subtitle.textContent = 'Complete los datos del proveedor.';
        if (saveButton) saveButton.innerHTML = '<i class="fas fa-check"></i> Incluir';
        setHelpContext('registrar');
    }

    function setProviderForm(provider) {
        byId('providerId').value = provider.id_proveedor || '';
        [
            'nombre_proveedor',
            'rif_proveedor',
            'nombre_representante',
            'rif_representante',
            'correo_proveedor',
            'telefono_1',
            'telefono_2',
            'direccion_proveedor',
            'observacion'
        ].forEach(function (fieldName) {
            const field = form.elements.namedItem(fieldName);
            if (field) field.value = provider[fieldName] || '';
        });
        clearValidation();
    }

    function isEditing() {
        return Boolean(byId('providerId').value);
    }

    async function fetchProvider(providerId) {
        const result = await postProviderAction('obtener_proveedor', { id_proveedor: providerId });
        if (!result.proveedor || !result.proveedor.id_proveedor) {
            throw new Error('No se encontró el proveedor solicitado.');
        }
        return result.proveedor;
    }

    async function openProviderModal(editing, providerId) {
        if (editing && !providerPermissions.modificar) return;
        if (!editing && !providerPermissions.incluir) return;

        resetProviderForm();
        if (editing) {
            try {
                const provider = await fetchProvider(providerId);
                setProviderForm(provider);
                byId('providerModalTitle').textContent = 'Modificar Proveedor';
                byId('providerModalSubtitle').textContent = 'Actualice los datos del proveedor seleccionado.';
                byId('btn-save-provider').innerHTML = '<i class="fas fa-check"></i> Modificar';
                setHelpContext('modificar');
            } catch (error) {
                await showError('No se pudo consultar el proveedor', error);
                return;
            }
        }
        showModal('providerModal');
        const firstField = byId('nombre_proveedor');
        if (firstField) firstField.focus();
    }

    async function viewProvider(providerId) {
        if (!providerPermissions.consultar) return;
        try {
            const provider = await fetchProvider(providerId);
            const details = {
                detailProviderName: provider.nombre_proveedor,
                detailProviderRif: provider.rif_proveedor,
                detailProviderRepresentative: provider.nombre_representante,
                detailProviderRepRif: provider.rif_representante,
                detailProviderEmail: provider.correo_proveedor,
                detailProviderPhone1: provider.telefono_1,
                detailProviderPhone2: provider.telefono_2,
                detailProviderAddress: provider.direccion_proveedor,
                detailProviderObservation: provider.observacion,
                detailProviderStatus: formatStatus(provider.estado)
            };
            Object.entries(details).forEach(function (entry) {
                const element = byId(entry[0]);
                if (element) element.textContent = entry[1] || '-';
            });
            showModal('providerDetailsModal');
        } catch (error) {
            await showError('No se pudo consultar el proveedor', error);
        }
    }

    async function saveProvider(event) {
        if (event) event.preventDefault();
        const editing = isEditing();
        if ((editing && !providerPermissions.modificar) ||
            (!editing && !providerPermissions.incluir)) return;

        const validation = validateForm();
        if (!validation.valid) {
            validation.firstInvalidField.focus();
            await window.Swal.fire({
                icon: 'error',
                title: 'Revisa los datos del proveedor',
                text: 'Corrige los campos señalados antes de continuar.',
                confirmButtonText: 'Entendido'
            });
            return;
        }

        const button = byId('btn-save-provider');
        if (button) button.disabled = true;
        try {
            const formData = new FormData(form);
            formData.set('accion', editing ? 'modificar' : 'registrar');
            const response = await fetch(window.location.href.split('#')[0], {
                method: 'POST',
                body: formData,
                credentials: 'same-origin',
                headers: { 'X-Requested-With': 'XMLHttpRequest' }
            });
            let result;
            try {
                result = await response.json();
            } catch (error) {
                throw new Error('El servidor respondió con un formato inesperado. Intente nuevamente.');
            }
            if (!response.ok || !result || result.status !== 'success') {
                if (result && result.field_errors) showServerFieldErrors(result.field_errors);
                const serverErrors = result && (result.field_errors || result.errors);
                const errorText = serverErrors && typeof serverErrors === 'object'
                    ? Object.values(serverErrors).join('\n')
                    : '';
                throw new Error(errorText || (result && result.message) || 'No se pudo guardar el proveedor.');
            }
            if (providerPermissions.consultar) saveProviderRow(result.proveedor);
            closeModal('providerModal');
            resetProviderForm();
            await window.Swal.fire({
                icon: 'success',
                title: editing ? 'Proveedor modificado' : 'Proveedor registrado',
                text: result.message || 'Los datos del proveedor se guardaron correctamente.',
                confirmButtonText: 'Entendido'
            });
        } catch (error) {
            await showError('No se pudo guardar el proveedor', error);
        } finally {
            if (button) button.disabled = false;
        }
    }

    function openDeleteProvider(providerId, row) {
        if (!providerPermissions.eliminar) return;
        activeProvider = {
            id: Number(providerId),
            row: row,
            name: getProviderName(row)
        };
        byId('deleteProviderName').textContent = activeProvider.name || '-';
        showModal('providerDeleteModal');
    }

    async function confirmDeleteProvider() {
        if (!providerPermissions.eliminar || !activeProvider) return;
        const button = byId('confirmDeleteProvider');
        if (button) button.disabled = true;
        try {
            const result = await postProviderAction('eliminar', {
                id_proveedor: activeProvider.id
            });
            removeProviderRow(activeProvider.id);
            closeModal('providerDeleteModal');
            activeProvider = null;
            await window.Swal.fire({
                icon: 'success',
                title: 'Proveedor eliminado',
                text: result.message || 'El proveedor se eliminó correctamente.',
                confirmButtonText: 'Entendido'
            });
        } catch (error) {
            await showError('No se pudo eliminar el proveedor', error);
        } finally {
            if (button) button.disabled = false;
        }
    }

    function openProviderStatus(providerId, statusElement, row) {
        if (!providerPermissions.modificar) return;
        const currentStatus = normalizeStatus(statusElement.textContent);
        activeProvider = {
            id: Number(providerId),
            row: row,
            name: getProviderName(row),
            status: currentStatus,
            nextStatus: currentStatus === 'habilitado' ? 'inhabilitado' : 'habilitado'
        };
        byId('providerStatusName').textContent = activeProvider.name || '-';
        byId('providerStatusNext').textContent = formatStatus(activeProvider.nextStatus);
        showModal('providerStatusModal');
    }

    async function confirmProviderStatus() {
        if (!providerPermissions.modificar || !activeProvider) return;
        const button = byId('confirmProviderStatus');
        if (button) button.disabled = true;
        try {
            const result = await postProviderAction('cambiar_estado', {
                id_proveedor: activeProvider.id,
                nuevo_estatus: activeProvider.nextStatus
            });
            updateProviderStatus(activeProvider.id, activeProvider.nextStatus);
            closeModal('providerStatusModal');
            activeProvider = null;
            await window.Swal.fire({
                icon: 'success',
                title: 'Estatus actualizado',
                text: result.message || 'El estatus del proveedor se actualizó correctamente.',
                timer: 2000,
                showConfirmButton: false
            });
        } catch (error) {
            await showError('No se pudo cambiar el estatus', error);
        } finally {
            if (button) button.disabled = false;
        }
    }

    function goToHelpContext(context) {
        const helpContext = context === 'estado' ? 'estatus' : context;
        const slide = helpModalInstance.getSlideIndex(helpContext);
        if (slide > 0) helpModalInstance.goToSlide(slide);
    }

    function loadHelpModal(context) {
        if (helpModalInstance) {
            helpModalInstance.openModal();
            if (context) {
                window.setTimeout(function () {
                    goToHelpContext(context);
                }, 300);
            }
            return Promise.resolve();
        }
        if (helpLoadPromise) return helpLoadPromise;

        helpLoadPromise = fetch('assets/public/ayuda/proveedor.php')
            .then(function (response) {
                if (!response.ok) throw new Error('No se pudo cargar el contenido de ayuda.');
                return response.text();
            })
            .then(function (html) {
                if (!byId('modalAyuda')) {
                    const container = document.createElement('div');
                    container.innerHTML = html;
                    while (container.firstChild) document.body.appendChild(container.firstChild);
                }
                if (!document.querySelector('link[data-provider-help-style]')) {
                    const style = document.createElement('link');
                    style.rel = 'stylesheet';
                    style.href = 'assets/public/ayuda/css/modal.css';
                    style.dataset.providerHelpStyle = 'true';
                    document.head.appendChild(style);
                }
                return new Promise(function (resolve, reject) {
                    if (typeof window.inicializarModalAyudaUsuario === 'function') {
                        resolve();
                        return;
                    }
                    const script = document.createElement('script');
                    script.src = 'assets/public/ayuda/js/modal.js';
                    script.onload = resolve;
                    script.onerror = function () {
                        reject(new Error('No se pudo cargar el comportamiento del modal de ayuda.'));
                    };
                    document.body.appendChild(script);
                });
            })
            .then(function () {
                if (typeof window.inicializarModalAyudaUsuario !== 'function') {
                    throw new Error('El modal de ayuda no se pudo inicializar.');
                }
                helpModalInstance = window.inicializarModalAyudaUsuario();
                if (!helpModalInstance) {
                    throw new Error('No se pudo crear el modal de ayuda.');
                }
                helpModalInstance.openModal();
                if (context) {
                    window.setTimeout(function () {
                        goToHelpContext(context);
                    }, 300);
                }
            })
            .catch(async function (error) {
                helpLoadPromise = null;
                await showError('No se pudo abrir la ayuda', error);
            });
        return helpLoadPromise;
    }

    function initializeValidation() {
        form.querySelectorAll('input[name], textarea[name]').forEach(function (field) {
            if (field.name === 'id_proveedor') return;
            const rule = fieldRules[field.name];
            if (rule && rule.keypress) {
                field.addEventListener('keypress', function (event) {
                    if (event.ctrlKey || event.metaKey || event.altKey || event.key.length !== 1) return;
                    if (!rule.keypress.test(event.key)) event.preventDefault();
                });
            } else {
                field.addEventListener('keypress', function (event) {
                    if (event.ctrlKey || event.metaKey || event.altKey || event.key.length !== 1) return;
                    if (/[\u0000-\u001f\u007f]/.test(event.key)) event.preventDefault();
                });
            }
            field.addEventListener('keyup', function () {
                validateField(field);
            });
            field.addEventListener('input', function () {
                if (field.name === 'rif_proveedor' || field.name === 'rif_representante') {
                    field.value = field.value.toUpperCase();
                }
                validateField(field);
            });
        });
    }

    function blockProviderViewForRevokedAccess() {
        if (accessRevoked) return;
        accessRevoked = true;
        if (permissionPollTimer !== null) window.clearInterval(permissionPollTimer);
        modalIds.forEach(closeModal);
        window.Swal.fire({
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

    function applyProviderPermissions(nextPermissions) {
        if (accessRevoked) return;
        if (!nextPermissions.ingresar) {
            blockProviderViewForRevokedAccess();
            return;
        }
        const previousPermissions = providerPermissions;
        const lostConsult = previousPermissions.consultar && !nextPermissions.consultar;
        const gainedConsult = !previousPermissions.consultar && nextPermissions.consultar;
        providerPermissions = nextPermissions;

        if (lostConsult) {
            closeModal('providerDetailsModal');
            closeModal('providerDeleteModal');
            closeModal('providerStatusModal');
            if (byId('providerModal').style.display === 'block') closeModal('providerModal');
            clearProviderRecords();
        }
        if (gainedConsult) {
            window.location.reload();
            return;
        }
        if (previousPermissions.incluir && !nextPermissions.incluir &&
            byId('providerModal').style.display === 'block' && !isEditing()) {
            closeModal('providerModal');
        }
        if (previousPermissions.modificar && !nextPermissions.modificar) {
            if (byId('providerModal').style.display === 'block' && isEditing()) {
                closeModal('providerModal');
            }
            closeModal('providerStatusModal');
        }
        if (previousPermissions.eliminar && !nextPermissions.eliminar) {
            closeModal('providerDeleteModal');
        }
        renderProviderPermissions();
    }

    async function verifyProviderPermissions() {
        try {
            const permissions = await postProviderAction('permisos_tiempo_real');
            applyProviderPermissions(normalizePermissions(permissions));
        } catch (error) {
            console.error('No se pudieron verificar los permisos de Proveedores en tiempo real.', error);
        }
    }

    function initializeEvents() {
        form.addEventListener('submit', saveProvider);

        const includeButton = byId('btn-incluir-proveedor');
        if (includeButton) {
            includeButton.addEventListener('click', function () {
                openProviderModal(false);
            });
        }
        byId('confirmDeleteProvider').addEventListener('click', confirmDeleteProvider);
        byId('confirmProviderStatus').addEventListener('click', confirmProviderStatus);
        byId('filtro-estatus').addEventListener('change', applyProviderFilters);

        tableElement.addEventListener('click', function (event) {
            if (!(event.target instanceof Element)) return;
            const actionElement = event.target.closest('[data-provider-action]');
            if (!actionElement) return;
            const row = actionElement.closest('tr[data-id]');
            if (!row) return;
            const providerId = Number(row.dataset.id);
            const action = actionElement.dataset.providerAction;
            if (action === 'details' && providerPermissions.consultar) {
                viewProvider(providerId);
            } else if (action === 'edit' && providerPermissions.modificar) {
                openProviderModal(true, providerId);
            } else if (action === 'delete' && providerPermissions.eliminar) {
                openDeleteProvider(providerId, row);
            } else if (action === 'status' && providerPermissions.modificar) {
                openProviderStatus(providerId, actionElement, row);
            }
        });

        tableElement.addEventListener('keydown', function (event) {
            if (!(event.target instanceof Element) ||
                !event.target.matches('.status[data-provider-action="status"]') ||
                (event.key !== 'Enter' && event.key !== ' ')) return;
            event.preventDefault();
            event.target.click();
        });

        document.addEventListener('click', function (event) {
            if (!(event.target instanceof Element)) return;
            const closeButton = event.target.closest('[data-close-modal]');
            if (closeButton) {
                closeModal(closeButton.dataset.closeModal);
                return;
            }
            const helpButton = event.target.closest('.btn-ayuda, .btn-help');
            if (helpButton && !helpButton.closest('#modalAyuda')) {
                event.preventDefault();
                loadHelpModal(helpButton.dataset.contexto || '');
                return;
            }
            const modal = event.target.classList.contains('modal') ? event.target : null;
            if (modal && modalIds.includes(modal.id)) closeModal(modal.id);
        });

        document.addEventListener('keydown', function (event) {
            if (event.key === 'Escape') modalIds.forEach(closeModal);
        });
    }

    function initialize() {
        renderProviderPermissions();
        initializeValidation();
        initializeEvents();
        updateSummaryCards();
        applyProviderFilters();
        verifyProviderPermissions();
        permissionPollTimer = window.setInterval(verifyProviderPermissions, 10000);
    }

    if (document.readyState === 'loading') {
        document.addEventListener('DOMContentLoaded', initialize, { once: true });
    } else {
        initialize();
    }
})();
