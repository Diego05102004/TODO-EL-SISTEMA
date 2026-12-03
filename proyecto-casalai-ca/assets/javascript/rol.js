(function () {
    'use strict';

    const ENDPOINT = '?pagina=rol';
    const table = document.querySelector('.roles-table');
    const tbody = table ? table.tBodies[0] : null;
    const roleForm = document.getElementById('rolForm');
    const roleNameInput = document.getElementById('nombre_rol');
    const roleNameError = document.getElementById('snombre_rol');
    const roleHelpButton = document.querySelector('#rolModal .btn-help');
    const deleteModal = document.getElementById('deleteRolModal');
    const protectedNames = new Set(['superusuario', 'administrador', 'cliente']);
    const allowedRoleCharacter = /^[a-zA-Z0-9ÁÉÍÓÚÜÑáéíóúüñ\s.&'-]$/;
    const validRoleName = /^[a-zA-Z0-9ÁÉÍÓÚÜÑáéíóúüñ\s.&'-]{2,15}$/;
    let activeRoleId = null;
    let helpModalInstance = null;
    let helpLoadPromise = null;
    let permissionCache = null;

    if (!table || !tbody || !roleForm || !roleNameInput || !roleNameError || !deleteModal) return;

    function byId(id) {
        return document.getElementById(id);
    }

    function escapeHtml(value) {
        const element = document.createElement('span');
        element.textContent = value == null ? '' : String(value);
        return element.innerHTML;
    }

    function normalizeRoleName(value) {
        return String(value || '').replace(/\s+/g, ' ').trim();
    }

    function isProtectedRole(name) {
        return protectedNames.has(normalizeRoleName(name).replace(/\s/g, '').toLowerCase());
    }

    function getDataTable() {
        const $ = window.jQuery;
        if (!$ || !$.fn || !$.fn.DataTable || !$.fn.DataTable.isDataTable(table)) return null;
        return $(table).DataTable();
    }

    function buildRoleRow(role) {
        const id = escapeHtml(role.id_rol);
        const name = escapeHtml(role.nombre_rol);
        const protectedRole = isProtectedRole(role.nombre_rol);
        const actions = protectedRole
            ? '<button type="button" class="btn-action btn-permisos js-btn-permisos" data-id="' + id + '" title="Gestionar Permisos"><img src="assets/img/eye.svg"></button>' +
                ' <button class="btn-action btn-disabled" title="Rol Protegido"><img src="assets/img/circle-x.svg"></button>'
            : '<button type="button" class="btn-action btn-permisos js-btn-permisos" data-id="' + id + '" title="Gestionar Permisos"><img src="assets/img/eye.svg"></button>' +
                ' <button type="button" class="btn-action btn-modificar btn-edit js-btn-edit" data-id="' + id + '" title="Modificar Rol"><img src="assets/img/pencil.svg"></button>' +
                ' <button type="button" class="btn-action btn-eliminar btn-delete js-btn-delete" data-id="' + id + '" title="Eliminar Rol"><img src="assets/img/circle-x.svg"></button>';
        const template = document.createElement('template');
        template.innerHTML = '<tr data-id="' + id + '" data-nombre="' + name + '">' +
            '<td><span class="campo-texto">' + id + '</span></td>' +
            '<td><span class="campo-texto">' + name + '</span></td>' +
            '<td class="action-buttons">' + actions + '</td>' +
            '</tr>';
        return template.content.firstElementChild;
    }

    function getRoleRows(dataTable) {
        if (dataTable) return dataTable.rows().nodes().toArray();
        return Array.from(tbody.querySelectorAll('tr[data-id]'));
    }

    function findRoleRow(id, dataTable) {
        const idString = String(id);
        return getRoleRows(dataTable).find(function (row) {
            return row.dataset.id === idString;
        }) || null;
    }

    function syncRoleRow(role) {
        const dataTable = getDataTable();
        const row = buildRoleRow(role);
        const existingRow = findRoleRow(role.id_rol, dataTable);

        if (existingRow && dataTable) {
            dataTable.row(existingRow).remove();
            dataTable.row.add(row).draw(false);
        } else if (existingRow) {
            existingRow.replaceWith(row);
        } else if (dataTable) {
            dataTable.row.add(row).draw(false);
        } else {
            tbody.appendChild(row);
        }

        applyPermissions();
    }

    function removeRoleRow(id) {
        const dataTable = getDataTable();
        const row = findRoleRow(id, dataTable);
        if (!row) return;

        if (dataTable) dataTable.row(row).remove().draw(false);
        else row.remove();
    }

    async function postRoleAction(data) {
        const body = new URLSearchParams();
        Object.keys(data).forEach(function (key) {
            body.append(key, String(data[key]));
        });

        const response = await fetch(ENDPOINT, {
            method: 'POST',
            headers: {
                'X-Requested-With': 'XMLHttpRequest',
                'Content-Type': 'application/x-www-form-urlencoded; charset=UTF-8'
            },
            credentials: 'same-origin',
            body: body.toString()
        });

        let result;
        try {
            result = await response.json();
        } catch (error) {
            throw new Error('El servidor devolvió una respuesta inválida.');
        }
        if (!response.ok) {
            const requestError = new Error(result.message || 'No se pudo completar la operación.');
            requestError.response = result;
            throw requestError;
        }
        return result;
    }

    function getResponseMessage(result, fallback) {
        const fieldErrors = result && result.errors;
        if (fieldErrors && typeof fieldErrors === 'object') {
            if (fieldErrors.nombre_rol) {
                setNameError(String(fieldErrors.nombre_rol));
            }
            const messages = Object.values(fieldErrors).filter(Boolean).map(function (message) {
                return Array.isArray(message) ? message.join(' ') : String(message);
            });
            if (messages.length) return messages.join(' ');
        }
        return (result && (result.message || result.msg || result.error)) || fallback;
    }

    function setNameError(message) {
        roleNameError.textContent = message || '';
        roleNameInput.classList.toggle('is-invalid', Boolean(message));
        roleNameInput.classList.toggle('is-valid', !message && roleNameInput.value.trim() !== '');
        roleNameInput.setAttribute('aria-invalid', String(Boolean(message)));
    }

    function validateRoleName() {
        const value = normalizeRoleName(roleNameInput.value);
        let message = '';
        if (!value) {
            message = '*Este campo es obligatorio*';
        } else if (value.length < 2) {
            message = '*El nombre debe tener al menos 2 caracteres*';
        } else if (value.length > 15) {
            message = '*El nombre no puede superar los 15 caracteres*';
        } else if (!validRoleName.test(value)) {
            message = '*Use solo letras, números, espacios y los caracteres . & - \' *';
        }
        setNameError(message);
        return { valid: !message, message: message, value: value };
    }

    function showModal(id) {
        const modal = byId(id);
        if (!modal) return;
        modal.style.display = 'block';
        modal.setAttribute('aria-hidden', 'false');
        document.body.classList.add('modal-open');
    }

    function closeModal(id) {
        const modalId = id || 'rolModal';
        const modal = byId(modalId);
        if (modal) {
            modal.style.display = 'none';
            modal.setAttribute('aria-hidden', 'true');
        }
        const openModal = Array.from(document.querySelectorAll('#rolModal, #deleteRolModal')).some(function (element) {
            return element.style.display === 'block';
        });
        if (!openModal) document.body.classList.remove('modal-open');
    }

    function prepareRoleModal(action, role) {
        roleForm.reset();
        roleNameError.textContent = '';
        roleNameInput.classList.remove('is-valid', 'is-invalid');
        roleNameInput.removeAttribute('aria-invalid');
        roleForm.elements.accion.value = action;
        byId('rolId').value = role ? role.id_rol : '';
        roleNameInput.value = role ? role.nombre_rol : '';
        byId('modalTitle').textContent = action === 'modificar' ? 'Modificar Rol' : 'Incluir Rol';
        byId('modalSubtitle').textContent = action === 'modificar'
            ? 'Actualice el nombre del rol seleccionado'
            : 'Complete los datos para incluir un nuevo rol';
        roleForm.querySelector('.btn-save').innerHTML = action === 'modificar'
            ? '<i class="fas fa-check"></i> Modificar'
            : '<i class="fas fa-check"></i> Incluir';
        if (roleHelpButton) roleHelpButton.dataset.contexto = action === 'modificar' ? 'modificar' : 'registrar';
        showModal('rolModal');
        roleNameInput.focus();
    }

    function openModal(type) {
        prepareRoleModal(type === 'modificar' ? 'modificar' : 'registrar', null);
    }

    async function editRole(id) {
        window.Swal.fire({
            title: 'Cargando rol...',
            allowOutsideClick: false,
            didOpen: function () { window.Swal.showLoading(); }
        });
        try {
            const result = await postRoleAction({ accion: 'obtener_rol', id_rol: id });
            if (!result || !result.id_rol) {
                throw new Error(getResponseMessage(result, 'No se encontró el rol seleccionado.'));
            }
            window.Swal.close();
            prepareRoleModal('modificar', result);
        } catch (error) {
            window.Swal.close();
            await showError('No se pudo cargar el rol', error);
        }
    }

    function openDeleteRole(id, row) {
        activeRoleId = String(id);
        byId('deleteRolName').textContent = row ? row.dataset.nombre : '';
        showModal('deleteRolModal');
    }

    async function confirmDeleteRole() {
        const button = byId('confirmDeleteRol');
        button.disabled = true;
        try {
            const result = await postRoleAction({ accion: 'eliminar', id_rol: activeRoleId });
            if (!result || result.status !== 'success') {
                throw new Error(getResponseMessage(result, 'No se pudo eliminar el rol.'));
            }
            removeRoleRow(activeRoleId);
            closeModal('deleteRolModal');
            await window.Swal.fire({
                icon: 'success',
                title: 'Rol eliminado',
                text: 'El rol se eliminó correctamente.',
                confirmButtonText: 'Entendido'
            });
        } catch (error) {
            await showError('No se pudo eliminar el rol', error);
        } finally {
            button.disabled = false;
        }
    }

    async function saveRole(event) {
        if (event) event.preventDefault();
        const validation = validateRoleName();
        if (!validation.valid) {
            await window.Swal.fire({
                icon: 'error',
                title: 'Verifique el nombre del rol',
                text: validation.message.replace(/\*/g, '')
            });
            roleNameInput.focus();
            return;
        }

        roleNameInput.value = validation.value;
        const action = roleForm.elements.accion.value;
        const button = roleForm.querySelector('.btn-save');
        button.disabled = true;
        window.Swal.fire({
            title: action === 'modificar' ? 'Guardando cambios...' : 'Registrando rol...',
            allowOutsideClick: false,
            didOpen: function () { window.Swal.showLoading(); }
        });

        try {
            const result = await postRoleAction({
                accion: action,
                id_rol: byId('rolId').value,
                nombre_rol: roleNameInput.value
            });
            if (!result || result.status !== 'success') {
                throw new Error(getResponseMessage(
                    result,
                    action === 'modificar' ? 'No se pudo modificar el rol.' : 'No se pudo registrar el rol.'
                ));
            }

            if (!result.rol || !result.rol.id_rol || !result.rol.nombre_rol) {
                throw new Error('El servidor no devolvió los datos del rol para actualizar la tabla.');
            }
            syncRoleRow(result.rol);
            closeModal('rolModal');
            await window.Swal.fire({
                icon: 'success',
                title: action === 'modificar' ? 'Rol modificado' : 'Rol incluido',
                text: result.message || (action === 'modificar'
                    ? 'El rol se modificó correctamente.'
                    : 'El rol se incluyó correctamente.'),
                confirmButtonText: 'Entendido'
            });
        } catch (error) {
            const response = error.response;
            if (response) getResponseMessage(response, '');
            await showError(action === 'modificar' ? 'No se pudo modificar el rol' : 'No se pudo registrar el rol', error);
        } finally {
            window.Swal.close();
            button.disabled = false;
        }
    }

    function initializeValidation() {
        roleNameInput.addEventListener('keypress', function (event) {
            if (event.ctrlKey || event.metaKey || event.altKey || event.key.length !== 1) return;
            if (!allowedRoleCharacter.test(event.key)) {
                event.preventDefault();
                setNameError('*Use solo letras, números, espacios y los caracteres . & - \' *');
                return;
            }
            const replacesSelection = roleNameInput.selectionStart !== roleNameInput.selectionEnd;
            if (roleNameInput.value.length >= 15 && !replacesSelection) {
                event.preventDefault();
                setNameError('*El nombre no puede superar los 15 caracteres*');
            }
        });
        roleNameInput.addEventListener('input', function () {
            this.value = this.value.replace(/\s{2,}/g, ' ');
            validateRoleName();
        });
        roleNameInput.addEventListener('keyup', validateRoleName);
        roleNameInput.addEventListener('blur', validateRoleName);
        roleForm.addEventListener('submit', saveRole);
    }

    function isPermissionGranted(value) {
        return value === true || value === 1 || value === '1' || value === 'true';
    }

    function applyPermissions() {
        if (!permissionCache) return;
        const wrapper = table.closest('.dataTables_wrapper, .dt-container') || table;
        const canConsult = isPermissionGranted(permissionCache.consultar);
        wrapper.style.display = canConsult ? '' : 'none';

        let message = byId('mensaje-permiso-rol');
        if (!canConsult) {
            if (!message) {
                message = document.createElement('p');
                message.id = 'mensaje-permiso-rol';
                message.className = 'text-danger text-center';
                message.textContent = 'No tiene permiso para consultar los roles.';
                wrapper.parentElement.insertBefore(message, wrapper);
            }
        } else if (message) {
            message.remove();
        }

        document.querySelectorAll('.js-btn-add-rol').forEach(function (button) {
            button.style.display = isPermissionGranted(permissionCache.incluir) ? '' : 'none';
        });
        document.querySelectorAll('.js-btn-edit').forEach(function (button) {
            button.style.display = isPermissionGranted(permissionCache.modificar) ? '' : 'none';
        });
        document.querySelectorAll('.js-btn-delete').forEach(function (button) {
            button.style.display = isPermissionGranted(permissionCache.eliminar) ? '' : 'none';
        });
    }

    async function checkPermissions() {
        try {
            permissionCache = await postRoleAction({ accion: 'permisos_tiempo_real' });
            applyPermissions();
        } catch (error) {
            console.error('Error al verificar los permisos del módulo Roles:', error);
        }
    }

    function ensureHelpStyle() {
        if (document.querySelector('link[href*="ayuda/css/modal.css"]')) return Promise.resolve();
        return new Promise(function (resolve, reject) {
            const style = document.createElement('link');
            style.rel = 'stylesheet';
            style.href = 'assets/public/ayuda/css/modal.css';
            style.addEventListener('load', resolve, { once: true });
            style.addEventListener('error', function () {
                reject(new Error('No se pudieron cargar los estilos de ayuda.'));
            }, { once: true });
            document.head.appendChild(style);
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
                reject(new Error('No se pudo cargar el comportamiento de la ayuda.'));
            }, { once: true });
            if (!existingScript) document.body.appendChild(script);
        });
    }

    function openHelp(context) {
        helpModalInstance.openModal();
        if (context) {
            window.setTimeout(function () {
                const slide = helpModalInstance.getSlideIndex(context);
                if (slide > 0) helpModalInstance.goToSlide(slide);
            }, 300);
        }
    }

    async function loadHelpModal(context) {
        if (helpModalInstance) {
            openHelp(context);
            return;
        }
        if (helpLoadPromise) {
            await helpLoadPromise;
            if (helpModalInstance) openHelp(context);
            return;
        }

        helpLoadPromise = (async function () {
            await ensureHelpStyle();
            if (!byId('modalAyuda')) {
                const response = await fetch('assets/public/ayuda/rolypermisos.php', {
                    credentials: 'same-origin'
                });
                if (!response.ok) throw new Error('No se pudo cargar el contenido de ayuda.');
                const html = await response.text();
                document.body.insertAdjacentHTML('beforeend', html);
            }
            await ensureHelpScript();
            if (typeof window.inicializarModalAyudaUsuario !== 'function') {
                throw new Error('No se pudo inicializar el modal de ayuda.');
            }
            helpModalInstance = window.inicializarModalAyudaUsuario();
        })();

        try {
            await helpLoadPromise;
            openHelp(context);
        } catch (error) {
            console.error('Error al cargar la ayuda de Roles:', error);
            await showError('No se pudo abrir la ayuda', error);
        } finally {
            helpLoadPromise = null;
        }
    }

    async function showError(title, error) {
        const message = error && error.message ? error.message : 'Intente nuevamente.';
        if (window.Swal) {
            await window.Swal.fire({
                icon: 'error',
                title: title,
                text: message,
                confirmButtonText: 'Entendido'
            });
        } else {
            console.error(title + ': ' + message);
        }
    }

    document.addEventListener('click', function (event) {
        if (!(event.target instanceof Element)) return;

        const helpButton = event.target.closest('.btn-ayuda, .btn-help, .btn-ayuda-modal');
        if (helpButton) {
            event.preventDefault();
            loadHelpModal(helpButton.dataset.contexto || '');
            return;
        }

        const closeButton = event.target.closest('[data-close-modal]');
        if (closeButton) {
            closeModal(closeButton.dataset.closeModal);
            return;
        }

        const addButton = event.target.closest('.js-btn-add-rol');
        if (addButton) {
            openModal('registrar');
            return;
        }

        const editButton = event.target.closest('.js-btn-edit');
        const deleteButton = event.target.closest('.js-btn-delete');
        const permissionButton = event.target.closest('.js-btn-permisos');
        if (editButton) {
            editRole(editButton.dataset.id);
        } else if (deleteButton) {
            openDeleteRole(deleteButton.dataset.id, deleteButton.closest('tr'));
        } else if (permissionButton) {
            const params = new URLSearchParams({ pagina: 'permiso', id_rol: permissionButton.dataset.id });
            window.location.href = '?' + params.toString();
        }

        if (event.target.classList.contains('modal-container')) {
            closeModal(event.target.id);
        }
    });

    document.addEventListener('keydown', function (event) {
        if (event.key === 'Escape') {
            closeModal('rolModal');
            closeModal('deleteRolModal');
        }
    });

    byId('confirmDeleteRol').addEventListener('click', confirmDeleteRole);
    initializeValidation();
    checkPermissions();
    window.setInterval(checkPermissions, 10000);
    window.openModal = openModal;
    window.closeModal = closeModal;
    window.saveRol = saveRole;
})();
