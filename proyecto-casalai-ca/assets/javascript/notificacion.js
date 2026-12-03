(function () {
    'use strict';

    const lista = document.getElementById('notif-page-list');
    if (!lista) return;

    const state = {
        notificaciones: [],
        filtro: 'all',
        busqueda: ''
    };

    const endpoint = '?pagina=notificacion&accion=';
    const escaped = (value) => String(value == null ? '' : value)
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;')
        .replace(/"/g, '&quot;')
        .replace(/'/g, '&#039;');

    function esLeida(notificacion) {
        const estado = String(notificacion.estado || '').toLowerCase();
        return notificacion.leido === true || Number(notificacion.leido) === 1 ||
            notificacion.leida === true || Number(notificacion.leida) === 1 ||
            estado === 'leido' || estado === 'leída' || estado === '1';
    }

    function esImportante(notificacion) {
        return String(notificacion.prioridad || '').trim().toLowerCase() === 'alta';
    }

    function prioridadClass(prioridad) {
        const normalized = String(prioridad || '').trim().toLowerCase();
        return ['alta', 'media', 'baja', 'urgente'].includes(normalized) ? normalized : 'baja';
    }

    function formatDate(value) {
        if (!value) return 'Fecha no disponible';

        const dateString = String(value).trim();
        const localDateTime = dateString.match(/^(\d{4})-(\d{2})-(\d{2})[ T](\d{2}):(\d{2})(?::(\d{2}))?/);
        const displayDateTime = dateString.match(/^(\d{2})\/(\d{2})\/(\d{4})[ ,]+(\d{1,2}):(\d{2})(?::(\d{2}))?\s*(AM|PM)?$/i);
        let date;

        if (localDateTime && !/(?:Z|[+-]\d{2}:?\d{2})$/i.test(dateString)) {
            date = new Date(
                Number(localDateTime[1]),
                Number(localDateTime[2]) - 1,
                Number(localDateTime[3]),
                Number(localDateTime[4]),
                Number(localDateTime[5]),
                Number(localDateTime[6] || 0)
            );
        } else if (displayDateTime) {
            let hours = Number(displayDateTime[4]);
            if (displayDateTime[7]) {
                hours = (hours % 12) + (displayDateTime[7].toUpperCase() === 'PM' ? 12 : 0);
            }
            date = new Date(
                Number(displayDateTime[3]),
                Number(displayDateTime[2]) - 1,
                Number(displayDateTime[1]),
                hours,
                Number(displayDateTime[5]),
                Number(displayDateTime[6] || 0)
            );
        } else {
            date = new Date(dateString.replace(' ', 'T'));
        }

        if (Number.isNaN(date.getTime())) {
            console.error('No se pudo interpretar la fecha de notificación:', value);
            return 'Fecha no disponible';
        }

        const pad = (number) => String(number).padStart(2, '0');
        const hours = date.getHours();
        return `${pad(date.getDate())}/${pad(date.getMonth() + 1)}/${date.getFullYear()} ` +
            `${pad(hours % 12 || 12)}:${pad(date.getMinutes())} ${hours >= 12 ? 'PM' : 'AM'}`;
    }

    function sortByNewest() {
        state.notificaciones.sort((a, b) => {
            const idA = Number(a.id_notificacion || a.id || 0);
            const idB = Number(b.id_notificacion || b.id || 0);
            return idB - idA;
        });
    }

    function upsertNotificacion(notificacion) {
        if (!notificacion || typeof notificacion !== 'object') return;

        const id = String(notificacion.id_notificacion || notificacion.id || '');
        if (!id) {
            console.error('Notificación recibida sin identificador:', notificacion);
            return;
        }

        const index = state.notificaciones.findIndex((item) =>
            String(item.id_notificacion || item.id || '') === id
        );
        if (index === -1) {
            state.notificaciones.push(notificacion);
        } else {
            state.notificaciones[index] = Object.assign({}, state.notificaciones[index], notificacion);
        }
    }

    function actualizarContadores() {
        const total = state.notificaciones.length;
        const noLeidas = state.notificaciones.filter((item) => !esLeida(item)).length;
        const importantes = state.notificaciones.filter(esImportante).length;
        const porcentajeNoLeidas = total ? Math.round((noLeidas / total) * 100) : 0;
        const porcentajeImportantes = total ? Math.round((importantes / total) * 100) : 0;

        const countUnread = document.getElementById('notif-count-unread');
        const countImportant = document.getElementById('notif-count-important');
        const unreadCircle = document.getElementById('notif-pct-unread');
        const importantCircle = document.getElementById('notif-pct-important');
        const unreadLabel = document.getElementById('notif-pct-unread-label');
        const importantLabel = document.getElementById('notif-pct-important-label');

        if (countUnread) countUnread.textContent = noLeidas;
        if (countImportant) countImportant.textContent = importantes;
        if (unreadCircle) unreadCircle.setAttribute('stroke-dasharray', `${porcentajeNoLeidas}, 100`);
        if (importantCircle) importantCircle.setAttribute('stroke-dasharray', `${porcentajeImportantes}, 100`);
        if (unreadLabel) unreadLabel.textContent = `${porcentajeNoLeidas}%`;
        if (importantLabel) importantLabel.textContent = `${porcentajeImportantes}%`;

        const markAllButton = document.getElementById('btn-marcar-todas');
        if (markAllButton) markAllButton.disabled = noLeidas === 0;
    }

    function renderNotificacion(notificacion) {
        const id = String(notificacion.id_notificacion || notificacion.id || '');
        const tipo = String(notificacion.tipo || 'general').trim().toLowerCase();
        const prioridad = prioridadClass(notificacion.prioridad);
        const leida = esLeida(notificacion);
        const iconos = {
            pago: 'fa-credit-card',
            despacho: 'fa-truck',
            sistema: 'fa-cog',
            alerta: 'fa-exclamation-triangle',
            general: 'fa-bell'
        };
        const fecha = notificacion.fecha_hora || notificacion.fecha_creacion || notificacion.fecha_formateada;
        const mensaje = String(notificacion.mensaje || 'Sin descripción');

        return `
            <article class="notification-item ${leida ? 'read' : 'unread'}${esImportante(notificacion) ? ' important' : ''}"
                     data-id="${escaped(id)}" data-tipo="${escaped(tipo)}">
                <div class="notification-icon">
                    <div class="icon-container"><i class="fas ${iconos[tipo] || iconos.general}"></i></div>
                    ${leida ? '' : '<span class="unread-dot"></span>'}
                </div>
                <div class="notification-content">
                    <div class="notification-header">
                        <h4>${escaped(notificacion.titulo || 'Notificación sin título')}</h4>
                        <div class="notif-meta">
                            <span class="prio-badge prio-${prioridad}">${escaped(notificacion.prioridad || 'Baja')}</span>
                            <time class="notification-time">${escaped(formatDate(fecha))}</time>
                        </div>
                    </div>
                    <p>${escaped(mensaje)}</p>
                    ${leida ? '' : `
                        <div class="notification-actions">
                            <button type="button" class="btn-notification-action btn-marcar-leida" data-id="${escaped(id)}">
                                <i class="fas fa-check"></i> Marcar como leída
                            </button>
                        </div>`}
                </div>
            </article>`;
    }

    function renderLista() {
        const query = state.busqueda.trim().toLocaleLowerCase();
        const visible = state.notificaciones.filter((notificacion) => {
            if (state.filtro === 'unread' && esLeida(notificacion)) return false;
            if (state.filtro === 'important' && !esImportante(notificacion)) return false;
            if (!query) return true;
            const texto = `${notificacion.titulo || ''} ${notificacion.mensaje || ''}`.toLocaleLowerCase();
            return texto.includes(query);
        });

        if (!visible.length) {
            lista.innerHTML = `
                <div class="notif-empty">
                    <i class="fas fa-bell-slash"></i>
                    <p>${state.notificaciones.length ? 'No se encontraron notificaciones.' : 'No hay notificaciones para mostrar'}</p>
                </div>`;
        } else {
            lista.innerHTML = visible.map(renderNotificacion).join('');
        }
        actualizarContadores();
    }

    async function requestJson(url, options) {
        const response = await fetch(url, options);
        const data = await response.json();
        if (!response.ok || !data || data.exito !== true) {
            throw new Error(data && data.mensaje ? data.mensaje : `Error de solicitud (${response.status})`);
        }
        return data;
    }

    async function cargarNotificaciones() {
        try {
            const response = await requestJson(`${endpoint}listar`);
            if (!Array.isArray(response.data)) {
                throw new Error('La respuesta de notificaciones no contiene una lista válida.');
            }
            response.data.forEach(upsertNotificacion);
            sortByNewest();
            renderLista();
        } catch (error) {
            console.error('Error al cargar las notificaciones:', error);
            lista.innerHTML = `
                <div class="notif-empty">
                    <i class="fas fa-exclamation-triangle"></i>
                    <p>No se pudieron cargar las notificaciones. ${escaped(error.message)}</p>
                </div>`;
        }
    }

    async function marcarLeida(id, button) {
        if (!id) return;
        if (button) button.disabled = true;

        try {
            await requestJson(`${endpoint}marcar_leida`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/x-www-form-urlencoded; charset=UTF-8' },
                body: new URLSearchParams({ id_notificacion: id })
            });
            const notification = state.notificaciones.find((item) =>
                String(item.id_notificacion || item.id || '') === String(id)
            );
            if (notification) notification.leido = 1;
            renderLista();
        } catch (error) {
            console.error('Error al marcar la notificación como leída:', error);
            if (button) button.disabled = false;
            mostrarAlerta('No se pudo marcar la notificación como leída.', 'error');
        }
    }

    async function marcarTodasLeidas() {
        const button = document.getElementById('btn-marcar-todas');
        if (button) button.disabled = true;

        try {
            await requestJson(`${endpoint}marcar_todas_leidas`, { method: 'POST' });
            state.notificaciones.forEach((notification) => { notification.leido = 1; });
            renderLista();
            mostrarAlerta('Todas las notificaciones fueron marcadas como leídas.', 'success');
        } catch (error) {
            console.error('Error al marcar todas las notificaciones como leídas:', error);
            if (button) button.disabled = false;
            mostrarAlerta('No se pudieron marcar todas las notificaciones como leídas.', 'error');
        }
    }

    function mostrarAlerta(mensaje, icono) {
        if (window.Swal && typeof window.Swal.fire === 'function') {
            window.Swal.fire({ icon: icono, text: mensaje });
        } else {
            window.alert(mensaje);
        }
    }

    function cargarRecursoAyuda(tipo, url) {
        const selector = tipo === 'css' ? 'link[href*="ayuda/css/modal.css"]' : 'script[src*="ayuda/js/modal.js"]';
        if (document.querySelector(selector)) return Promise.resolve();

        return new Promise((resolve, reject) => {
            const resource = document.createElement(tipo === 'css' ? 'link' : 'script');
            if (tipo === 'css') {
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

    async function abrirAyuda() {
        try {
            await cargarRecursoAyuda('css', 'assets/public/ayuda/css/modal.css');
            if (!document.getElementById('modalAyuda')) {
                const response = await fetch('assets/public/ayuda/notificacion.php');
                if (!response.ok) throw new Error(`No se pudo cargar la ayuda (${response.status})`);
                document.body.insertAdjacentHTML('beforeend', await response.text());
            }
            await cargarRecursoAyuda('js', 'assets/public/ayuda/js/modal.js');

            if (typeof window.inicializarModalAyudaUsuario !== 'function') {
                throw new Error('La función del modal de ayuda no está disponible.');
            }
            const modal = window.inicializarModalAyudaUsuario();
            modal.openModal();
        } catch (error) {
            console.error('Error al abrir la ayuda de notificaciones:', error);
            mostrarAlerta('No se pudo cargar el contenido de ayuda.', 'error');
        }
    }

    function integrarActualizacionesEnVivo() {
        const client = window.notificacionesWS;
        if (!client || typeof client.manejarMensaje !== 'function' || client.__notifPageHooked) return;

        const originalHandler = client.manejarMensaje;
        client.manejarMensaje = function (data) {
            originalHandler.call(this, data);
            if (!data || !['sync_inicial', 'nueva_notificacion'].includes(data.tipo)) return;
            if (!Array.isArray(data.notificaciones)) {
                console.error('La actualización en vivo no contiene una lista válida:', data);
                return;
            }
            data.notificaciones.forEach(upsertNotificacion);
            sortByNewest();
            renderLista();
        };
        client.__notifPageHooked = true;
    }

    document.querySelectorAll('.filter-tab').forEach((tab) => {
        tab.addEventListener('click', () => {
            document.querySelectorAll('.filter-tab').forEach((item) => item.classList.remove('active'));
            tab.classList.add('active');
            state.filtro = tab.dataset.filtro || 'all';
            renderLista();
        });
    });

    const search = document.getElementById('notif-search');
    if (search) {
        search.addEventListener('input', () => {
            state.busqueda = search.value;
            renderLista();
        });
    }

    lista.addEventListener('click', (event) => {
        const button = event.target.closest('.btn-marcar-leida');
        if (button) marcarLeida(button.dataset.id, button);
    });

    const markAllButton = document.getElementById('btn-marcar-todas');
    if (markAllButton) markAllButton.addEventListener('click', marcarTodasLeidas);

    const helpButton = document.getElementById('btn-ayuda-notificacion');
    if (helpButton) helpButton.addEventListener('click', abrirAyuda);

    function inicializar() {
        integrarActualizacionesEnVivo();
        cargarNotificaciones();
    }

    if (document.readyState === 'loading') {
        document.addEventListener('DOMContentLoaded', inicializar, { once: true });
    } else {
        inicializar();
    }
})();
