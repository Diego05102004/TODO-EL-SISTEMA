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
        error_log("Error al generar JWT en notificacion: " . $e->getMessage());
    }
}

// Variables para los componentes reutilizables
$pagina_actual = 'Notificaciones';
$titulo_pagina = 'Consultar Notificaciones';

$notificacionesLista = is_array($notificaciones ?? null) ? array_values($notificaciones) : [];

// Estadísticas reales para las tarjetas
$total_notificaciones = count($notificacionesLista);
$notificaciones_no_leidas = 0;
$notificaciones_importantes = 0;
foreach ($notificacionesLista as $n) {
    if ((int)($n['leido'] ?? 0) !== 1) {
        $notificaciones_no_leidas++;
    }
    $prio = strtolower(trim((string)($n['prioridad'] ?? '')));
    if ($prio === 'alta') {
        $notificaciones_importantes++;
    }
}
$porcentaje_no_leidas = $total_notificaciones > 0 ? round(($notificaciones_no_leidas / $total_notificaciones) * 100) : 0;
$porcentaje_importantes = $total_notificaciones > 0 ? round(($notificaciones_importantes / $total_notificaciones) * 100) : 0;

// Iniciar el buffer de contenido
ob_start();
?>

<link rel="stylesheet" href="assets/styles/cards.css?v=<?php echo filemtime(__DIR__ . '/../../assets/styles/cards.css'); ?>">
<link rel="stylesheet" href="assets/styles/notificacion.css?v=<?php echo filemtime(__DIR__ . '/../../assets/styles/notificacion.css'); ?>">
<script defer src="assets/javascript/notificacion.js?v=<?php echo filemtime(__DIR__ . '/../../assets/javascript/notificacion.js'); ?>"></script>

<!-- Summary Cards para Notificaciones -->
<div class="summary-cards">
    <div class="summary-card expenses">
        <div class="card-icon"><i class="fas fa-envelope"></i></div>
        <div class="card-content">
            <h3>No Leídas</h3>
            <div class="card-data">
                <p class="card-value" id="notif-count-unread"><?php echo $notificaciones_no_leidas; ?></p>
                <div class="progress-circle">
                    <svg viewBox="0 0 36 36" class="circular-chart">
                        <path class="circle-bg" d="M18 2.0845 a 15.9155 15.9155 0 0 1 0 31.831 a 15.9155 15.9155 0 0 1 0 -31.831" />
                        <path class="circle" id="notif-pct-unread" stroke-dasharray="<?php echo $porcentaje_no_leidas; ?>, 100" stroke="#ff6b6b" d="M18 2.0845 a 15.9155 15.9155 0 0 1 0 31.831 a 15.9155 15.9155 0 0 1 0 -31.831" />
                    </svg>
                    <span class="percentage" id="notif-pct-unread-label"><?php echo $porcentaje_no_leidas; ?>%</span>
                </div>
            </div>
        </div>
    </div>

    <div class="summary-card star">
        <div class="card-icon"><i class="fas fa-star"></i></div>
        <div class="card-content">
            <h3>Importantes</h3>
            <div class="card-data">
                <p class="card-value" id="notif-count-important"><?php echo $notificaciones_importantes; ?></p>
                <div class="progress-circle">
                    <svg viewBox="0 0 36 36" class="circular-chart">
                        <path class="circle-bg" d="M18 2.0845 a 15.9155 15.9155 0 0 1 0 31.831 a 15.9155 15.9155 0 0 1 0 -31.831" />
                        <path class="circle" id="notif-pct-important" stroke-dasharray="<?php echo $porcentaje_importantes; ?>, 100" stroke="#ffc107" d="M18 2.0845 a 15.9155 15.9155 0 0 1 0 31.831 a 15.9155 15.9155 0 0 1 0 -31.831" />
                    </svg>
                    <span class="percentage" id="notif-pct-important-label"><?php echo $porcentaje_importantes; ?>%</span>
                </div>
            </div>
        </div>
    </div>
</div>

<!-- Filtros de Notificaciones -->
<div class="notifications-filters">
    <div class="section-header">
        <h2>Historial de Notificaciones</h2>
        <div class="section-actions">
            <button class="btn-table-superior btn-more" id="btn-marcar-todas">
                <i class="fas fa-check"></i> Marcar todas como leídas
            </button>
            <button class="btn-table-superior btn-ayuda" id="btn-ayuda-notificacion" title="Visualizar Ayuda">
                <img src="assets/img/info-ayuda.svg">
            </button>
        </div>
    </div>

    <div class="section-header">
        <div class="filter-tabs">
            <button class="filter-tab active" data-filtro="all">Todas</button>
            <button class="filter-tab" data-filtro="unread">No leídas</button>
            <button class="filter-tab" data-filtro="important">Importantes</button>
        </div>

        <div class="notif-search-wrapper">
            <i class="fas fa-search"></i>
            <input type="text" id="notif-search" class="notif-search" placeholder="Buscar en título o descripción...">
        </div>
    </div>
</div>

<!-- Lista de Notificaciones -->
<div class="notifications-list" id="notif-page-list">
    <div class="notif-empty" id="notif-empty" style="display:none;">
        <i class="fas fa-bell-slash"></i>
        <p>No hay notificaciones para mostrar</p>
    </div>
</div>

<?php
$contenido_pagina = ob_get_clean();

// Incluir la estructura base del dashboard
require_once __DIR__ . '/dashboard_base.php';
?>
