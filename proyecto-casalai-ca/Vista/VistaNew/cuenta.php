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
        error_log("Error al generar JWT en cuenta: " . $e->getMessage());
    }
}

// Variables para los componentes reutilizables
$pagina_actual = 'Cuentas Bancarias';
$titulo_pagina = 'Gestionar Cuentas Bancarias';

// Iniciar el buffer de contenido
ob_start();
?>

<script src="assets/public/js/jquery-3.7.1.min.js"></script>
<script src="assets/javascript/datatable.js"></script>
<script defer src="assets/javascript/cuenta.js?v=<?php echo filemtime(__DIR__ . '/../../assets/javascript/cuenta.js'); ?>"></script>

<div class="table-section" id="contenedor-cuentas">
    <div class="section-header">
        <h2>Listar Cuentas Bancarias</h2>
        <div class="filters-section">
            <div class="filter-options">
                <select id="filtro-estatus" class="select-filter">
                    <option value="">Todos los estados</option>
                    <option value="habilitado">Habilitado</option>
                    <option value="inhabilitado">Inhabilitado</option>
                </select>
            </div>
        </div>
        <div class="section-actions">
            <button type="button" class="btn-table-superior btn-ayuda" title="Visualizar Ayuda">
                <img src="assets/img/info-ayuda.svg">
            </button>
            <button type="button" id="btn-add-cuenta" class="btn-table-superior btn-incluir" title="Incluir Cuentas Bancarias">
                <img src="assets/img/plus.svg">
            </button>
        </div>
    </div>

    <div id="mensaje-permiso" style="display:none; color:#d30000; text-align:center; margin:20px 0; font-weight:600;"></div>

    <!-- Tabla de Cuentas -->
    <table id="tablaCuentas" class="table-info" data-datatable data-page-length="10" data-datatable-order='[[0, "desc"]]' data-datatable-no-order="4">
        <thead>
            <tr>
                <th>Nombre del Banco</th>
                <th>Número de Cuenta</th>
                <th>Métodos de Pago</th>
                <th>Estatus</th>
                <th>Acciones</th>
            </tr>
        </thead>
        <tbody>
            <?php foreach ($cuentabancos as $cuenta): ?>
                <?php if ($cuenta['id_cuenta'] != 1 && $cuenta['id_cuenta'] != 0){?>
                    <tr data-id="<?php echo $cuenta['id_cuenta']; ?>">
                        <td>
                            <span class="campo-texto">
                                <?php echo htmlspecialchars($cuenta['nombre_banco']); ?>
                            </span>
                        </td>
                        <td>
                            <span class="campo-texto">
                                <?php echo htmlspecialchars($cuenta['numero_cuenta']); ?>
                            </span>
                        </td>
                        <td>
                            <div class="metodos-lista">
                                <?php
                                $metodosPago = array_filter(array_map('trim', explode(',', $cuenta['metodos'] ?? '')));
                                if ($metodosPago):
                                    foreach ($metodosPago as $metodo):
                                ?>
                                    <span class="role-badge"><?php echo htmlspecialchars($metodo, ENT_QUOTES, 'UTF-8'); ?></span>
                                <?php
                                    endforeach;
                                else:
                                ?>
                                    <span class="role-badge">-</span>
                                <?php endif; ?>
                            </div>
                        </td>
                        <td>
                            <span
                                class="status <?php echo (strtolower($cuenta['estado'] ?? '') == 'habilitado') ? 'active' : 'inactive'; ?>"
                                data-id="<?php echo $cuenta['id_cuenta']; ?>"
                                style="cursor: pointer;"
                                title="Cambiar Estatus">
                                <?php echo htmlspecialchars(ucfirst(strtolower($cuenta['estado'] ?? 'inhabilitado')), ENT_QUOTES, 'UTF-8'); ?>
                            </span>
                        </td>
                        <td class="action-buttons">
                            <button type="button" class="btn-action btn-detallar"
                                title="Detallar Cuentas Bancarias"
                                data-iddtl="<?php echo $cuenta['id_cuenta']; ?>"
                                data-nombredtl="<?php echo htmlspecialchars($cuenta['nombre_banco']); ?>"
                                data-numerodtl="<?php echo htmlspecialchars($cuenta['numero_cuenta']); ?>"
                                data-rifdtl="<?php echo htmlspecialchars($cuenta['rif_cuenta']); ?>"
                                data-telefonodtl="<?php echo htmlspecialchars($cuenta['telefono_cuenta']); ?>"
                                data-correodtl="<?php echo htmlspecialchars($cuenta['correo_cuenta']); ?>"
                                data-metodosdtl="<?php echo htmlspecialchars($cuenta['metodos']); ?>"
                                data-estatusdtl="<?php echo htmlspecialchars($cuenta['estado']); ?>">
                                <img src="assets/img/eye.svg">
                            </button>
                            <button type="button" class="btn-action btn-modificar"
                                title="Modificar Cuentas Bancarias"
                                data-id="<?php echo $cuenta['id_cuenta']; ?>"
                                data-nombre="<?php echo htmlspecialchars($cuenta['nombre_banco']); ?>"
                                data-numero="<?php echo htmlspecialchars($cuenta['numero_cuenta']); ?>"
                                data-rif="<?php echo htmlspecialchars($cuenta['rif_cuenta']); ?>"
                                data-telefono="<?php echo htmlspecialchars($cuenta['telefono_cuenta']); ?>"
                                data-correo="<?php echo htmlspecialchars($cuenta['correo_cuenta']); ?>"
                                data-metodos="<?php echo htmlspecialchars($cuenta['metodos']); ?>">
                                <img src="assets/img/pencil.svg">
                            </button>
                            <button type="button" class="btn-action btn-eliminar"
                                title="Eliminar Cuentas Bancarias"
                                data-id="<?php echo $cuenta['id_cuenta']; ?>">
                                <img src="assets/img/circle-x.svg">
                            </button>
                        </td>
                    </tr>
                <?php } ?>
            <?php endforeach; ?>
        </tbody>
    </table>
</div>

<!-- Modal para Registrar/Editar Cuenta -->
<div id="cuentaModal" class="modal modal-container" aria-hidden="true">
    <div class="modal-broad">
        <div class="background-blue">
            <div class="modal-header-content">
                <div class="modal-icon background-blue">
                    <i class="fas fa-bank"></i>
                </div>
                <div class="modal-title-content">
                    <h2 id="modalTitle">Incluir Cuentas Bancarias</h2>
                    <p id="modalSubtitle">Complete los datos para incluir una nueva cuenta bancaria</p>
                </div>
                <button type="button" id="btn-ayuda-modal-cuenta" class="btn-help blue" title="Ayuda para Incluir Cuentas Bancarias" data-contexto="registrar">
                    <img src="assets/img/info-ayuda.svg">
                </button>
            </div>
        </div>

        <div class="modal-body">
            <form id="cuentaForm" enctype="multipart/form-data" novalidate>
                <input type="hidden" id="cuentaAccion" name="accion" value="registrar">
                <input type="hidden" id="cuentaId" name="id_cuenta">

                <div class="form-section">
                    <div class="section-title">
                        <i class="fas fa-info-circle"></i>
                        <h3>Información</h3>
                    </div>
                    <input type="hidden" id="userId" name="id_usuario">

                    <div class="form-row">
                        <div class="form-group">
                            <label for="nombre_banco">Nombre del Banco*</label>
                            <input type="text" class="input-textnum" id="nombre_banco" name="nombre_banco" placeholder="Ej: Banco de Venezuela" maxlength="20" required>
                            <span class="span-value" id="snombre_banco"></span>
                        </div>

                        <div class="form-group">
                            <label for="numero_cuenta">Número de Cuenta*</label>
                            <input type="text" class="input-textnum" id="numero_cuenta" name="numero_cuenta" placeholder="0100-0000-00-0000000000" maxlength="23" required>
                            <span class="span-value" id="snumero_cuenta"></span>
                        </div>

                        <div class="form-group">
                            <label for="rif_cuenta">RIF*</label>
                            <input type="text" class="input-textnum" id="rif_cuenta" name="rif_cuenta" placeholder="V-12345678-9" maxlength="12" required>
                            <span class="span-value" id="srif_cuenta"></span>
                        </div>
                    </div>

                    <div class="form-row">
                        <div class="form-group">
                            <label for="telefono_cuenta">Teléfono*</label>
                            <input type="text" class="input-textnum" id="telefono_cuenta" name="telefono_cuenta" placeholder="0400-000-0000" maxlength="13" required>
                            <span class="span-value" id="stelefono_cuenta"></span>
                        </div>

                        <div class="form-group">
                            <label for="correo_cuenta">Correo Electrónico*</label>
                            <input type="email" class="input-textnum" id="correo_cuenta" name="correo_cuenta" placeholder="Ej: correo@gmail.com" maxlength="50" required>
                            <span class="span-value" id="scorreo_cuenta"></span>
                        </div>
                    </div>

                    <div class="form-row">
                        <div class="form-group">
                            <label for="tipo_moneda">Tipo de Moneda*</label>
                            <select id="tipo_moneda" name="tipo_moneda" class="input-select" required>
                                <option value="">Seleccione moneda</option>
                                <option value="bs">Bolívares (Bs)</option>
                                <option value="usd">Dólares (USD)</option>
                            </select>
                            <span class="span-value" id="stipo_moneda"></span>
                        </div>

                        <div class="form-group">
                            <label class="label-checkbox">Métodos de Pago Aceptados:*</label>
                            <div class="metodos-bs" id="metodosBs">
                                <div class="metodo-check">
                                    <input type="checkbox" class="btn-check" value="Pago Movil" id="pagoMovil" name="metodos_pago[]" autocomplete="off">
                                    <label class="btn-metodo" for="pagoMovil">Pago Móvil</label>
                                </div>
                                <div class="metodo-check">
                                    <input type="checkbox" class="btn-check" value="Transferencia" id="transferencia" name="metodos_pago[]" autocomplete="off">
                                    <label class="btn-metodo" for="transferencia">Transferencia</label>
                                </div>
                            </div>
                            <div class="metodos-usd" id="metodosUsd" style="display:none;">
                                <div class="metodo-check">
                                    <input type="checkbox" class="btn-check" value="Zelle" id="zelle" name="metodos_pago[]" autocomplete="off">
                                    <label class="btn-metodo" for="zelle">Zelle</label>
                                </div>
                            </div>
                            <span class="span-value error-message" id="smetodos_pago"></span>
                        </div>
                    </div>
                
                    <div class="modal-footer">
                        <button type="button" class="btn-confirmar btn-cancel" data-close-modal="cuentaModal">
                            <i class="fas fa-times"></i> Cancelar
                        </button>
                        <button type="submit" id="btn-save-cuenta" class="btn-confirmar btn-save">
                            <i class="fas fa-check"></i> Incluir
                        </button>
                    </div>
                </div>
            </form>
        </div>
    </div>
</div>

<div id="cuentaDetailsModal" class="modal modal-container" aria-hidden="true">
    <div class="modal-narrow">
        <div class="background-blue">
            <div class="modal-header-content">
                <div class="modal-icon background-blue">
                    <i class="fas fa-eye"></i>
                </div>
                <div class="modal-title-content">
                    <h2>Detallar Cuentas Bancarias</h2>
                    <p>Información completa de la cuenta bancaria seleccionada</p>
                </div>
                <span class="close-modal" data-close-modal="cuentaDetailsModal" aria-label="Cerrar">&times;</span>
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
                        <div class="detalle-item detalle-column">
                            <strong class="title-data">Nombre del Banco:</strong>
                            <span id="detailNameBanco"></span>
                        </div>
                        <div class="detalle-item detalle-column">
                            <strong class="title-data">Número de Cuenta:</strong>
                            <span id="detailNumeroCuenta"></span>
                        </div>
                        <div class="detalle-item detalle-column">
                            <strong class="title-data">RIF:</strong>
                            <span id="detailRIF"></span>
                        </div>
                        <div class="detalle-item detalle-column">
                            <strong class="title-data">Teléfono:</strong>
                            <span id="detailTelefono"></span>
                        </div>
                        <div class="detalle-item detalle-column">
                            <strong class="title-data">Correo electrónico:</strong>
                            <span id="detailCorreo"></span>
                        </div>
                        <div class="detalle-item detalle-column">
                            <strong class="title-data">Metodos de Pago:</strong>
                            <span id="detailMetodosPago"></span>
                        </div>
                        <div class="detalle-item detalle-column">
                            <strong class="title-data">Estatus:</strong>
                            <span id="detailStatus"></span>
                        </div>
                    </div>
                </div>
            </div>
        </div>
    </div>
</div>

<div id="deleteCuentaModal" class="modal modal-container" aria-hidden="true">
    <div class="modal-narrow">
        <div class="background-red">
            <div class="modal-header-content">
                <div class="modal-icon background-red">
                    <i class="fas fa-exclamation-triangle"></i>
                </div>
                <div class="modal-title-content">
                    <h2>Eliminar Cuentas Bancarias</h2>
                    <p>Confirmación de eliminación permanente</p>
                </div>
                <button type="button" class="btn-help red" title="Ayuda para Eliminar Cuentas Bancarias" data-contexto="eliminar">
                    <img src="assets/img/info-ayuda.svg" alt="Ayuda">
                </button>
            </div>
        </div>

        <div class="modal-body">
            <div class="content-eliminacion">
                <div class="quest-icon">
                    <i class="fas fa-exclamation-circle"></i>
                </div>
                <h3>¿Está seguro de eliminar esta cuenta bancaria?</h3>
                <p>Esta acción es permanente y no se puede deshacer.</p>

                <div class="info-eliminacion">
                    <div class="info-row">
                        <label>Nombre del banco:</label>
                        <span id="deleteBancoName"></span>
                    </div>
                    <div class="info-row">
                        <label>Número de cuenta:</label>
                        <span id="deleteCuentaNumero"></span>
                    </div>
                </div>

                <div class="modal-footer-content">
                    <button type="button" class="btn-confirmar btn-cancel" data-close-modal="deleteCuentaModal">
                        <i class="fas fa-times"></i> Cancelar
                    </button>
                    <button type="button" class="btn-confirmar btn-danger" id="confirmDeleteCuenta">
                        <i class="fas fa-trash"></i> Eliminar
                    </button>
                </div>
            </div>
        </div>
    </div>
</div>

<div id="cuentaStatusModal" class="modal modal-container" aria-hidden="true">
    <div class="modal-broad">
        <div class="background-blue">
            <div class="modal-header-content">
                <div class="modal-icon background-blue">
                    <i class="fas fa-user-shield"></i>
                </div>
                <div class="modal-title-content">
                    <h2>Inhabilitar/Habilitar Cuentas Bancarias</h2>
                    <p>Confirmación de cambio de estatus</p>
                </div>
                <button type="button" class="btn-help blue" title="Ayuda para Cambiar el Estatus" data-contexto="estatus">
                    <img src="assets/img/info-ayuda.svg" alt="Ayuda">
                </button>
            </div>
        </div>

        <div class="modal-body">
            <div class="content-status">
                <div class="status-icon">
                    <i class="fas fa-question-circle"></i>
                </div>
                <h3>¿Desea cambiar el estatus de esta cuenta bancaria?</h3>
                <p>El cambio de estatus afectará el uso de la cuenta bancaria en el sistema.</p>

                <div class="info-status">
                    <div class="info-row">
                        <label>Nombre del banco:</label>
                        <span id="statusBancoName"></span>
                    </div>
                    <div class="info-row">
                        <label>Número de cuenta:</label>
                        <span id="statusCuentaNumero"></span>
                    </div>
                    <div class="info-row">
                        <label>Nuevo estatus:</label>
                        <span id="statusNuevoEstatus"></span>
                    </div>
                </div>

                <div class="modal-footer-content">
                    <button type="button" class="btn-confirmar btn-cancel" data-close-modal="cuentaStatusModal">
                        <i class="fas fa-times"></i> Cancelar
                    </button>
                    <button type="button" class="btn-confirmar btn-cambiar" id="confirmCuentaStatus">
                        <i class="fas fa-check"></i> Confirmar
                    </button>
                </div>
            </div>
        </div>
    </div>
</div>

<style>
    .metodos-lista {
        display: flex;
        flex-wrap: wrap;
        justify-content: center;
        gap: 8px;
    }

    .metodos-lista .role-badge {
        display: inline-block;
        white-space: nowrap;
    }

    .metodo-tag {
        background: rgba(33, 150, 243, 0.12);
        color: #1976D2;
        padding: 3px 9px;
        border-radius: 12px;
        font-size: 0.75rem;
        font-weight: 600;
        white-space: nowrap;
    }

    .moneda-badge {
        padding: 5px 12px;
        border-radius: 20px;
        font-size: 0.78rem;
        font-weight: 700;
        display: inline-block;
    }

    .moneda-badge.usd {
        background: linear-gradient(135deg, #ffc107 0%, #ff9800 100%);
        color: white;
    }

    .moneda-badge.bs {
        background: linear-gradient(135deg, #6c757d 0%, #495057 100%);
        color: white;
    }

    /* Métodos de pago (checkboxes tipo botón) */

    .metodos-bs, .metodos-usd {
        display: flex;
        flex-wrap: wrap;
        gap: 10px;
    }

    .metodo-check {
        position: relative;
    }

    .btn-check {
        position: absolute;
        opacity: 0;
        pointer-events: none;
    }

    .btn-metodo {
        display: inline-block;
        padding: 9px 18px;
        border: 2px solid #2196F3;
        border-radius: 8px;
        color: #2196F3;
        font-weight: 600;
        font-size: 0.88rem;
        cursor: pointer;
        transition: all 0.2s;
        background: white;
        user-select: none;
    }

    .btn-check:checked + .btn-metodo {
        background: linear-gradient(135deg, #2196F3 0%, #1976D2 100%);
        color: white;
        border-color: #1976D2;
    }

    .btn-metodo:hover {
        background: rgba(33, 150, 243, 0.08);
    }

    .btn-check:checked + .btn-metodo:hover {
        background: linear-gradient(135deg, #2196F3 0%, #1976D2 100%);
    }
</style>

<?php
$contenido_pagina = ob_get_clean();

// Incluir la estructura base del dashboard
require_once __DIR__ . '/dashboard_base.php';
?>
