<?php
// Archivo: sidebar.php - Menú lateral reutilizable con acordeón y permisos por rol
use Usuario\ProyectoCasalaiCa\Modelo\Clases\Permisos;
use Usuario\ProyectoCasalaiCa\Modelo\Clases\Carrito;

$id_rol = $_SESSION['id_rol'] ?? 0;
$nombre_rol = $_SESSION['nombre_rol'] ?? '';
$id_usuario = $_SESSION['id_usuario'] ?? 0;
$esRolRespaldoPermitido = in_array(
    strtolower(trim((string)$nombre_rol)),
    ['administrador', 'superusuario'],
    true
);

$permisosObj = new Permisos();
$carritoObj = new Carrito();
$matrizPermisos = $permisosObj->getPermisosPorRolModulo();
$permisosRolActual = $matrizPermisos[$id_rol] ?? [];
ksort($permisosRolActual);
foreach ($permisosRolActual as &$permisosModulo) {
    if (is_array($permisosModulo)) {
        ksort($permisosModulo);
    }
}
unset($permisosModulo);
$permisosJson = json_encode($permisosRolActual, JSON_UNESCAPED_UNICODE);
$hashPermisos = hash('sha256', $permisosJson === false ? '' : $permisosJson);

// Definir módulos con sus rutas correspondientes
$modulos = [
    'Usuario' => ['gestionarusuario', '?pagina=usuario'],
    'Recepcion' => ['gestionarrecepcion', '?pagina=recepcion'],
    'Inventario' => ['reporteinventario', '?pagina=reporteInventario'],
    'Marcas' => ['gestionarmarcas', '?pagina=marca'],
    'Modelos' => ['gestionarmodelos', '?pagina=modelo'],
    'Productos' => ['gestionarproductos', '?pagina=producto'],
    'Categorias' => ['gestionarcategorias', '?pagina=categoria'],
    'ReporteProductos' => ['reporteproductos', '?pagina=reporteProductos'],
    'Proveedores' => ['gestionarproveedores', '?pagina=proveedor'],
    'ReporteProveedores' => ['reporteproveedores', '?pagina=reporteProveedores'],
    'Clientes' => ['gestionarclientes', '?pagina=cliente'],
    'ReporteClientes' => ['reporteclientes', '?pagina=reporteCliente'],
    'Catalogo' => ['gestionarcatalogo', '?pagina=catalogo'],
    'Pedidos' => ['gestionarpedidos', '?pagina=gestionarfactura'],
    'Despacho' => ['gestionardespachos', '?pagina=despacho'],
    'Ordenes de despacho' => ['gestionarordendespacho', '?pagina=ordendespacho'],
    'ReporteVentas' => ['reporteventas', '?pagina=reporteVentas'],
    'CuentasBancarias' => ['gestionarcuentas', '?pagina=cuenta'],
    'IngresosEgresos' => ['gestionaringresos', '?pagina=finanza'],
    'Finanzas' => ['reportefinanzas', '?pagina=reporteFinanzas'],
    'Permisos' => ['gestionarpermisos', '?pagina=permiso'],
    'Roles' => ['gestionarroles', '?pagina=rol'],
    'Bitacora' => ['gestionarbitacora', '?pagina=bitacora'],
    'Backup' => ['gestionarbackup', '?pagina=backup'],
    'Pasarela' => ['gestionarpasarela', '?pagina=pasarela'],
    'Compra Fisica' => ['gestionarcomprafisica', '?pagina=comprafisica'],
];

$modulosReporte = [
    'ReporteUsuario' => 1,
    'Inventario' => 2,
    'ReporteProductos' => 6,
    'ReporteProveedores' => 8,
    'ReporteClientes' => 9,
    'ReporteVentas' => 3,
    'Finanzas' => 15,
];

$nombresModulosBD = [
    'CuentasBancarias' => 'Cuentas bancarias',
    'IngresosEgresos' => 'Finanzas',
    'Backup' => 'Respaldo',
];

// Verificar permisos para cada módulo
$permisosConsulta = [];
if ($nombre_rol === 'SuperUsuario' || (int) $id_rol === 6) {
    foreach ($modulos as $moduloBD => $info) {
        $permisosConsulta[$moduloBD] = true;
    }
    foreach ($modulosReporte as $moduloMenu => $idModulo) {
        $permisosConsulta[$moduloMenu] = true;
    }
} else {
    foreach ($modulos as $moduloBD => $info) {
        if (isset($modulosReporte[$moduloBD])) {
            continue;
        }
        $nombreModuloBD = $nombresModulosBD[$moduloBD] ?? $moduloBD;
        $permisosModulo = $permisosObj->getPermisosUsuarioModulo($id_rol, $nombreModuloBD);
        $permisosConsulta[$moduloBD] = $permisosModulo['ingresar'] ?? false;
    }
    foreach ($modulosReporte as $moduloMenu => $idModulo) {
        $permisosConsulta[$moduloMenu] =
            ($permisosRolActual[$idModulo]['generar reporte'] ?? false) === true;
    }
}
$puedeGestionarBackup = $esRolRespaldoPermitido
    && (($permisosConsulta['Backup'] ?? false) === true);
?>
<!-- Sidebar Navigation -->
<aside class="sidebar"
    data-current-page="<?= htmlspecialchars((string)($pagina_actual ?? ''), ENT_QUOTES, 'UTF-8') ?>"
    data-permissions-hash="<?= htmlspecialchars($hashPermisos, ENT_QUOTES, 'UTF-8') ?>"
    style="background: linear-gradient(135deg, #2196F3 0%, #1976D2 100%);">
    <div class="sidebar-header">
        <div class="logo">
            <img src="assets/img/LOGO.png" alt="CasaLai Logo">
        </div>
        <h2>CasaLai C.A</h2>
    </div>
    
    <nav class="sidebar-nav">
        <!-- Panel Principal -->
        <div class="nav-item">
            <a href="?pagina=dashboard" class="nav-link <?php echo ($pagina_actual ?? '') === 'dashboard' ? 'active' : ''; ?>">
                <span class="nav-icon"><i class="fas fa-chart-line"></i></span>
                <span class="nav-text">Panel Principal</span>
            </a>
        </div>

        <!-- Administrar Perfiles -->
        <?php if (($permisosConsulta['Usuario'] ?? false) || ($permisosConsulta['ReporteUsuario'] ?? false)): ?>
        <div class="nav-item">
            <a href="#" class="nav-link accordion-toggle" data-target="perfiles-menu">
                <span class="nav-icon"><i class="fas fa-users-cog"></i></span>
                <span class="nav-text">Administrar Perfiles</span>
                <span class="accordion-icon"><i class="fas fa-chevron-right"></i></span>
            </a>
            <div class="nav-submenu" id="perfiles-menu">
                <?php if ($permisosConsulta['Usuario'] ?? false): ?>
                <a href="?pagina=usuario" class="nav-link <?php echo ($pagina_actual ?? '') === 'usuario' ? 'active' : ''; ?>">
                    <span class="nav-icon"><i class="fas fa-chevron-right"></i></span>
                    <span class="nav-text">Gestionar Usuarios</span>
                </a>
                <?php endif; ?>
                <?php if ($permisosConsulta['ReporteUsuario'] ?? false): ?>
                <a href="?pagina=reporteUsuario" class="nav-link <?php echo ($pagina_actual ?? '') === 'reporteUsuario' ? 'active' : ''; ?>">
                    <span class="nav-icon"><i class="fas fa-chevron-right"></i></span>
                    <span class="nav-text">Generar Reporte de Usuarios</span>
                </a>
                <?php endif; ?>
            </div>
        </div>
        <?php endif; ?>

        <!-- Administrar Inventario -->
        <?php if (($permisosConsulta['Recepcion'] ?? false) || ($permisosConsulta['Inventario'] ?? false)): ?>
        <div class="nav-item">
            <a href="#" class="nav-link accordion-toggle" data-target="inventario-menu">
                <span class="nav-icon"><i class="fas fa-boxes"></i></span>
                <span class="nav-text">Administrar Inventario</span>
                <span class="accordion-icon"><i class="fas fa-chevron-right"></i></span>
            </a>
            <div class="nav-submenu" id="inventario-menu">
                <?php if ($permisosConsulta['Recepcion'] ?? false): ?>
                <a href="?pagina=recepcion" class="nav-link <?php echo ($pagina_actual ?? '') === 'recepcion' ? 'active' : ''; ?>">
                    <span class="nav-icon"><i class="fas fa-chevron-right"></i></span>
                    <span class="nav-text">Gestionar Recepción</span>
                </a>
                <?php endif; ?>
                <?php if ($permisosConsulta['Inventario'] ?? false): ?>
                <a href="?pagina=reporteInventario" class="nav-link <?php echo ($pagina_actual ?? '') === 'reporteInventario' ? 'active' : ''; ?>">
                    <span class="nav-icon"><i class="fas fa-chevron-right"></i></span>
                    <span class="nav-text">Generar Reporte de Inventario</span>
                </a>
                <?php endif; ?>
            </div>
        </div>
        <?php endif; ?>

        <!-- Administrar Productos -->
        <?php if (($permisosConsulta['Marcas'] ?? false) || ($permisosConsulta['Modelos'] ?? false) || ($permisosConsulta['Productos'] ?? false) || ($permisosConsulta['Categorias'] ?? false) || ($permisosConsulta['ReporteProductos'] ?? false)): ?>
        <div class="nav-item">
            <a href="#" class="nav-link accordion-toggle" data-target="productos-menu">
                <span class="nav-icon"><i class="fas fa-box"></i></span>
                <span class="nav-text">Administrar Productos</span>
                <span class="accordion-icon"><i class="fas fa-chevron-right"></i></span>
            </a>
            <div class="nav-submenu" id="productos-menu">
                <?php if ($permisosConsulta['Marcas'] ?? false): ?>
                <a href="?pagina=marca" class="nav-link <?php echo ($pagina_actual ?? '') === 'marca' ? 'active' : ''; ?>">
                    <span class="nav-icon"><i class="fas fa-chevron-right"></i></span>
                    <span class="nav-text">Gestionar Marcas</span>
                </a>
                <?php endif; ?>
                <?php if ($permisosConsulta['Modelos'] ?? false): ?>
                <a href="?pagina=modelo" class="nav-link <?php echo ($pagina_actual ?? '') === 'modelo' ? 'active' : ''; ?>">
                    <span class="nav-icon"><i class="fas fa-chevron-right"></i></span>
                    <span class="nav-text">Gestionar Modelos</span>
                </a>
                <?php endif; ?>
                <?php if ($permisosConsulta['Productos'] ?? false): ?>
                <a href="?pagina=producto" class="nav-link <?php echo ($pagina_actual ?? '') === 'producto' ? 'active' : ''; ?>">
                    <span class="nav-icon"><i class="fas fa-chevron-right"></i></span>
                    <span class="nav-text">Gestionar Productos</span>
                </a>
                <?php endif; ?>
                <?php if ($permisosConsulta['Categorias'] ?? false): ?>
                <a href="?pagina=categoria" class="nav-link <?php echo ($pagina_actual ?? '') === 'categoria' ? 'active' : ''; ?>">
                    <span class="nav-icon"><i class="fas fa-chevron-right"></i></span>
                    <span class="nav-text">Gestionar Categoría</span>
                </a>
                <?php endif; ?>
                <?php if ($permisosConsulta['ReporteProductos'] ?? false): ?>
                <a href="?pagina=reporteProductos" class="nav-link <?php echo ($pagina_actual ?? '') === 'reporteProductos' ? 'active' : ''; ?>">
                    <span class="nav-icon"><i class="fas fa-chevron-right"></i></span>
                    <span class="nav-text">Generar Reporte de Productos</span>
                </a>
                <?php endif; ?>
            </div>
        </div>
        <?php endif; ?>

        <!-- Administrar Proveedores -->
        <?php if (($permisosConsulta['Proveedores'] ?? false) || ($permisosConsulta['ReporteProveedores'] ?? false)): ?>
        <div class="nav-item">
            <a href="#" class="nav-link accordion-toggle" data-target="proveedores-menu">
                <span class="nav-icon"><i class="fas fa-truck"></i></span>
                <span class="nav-text">Administrar Proveedores</span>
                <span class="accordion-icon"><i class="fas fa-chevron-right"></i></span>
            </a>
            <div class="nav-submenu" id="proveedores-menu">
                <?php if ($permisosConsulta['Proveedores'] ?? false): ?>
                <a href="?pagina=proveedor" class="nav-link <?php echo ($pagina_actual ?? '') === 'proveedor' ? 'active' : ''; ?>">
                    <span class="nav-icon"><i class="fas fa-chevron-right"></i></span>
                    <span class="nav-text">Gestionar Proveedores</span>
                </a>
                <?php endif; ?>
                <?php if ($permisosConsulta['ReporteProveedores'] ?? false): ?>
                <a href="?pagina=reporteProveedores" class="nav-link <?php echo ($pagina_actual ?? '') === 'reporteProveedores' ? 'active' : ''; ?>">
                    <span class="nav-icon"><i class="fas fa-chevron-right"></i></span>
                    <span class="nav-text">Generar Reporte de Proveedores</span>
                </a>
                <?php endif; ?>
            </div>
        </div>
        <?php endif; ?>

        <!-- Administrar Clientes -->
        <?php if (($permisosConsulta['Clientes'] ?? false) || ($permisosConsulta['ReporteClientes'] ?? false)): ?>
        <div class="nav-item">
            <a href="#" class="nav-link accordion-toggle" data-target="clientes-menu">
                <span class="nav-icon"><i class="fas fa-users"></i></span>
                <span class="nav-text">Administrar Clientes</span>
                <span class="accordion-icon"><i class="fas fa-chevron-right"></i></span>
            </a>
            <div class="nav-submenu" id="clientes-menu">
                <?php if ($permisosConsulta['Clientes'] ?? false): ?>
                <a href="?pagina=cliente" class="nav-link <?php echo ($pagina_actual ?? '') === 'cliente' ? 'active' : ''; ?>">
                    <span class="nav-icon"><i class="fas fa-chevron-right"></i></span>
                    <span class="nav-text">Gestionar Clientes</span>
                </a>
                <?php endif; ?>
                <?php if ($permisosConsulta['ReporteClientes'] ?? false): ?>
                <a href="?pagina=reporteCliente" class="nav-link <?php echo ($pagina_actual ?? '') === 'reporteCliente' ? 'active' : ''; ?>">
                    <span class="nav-icon"><i class="fas fa-chevron-right"></i></span>
                    <span class="nav-text">Generar Reporte de Clientes</span>
                </a>
                <?php endif; ?>
            </div>
        </div>
        <?php endif; ?>

        <!-- Administrar Ventas -->
        <?php if (($permisosConsulta['Catalogo'] ?? false) || ($permisosConsulta['Compra Fisica'] ?? false) || ($permisosConsulta['Pasarela'] ?? false) || ($permisosConsulta['Pedidos'] ?? false) || ($permisosConsulta['Despacho'] ?? false) || ($permisosConsulta['Ordenes de despacho'] ?? false) || ($permisosConsulta['ReporteVentas'] ?? false)): ?>
        <div class="nav-item">
            <a href="#" class="nav-link accordion-toggle" data-target="ventas-menu">
                <span class="nav-icon"><i class="fas fa-shopping-cart"></i></span>
                <span class="nav-text">Administrar Ventas</span>
                <span class="accordion-icon"><i class="fas fa-chevron-right"></i></span>
            </a>
            <div class="nav-submenu" id="ventas-menu">
                <?php if ($permisosConsulta['Catalogo'] ?? false): ?>
                <a href="?pagina=catalogo" class="nav-link <?php echo ($pagina_actual ?? '') === 'catalogo' ? 'active' : ''; ?>">
                    <span class="nav-icon"><i class="fas fa-chevron-right"></i></span>
                    <span class="nav-text">Gestionar Catálogo</span>
                </a>
                <?php endif; ?>
                <?php if ($permisosConsulta['Compra Fisica'] ?? false): ?>
                <a href="?pagina=comprafisica" class="nav-link <?php echo ($pagina_actual ?? '') === 'comprafisica' ? 'active' : ''; ?>">
                    <span class="nav-icon"><i class="fas fa-chevron-right"></i></span>
                    <span class="nav-text">Gestionar Ventas Presenciales</span>
                </a>
                <?php endif; ?>

                <?php if ($permisosConsulta['Pasarela'] ?? false): ?>
                <a href="?pagina=pasarela" class="nav-link <?php echo ($pagina_actual ?? '') === 'pasarela' ? 'active' : ''; ?>">
                    <span class="nav-icon"><i class="fas fa-chevron-right"></i></span>
                    <span class="nav-text">Gestionar Pagos</span>
                </a>
                <?php endif; ?>

                <?php if ($permisosConsulta['Pedidos'] ?? false): ?>
                <a href="?pagina=gestionarfactura" class="nav-link <?php echo ($pagina_actual ?? '') === 'gestionarfactura' ? 'active' : ''; ?>">
                    <span class="nav-icon"><i class="fas fa-chevron-right"></i></span>
                    <span class="nav-text">Gestionar Pedidos</span>
                </a>
                <?php endif; ?>

                <?php if ($permisosConsulta['Ordenes de despacho'] ?? false): ?>
                <a href="?pagina=ordendespacho" class="nav-link <?php echo ($pagina_actual ?? '') === 'ordendespacho' ? 'active' : ''; ?>">
                    <span class="nav-icon"><i class="fas fa-chevron-right"></i></span>
                    <span class="nav-text">Gestionar Ordenes de Despacho</span>
                </a>
                <?php endif; ?>

                <?php if ($permisosConsulta['Despacho'] ?? false): ?>
                <a href="?pagina=despacho" class="nav-link <?php echo ($pagina_actual ?? '') === 'despacho' ? 'active' : ''; ?>">
                    <span class="nav-icon"><i class="fas fa-chevron-right"></i></span>
                    <span class="nav-text">Gestionar Despachos</span>
                </a>
                <?php endif; ?>
                
                <?php if ($permisosConsulta['ReporteVentas'] ?? false): ?>
                <a href="?pagina=reporteVentas" class="nav-link <?php echo ($pagina_actual ?? '') === 'reporteVentas' ? 'active' : ''; ?>">
                    <span class="nav-icon"><i class="fas fa-chevron-right"></i></span>
                    <span class="nav-text">Generar Reporte de Despacho</span>
                </a>
                <?php endif; ?>
            </div>
        </div>
        <?php endif; ?>

        <!-- Administrar Finanzas -->
        <?php if (($permisosConsulta['CuentasBancarias'] ?? false) || ($permisosConsulta['IngresosEgresos'] ?? false) || ($permisosConsulta['Finanzas'] ?? false)): ?>
        <div class="nav-item">
            <a href="#" class="nav-link accordion-toggle" data-target="finanzas-menu">
                <span class="nav-icon"><i class="fas fa-dollar-sign"></i></span>
                <span class="nav-text">Administrar Finanzas</span>
                <span class="accordion-icon"><i class="fas fa-chevron-right"></i></span>
            </a>
            <div class="nav-submenu" id="finanzas-menu">
                <?php if ($permisosConsulta['CuentasBancarias'] ?? false): ?>
                <a href="?pagina=cuenta" class="nav-link <?php echo ($pagina_actual ?? '') === 'cuenta' ? 'active' : ''; ?>">
                    <span class="nav-icon"><i class="fas fa-chevron-right"></i></span>
                    <span class="nav-text">Gestionar Cuentas Bancarias</span>
                </a>
                <?php endif; ?>
                <?php if ($permisosConsulta['IngresosEgresos'] ?? false): ?>
                <a href="?pagina=finanza" class="nav-link <?php echo ($pagina_actual ?? '') === 'finanza' ? 'active' : ''; ?>">
                    <span class="nav-icon"><i class="fas fa-chevron-right"></i></span>
                    <span class="nav-text">Gestionar Ingresos y Egresos</span>
                </a>
                <?php endif; ?>
                <?php if ($permisosConsulta['Finanzas'] ?? false): ?>
                <a href="?pagina=reporteFinanzas" class="nav-link <?php echo ($pagina_actual ?? '') === 'reporteFinanzas' ? 'active' : ''; ?>">
                    <span class="nav-icon"><i class="fas fa-chevron-right"></i></span>
                    <span class="nav-text">Generar Reportes de Finanzas</span>
                </a>
                <?php endif; ?>
            </div>
        </div>
        <?php endif; ?>

        <!-- Administrar Seguridad -->
        <?php if (($permisosConsulta['Permisos'] ?? false) || ($permisosConsulta['Roles'] ?? false) || ($permisosConsulta['Bitacora'] ?? false) || $puedeGestionarBackup): ?>
        <div class="nav-item">
            <a href="#" class="nav-link accordion-toggle" data-target="seguridad-menu">
                <span class="nav-icon"><i class="fas fa-shield-alt"></i></span>
                <span class="nav-text">Administrar Seguridad</span>
                <span class="accordion-icon"><i class="fas fa-chevron-right"></i></span>
            </a>
            <div class="nav-submenu" id="seguridad-menu">
                <?php if ($permisosConsulta['Permisos'] ?? false): ?>
                <a href="?pagina=permiso" class="nav-link <?php echo ($pagina_actual ?? '') === 'permiso' ? 'active' : ''; ?>">
                    <span class="nav-icon"><i class="fas fa-chevron-right"></i></span>
                    <span class="nav-text">Gestionar Permisos</span>
                </a>
                <?php endif; ?>
                <?php if ($permisosConsulta['Roles'] ?? false): ?>
                <a href="?pagina=rol" class="nav-link <?php echo ($pagina_actual ?? '') === 'rol' ? 'active' : ''; ?>">
                    <span class="nav-icon"><i class="fas fa-chevron-right"></i></span>
                    <span class="nav-text">Gestionar Rol</span>
                </a>
                <?php endif; ?>
                <?php if ($permisosConsulta['Bitacora'] ?? false): ?>
                <a href="?pagina=bitacora" class="nav-link <?php echo ($pagina_actual ?? '') === 'bitacora' ? 'active' : ''; ?>">
                    <span class="nav-icon"><i class="fas fa-chevron-right"></i></span>
                    <span class="nav-text">Gestionar Bitácora</span>
                </a>
                <?php endif; ?>
                <?php if ($puedeGestionarBackup): ?>
                <a href="?pagina=backup" class="nav-link <?php echo ($pagina_actual ?? '') === 'backup' ? 'active' : ''; ?>">
                    <span class="nav-icon"><i class="fas fa-chevron-right"></i></span>
                    <span class="nav-text">Gestionar Respaldo</span>
                </a>
                <?php endif; ?>
            </div>
        </div>
        <?php endif; ?>
    </nav>
</aside>

<style>
    /* Estilos del Acordeón del Sidebar */
    .nav-item {
        margin-bottom: 5px;
    }

    .accordion-toggle {
        cursor: pointer;
        display: flex;
        align-items: center;
        justify-content: space-between;
    }

    .accordion-icon {
        transition: transform 0.3s ease;
        font-size: 0.8rem;
    }

    .accordion-toggle.active .accordion-icon {
        transform: rotate(90deg);
    }

    .nav-submenu {
        display: none;
        margin-left: 20px;
        padding-left: 10px;
        border-left: 2px solid rgba(255, 255, 255, 0.2);
    }

    .nav-submenu.show {
        display: block;
        animation: slideDown 0.3s ease;
    }

    .nav-submenu .nav-link {
        padding: 10px 15px;
        font-size: 0.9rem;
    }

    .nav-submenu .nav-icon {
        font-size: 0.7rem;
        color: rgba(255, 255, 255, 0.7);
    }

    @keyframes slideDown {
        from {
            opacity: 0;
            max-height: 0;
        }
        to {
            opacity: 1;
            max-height: 500px;
        }
    }
</style>

<script>
    (function () {
        let permissionPollTimer = null;
        let permissionRequestPending = false;
        let pageAccessRevoked = false;

        function openActiveSubmenu() {
            const activeLink = document.querySelector('.sidebar .nav-submenu .nav-link.active');
            if (!activeLink) return;
            const submenu = activeLink.closest('.nav-submenu');
            const toggle = submenu && submenu.previousElementSibling;
            if (toggle && toggle.classList.contains('accordion-toggle')) {
                submenu.classList.add('show');
                toggle.classList.add('active');
            }
        }

        function lockRevokedPageAccess(permission) {
            if (pageAccessRevoked) return;
            pageAccessRevoked = true;
            if (permissionPollTimer !== null) {
                window.clearInterval(permissionPollTimer);
            }
            const text = permission === 'generar reporte'
                ? 'Ya no tienes permiso para generar este reporte. Serás redirigido al panel principal.'
                : 'Ya no tienes permiso para ingresar a esta vista. Serás redirigido al panel principal.';
            const redirectToDashboard = function () {
                window.location.replace('?pagina=dashboard');
            };
            if (window.Swal && typeof window.Swal.fire === 'function') {
                window.Swal.fire({
                    icon: 'warning',
                    title: 'Acceso revocado',
                    text: text,
                    allowOutsideClick: false,
                    allowEscapeKey: false,
                    confirmButtonText: 'Ir al panel'
                }).then(redirectToDashboard);
            } else {
                window.alert(text);
                redirectToDashboard();
            }
        }

        async function refreshPermissionMenu() {
            const sidebar = document.querySelector('.sidebar');
            if (!sidebar || permissionRequestPending || pageAccessRevoked) return;

            permissionRequestPending = true;
            const data = new FormData();
            data.append('accion', 'permisos_sidebar');
            data.append('hash', sidebar.dataset.permissionsHash || '');
            data.append('pagina_actual', sidebar.dataset.currentPage || '');

            try {
                const response = await fetch('?pagina=usuario', {
                    method: 'POST',
                    body: data,
                    credentials: 'same-origin',
                    headers: { 'X-Requested-With': 'XMLHttpRequest' }
                });
                let result;
                try {
                    result = await response.json();
                } catch (error) {
                    throw new Error('El servidor devolvió una respuesta inválida al verificar el menú.');
                }
                if (!response.ok || !result || typeof result.hash !== 'string') {
                    throw new Error((result && result.message) || 'No se pudieron verificar los permisos del menú.');
                }

                if (result.paginaAutorizada === false) {
                    lockRevokedPageAccess(result.permisoRequerido);
                    return;
                }
                if (result.paginaAutorizada !== null &&
                    typeof result.paginaAutorizada !== 'boolean') {
                    throw new Error('El servidor devolvió un estado de acceso inválido.');
                }

                if (typeof result.sidebarHtml === 'string' && result.sidebarHtml !== '') {
                    const parsedSidebar = new DOMParser().parseFromString(result.sidebarHtml, 'text/html');
                    const updatedSidebar = parsedSidebar.querySelector('.sidebar');
                    if (!updatedSidebar) {
                        throw new Error('No se pudo actualizar la navegación del sistema.');
                    }
                    sidebar.replaceWith(document.importNode(updatedSidebar, true));
                    openActiveSubmenu();
                } else {
                    sidebar.dataset.permissionsHash = result.hash;
                }
            } catch (error) {
                console.error('Error al actualizar los permisos del menú:', error);
            } finally {
                permissionRequestPending = false;
            }
        }

        document.addEventListener('click', function (event) {
            const toggle = event.target.closest('.sidebar .accordion-toggle');
            if (!toggle) return;
            event.preventDefault();

            const targetId = toggle.getAttribute('data-target');
            const submenu = document.getElementById(targetId);
            if (!submenu) return;

            document.querySelectorAll('.sidebar .nav-submenu').forEach(function (item) {
                if (item.id !== targetId) item.classList.remove('show');
            });
            document.querySelectorAll('.sidebar .accordion-toggle').forEach(function (item) {
                if (item !== toggle) item.classList.remove('active');
            });
            submenu.classList.toggle('show');
            toggle.classList.toggle('active');
        });

        function initializeSidebar() {
            openActiveSubmenu();
            refreshPermissionMenu();
            permissionPollTimer = window.setInterval(refreshPermissionMenu, 10000);
        }

        if (document.readyState === 'loading') {
            document.addEventListener('DOMContentLoaded', initializeSidebar, { once: true });
        } else {
            initializeSidebar();
        }
    })();
</script>
