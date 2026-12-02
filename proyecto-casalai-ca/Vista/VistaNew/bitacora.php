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
<div class="table-section" data-bitacora-can-consult="<?php echo $puedeConsultar ? 'true' : 'false'; ?>">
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
                        <option value="bitacora">Bitacora</option>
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
                        <option value="agregar">AGREGAR</option>
                        <option value="modificar">MODIFICAR</option>
                        <option value="eliminar">ELIMINAR</option>
                        <option value="anular">ANULAR</option>
                        <option value="cancelar">CANCELAR</option>
                        <option value="generar">GENERAR</option>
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
            <button type="button" class="btn-table-superior btn-ayuda" title="Visualizar Ayuda">
                <img src="assets/img/info-ayuda.svg" alt="Ayuda">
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
                        <td>
                            <span class="campo-texto">
                                <?= date('d/m/Y h:i:s A', strtotime($registro['fecha_hora'])) ?>
                            </span>
                        </td>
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
<script src="assets/javascript/bitacora.js?v=<?php echo filemtime(__DIR__ . '/../../assets/javascript/bitacora.js'); ?>"></script>

<?php
$contenido_pagina = ob_get_clean();

// Incluir la estructura base del dashboard
require_once __DIR__ . '/dashboard_base.php';
?>
