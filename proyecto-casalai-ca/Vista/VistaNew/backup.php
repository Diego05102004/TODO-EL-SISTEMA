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

// Verificar permisos: solo Administrador y SuperUsuario pueden acceder
if (!in_array($_SESSION['nombre_rol'] ?? '', ['Administrador', 'SuperUsuario'])) {
    header('Location: ?pagina=dashboard');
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
        error_log("Error al generar JWT en backup: " . $e->getMessage());
    }
}

// Variables para los componentes reutilizables
$pagina_actual = 'Respaldos del Sistema';
$titulo_pagina = 'Gestionar Respaldos';

// Iniciar el buffer de contenido
ob_start();
?>

<script src="assets/public/js/jquery-3.7.1.min.js"></script>
<script src="assets/javascript/datatable.js"></script>
<script defer src="assets/javascript/backup.js?v=<?php echo filemtime(__DIR__ . '/../../assets/javascript/backup.js'); ?>"></script>
<link rel="stylesheet" href="assets/styles/cards.css?v=<?php echo filemtime(__DIR__ . '/../../assets/styles/cards.css'); ?>">

<!-- Summary Cards para Backups -->
<div class="summary-cards">
    <div class="summary-card sales">
        <div class="card-icon"><i class="fas fa-database"></i></div>
        <div class="card-content">
            <h3>Total Respaldos</h3>
            <p class="card-value" id="backup-count-total"><?php echo count($backups ?? []); ?></p>
        </div>
    </div>

    <div class="summary-card income">
        <div class="card-icon"><i class="fas fa-server"></i></div>
        <div class="card-content">
            <h3>Respaldos de la Base de Datos Principales</h3>
            <p class="card-value" id="backup-count-principal"><?php echo count(array_filter($backups ?? [], function($b) { return ($b['tipo'] ?? '') === 'Principal'; })); ?></p>
        </div>
    </div>

    <div class="summary-card purple">
        <div class="card-icon"><i class="fas fa-shield-alt"></i></div>
        <div class="card-content">
            <h3>Respaldos de la Base de Datos Seguridad</h3>
            <p class="card-value" id="backup-count-seguridad"><?php echo count(array_filter($backups ?? [], function($b) { return ($b['tipo'] ?? '') === 'Seguridad'; })); ?></p>
        </div>
    </div>
</div>

<!-- Backups Section -->
<div class="table-section">
    <div class="section-header">
        <h2> Gestionar/Restaurar Respaldos</h2>
        <div class="filters-section">
            <div class="filter-options">
                <select id="filtro-respaldo" class="select-filter">
                    <option value="">Todos los respaldos</option>
                    <option value="principal">Respaldo Principal</option>
                    <option value="seguridad">Respaldo Seguridad</option>
                </select>
            </div>
        </div>
        <div class="section-actions">
            <button type="button" class="btn-table-superior btn-save-p" title="Generar Respaldo Principal" data-backup-type="principal">
                <img src="assets/img/save.svg">
            </button>
            <button type="button" class="btn-table-superior btn-save-s" title="Generar Respaldo Seguridad" data-backup-type="seguridad">
                <img src="assets/img/save.svg">
            </button>
            <button type="button" class="btn-table-superior btn-ayuda" title="Visualizar Ayuda">
                <img src="assets/img/info-ayuda.svg" alt="Ayuda">
            </button>
        </div>
    </div>

    <!-- Tabla de Backups -->
    <table class="backups-table table-info" data-datatable data-page-length="10" data-datatable-order='[[0, "desc"]]' data-datatable-no-order="4" data-datatable-no-search="4">
        <thead>
            <tr>
                <th>Archivo</th>
                <th>Tipo</th>
                <th>Tamaño</th>
                <th>Fecha de Modificación</th>
                <th>Acciones</th>
            </tr>
        </thead>
        <tbody>
            <?php if (!empty($backups)): ?>
                <?php foreach ($backups as $backup): ?>
                    <?php
                    $tipoBackup = (string)($backup['tipo'] ?? 'Desconocido');
                    $esSeguridad = strtolower($tipoBackup) === 'seguridad';
                    $fechaBackup = (string)($backup['fecha_modificacion'] ?? 'N/A');
                    $fechaParseada = DateTime::createFromFormat('d/m/Y H:i:s', $fechaBackup);
                    if ($fechaParseada !== false) {
                        $fechaBackup = $fechaParseada->format('d/m/Y h:i:s A');
                    }
                    ?>
                    <tr>
                        <td>
                            <span class="campo-texto">
                                <?php echo htmlspecialchars($backup['nombre'] ?? 'N/A'); ?>
                            </span>
                        </td>
                        <td>
                            <span class="role-badge <?php echo $esSeguridad ? 'security' : 'primary'; ?>">
                                <?php echo htmlspecialchars($tipoBackup, ENT_QUOTES, 'UTF-8'); ?>
                            </span>
                        </td>
                        <td>
                            <span class="campo-texto">
                                <?php echo htmlspecialchars($backup['tamano'] ?? 'N/A'); ?>
                            </span>
                        </td>
                        <td>
                            <span class="campo-texto">
                                <?php echo htmlspecialchars($fechaBackup, ENT_QUOTES, 'UTF-8'); ?>
                            </span>
                        </td>
                        <td class="action-buttons">
                            <button type="button" class="btn-action btn-more btn-restore" data-archivo="<?php echo htmlspecialchars($backup['nombre'] ?? '', ENT_QUOTES); ?>" title="Restaurar Respaldo">
                                <img src="assets/img/rotate-ccw.svg" alt="">
                            </button>
                            <button type="button" class="btn-action btn-more btn-download" data-archivo="<?php echo htmlspecialchars($backup['nombre'] ?? '', ENT_QUOTES); ?>" title="Descargar Respaldo">
                                <img src="assets/img/download.svg" alt="">
                            </button>
                            <button type="button" class="btn-action btn-eliminar btn-delete" data-archivo="<?php echo htmlspecialchars($backup['nombre'] ?? '', ENT_QUOTES); ?>" title="Eliminar Respaldo">
                                <img src="assets/img/circle-x.svg" alt="">
                            </button>
                        </td>
                    </tr>
                <?php endforeach; ?>
            <?php endif; ?>
        </tbody>
    </table>
</div>

<div id="deleteBackupModal" class="modal modal-container" aria-hidden="true">
    <div class="modal-narrow">
        <div class="background-red">
            <div class="modal-header-content">
                <div class="modal-icon background-red">
                    <i class="fas fa-exclamation-triangle"></i>
                </div>
                <div class="modal-title-content">
                    <h2>Eliminar Respaldos</h2>
                    <p>Confirmación de eliminación permanente</p>
                </div>
                <button type="button" class="btn-help red" title="Ayuda para Eliminar Respaldos" data-contexto="eliminar">
                    <img src="assets/img/info-ayuda.svg" alt="Ayuda">
                </button>
            </div>
        </div>

        <div class="modal-body">
            <div class="content-eliminacion">
                <div class="quest-icon">
                    <i class="fas fa-exclamation-circle"></i>
                </div>
                <h3>¿Está seguro de eliminar este respaldo?</h3>
                <p>Esta acción es permanente y no se puede deshacer.</p>

                <div class="info-eliminacion">
                    <div class="info-row">
                        <label>Respaldo:</label>
                        <span id="deleteBackupName"></span>
                    </div>
                </div>

                <div class="modal-footer-content">
                    <button type="button" class="btn-confirmar btn-cancel" data-close-modal="deleteBackupModal">
                        <i class="fas fa-times"></i> Cancelar
                    </button>
                    <button type="button" class="btn-confirmar btn-danger" id="confirmDeleteBackup">
                        <i class="fas fa-trash"></i> Eliminar
                    </button>
                </div>
            </div>
        </div>
    </div>
</div>

<?php
$contenido_pagina = ob_get_clean();

// Incluir la estructura base del dashboard
require_once __DIR__ . '/dashboard_base.php';
?>