<?php
if (session_status() === PHP_SESSION_NONE) {
    session_start();
}

if (!isset($_SESSION['name'])) {
    header('Location: ../..');
    exit();
}

require_once __DIR__ . '/../../Modelo/Config/Auth.php';
use Usuario\ProyectoCasalaiCa\Config\Auth;

if (!Auth::validateToken() && isset($_SESSION['id_usuario']) && isset($_SESSION['nombre_rol'])) {
    try {
        $token = Auth::generateToken($_SESSION['id_usuario'], $_SESSION['nombre_rol']);
        Auth::setTokenCookie($token);
    } catch (Exception $e) {
        error_log('Error al generar JWT en proveedor: ' . $e->getMessage());
    }
}

$pagina_actual = 'Proveedores';
$titulo_pagina = 'Gestionar Proveedores';
$proveedoresLista = is_array($proveedores ?? null) ? array_values($proveedores) : [];
$permisosProveedor = is_array($permisosUsuario ?? null) ? $permisosUsuario : [];
$puedeIngresarProveedores = !empty($permisosProveedor['ingresar']);
$puedeConsultarProveedores = !empty($permisosProveedor['consultar']);
$puedeIncluirProveedores = !empty($permisosProveedor['incluir']);
$puedeModificarProveedores = !empty($permisosProveedor['modificar']);
$puedeEliminarProveedores = !empty($permisosProveedor['eliminar']);

$totalProveedores = count($proveedoresLista);
$totalHabilitados = 0;
$totalInhabilitados = 0;
foreach ($proveedoresLista as $proveedor) {
    if (strtolower(trim((string)($proveedor['estado'] ?? ''))) === 'habilitado') {
        $totalHabilitados++;
    } else {
        $totalInhabilitados++;
    }
}
$porcentajeHabilitados = $totalProveedores > 0 ? round(($totalHabilitados / $totalProveedores) * 100) : 0;
$porcentajeInhabilitados = $totalProveedores > 0 ? round(($totalInhabilitados / $totalProveedores) * 100) : 0;

$escapeProveedor = static function ($value) {
    $text = (string)($value ?? '');
    $binary = base64_decode($text, true);
    if ($binary !== false && strlen($binary) >= 4 && unpack('N', substr($binary, 0, 4))[1] === 256) {
        $text = 'Dato cifrado no disponible';
    }
    return htmlspecialchars($text, ENT_QUOTES, 'UTF-8');
};

ob_start();
?>

<script src="assets/public/js/jquery-3.7.1.min.js"></script>
<script src="assets/javascript/datatable.js"></script>
<script defer src="assets/javascript/proveedor.js?v=<?php echo filemtime(__DIR__ . '/../../assets/javascript/proveedor.js'); ?>"></script>
<link rel="stylesheet" href="assets/styles/cards.css?v=<?php echo filemtime(__DIR__ . '/../../assets/styles/cards.css'); ?>">

<div id="providerPermissionConfig" hidden
    data-ingresar="<?= $puedeIngresarProveedores ? 'true' : 'false' ?>"
    data-consultar="<?= $puedeConsultarProveedores ? 'true' : 'false' ?>"
    data-incluir="<?= $puedeIncluirProveedores ? 'true' : 'false' ?>"
    data-modificar="<?= $puedeModificarProveedores ? 'true' : 'false' ?>"
    data-eliminar="<?= $puedeEliminarProveedores ? 'true' : 'false' ?>"></div>

<div class="summary-cards" id="providerSummaryCards" <?= $puedeConsultarProveedores ? '' : 'hidden' ?>>
    <div class="summary-card sales">
        <div class="card-icon"><i class="fas fa-building"></i></div>
        <div class="card-content">
            <h3>Total Proveedores</h3>
            <div class="card-data">
                <p class="card-value" id="totalProvidersCount"><?= $totalProveedores ?></p>
            </div>
        </div>
    </div>

    <div class="summary-card income">
        <div class="card-icon"><i class="fas fa-building-circle-check"></i></div>
        <div class="card-content">
            <h3>Proveedores Habilitados</h3>
            <div class="card-data">
                <p class="card-value" id="activeProvidersCount"><?= $totalHabilitados ?></p>
                <div class="progress-circle">
                    <svg viewBox="0 0 36 36" class="circular-chart">
                        <path class="circle-bg" d="M18 2.0845 a 15.9155 15.9155 0 0 1 0 31.831 a 15.9155 15.9155 0 0 1 0 -31.831" />
                        <path id="activeProvidersCircle" class="circle" stroke-dasharray="<?= $porcentajeHabilitados ?>, 100" d="M18 2.0845 a 15.9155 15.9155 0 0 1 0 31.831 a 15.9155 15.9155 0 0 1 0 -31.831" />
                    </svg>
                    <span class="percentage" id="activeProvidersPercentage"><?= $porcentajeHabilitados ?>%</span>
                </div>
            </div>
        </div>
    </div>

    <div class="summary-card expenses">
        <div class="card-icon"><i class="fas fa-building-circle-xmark"></i></div>
        <div class="card-content">
            <h3>Proveedores Inhabilitados</h3>
            <div class="card-data">
                <p class="card-value" id="inactiveProvidersCount"><?= $totalInhabilitados ?></p>
                <div class="progress-circle">
                    <svg viewBox="0 0 36 36" class="circular-chart">
                        <path class="circle-bg" d="M18 2.0845 a 15.9155 15.9155 0 0 1 0 31.831 a 15.9155 15.9155 0 0 1 0 -31.831" />
                        <path id="inactiveProvidersCircle" class="circle" stroke-dasharray="<?= $porcentajeInhabilitados ?>, 100" d="M18 2.0845 a 15.9155 15.9155 0 0 1 0 31.831 a 15.9155 15.9155 0 0 1 0 -31.831" />
                    </svg>
                    <span class="percentage" id="inactiveProvidersPercentage"><?= $porcentajeInhabilitados ?>%</span>
                </div>
            </div>
        </div>
    </div>
</div>

<div class="table-section" id="providerTableSection">
    <div class="section-header">
        <h2>Listar Proveedores</h2>
        <div class="filters-section" <?= $puedeConsultarProveedores ? '' : 'hidden' ?>>
            <div class="filter-options">
                <select id="filtro-estatus" class="select-filter" aria-label="Filtrar por estatus">
                    <option value="">Todos los estados</option>
                    <option value="habilitado">Habilitados</option>
                    <option value="inhabilitado">Inhabilitados</option>
                </select>
            </div>
        </div>
        <div class="section-actions">
            <button type="button" class="btn-table-superior btn-ayuda" title="Visualizar Ayuda">
                <img src="assets/img/info-ayuda.svg" alt="Ayuda">
            </button>
            <button type="button" id="btn-incluir-proveedor" class="btn-table-superior btn-incluir"
                title="Incluir Proveedores" <?= $puedeIncluirProveedores ? '' : 'hidden' ?>>
                <img src="assets/img/plus.svg" alt="Incluir">
            </button>
        </div>
    </div>

    <div id="providerPermissionMessage" role="status" style="color:#b02a37;text-align:center;margin:20px 0;"
        <?= $puedeConsultarProveedores ? 'hidden' : '' ?>>
        No tienes permiso para consultar los proveedores.
    </div>

    <table id="tabla-proveedores" class="table-info" data-datatable data-page-length="10"
        data-datatable-order='[[0, "asc"]]' data-datatable-no-order="7" data-datatable-no-search="7"
        <?= $puedeConsultarProveedores ? '' : 'hidden' ?>>
        <thead>
            <tr>
                <th>Nombre<br>(Proveedor)</th>
                <th>RIF (Proveedor)</th>
                <th>Nombre<br>(Representante)</th>
                <th>Correo</th>
                <th>Dirección</th>
                <th>Teléfono<br>Principal</th>
                <th>Estatus</th>
                <th>Acciones</th>
            </tr>
        </thead>
        <tbody>
            <?php foreach ($proveedoresLista as $proveedor): ?>
                <?php
                $idProveedor = (int)($proveedor['id_proveedor'] ?? 0);
                $estadoProveedor = strtolower(trim((string)($proveedor['estado'] ?? '')));
                $estadoProveedor = $estadoProveedor === 'habilitado' ? 'habilitado' : 'inhabilitado';
                $claseEstado = $estadoProveedor === 'habilitado' ? 'active' : 'inactive';
                ?>
                <tr data-id="<?= $idProveedor ?>">
                    <td><span class="campo-texto"><?= $escapeProveedor($proveedor['nombre_proveedor'] ?? '') ?></span></td>
                    <td><span class="campo-texto"><?= $escapeProveedor($proveedor['rif_proveedor'] ?? '') ?></span></td>
                    <td><span class="campo-texto"><?= $escapeProveedor($proveedor['nombre_representante'] ?? '') ?></span></td>
                    <td><span class="campo-texto"><?= $escapeProveedor($proveedor['correo_proveedor'] ?? '') ?></span></td>
                    <td><span class="campo-texto"><?= $escapeProveedor($proveedor['direccion_proveedor'] ?? '') ?></span></td>
                    <td><span class="campo-texto"><?= $escapeProveedor($proveedor['telefono_1'] ?? '') ?></span></td>
                    <td>
                        <span class="status <?= $claseEstado ?>" data-provider-action="status"
                            <?php if ($puedeModificarProveedores): ?>
                                title="Cambiar estatus" role="button" tabindex="0"
                            <?php endif; ?>>
                            <?= $estadoProveedor === 'habilitado' ? 'Habilitado' : 'Inhabilitado' ?>
                        </span>
                    </td>
                    <td class="action-buttons">
                        <button type="button" class="btn-action btn-detallar" data-provider-action="details"
                            title="Detallar Proveedores" aria-label="Detallar Proveedor"
                            <?= $puedeConsultarProveedores ? '' : 'hidden' ?>>
                            <img src="assets/img/eye.svg" alt="">
                        </button>
                        <button type="button" class="btn-action btn-modificar" data-provider-action="edit"
                            title="Modificar Proveedores" aria-label="Modificar Proveedor"
                            <?= $puedeModificarProveedores ? '' : 'hidden' ?>>
                            <img src="assets/img/pencil.svg" alt="">
                        </button>
                        <button type="button" class="btn-action btn-eliminar" data-provider-action="delete"
                            title="Eliminar Proveedores" aria-label="Eliminar Proveedor"
                            <?= $puedeEliminarProveedores ? '' : 'hidden' ?>>
                            <img src="assets/img/circle-x.svg" alt="">
                        </button>
                    </td>
                </tr>
            <?php endforeach; ?>
        </tbody>
    </table>
</div>

<div id="providerModal" class="modal modal-container" aria-hidden="true">
    <div class="modal-broad">
        <div class="background-blue">
            <div class="modal-header-content">
                <div class="modal-icon background-blue"><i class="fas fa-building"></i></div>
                <div class="modal-title-content">
                    <h2 id="providerModalTitle">Incluir Proveedores</h2>
                    <p id="providerModalSubtitle">Complete los datos del proveedor.</p>
                </div>
                <button type="button" class="btn-help blue" data-contexto="registrar" title="Ayuda para Incluir Proveedores">
                    <img src="assets/img/info-ayuda.svg" alt="Ayuda">
                </button>
            </div>
        </div>

        <div class="modal-body">
            <form id="providerForm" novalidate>
                <input type="hidden" id="providerId" name="id_proveedor">
                <div class="form-section">
                    <div class="section-title">
                        <i class="fas fa-address-card"></i>
                        <h3>Información del proveedor</h3>
                    </div>

                    <div class="form-row">
                        <div class="form-group">
                            <label for="nombre_proveedor">Nombre del Proveedor*</label>
                            <input type="text" class="input-textnum" id="nombre_proveedor" name="nombre_proveedor" maxlength="200">
                            <span class="span-value" id="snombre_proveedor"></span>
                        </div>
                        <div class="form-group">
                            <label for="rif_proveedor">RIF del Proveedor*</label>
                            <input type="text" class="input-textnum" id="rif_proveedor" name="rif_proveedor" maxlength="20" placeholder="J-12345678-9">
                            <span class="span-value" id="srif_proveedor"></span>
                        </div>
                        <div class="form-group">
                            <label for="nombre_representante">Nombre del Representante*</label>
                            <input type="text" class="input-textnum" id="nombre_representante" name="nombre_representante" maxlength="200">
                            <span class="span-value" id="snombre_representante"></span>
                        </div>
                    </div>

                    <div class="form-row">
                        <div class="form-group">
                            <label for="rif_representante">RIF del Representante*</label>
                            <input type="text" class="input-textnum" id="rif_representante" name="rif_representante" maxlength="20" placeholder="V-12345678-9">
                            <span class="span-value" id="srif_representante"></span>
                        </div>
                        <div class="form-group">
                            <label for="correo_proveedor">Correo</label>
                            <input type="email" class="input-textnum" id="correo_proveedor" name="correo_proveedor" maxlength="255" placeholder="contacto@empresa.com">
                            <span class="span-value" id="scorreo_proveedor"></span>
                        </div>
                        <div class="form-group">
                            <label for="telefono_1">Teléfono Principal</label>
                            <input type="tel" class="input-textnum" id="telefono_1" name="telefono_1" maxlength="20" placeholder="0414-1234567">
                            <span class="span-value" id="stelefono_1"></span>
                        </div>
                    </div>

                    <div class="form-row">
                        <div class="form-group">
                            <label for="telefono_2">Teléfono Secundario</label>
                            <input type="tel" class="input-textnum" id="telefono_2" name="telefono_2" maxlength="20" placeholder="0212-1234567">
                            <span class="span-value" id="stelefono_2"></span>
                        </div>
                        <div class="form-group">
                            <label for="direccion_proveedor">Dirección</label>
                            <textarea class="input-textnum" id="direccion_proveedor" name="direccion_proveedor" maxlength="500" rows="2"></textarea>
                            <span class="span-value" id="sdireccion_proveedor"></span>
                        </div>
                        <div class="form-group">
                            <label for="observacion">Observación</label>
                            <textarea class="input-textnum" id="observacion" name="observacion" maxlength="1000" rows="2"></textarea>
                            <span class="span-value" id="sobservacion"></span>
                        </div>
                    </div>

                    <div class="modal-footer">
                        <button type="button" class="btn-confirmar btn-cancel" data-close-modal="providerModal">
                            <i class="fas fa-times"></i> Cancelar
                        </button>
                        <button type="submit" class="btn-confirmar btn-save" id="btn-save-provider">
                            <i class="fas fa-check"></i> Incluir
                        </button>
                    </div>
                </div>
            </form>
        </div>
    </div>
</div>

<div id="providerDetailsModal" class="modal modal-container" aria-hidden="true">
    <div class="modal-narrow">
        <div class="background-blue">
            <div class="modal-header-content">
                <div class="modal-icon background-blue"><i class="fas fa-eye"></i></div>
                <div class="modal-title-content">
                    <h2>Detallar Proveedores</h2>
                    <p>Información completa del proveedor seleccionado.</p>
                </div>
                <span class="close-modal" data-close-modal="providerDetailsModal" aria-label="Cerrar">&times;</span>
            </div>
        </div>
        <div class="modal-body body-data">
            <div class="detallado-column">
                <div class="detalle-section">
                    <div class="section-title">
                        <i class="fas fa-info-circle"></i>
                        <h3>Información General</h3>
                    </div>
                    <div class="detallado-row">
                        <div class="detalle-item detalle-column"><strong class="title-data">Proveedor:</strong><span id="detailProviderName"></span></div>
                        <div class="detalle-item detalle-column"><strong class="title-data">RIF:</strong><span id="detailProviderRif"></span></div>
                        <div class="detalle-item detalle-column"><strong class="title-data">Representante:</strong><span id="detailProviderRepresentative"></span></div>
                        <div class="detalle-item detalle-column"><strong class="title-data">RIF del Representante:</strong><span id="detailProviderRepRif"></span></div>
                        <div class="detalle-item detalle-column"><strong class="title-data">Correo:</strong><span id="detailProviderEmail"></span></div>
                        <div class="detalle-item detalle-column"><strong class="title-data">Teléfono Principal:</strong><span id="detailProviderPhone1"></span></div>
                        <div class="detalle-item detalle-column"><strong class="title-data">Teléfono Secundario:</strong><span id="detailProviderPhone2"></span></div>
                        <div class="detalle-item detalle-column"><strong class="title-data">Dirección:</strong><span id="detailProviderAddress"></span></div>
                        <div class="detalle-item detalle-column"><strong class="title-data">Observación:</strong><span id="detailProviderObservation"></span></div>
                        <div class="detalle-item detalle-column"><strong class="title-data">Estatus:</strong><span id="detailProviderStatus"></span></div>
                    </div>
                </div>
            </div>
        </div>
    </div>
</div>

<div id="providerDeleteModal" class="modal modal-container" aria-hidden="true">
    <div class="modal-narrow">
        <div class="background-red">
            <div class="modal-header-content">
                <div class="modal-icon background-red"><i class="fas fa-exclamation-triangle"></i></div>
                <div class="modal-title-content">
                    <h2>Eliminar Proveedores</h2>
                    <p>Confirmación de eliminación permanente.</p>
                </div>
                <button type="button" class="btn-help red" data-contexto="eliminar" title="Ayuda para Eliminar Proveedores">
                    <img src="assets/img/info-ayuda.svg" alt="Ayuda">
                </button>
            </div>
        </div>
        <div class="modal-body">
            <div class="content-eliminacion">
                <div class="quest-icon"><i class="fas fa-exclamation-circle"></i></div>
                <h3>¿Está seguro de eliminar este proveedor?</h3>
                <p>La eliminación no se podrá realizar si tiene recepciones asociadas.</p>
                <div class="info-eliminacion">
                    <div class="info-row"><label>Proveedor:</label><span id="deleteProviderName"></span></div>
                </div>
                <div class="modal-footer-content">
                    <button type="button" class="btn-confirmar btn-cancel" data-close-modal="providerDeleteModal">
                        <i class="fas fa-times"></i> Cancelar
                    </button>
                    <button type="button" class="btn-confirmar btn-danger" id="confirmDeleteProvider">
                        <i class="fas fa-trash"></i> Eliminar
                    </button>
                </div>
            </div>
        </div>
    </div>
</div>

<div id="providerStatusModal" class="modal modal-container" aria-hidden="true">
    <div class="modal-narrow">
        <div class="background-blue">
            <div class="modal-header-content">
                <div class="modal-icon background-blue"><i class="fas fa-building-circle-check"></i></div>
                <div class="modal-title-content">
                    <h2>Habilitar/Inhabilitar Proveedores</h2>
                    <p>Confirme el cambio de estatus del proveedor.</p>
                </div>
                <button type="button" class="btn-help blue" data-contexto="estado" title="Ayuda para cambiar el estatus">
                    <img src="assets/img/info-ayuda.svg" alt="Ayuda">
                </button>
            </div>
        </div>
        <div class="modal-body">
            <div class="content-status">
                <div class="status-icon"><i class="fas fa-question-circle"></i></div>
                <h3>¿Desea cambiar el estatus de este proveedor?</h3>
                <div class="info-status">
                    <div class="info-row"><label>Proveedor:</label><span id="providerStatusName"></span></div>
                    <div class="info-row"><label>Nuevo estatus:</label><span id="providerStatusNext"></span></div>
                </div>
                <div class="modal-footer-content">
                    <button type="button" class="btn-confirmar btn-cancel" data-close-modal="providerStatusModal">
                        <i class="fas fa-times"></i> Cancelar
                    </button>
                    <button type="button" class="btn-confirmar btn-cambiar" id="confirmProviderStatus">
                        <i class="fas fa-check"></i> Confirmar
                    </button>
                </div>
            </div>
        </div>
    </div>
</div>

<?php
$contenido_pagina = ob_get_clean();
require_once __DIR__ . '/dashboard_base.php';
?>
