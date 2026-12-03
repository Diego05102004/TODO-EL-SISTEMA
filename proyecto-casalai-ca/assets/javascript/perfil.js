(function () {
    'use strict';

    const endpoint = '?pagina=perfil';
    const emailPattern = /^[A-Za-z0-9._%+\-ÁÉÍÓÚáéíóúñÑ]+@(gmail\.com|outlook\.com|yahoo\.com|icloud\.com)$/i;
    const namePattern = /^[a-zA-ZÁÉÍÓÚÑáéíóúüÜ\s]{2,50}$/;
    const usernamePattern = /^[a-zA-Z0-9_]{4,20}$/;
    const passwordPattern = /^(?=.*[A-Z])(?=.*[a-z])(?=.*\d).{6,100}$/;
    const phonePattern = /^\d{4}-\d{3}-\d{4}$/;

    function setError(id, message) {
        const element = document.getElementById(id);
        if (element) element.textContent = message || '';
    }

    function showAlert(options) {
        if (window.Swal && typeof window.Swal.fire === 'function') {
            return window.Swal.fire(options);
        }
        window.alert(options.text || options.title || 'Ocurrió un error');
        return Promise.resolve({ isConfirmed: true });
    }

    function normalizeSpaces(value) {
        return String(value || '').replace(/\s{2,}/g, ' ').trim();
    }

    function validateField(input, pattern, errorId, message, optional) {
        const value = input.value.trim();
        const valid = optional && value === '' ? true : pattern.test(value);
        setError(errorId, valid ? '' : message);
        return valid;
    }

    function showServerErrors(errors) {
        if (!errors || typeof errors !== 'object') return;

        const errorTargets = {
            username: 'susername',
            nombre: 'snombres',
            nombres: 'snombres',
            apellido: 'sapellidos',
            apellidos: 'sapellidos',
            telefono: 'stelefono',
            correo: 'snew_email',
            clave: 'snew_password'
        };
        Object.keys(errors).forEach((key) => {
            if (errorTargets[key]) setError(errorTargets[key], errors[key]);
        });
    }

    async function postPerfil(formData) {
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
            throw new Error('El servidor devolvió una respuesta inválida.');
        }

        if (!response.ok || !data || typeof data.status !== 'string') {
            throw new Error(data && data.message ? data.message : 'No se pudo completar la solicitud.');
        }
        return data;
    }

    let saving = false;
    async function submitProfile(formData, options) {
        if (saving) return;
        saving = true;
        options = options || {};

        if (window.Swal && typeof window.Swal.fire === 'function') {
            window.Swal.fire({
                title: 'Procesando...',
                text: 'Por favor espere',
                allowOutsideClick: false,
                didOpen: () => window.Swal.showLoading()
            });
        }

        try {
            const data = await postPerfil(formData);
            if (window.Swal && typeof window.Swal.close === 'function') window.Swal.close();

            if (data.status === 'success') {
                await showAlert({
                    icon: 'success',
                    title: '¡Éxito!',
                    text: data.message || 'Operación completada',
                    timer: 1800,
                    showConfirmButton: false
                });
                if (typeof options.onSuccess === 'function') options.onSuccess(data);
                if (options.reload !== false) window.location.reload();
                return;
            }

            if (data.status === 'info') {
                await showAlert({ icon: 'info', title: 'Información', text: data.message || '' });
                return;
            }

            showServerErrors(data.errors);
            await showAlert({
                icon: 'error',
                title: 'Error',
                text: data.message || 'No se pudo completar la operación'
            });
        } catch (error) {
            console.error('Error al actualizar el perfil:', error);
            if (window.Swal && typeof window.Swal.close === 'function') window.Swal.close();
            await showAlert({ icon: 'error', title: 'Error', text: error.message });
        } finally {
            saving = false;
        }
    }

    function askCurrentPassword(title, text) {
        if (!window.Swal || typeof window.Swal.fire !== 'function') {
            return Promise.resolve({ isConfirmed: false });
        }
        return window.Swal.fire({
            title,
            text,
            input: 'password',
            inputAttributes: { autocapitalize: 'off', autocorrect: 'off', autocomplete: 'current-password' },
            showCancelButton: true,
            confirmButtonText: 'Confirmar',
            cancelButtonText: 'Cancelar',
            confirmButtonColor: '#2196F3',
            cancelButtonColor: '#6c757d',
            inputValidator: (value) => value ? undefined : 'La contraseña es requerida'
        });
    }

    function initializePersonalForm() {
        const button = document.getElementById('btn-edit-personal');
        const form = document.getElementById('form-personal');
        const display = document.getElementById('personal-info-display') ||
            (button ? button.closest('.info-display') : null);
        const legacyContainer = document.getElementById('personal-edit-form');
        const formContainer = legacyContainer || form;
        const cancel = document.getElementById('btn-cancel-personal');
        const names = document.getElementById('nombres');
        const surnames = document.getElementById('apellidos');
        const phone = document.getElementById('telefono');
        const username = document.getElementById('username');

        if (!button || !form || !display || !formContainer || !names || !surnames || !phone) return;

        button.addEventListener('click', () => {
            display.style.display = 'none';
            formContainer.style.display = 'block';
            button.style.display = 'none';
        });

        if (cancel) {
            cancel.addEventListener('click', () => {
                form.reset();
                formContainer.style.display = 'none';
                display.style.display = '';
                button.style.display = '';
                ['susername', 'snombres', 'sapellidos', 'stelefono'].forEach((id) => setError(id, ''));
            });
        }

        [names, surnames].forEach((input) => {
            const errorId = input === names ? 'snombres' : 'sapellidos';
            input.addEventListener('input', () => {
                input.value = input.value.replace(/[^a-zA-ZÁÉÍÓÚÑáéíóúüÜ\s]/g, '');
                input.value = input.value.replace(/\s{2,}/g, ' ');
                validateField(input, namePattern, errorId, '*Solo letras, de 2 a 50 caracteres*');
            });
            input.addEventListener('blur', () => {
                input.value = normalizeSpaces(input.value);
                validateField(input, namePattern, errorId, '*Solo letras, de 2 a 50 caracteres*');
            });
        });

        phone.addEventListener('input', () => {
            let digits = phone.value.replace(/\D/g, '').slice(0, 11);
            if (digits.length > 7) {
                digits = `${digits.slice(0, 4)}-${digits.slice(4, 7)}-${digits.slice(7)}`;
            } else if (digits.length > 4) {
                digits = `${digits.slice(0, 4)}-${digits.slice(4)}`;
            }
            phone.value = digits;
            validateField(phone, phonePattern, 'stelefono', '*Formato válido: 0400-000-0000*', true);
        });
        phone.addEventListener('blur', () => {
            validateField(phone, phonePattern, 'stelefono', '*Formato válido: 0400-000-0000*', true);
        });

        if (username) {
            username.addEventListener('input', () => {
                username.value = username.value.replace(/[^a-zA-Z0-9_]/g, '');
                validateField(
                    username,
                    usernamePattern,
                    'susername',
                    '*El usuario debe tener entre 4 y 20 caracteres alfanuméricos*'
                );
            });
        }

        form.addEventListener('submit', async (event) => {
            event.preventDefault();
            const validNames = validateField(names, namePattern, 'snombres', '*Solo letras, de 2 a 50 caracteres*');
            const validSurnames = validateField(surnames, namePattern, 'sapellidos', '*Solo letras, de 2 a 50 caracteres*');
            const validPhone = validateField(phone, phonePattern, 'stelefono', '*Formato válido: 0400-000-0000*', true);
            const validUsername = !username || validateField(
                username,
                usernamePattern,
                'susername',
                '*El usuario debe tener entre 4 y 20 caracteres alfanuméricos*'
            );

            if (!validNames || !validSurnames || !validPhone || !validUsername) {
                await showAlert({ icon: 'error', title: 'Verifique los datos', text: 'Hay campos con formato inválido.' });
                return;
            }

            const confirmation = await askCurrentPassword(
                'Confirmar cambios',
                'Ingresa tu contraseña actual para confirmar los cambios:'
            );
            if (!confirmation.isConfirmed) return;

            const formData = new FormData();
            formData.append('tipo', 'personal');
            if (username) formData.append('username', username.value.trim());
            formData.append('nombres', normalizeSpaces(names.value));
            formData.append('apellidos', normalizeSpaces(surnames.value));
            formData.append('telefono', phone.value.trim());
            formData.append('clave_actual', confirmation.value);
            await submitProfile(formData);
        });
    }

    function initializeEmailForm() {
        const button = document.getElementById('btn-change-email');
        const form = document.getElementById('form-email');
        const legacyContainer = document.getElementById('email-change-form');
        const formContainer = legacyContainer || form;
        const cancel = document.getElementById('btn-cancel-email');
        const newEmail = document.getElementById('new_email');
        const emailCard = button ? button.closest('.security-item') : null;

        if (!button || !form || !formContainer || !newEmail) return;

        button.addEventListener('click', () => {
            if (emailCard) emailCard.style.display = 'none';
            else button.style.display = 'none';
            formContainer.style.display = 'block';
            newEmail.focus();
        });

        if (cancel) {
            cancel.addEventListener('click', () => {
                form.reset();
                formContainer.style.display = 'none';
                if (emailCard) emailCard.style.display = '';
                else button.style.display = '';
                setError('snew_email', '');
            });
        }

        newEmail.addEventListener('input', () => {
            validateField(
                newEmail,
                emailPattern,
                'snew_email',
                '*Debe ser un correo @gmail.com, @outlook.com, @yahoo.com o @icloud.com*'
            );
        });

        form.addEventListener('submit', async (event) => {
            event.preventDefault();
            const password = document.getElementById('password_email');
            const validEmail = validateField(
                newEmail,
                emailPattern,
                'snew_email',
                '*Debe ser un correo @gmail.com, @outlook.com, @yahoo.com o @icloud.com*'
            );
            if (!validEmail || !password || !password.value) {
                await showAlert({
                    icon: 'error',
                    title: 'Datos incompletos',
                    text: validEmail ? 'La contraseña actual es obligatoria.' : 'Ingrese un correo válido.'
                });
                return;
            }

            const formData = new FormData();
            formData.append('tipo', 'email');
            formData.append('new_email', newEmail.value.trim());
            formData.append('password', password.value);
            await submitProfile(formData);
        });
    }

    function initializePasswordForm() {
        const button = document.getElementById('btn-change-password');
        const form = document.getElementById('form-password');
        const legacyContainer = document.getElementById('password-change-form');
        const formContainer = legacyContainer || form;
        const cancel = document.getElementById('btn-cancel-password');
        const currentPassword = document.getElementById('current_password');
        const newPassword = document.getElementById('new_password');
        const confirmPassword = document.getElementById('confirm_password');
        const passwordCard = button ? button.closest('.security-item') : null;

        if (!button || !form || !formContainer || !currentPassword || !newPassword || !confirmPassword) return;

        function validateNewPassword() {
            return validateField(
                newPassword,
                passwordPattern,
                'snew_password',
                '*Debe tener al menos 6 caracteres, una mayúscula, una minúscula y un número*'
            );
        }

        function validateConfirmation() {
            const valid = confirmPassword.value === newPassword.value;
            setError('sconfirm_password', valid ? '' : '*Las contraseñas no coinciden*');
            return valid;
        }

        button.addEventListener('click', () => {
            if (passwordCard) passwordCard.style.display = 'none';
            else button.style.display = 'none';
            formContainer.style.display = 'block';
            currentPassword.focus();
        });

        if (cancel) {
            cancel.addEventListener('click', () => {
                form.reset();
                formContainer.style.display = 'none';
                if (passwordCard) passwordCard.style.display = '';
                else button.style.display = '';
                setError('snew_password', '');
                setError('sconfirm_password', '');
            });
        }

        newPassword.addEventListener('input', () => {
            validateNewPassword();
            if (confirmPassword.value) validateConfirmation();
        });
        confirmPassword.addEventListener('input', validateConfirmation);

        form.addEventListener('submit', async (event) => {
            event.preventDefault();
            if (!currentPassword.value) {
                await showAlert({ icon: 'error', title: 'Error', text: 'La contraseña actual es obligatoria.' });
                currentPassword.focus();
                return;
            }
            if (!validateNewPassword()) {
                await showAlert({
                    icon: 'error',
                    title: 'Contraseña inválida',
                    text: 'Debe tener al menos 6 caracteres, una mayúscula, una minúscula y un número.'
                });
                newPassword.focus();
                return;
            }
            if (!validateConfirmation()) {
                await showAlert({ icon: 'error', title: 'Error', text: 'Las contraseñas nuevas no coinciden.' });
                confirmPassword.focus();
                return;
            }
            if (newPassword.value === currentPassword.value) {
                await showAlert({ icon: 'error', title: 'Error', text: 'La nueva contraseña no puede ser igual a la actual.' });
                return;
            }

            const formData = new FormData();
            formData.append('tipo', 'password');
            formData.append('current_password', currentPassword.value);
            formData.append('new_password', newPassword.value);
            formData.append('confirm_password', confirmPassword.value);

            await submitProfile(formData, {
                reload: false,
                onSuccess: () => {
                    form.reset();
                    formContainer.style.display = 'none';
                    if (passwordCard) passwordCard.style.display = '';
                    else button.style.display = '';
                    setError('snew_password', '');
                    setError('sconfirm_password', '');
                }
            });
        });
    }

    function initializeAvatarModal() {
        const modal = document.getElementById('avatarModal');
        const openButton = document.getElementById('btn-change-avatar');
        const closeButton = document.getElementById('closeAvatarModal');
        const cancelButton = document.getElementById('btn-cancel-avatar');
        const saveButton = document.getElementById('btn-save-avatar');
        const form = document.getElementById('form-avatar');
        const fileInput = document.getElementById('foto_perfil');
        const preview = document.getElementById('avatarPreview');

        if (!modal || !openButton || !form || !fileInput || !preview) return;
        const originalPreview = preview.innerHTML;

        function closeModal() {
            modal.style.display = 'none';
            form.reset();
            preview.innerHTML = originalPreview;
            setError('sfoto_perfil', '');
        }

        openButton.addEventListener('click', () => {
            preview.innerHTML = originalPreview;
            modal.style.display = 'block';
        });
        if (closeButton) closeButton.addEventListener('click', closeModal);
        if (cancelButton) cancelButton.addEventListener('click', closeModal);
        window.addEventListener('click', (event) => {
            if (event.target === modal) closeModal();
        });

        fileInput.addEventListener('change', () => {
            const file = fileInput.files && fileInput.files[0];
            setError('sfoto_perfil', '');
            if (!file) return;
            if (file.size > 2 * 1024 * 1024) {
                setError('sfoto_perfil', '*La imagen debe ser menor a 2MB*');
                fileInput.value = '';
                return;
            }

            const reader = new FileReader();
            reader.onload = () => {
                const image = document.createElement('img');
                image.src = String(reader.result);
                image.alt = 'Vista previa';
                image.className = 'avatar-preview-img';
                preview.replaceChildren(image);
            };
            reader.onerror = () => {
                console.error('No se pudo leer la imagen de perfil.');
                setError('sfoto_perfil', '*No se pudo cargar la imagen seleccionada*');
            };
            reader.readAsDataURL(file);
        });

        async function saveAvatar() {
            const file = fileInput.files && fileInput.files[0];
            if (!file) {
                setError('sfoto_perfil', '*Debe seleccionar una imagen*');
                await showAlert({ icon: 'error', title: 'Error', text: 'Debes seleccionar una imagen.' });
                return;
            }

            const confirmation = await askCurrentPassword(
                'Confirmar cambio de foto',
                'Ingresa tu contraseña actual para cambiar la foto de perfil:'
            );
            if (!confirmation.isConfirmed) return;

            const formData = new FormData();
            formData.append('tipo', 'avatar');
            formData.append('foto_perfil', file);
            formData.append('clave_actual', confirmation.value);
            await submitProfile(formData, { reload: true });
        }

        if (saveButton) saveButton.addEventListener('click', saveAvatar);
        form.addEventListener('submit', (event) => {
            event.preventDefault();
            saveAvatar();
        });
    }

    function loadHelpResource(type, url) {
        const selector = type === 'css'
            ? 'link[href*="ayuda/css/modal.css"]'
            : 'script[src*="ayuda/js/modal.js"]';
        if (document.querySelector(selector)) return Promise.resolve();

        return new Promise((resolve, reject) => {
            const resource = document.createElement(type === 'css' ? 'link' : 'script');
            if (type === 'css') {
                resource.rel = 'stylesheet';
                resource.href = url;
            } else {
                resource.src = url;
            }
            resource.onload = resolve;
            resource.onerror = () => reject(new Error(`No se pudo cargar ${url}`));
            document.head.appendChild(resource);
        });
    }

    async function openHelpModal() {
        try {
            await loadHelpResource('css', 'assets/public/ayuda/css/modal.css');
            if (!document.getElementById('modalAyuda')) {
                const response = await fetch('assets/public/ayuda/perfil.php', { credentials: 'same-origin' });
                if (!response.ok) throw new Error(`No se pudo cargar la ayuda (${response.status}).`);
                document.body.insertAdjacentHTML('beforeend', await response.text());
            }
            await loadHelpResource('js', 'assets/public/ayuda/js/modal.js');

            if (typeof window.inicializarModalAyudaUsuario !== 'function') {
                throw new Error('La función del modal de ayuda no está disponible.');
            }
            const modal = window.inicializarModalAyudaUsuario();
            document.body.style.overflow = '';
            modal.openModal();
        } catch (error) {
            console.error('Error al cargar la ayuda del perfil:', error);
            await showAlert({ icon: 'error', title: 'Error', text: 'No se pudo cargar el contenido de ayuda.' });
        }
    }

    const helpButton = document.getElementById('btn-ayuda-perfil') || document.querySelector('.btn-ayuda');
    if (helpButton) {
        helpButton.addEventListener('click', (event) => {
            event.preventDefault();
            openHelpModal();
        });
    }

    initializePersonalForm();
    initializeEmailForm();
    initializePasswordForm();
    initializeAvatarModal();
})();
