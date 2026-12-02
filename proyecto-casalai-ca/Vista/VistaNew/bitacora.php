<?php
// Iniciar sesión si no está iniciada
if (session_status() === PHP_SESSION_NONE) {
    session_start();
}

// Verificar si el usuario ha iniciado sesión (sistema tradicional)
if (!isset($_SESSION['name'])) {
    header('Location: ../..');
    exit();
}

// Verificar y/o generar token JWT (sistema JWT)
require_once __DIR__ . '/../../Modelo/Config/Auth.php';
use Usuario\ProyectoCasalaiCa\Config\Auth;

if (!Auth::validateToken() && isset($_SESSION['id_usuario']) && isset($_SESSION['nombre_rol'])) {
    try {
        $token = Auth::generateToken($_SESSION['id_usuario'], $_SESSION['nombre_rol']);
        Auth::setTokenCookie($token);
    } catch (Exception $e) {
        error_log("Error al generar JWT en bitacora: " . $e->getMessage());
    }
}

// Variables para los componentes reutilizables
$pagina_actual = 'Bitácora del Sistema';
$titulo_pagina = 'Gestionar Bitácora';

// Permiso de consulta del módulo (misma regla que la vista anterior)
$puedeConsultar = !empty($permisosModuloBitacora['consultar'] ?? false);

//Estadísticas para las tarjetas resumen
$registrosBitacora = is_array($registros ?? null) ? $registros : [];

// Iniciar el buffer de contenido
ob_start();
?>

<!-- Bitácora Section -->
<div class="table-section">
    <div class="section-header">
        <h2>Consultar Bitácora</h2>
        <?php if ($puedeConsultar): ?>
            <div class="filters-section">
                <div class="filter-options">
                    <select id="filtro-modulo" class="select-filter">
                        <option value="">Todos los módulos</option>
                        <option value="usuario">Usuario</option>
                        <option value="recepcion">Recepcion</option>
                        <option value="marcas">Marcas</option>
                        <option value="modelos">Modelos</option>
                        <option value="productos">Productos</option>
                        <option value="categorias">Categorias</option>
                        <option value="proveedores">Proveedores</option>
                        <option value="clientes">Clientes</option>
                        <option value="catalogo">Catalogo</option>
                        <option value="carrito">Carrito</option>
                        <option value="ventas-presenciales">Ventas Presenciales</option>
                        <option value="pagos">Pagos</option>
                        <option value="pedidos">Pedidos</option>
                        <option value="ordenes-despacho">Orden de Despacho</option>
                        <option value="despacho">Despacho</option>
                        <option value="cuentas-bancarias">Cuentas Bancarias</option>
                        <option value="finanzas">Ingresos y Egresos</option>
                        <option value="permisos">Permisos</option>
                        <option value="roles">Roles</option>
                        <option value="bitadora">Bitácora</option>
                        <option value="respaldo">Respaldo</option>
                        <option value="perfil">Perfil de Usuario</option>
                        <option value="notificaciones">Notificaciones</option>
                    </select>
                </div>
                <div class="filter-options">
                    <select id="filtro-accion" class="select-filter">
                        <option value="">Todas las acciones</option>
                        <option value="ingresar">INGRESAR</option>
                        <option value="consultar">CONSULTAR</option>
                        <option value="incluir">INCLUIR</option>
                        <option value="modificar">MODIFICAR</option>
                        <option value="eliminar">ELIMINAR</option>
                        <option value="anular">ANULAR</option>
                        <option value="generar-reporte">GENERAR REPORTE</option>
                    </select>
                </div>
            </div>
            <div class="section-actions">
                <span class="live-indicator" id="bitacora-live-status">
                    <i class="fas fa-circle"></i> En vivo
                </span>
                <span class="last-update" id="bitacora-last-update"></span>
            </div>
        <?php endif; ?>
        <div class="section-actions">
            <button class="btn-table-superior btn-ayuda" title="Visualizar Ayuda">
                <img src="assets/img/info-ayuda.svg">
            </button>
        </div>
    </div>

    <?php if (!$puedeConsultar): ?>
        <div id="bitacora-no-consult-notice" class="table-container" style="text-align:center; padding: 50px;">
            <i class="fas fa-lock" style="font-size:3rem;color:#e53e3e;margin-bottom:15px;"></i>
            <p style="color:#718096;margin:0;font-weight:600;">No tiene permiso para consultar la bitácora.</p>
        </div>
    <?php else: ?>
    <!-- Tabla de Bitácora -->
    <div class="table-container">
        <table id="tablaBitacora" class="table-info bitacora-table" data-datatable data-page-length="10" data-datatable-order='[[0, "desc"]]' data-datatable-no-order="4" data-datatable-no-search="4">
            <thead>
                <tr>
                    <th>Fecha y Hora</th>
                    <th>Usuario</th>
                    <th>Acción <BR> Realizada</th>
                    <th>Módulo</th>
                    <th>Descripción</th>
                </tr>
            </thead>
            <tbody>
                <?php foreach ($registrosBitacora as $registro): ?>
                    <tr data-id="<?php echo (int)($registro['id_bitacora'] ?? 0); ?>">
                        <td><span class="campo-texto"><?php echo htmlspecialchars($registro['fecha_hora'] ?? ''); ?></span></td>
                        <td><span class="campo-texto"><?php echo htmlspecialchars($registro['username'] ?? 'N/A'); ?></span></td>
                        <td><span class="role-badge"><?php echo htmlspecialchars($registro['accion'] ?? ''); ?></span></td>
                        <td><span class="role-badge"><?php echo htmlspecialchars($registro['modulo'] ?? ($registro['nombre_modulo'] ?? '')); ?></span></td>
                        <td><span class="campo-texto"><?php echo htmlspecialchars($registro['descripcion'] ?? ''); ?></span></td>
                    </tr>
                <?php endforeach; ?>
            </tbody>
        </table>
    </div>
    <?php endif; ?>
</div>

<style>
    .live-indicator {
        display: inline-flex;
        align-items: center;
        gap: 6px;
        padding: 6px 14px;
        border-radius: 20px;
        font-size: 0.8rem;
        font-weight: 600;
        background: rgba(76, 175, 80, 0.12);
        color: #2e7d32;
    }

    .live-indicator i {
        font-size: 0.55rem;
        animation: bitacora-pulse 1.6s ease-in-out infinite;
    }

    .live-indicator.offline {
        background: rgba(229, 62, 62, 0.12);
        color: #c62828;
    }

    .live-indicator.offline i {
        animation: none;
    }

    @keyframes bitacora-pulse {
        0%, 100% { opacity: 1; }
        50% { opacity: 0.25; }
    }

    .last-update {
        margin-top: 4px;
        font-size: 0.8rem;
        color: #718096;
    }
</style>

            <script>
            (function () {
                'use strict';

                const ENDPOINT = '?pagina=bitacora&ajax=registros&limite=100';
                const PERMISSIONS_ENDPOINT = '?pagina=bitacora';
                const INTERVALO_MS = 15000;
                const INTERVALO_PERMISOS_MS = 10000;
                const MAX_FILAS = 600;

                const tabla = document.getElementById('tablaBitacora');
                const puedeConsultarInicial = <?php echo $puedeConsultar ? 'true' : 'false'; ?>;
                const tarjetasResumen = document.querySelector('.summary-cards');
                const contenedorTabla = tabla ? tabla.closest('.table-container') : null;
                const accionesSeccion = document.querySelector('.section-actions');
                const avisoSinConsulta = document.getElementById('bitacora-no-consult-notice');
                const avisoErrorPermisos = document.getElementById('bitacora-permission-error');
                let verificacionPermisosEnCurso = false;
                let estadoPermisosIncierto = false;

                function ocultarDatosConsulta(mostrarError) {
                    if (tarjetasResumen) tarjetasResumen.hidden = true;
                    if (contenedorTabla) contenedorTabla.hidden = true;
                    if (accionesSeccion) accionesSeccion.hidden = true;
                    if (mostrarError) {
                        if (avisoSinConsulta) avisoSinConsulta.hidden = true;
                        if (avisoErrorPermisos) avisoErrorPermisos.hidden = false;
                    }
                }

                async function verificarPermisoConsulta() {
                    if (verificacionPermisosEnCurso) return;
                    verificacionPermisosEnCurso = true;

                    try {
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
                        const permisos = await response.json();

                        if (!response.ok || !permisos || typeof permisos.consultar !== 'boolean') {
                            throw new Error(permisos && permisos.error
                                ? permisos.error
                                : 'No se recibió una respuesta válida de permisos.');
                        }

                        if (permisos.consultar !== puedeConsultarInicial || estadoPermisosIncierto) {
                            if (!permisos.consultar) ocultarDatosConsulta(false);
                            window.location.reload();
                            return;
                        }
                    } catch (error) {
                        estadoPermisosIncierto = true;
                        ocultarDatosConsulta(true);
                        console.error('No se pudieron verificar los permisos de Bitácora:', error);
                    } finally {
                        verificacionPermisosEnCurso = false;
                    }
                }

                verificarPermisoConsulta();
                window.setInterval(verificarPermisoConsulta, INTERVALO_PERMISOS_MS);

                if (!puedeConsultarInicial || !tabla) return;

                const tbody = tabla.querySelector('tbody');
                const contenedor = tabla.closest('.table-container');
                const elTotal = document.getElementById('bitacora-count-total');
                const elHoy = document.getElementById('bitacora-count-hoy');
                const elAlta = document.getElementById('bitacora-count-alta');
                const elEstado = document.getElementById('bitacora-live-status');
                const elUpdate = document.getElementById('bitacora-last-update');

                const idsVistos = new Set();
                tbody.querySelectorAll('tr[data-id]').forEach(function (tr) {
                    idsVistos.add(tr.dataset.id);
                });

                function escaparHtml(texto) {
                    const div = document.createElement('div');
                    div.textContent = texto == null ? '' : String(texto);
                    return div.innerHTML;
                }

                function formatearFecha(fecha) {
                    if (!fecha) return '';
                    const s = String(fecha).replace('T', ' ');
                    const m = s.match(/(\d{4})-(\d{2})-(\d{2})[ ](\d{2}):(\d{2}):(\d{2})/);
                    if (!m) return escaparHtml(s);
                    let h = parseInt(m[4], 10);
                    const ampm = h >= 12 ? 'PM' : 'AM';
                    h = h % 12 || 12;
                    return m[3] + '/' + m[2] + '/' + m[1] + ' ' + h + ':' + m[5] + ':' + m[6] + ' ' + ampm;
                }

                function clasePrioridad(prioridad) {
                    const p = String(prioridad || 'baja').toLowerCase();
                    return ['alta', 'media', 'baja'].includes(p) ? p : 'baja';
                }

                function celdasRegistro(r) {
                    const prio = clasePrioridad(r.prioridad);
                    return [
                        '<span class="campo-numeros">' + escaparHtml(r.id_bitacora) + '</span>',
                        '<span class="campo-numeros">' + escaparHtml(r.fecha_hora || '') + '</span>',
                        '<span class="campo-nombres">' + escaparHtml(r.username || 'N/A') + '</span>',
                        '<span class="campo-tex-num">' + escaparHtml(r.accion || '') + '</span>',
                        '<span class="campo-tex-num">' + escaparHtml(r.modulo || r.nombre_modulo || '') + '</span>',
                        '<span class="prio-badge prio-' + prio + '">' + escaparHtml(prio.charAt(0).toUpperCase() + prio.slice(1)) + '</span>',
                        '<span class="campo-nombres">' + escaparHtml(r.descripcion || '') + '</span>'
                    ];
                }

                function obtenerDataTable() {
                    const $ = window.jQuery;
                    if (!$ || !$.fn || !$.fn.DataTable) return null;
                    if (!$.fn.DataTable.isDataTable(tabla)) return null;
                    return $(tabla).DataTable();
                }

                function actualizarContadores(nuevos) {
                    if (!nuevos.length) return;
                    const hoyStr = new Date().toISOString().slice(0, 10);
                    let hoy = 0, alta = 0;
                    nuevos.forEach(function (r) {
                        if (r.fecha_hora && String(r.fecha_hora).indexOf(hoyStr) === 0) hoy++;
                        if (clasePrioridad(r.prioridad) === 'alta') alta++;
                    });
                    if (elTotal) elTotal.textContent = parseInt(elTotal.textContent || '0', 10) + nuevos.length;
                    if (elHoy) elHoy.textContent = parseInt(elHoy.textContent || '0', 10) + hoy;
                    if (elAlta) elAlta.textContent = parseInt(elAlta.textContent || '0', 10) + alta;
                }

                function marcarActualizacion() {
                    if (elUpdate) {
                        elUpdate.textContent = 'Actualizado ' + new Date().toLocaleTimeString();
                    }
                }

                function marcarOnline(online) {
                    if (!elEstado) return;
                    elEstado.classList.toggle('offline', !online);
                    elEstado.innerHTML = online
                        ? '<i class="fas fa-circle"></i> En vivo'
                        : '<i class="fas fa-circle"></i> Sin conexión';
                }

                async function sondearBitacora() {
                    try {
                        const response = await fetch(ENDPOINT, {
                            method: 'GET',
                            headers: { 'X-Requested-With': 'XMLHttpRequest' },
                            credentials: 'same-origin'
                        });
                        const data = await response.json();
                        if (response.status === 403) {
                            ocultarDatosConsulta(false);
                            window.location.reload();
                            return;
                        }
                        if (!response.ok || !data || data.status !== 'success') {
                            marcarOnline(false);
                            return;
                        }
                        marcarOnline(true);

                        const lista = Array.isArray(data.registros) ? data.registros : [];
                        const nuevos = lista.filter(function (r) {
                            return r && r.id_bitacora && !idsVistos.has(String(r.id_bitacora));
                        });
                        console.debug('[bitacora] registros recibidos:', lista.length, '| nuevos:', nuevos.length);
                        if (!nuevos.length) {
                            marcarActualizacion();
                            return;
                        }

                        nuevos.forEach(function (r) { idsVistos.add(String(r.id_bitacora)); });

                        const dt = obtenerDataTable();
                        if (dt) {
                            try {
                                nuevos.slice().reverse().forEach(function (r) {
                                    dt.row.add(celdasRegistro(r));
                                });
                                dt.draw(false);

                            // Mantener acotado el volumen de filas
                            while (dt.rows().count() > MAX_FILAS) {
                                const indices = dt.rows({ order: 'applied' }).indexes();
                                if (!indices.length) break;
                                dt.row(indices[indices.length - 1]).remove();
                            }
                            dt.draw(false);
                            } catch (dtErr) {
                                console.error('[bitacora] Error actualizando DataTables:', dtErr);
                            }
                        } else {
                            // Respaldo sin DataTables: inserción DOM directa
                            nuevos.slice().reverse().forEach(function (r) {
                                const prio = clasePrioridad(r.prioridad);
                                const tr = document.createElement('tr');
                                tr.dataset.id = r.id_bitacora;
                                tr.innerHTML =
                                    '<td><span class="campo-numeros">' + escaparHtml(r.id_bitacora) + '</span></td>' +
                                    '<td><span class="campo-numeros">' + escaparHtml(r.fecha_hora || '') + '</span></td>' +
                                    '<td><span class="campo-nombres">' + escaparHtml(r.username || 'N/A') + '</span></td>' +
                                    '<td><span class="campo-tex-num">' + escaparHtml(r.accion || '') + '</span></td>' +
                                    '<td><span class="campo-tex-num">' + escaparHtml(r.modulo || r.nombre_modulo || '') + '</span></td>' +
                                    '<td><span class="prio-badge prio-' + prio + '">' + escaparHtml(prio.charAt(0).toUpperCase() + prio.slice(1)) + '</span></td>' +
                                    '<td><span class="campo-nombres">' + escaparHtml(r.descripcion || '') + '</span></td>';
                                tbody.insertBefore(tr, tbody.firstChild);
                            });
                        }

                        actualizarContadores(nuevos);
                        marcarActualizacion();
                        if (contenedor) {
                            contenedor.classList.remove('flash');
                            void contenedor.offsetWidth;
                            contenedor.classList.add('flash');
                        }
                    } catch (err) {
                        console.error('Error al sondear la bitácora:', err);
                        marcarOnline(false);
                    }
                }

                // Esperar a que DataTables termine de inicializarse (carga perezosa)
                const inicio = Date.now();
                const intentoInicial = setInterval(function () {
                    if (obtenerDataTable() || Date.now() - inicio > 20000) {
                        clearInterval(intentoInicial);
                        marcarActualizacion();
                        sondearBitacora();
                        setInterval(sondearBitacora, INTERVALO_MS);
                    }
                }, 500);

                /* ==================== Modal de ayuda ==================== */
                let modalAyudaInstance = null;

                function cargarRecursoAyuda(tipo, url) {
                    return new Promise((resolve, reject) => {
                        if (tipo === 'css' && document.querySelector('link[href*="ayuda/css/modal.css"]')) return resolve();
                        if (tipo === 'js' && document.querySelector('script[src*="ayuda/js/modal.js"]')) return resolve();
                        const el = document.createElement(tipo === 'css' ? 'link' : 'script');
                        if (tipo === 'css') { el.rel = 'stylesheet'; el.href = url; }
                        else { el.src = url; }
                        el.onload = resolve;
                        el.onerror = reject;
                        document.head.appendChild(el);
                    });
                }

                async function abrirModalAyuda(contexto) {
                    try {
                        await cargarRecursoAyuda('css', 'assets/public/ayuda/css/modal.css');

                        if (!document.getElementById('modalAyuda')) {
                            const html = await (await fetch('assets/public/ayuda/bitacora.php')).text();
                            document.body.insertAdjacentHTML('beforeend', html);
                        }

                        await cargarRecursoAyuda('js', 'assets/public/ayuda/js/modal.js');

                        if (typeof inicializarModalAyudaUsuario === 'function') {
                            modalAyudaInstance = inicializarModalAyudaUsuario();
                            document.body.style.overflow = '';
                            if (contexto) {
                                const slideIndex = modalAyudaInstance.mapeoContextos[contexto];
                                if (slideIndex !== undefined) {
                                    setTimeout(() => modalAyudaInstance.goToSlide(slideIndex), 300);
                                }
                            }
                            modalAyudaInstance.openModal();
                        } else {
                            console.error('La función inicializarModalAyudaUsuario no está disponible');
                        }
                    } catch (err) {
                        console.error('Error al cargar el modal de ayuda:', err);
                        Swal.fire({ icon: 'error', title: 'Error', text: 'No se pudo cargar el contenido de ayuda' });
                    }
                }

                document.getElementById('btn-ayuda-bitacora')?.addEventListener('click', function (e) {
                    e.preventDefault();
                    abrirModalAyuda();
                });
            })();
            </script>

<?php
$contenido_pagina = ob_get_clean();

// Incluir la estructura base del dashboard
require_once __DIR__ . '/dashboard_base.php';
?>
