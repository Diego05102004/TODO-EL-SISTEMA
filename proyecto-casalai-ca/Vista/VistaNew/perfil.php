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
        error_log("Error al generar JWT en perfil: " . $e->getMessage());
    }
}

// Variables para los componentes reutilizables
$pagina_actual = 'perfil';
$titulo_pagina = 'Perfil de Usuario';

// El controlador ya provee $usuario desde la BD (descifrado).
// Fallback a sesión por seguridad.
$u = is_array($usuario ?? null) ? $usuario : [];
$perfil = [
    'nombres'      => $u['nombres'] ?? ($_SESSION['name'] ?? 'Usuario'),
    'apellidos'    => $u['apellidos'] ?? ($_SESSION['apellidos'] ?? ''),
    'username'     => $u['username'] ?? ($_SESSION['username'] ?? 'usuario'),
    'nombre_rol'   => $u['nombre_rol'] ?? ($_SESSION['nombre_rol'] ?? 'Usuario'),
    'cedula'       => $u['cedula'] ?? ($_SESSION['cedula'] ?? ''),
    'correo'       => $u['correo'] ?? ($_SESSION['correo'] ?? ($_SESSION['email'] ?? '')),
    'telefono'     => $u['telefono'] ?? ($_SESSION['telefono'] ?? ''),
    'foto_perfil'  => $u['foto_perfil'] ?? ($_SESSION['foto_perfil'] ?? '')
];

// Iniciar el buffer de contenido
ob_start();
?>

<link rel="stylesheet" href="assets/styles/modal-formulario.css?v=<?php echo filemtime(__DIR__ . '/../../assets/styles/modal-formulario.css'); ?>">
<link rel="stylesheet" href="assets/styles/perfil.css?v=<?php echo filemtime(__DIR__ . '/../../assets/styles/perfil.css'); ?>">
<script defer src="assets/javascript/perfil.js?v=<?php echo filemtime(__DIR__ . '/../../assets/javascript/perfil.js'); ?>"></script>

<!-- Perfil Header -->
<div class="profile-header-section">
    <div class="profile-avatar-large">
        <div class="avatar-circle" id="avatarCircle">
            <?php if (!empty($perfil['foto_perfil'])): ?>
                <img src="assets/img/uploads/<?php echo htmlspecialchars($perfil['foto_perfil']); ?>" alt="Foto de perfil" class="avatar-img" id="avatarImg">
            <?php else: ?>
                <span class="avatar-initial" id="avatarInitial"><?php echo htmlspecialchars(substr($perfil['nombres'], 0, 1)); ?></span>
            <?php endif; ?>
        </div>
        <button class="btn-change-avatar" id="btn-change-avatar" title="Cambiar foto de perfil">
            <span class="camera-icon"><i class="fas fa-camera"></i></span>
        </button>
    </div>
    <div class="profile-info">
        <h1 class="profile-name"><?php echo htmlspecialchars(trim($perfil['nombres'] . ' ' . $perfil['apellidos'])); ?></h1>
        <span class="profile-role"><?php echo htmlspecialchars($perfil['nombre_rol']); ?></span>
    </div>
</div>

<!-- Secciones del Perfil -->
<div class="profile-sections">
    <!-- Información Personal -->
    <div class="profile-card">
        <div class="card-header">
            <h2>Información Personal</h2>
            <div class="section-actions">
                <button class="btn-table-superior btn-more" id="btn-edit-personal">
                    <i class="fas fa-edit"></i> Editar
                </button>
                <button class="btn-table-superior btn-ayuda" id="btn-ayuda-perfil" title="Visualizar Ayuda">
                    <img src="assets/img/info-ayuda.svg">
                </button>
            </div>
        </div>
        <div class="card-content">
            <div class="info-grid" id="personal-info-display">
                <div class="info-item">
                    <label>Nombre Completo</label>
                    <p id="display-nombre"><?php echo htmlspecialchars(trim($perfil['nombres'] . ' ' . $perfil['apellidos'])); ?></p>
                </div>
                <div class="info-item">
                    <label>Usuario</label>
                    <p id="display-username"><?php echo htmlspecialchars($perfil['username']); ?></p>
                </div>
                <div class="info-item">
                    <label>Cédula</label>
                    <p><?php echo htmlspecialchars($perfil['cedula']); ?></p>
                </div>
                <div class="info-item">
                    <label>Teléfono</label>
                    <p id="display-telefono"><?php echo htmlspecialchars($perfil['telefono']); ?></p>
                </div>
                <div class="info-item">
                    <label>Rol</label>
                    <p><?php echo htmlspecialchars($perfil['nombre_rol']); ?></p>
                </div>
            </div>

            <form id="form-personal" class="perfil-form" style="display:none;">
                <div class="form-row">
                    <div class="form-group">
                        <label for="nombres">Nombres*</label>
                        <input type="text" id="nombres" name="nombres" class="input-textnum" maxlength="50" value="<?php echo htmlspecialchars($perfil['nombres']); ?>">
                        <span id="snombres" class="span-value"></span>
                    </div>
                    <div class="form-group">
                        <label for="apellidos">Apellidos*</label>
                        <input type="text" id="apellidos" name="apellidos" class="input-textnum" maxlength="50" value="<?php echo htmlspecialchars($perfil['apellidos']); ?>">
                        <span id="sapellidos" class="span-value"></span>
                    </div>
                </div>
                <div class="form-row">
                    <div class="form-group">
                        <label for="telefono">Teléfono</label>
                        <input type="text" id="telefono" name="telefono" class="input-textnum" maxlength="13" placeholder="0400-000-0000" value="<?php echo htmlspecialchars($perfil['telefono']); ?>">
                        <span id="stelefono" class="span-value"></span>
                    </div>
                </div>
                <div class="modal-footer">
                    <button type="button" class="btn-confirmar btn-cancel" id="btn-cancel-personal"><i class="fas fa-times"></i> Cancelar</button>
                    <button type="submit" class="btn-confirmar btn-save"><i class="fas fa-check"></i> Guardar</button>
                </div>
            </form>
        </div>
    </div>

    <!-- Seguridad -->
    <div class="profile-card">
        <div class="card-header">
            <h2>Seguridad</h2>
        </div>
        <div class="card-content">
            <div class="security-items">
                <div class="security-item">
                    <div class="security-icon"><i class="fas fa-envelope"></i></div>
                    <div class="security-info">
                        <h4>Correo Electrónico</h4>
                        <p id="display-correo"><?php echo htmlspecialchars($perfil['correo']); ?></p>
                    </div>
                    <button class="btn-table-superior btn-more" id="btn-change-email">
                        <i class="fas fa-edit"></i> Actualizar
                    </button>
                </div>

                <!-- Formulario correo (oculto) -->
                <form id="form-email" class="perfil-form" style="display:none; width:100%;">
                    <div class="form-group">
                        <label for="current_email">Correo Actual</label>
                        <input type="email" id="current_email" class="input-textnum" value="<?php echo htmlspecialchars($perfil['correo']); ?>" disabled>
                    </div>
                    <div class="form-group">
                        <label for="new_email">Nuevo Correo*</label>
                        <input type="email" id="new_email" name="new_email" class="input-textnum" maxlength="100" placeholder="correo@gmail.com">
                        <span id="snew_email" class="span-value"></span>
                    </div>
                    <div class="form-group">
                        <label for="password_email">Contraseña Actual*</label>
                        <input type="password" id="password_email" name="password" class="input-textnum" maxlength="15" placeholder="Confirma con tu contraseña">
                    </div>
                    <div class="modal-footer">
                        <button type="button" class="btn-confirmar btn-cancel" id="btn-cancel-email"><i class="fas fa-times"></i> Cancelar</button>
                        <button type="submit" class="btn-confirmar btn-save"><i class="fas fa-check"></i> Actualizar</button>
                    </div>
                </form>

                <div class="security-item">
                    <div class="security-icon"><i class="fas fa-lock"></i></div>
                    <div class="security-info">
                        <h4>Contraseña</h4>
                        <p>Cambia tu contraseña de acceso</p>
                    </div>
                    <button class="btn-table-superior btn-more" id="btn-change-password">
                        <i class="fas fa-edit"></i> Cambiar
                    </button>
                </div>

                <!-- Formulario password (oculto) -->
                <form id="form-password" class="perfil-form" style="display:none; width:100%;">
                    <div class="form-group">
                        <label for="current_password">Contraseña Actual</label>
                        <input type="password" id="current_password" name="current_password" class="input-textnum" maxlength="15" autocomplete="current-password" required>
                    </div>
                    <div class="form-group">
                        <label for="new_password">Nueva Contraseña*</label>
                        <input type="password" id="new_password" name="new_password" class="input-textnum" maxlength="15" placeholder="Nueva contraseña">
                        <span id="snew_password" class="span-value"></span>
                    </div>
                    <div class="form-group">
                        <label for="confirm_password">Confirmar Contraseña*</label>
                        <input type="password" id="confirm_password" name="confirm_password" class="input-textnum" maxlength="15" placeholder="Confirma tu nueva contraseña">
                        <span id="sconfirm_password" class="span-value"></span>
                    </div>
                    <div class="modal-footer">
                        <button type="button" class="btn-confirmar btn-cancel" id="btn-cancel-password"><i class="fas fa-times"></i> Cancelar</button>
                        <button type="submit" class="btn-confirmar btn-save"><i class="fas fa-check"></i> Actualizar</button>
                    </div>
                </form>
            </div>
        </div>
    </div>
</div>

<!-- Modal para Cambiar Foto de Perfil -->
<div id="avatarModal" class="modal">
    <div class="modal-content">
        <div class="modal-header">
            <h2>Cambiar Foto de Perfil</h2>
            <span class="close-modal" id="closeAvatarModal">&times;</span>
        </div>
        <div class="modal-body">
            <form id="form-avatar">
                <div class="avatar-preview-modal" id="avatarPreview">
                    <?php if (!empty($perfil['foto_perfil'])): ?>
                        <img src="assets/img/uploads/<?php echo htmlspecialchars($perfil['foto_perfil']); ?>" alt="Vista previa" class="avatar-preview-img" id="avatarPreviewImg">
                    <?php else: ?>
                        <span id="avatarPreviewInitial"><?php echo htmlspecialchars(substr($perfil['nombres'], 0, 1)); ?></span>
                    <?php endif; ?>
                </div>
                <div class="form-row">
                    <div class="form-group" style="min-width: 400px; !important;">
                        <label for="foto_perfil">Seleccionar Imagen</label>
                            <input type="file" id="foto_perfil" name="foto_perfil" accept="image/*">
                            <small class="text-muted">Formatos: JPG, PNG, GIF. Máximo 2MB</small>
                        <span id="sfoto_perfil" class="span-value"></span>
                    </div>
                </div>
            </form>
        </div>
        <div class="modal-footer">
            <button class="btn-confirmar btn-cancel" id="btn-cancel-avatar">
                <i class="fas fa-times"></i> Cancelar
            </button>
            <button class="btn-confirmar btn-save" id="btn-save-avatar">
                <i class="fas fa-save"></i> Guardar
            </button>
        </div>
    </div>
</div>

<?php
$contenido_pagina = ob_get_clean();

// Incluir la estructura base del dashboard
require_once __DIR__ . '/dashboard_base.php';
?>
