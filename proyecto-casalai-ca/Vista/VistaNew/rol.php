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
        error_log("Error al generar JWT en rol: " . $e->getMessage());
    }
}

// Variables para los componentes reutilizables
$pagina_actual = 'Roles';
$titulo_pagina = 'Gestionar Rol';

// Iniciar el buffer de contenido
ob_start();
?>
<link rel="stylesheet" href="assets/styles/cards.css?v=<?php echo filemtime(__DIR__ . '/../../assets/styles/cards.css'); ?>">

<script src="assets/public/js/jquery-3.7.1.min.js"></script>
<script src="assets/javascript/datatable.js"></script>

<!-- Roles Section -->
<div class="table-section">
    <div class="section-header">
        <h2>Listar Rol</h2>
        <div class="section-actions">
            <button type="button" class="btn-table-superior btn-ayuda" title="Visualizar Ayuda">
                <img src="assets/img/info-ayuda.svg" alt="Ayuda">
            </button>
            <button type="button" class="btn-table-superior btn-incluir js-btn-add-rol" title="Incluir Rol">
                <img src="assets/img/plus.svg" alt="Incluir rol">
            </button>
        </div>
    </div>

    <table class="table-info roles-table" data-datatable data-page-length="10" data-datatable-order='[[0, "desc"]]' data-datatable-no-order="2" data-datatable-no-search="2">
        <thead>
            <tr>
                <th>ID</th>
                <th>Nombre</th>
                <th>Acciones</th>
            </tr>
        </thead>
        <tbody>
            <?php foreach ($roles ?? [] as $rol):
                    $nombreProtegido = strtolower(preg_replace('/\s+/', '', trim((string)($rol['nombre_rol'] ?? ''))));
                    $esProtegido = in_array($nombreProtegido, ['superusuario', 'administrador', 'cliente'], true);
                ?>
                    <tr data-id="<?php echo (int)($rol['id_rol'] ?? 0); ?>"
                        data-nombre="<?php echo htmlspecialchars($rol['nombre_rol'] ?? '', ENT_QUOTES, 'UTF-8'); ?>">
                        <td>
                            <span class="campo-texto">
                                <?php echo htmlspecialchars((string)($rol['id_rol'] ?? 'N/A'), ENT_QUOTES, 'UTF-8'); ?>
                            </span>
                        </td>
                        <td>
                            <span class="campo-texto">
                                <?php echo htmlspecialchars($rol['nombre_rol'] ?? 'N/A', ENT_QUOTES, 'UTF-8'); ?>
                            </span>
                        </td>
                        <td class="action-buttons">
                            <?php if (!$esProtegido): ?>
                                <button type="button" class="btn-action btn-permisos js-btn-permisos" data-id="<?php echo (int)$rol['id_rol']; ?>" title="Gestionar Permisos">
                                    <img src="assets/img/eye.svg">
                                </button>
                                <button type="button" class="btn-action btn-modificar btn-edit js-btn-edit" data-id="<?php echo (int)$rol['id_rol']; ?>" title="Modificar Rol">
                                    <img src="assets/img/pencil.svg">
                                </button>
                                <button type="button" class="btn-action btn-eliminar btn-delete js-btn-delete" data-id="<?php echo (int)$rol['id_rol']; ?>" title="Eliminar Rol">
                                    <img src="assets/img/circle-x.svg">
                                </button>
                            <?php else: ?>
                                <button type="button" class="btn-action btn-permisos js-btn-permisos" data-id="<?php echo (int)$rol['id_rol']; ?>" title="Gestionar Permisos">
                                    <img src="assets/img/eye.svg">
                                </button>
                                <button class="btn-action btn-disabled" title="Rol Protegido">
                                    <img src="assets/img/circle-x.svg">
                                </button>
                            <?php endif; ?>
                        </td>
                    </tr>
            <?php endforeach; ?>
        </tbody>
    </table>
</div>

<!-- Modal para Registrar/Editar Rol -->
<div id="rolModal" class="modal modal-container">
    <div class="modal-narrow">
        <div class="background-blue">
            <div class="modal-header-content">
                <div class="modal-icon background-blue">
                    <i class="fas fa-user-tag"></i>
                </div>
                <div class="modal-title-content">
                    <h2 id="modalTitle">Incluir Rol</h2>
                    <p id="modalSubtitle">Complete los datos para incluir un nuevo rol</p>
                </div>
                <button type="button" class="btn-help blue" title="Ayuda para Incluir Rol" data-contexto="registrar">
                    <img src="assets/img/info-ayuda.svg" alt="Ayuda">
                </button>
            </div>
        </div>

        <div class="modal-body">
            <form id="rolForm" novalidate>
                <input type="hidden" name="accion" value="registrar">
                <input type="hidden" id="rolId" name="id_rol">
                <div class="form-section">
                    <div class="section-title">
                        <i class="fas fa-info-circle"></i>
                        <h3>Información</h3>
                    </div>

                    <div class="form-row">
                        <div class="form-group">
                            <label for="nombre_rol">Nombre del Rol*</label>
                            <input type="text" id="nombre_rol" name="nombre_rol" placeholder="Ingrese el nombre del rol" maxlength="15" class="input-textnum" autocomplete="off" aria-describedby="snombre_rol">
                            <span class="span-value" id="snombre_rol" role="alert" aria-live="polite"></span>
                        </div>
                    </div>

                    <div class="modal-footer">
                        <button type="button" class="btn-confirmar btn-cancel" data-close-modal="rolModal">
                            <i class="fas fa-times"></i> Cancelar
                        </button>
                        <button type="submit" class="btn-confirmar btn-save">
                            <i class="fas fa-check"></i> Incluir
                        </button>
                    </div>
                </div>
            </form>
        </div>
    </div>
</div>

<div id="deleteRolModal" class="modal modal-container" aria-hidden="true">
    <div class="modal-narrow">
        <div class="background-red">
            <div class="modal-header-content">
                <div class="modal-icon background-red">
                    <i class="fas fa-exclamation-triangle"></i>
                </div>
                <div class="modal-title-content">
                    <h2>Eliminar Rol</h2>
                    <p>Confirmación de eliminación permanente</p>
                </div>
                <button type="button" class="btn-help red" title="Ayuda para Eliminar Rol" data-contexto="eliminar">
                    <img src="assets/img/info-ayuda.svg" alt="Ayuda">
                </button>
            </div>
        </div>

        <div class="modal-body">
            <div class="content-eliminacion">
                <div class="quest-icon">
                    <i class="fas fa-exclamation-circle"></i>
                </div>
                <h3>¿Está seguro de eliminar este rol?</h3>
                <p>Esta acción es permanente y no se puede deshacer.</p>

                <div class="info-eliminacion">
                    <div class="info-row">
                        <label>Rol:</label>
                        <span id="deleteRolName"></span>
                    </div>
                </div>

                <div class="modal-footer-content">
                    <button type="button" class="btn-confirmar btn-cancel" data-close-modal="deleteRolModal">
                        <i class="fas fa-times"></i> Cancelar
                    </button>
                    <button type="button" class="btn-confirmar btn-danger" id="confirmDeleteRol">
                        <i class="fas fa-trash"></i> Eliminar
                    </button>
                </div>
            </div>
        </div>
    </div>
</div>

<style>
    .btn-permisos {
        background: linear-gradient(135deg, #a8e7f7 0%, #059cf3 100%);
    }

    .btn-permisos:hover {
        box-shadow: 0 4px 12px rgba(44, 75, 250, 0.479);
    }

    .btn-disabled {
        background: linear-gradient(135deg, #2c3c41 0%, #012b42 100%);
        pointer-events: none;
    }

    .btn-disabled:hover {
        box-shadow: 0 4px 12px rgba(20, 24, 48, 0.48);
    }
</style>

            <script src="assets/javascript/rol.js?v=<?php echo filemtime(__DIR__ . '/../../assets/javascript/rol.js'); ?>"></script>

<?php
$contenido_pagina = ob_get_clean();

// Incluir la estructura base del dashboard
require_once __DIR__ . '/dashboard_base.php';
?>