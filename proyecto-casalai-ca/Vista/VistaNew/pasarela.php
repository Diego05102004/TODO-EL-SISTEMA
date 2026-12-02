<?php
// Validar token JWT antes de cualquier otra operación
use Usuario\ProyectoCasalaiCa\Config\Auth;
$payload = Auth::requireAuth();
$idRol = (int)($_SESSION['id_rol'] ?? 0);
$idModulo = 12;
$permisosRolActual = $permisosUsuario[$idRol] ?? [];
$puedeIngresarPagos = $idRol === 6 || (($permisosRolActual[$idModulo]['ingresar'] ?? false) === true);
$puedeConsultarPagos = $idRol === 6 || (($permisosRolActual[$idModulo]['consultar'] ?? false) === true);

if (!$puedeIngresarPagos) {
    header('Location: ?pagina=acceso-denegado');
    exit;
}

$pagina_actual = 'pasarela';
$titulo_pagina = 'Gestionar Pagos';
ob_start();

$datos = is_array($datos ?? null) ? $datos : [];
$conteosPagos = [
    'en-proceso' => 0,
    'pago-incompleto' => 0,
    'pago-no-encontrado' => 0,
    'pago-procesado' => 0,
];

foreach ($datos as $pago) {
    $estatusPago = strtolower(trim((string)($pago['estatus'] ?? '')));
    if ($estatusPago === 'en proceso') {
        $conteosPagos['en-proceso']++;
    } elseif ($estatusPago === 'pago incompleto') {
        $conteosPagos['pago-incompleto']++;
    } elseif ($estatusPago === 'pago no encontrado') {
        $conteosPagos['pago-no-encontrado']++;
    } elseif ($estatusPago === 'pago procesado') {
        $conteosPagos['pago-procesado']++;
    }
}

$totalPagos = count($datos);
$porcentajesPagos = [];
foreach ($conteosPagos as $estatus => $cantidad) {
    $porcentajesPagos[$estatus] = $totalPagos > 0
        ? round(($cantidad / $totalPagos) * 100)
        : 0;
}

$enProceso = $conteosPagos['en-proceso'];
$incompletos = $conteosPagos['pago-incompleto'];
$noEncontrados = $conteosPagos['pago-no-encontrado'];
$procesados = $conteosPagos['pago-procesado'];
$porcentajeEnProceso = $porcentajesPagos['en-proceso'];
$porcentajeIncompletos = $porcentajesPagos['pago-incompleto'];
$porcentajeNoEncontrados = $porcentajesPagos['pago-no-encontrado'];
$porcentajeProcesados = $porcentajesPagos['pago-procesado'];
?>

<link rel="stylesheet" href="assets/styles/cards.css?v=<?php echo filemtime(__DIR__ . '/../../assets/styles/cards.css'); ?>">
<script src="assets/public/js/jquery-3.7.1.min.js"></script>
<script src="assets/javascript/datatable.js"></script>
<script defer src="assets/javascript/pasarela.js?v=<?php echo filemtime(__DIR__ . '/../../assets/javascript/pasarela.js'); ?>"></script>
<style>[hidden] { display: none !important; }</style>

<p role="status" <?php echo $puedeConsultarPagos ? 'hidden' : ''; ?>>Tienes acceso a esta vista, pero no tienes permiso para consultar los pagos.</p>
<!-- Summary Cards para Pagos -->
<div class="summary-cards" <?php echo $puedeConsultarPagos ? '' : 'hidden'; ?>>
    <div class="summary-card purple" data-summary-card="en-proceso" data-status-filter="en-proceso">
        <div class="card-icon"><i class="fas fa-credit-card"></i></div>
        <div class="card-content">
            <h3>Pagos en Proceso</h3>
            <div class="card-data">
                <p class="card-value"><?php echo $enProceso; ?></p>
                <div class="progress-circle">
                    <svg viewBox="0 0 36 36" class="circular-chart">
                        <path class="circle-bg" d="M18 2.0845 a 15.9155 15.9155 0 0 1 0 31.831 a 15.9155 15.9155 0 0 1 0 -31.831" />
                        <path class="circle" stroke-dasharray="<?php echo $porcentajeEnProceso; ?>, 100" stroke="#a51adb" d="M18 2.0845 a 15.9155 15.9155 0 0 1 0 31.831 a 15.9155 15.9155 0 0 1 0 -31.831" />
                    </svg>
                    <span class="percentage"><?php echo $porcentajeEnProceso; ?>%</span>
                </div>
            </div>
        </div>
    </div>

    <div class="summary-card negative" data-summary-card="pago-incompleto" data-status-filter="pago-incompleto">
        <div class="card-icon"><i class="fas fa-exclamation-circle"></i></div>
        <div class="card-content">
            <h3>Pagos Incompletos</h3>
            <div class="card-data">
                <p class="card-value"><?php echo $incompletos; ?></p>
                <div class="progress-circle">
                    <svg viewBox="0 0 36 36" class="circular-chart">
                        <path class="circle-bg" d="M18 2.0845 a 15.9155 15.9155 0 0 1 0 31.831 a 15.9155 15.9155 0 0 1 0 -31.831" />
                        <path class="circle" stroke-dasharray="<?php echo $porcentajeIncompletos; ?>, 100" stroke="#f71212" d="M18 2.0845 a 15.9155 15.9155 0 0 1 0 31.831 a 15.9155 15.9155 0 0 1 0 -31.831" />
                    </svg>
                    <span class="percentage"><?php echo $porcentajeIncompletos; ?>%</span>
                </div>
            </div>
        </div>
    </div>
</div>

<div class="summary-cards" <?php echo $puedeConsultarPagos ? '' : 'hidden'; ?>>
    <div class="summary-card expenses" data-summary-card="pago-no-encontrado" data-status-filter="pago-no-encontrado">
        <div class="card-icon"><i class="fas fa-ban"></i></div>
        <div class="card-content">
            <h3>Pagos no Encontrados</h3>
            <div class="card-data">
                <p class="card-value"><?php echo $noEncontrados; ?></p>
                <div class="progress-circle">
                    <svg viewBox="0 0 36 36" class="circular-chart">
                        <path class="circle-bg" d="M18 2.0845 a 15.9155 15.9155 0 0 1 0 31.831 a 15.9155 15.9155 0 0 1 0 -31.831" />
                        <path class="circle" stroke-dasharray="<?php echo $porcentajeNoEncontrados; ?>, 100" stroke="#64748b" d="M18 2.0845 a 15.9155 15.9155 0 0 1 0 31.831 a 15.9155 15.9155 0 0 1 0 -31.831" />
                    </svg>
                    <span class="percentage"><?php echo $porcentajeNoEncontrados; ?>%</span>
                </div>
            </div>
        </div>
    </div>

    <div class="summary-card check" data-summary-card="pago-procesado" data-status-filter="pago-procesado">
        <div class="card-icon"><i class="fas fa-check-circle"></i></div>
        <div class="card-content">
            <h3>Pagos Procesados</h3>
            <div class="card-data">
                <p class="card-value"><?php echo $procesados; ?></p>
                <div class="progress-circle">
                    <svg viewBox="0 0 36 36" class="circular-chart">
                        <path class="circle-bg" d="M18 2.0845 a 15.9155 15.9155 0 0 1 0 31.831 a 15.9155 15.9155 0 0 1 0 -31.831" />
                        <path class="circle" stroke-dasharray="<?php echo $porcentajeProcesados; ?>, 100" stroke="#21f33d" d="M18 2.0845 a 15.9155 15.9155 0 0 1 0 31.831 a 15.9155 15.9155 0 0 1 0 -31.831" />
                    </svg>
                    <span class="percentage"><?php echo $porcentajeProcesados; ?>%</span>
                </div>
            </div>
        </div>
    </div>
</div>

<div class="table-section" <?php echo $puedeConsultarPagos ? '' : 'hidden'; ?>>
    <div class="section-header">
        <h2>Listar Pagos</h2>

        <div class="filters-section">
            <div class="filter-options">
                <select id="statusFilter" class="select-filter">
                    <option value="">Todos los estatus</option>
                    <option value="en-proceso">En Proceso</option>
                    <option value="pago-incompleto">Pago Incompleto</option>
                    <option value="pago-no-encontrado">Pago no Encontrado</option>
                    <option value="pago-procesado">Pago Procesado</option>
                </select>
            </div>
        </div>

        <div class="section-actions">
            <button class="btn-table-superior btn-ayuda" title="Visualizar Ayuda">
                <img src="assets/img/info-ayuda.svg">
            </button>
        </div>
    </div>
    
    <table id="tablaPagos" class="table-info" data-datatable data-page-length="10" data-datatable-order='[[0, "desc"]]' data-datatable-no-order="<?php echo ($_SESSION['nombre_rol'] ?? '') !== 'Cliente' ? '6,7' : '6'; ?>" data-datatable-no-search="<?php echo ($_SESSION['nombre_rol'] ?? '') !== 'Cliente' ? '6,7' : '6'; ?>">
        <thead>
            <tr>
                <th>Fecha</th>
                <th>Cuenta</th>
                <th>Tipo de Pago</th>
                <th>Referencia</th>
                <th>Estatus</th>
                <th>Factura/Pedido</th>
                <th>Comprobante</th>
                <?php if ($_SESSION['nombre_rol'] != 'Cliente') {
                ?><th>Acciones</th><?php } ?>
            </tr>
        </thead>

        <tbody>
        <?php foreach ($datos as $dato):
            $esPagoEfectivo = in_array(strtolower(trim((string) $dato['tipo'])), ['efectivo', 'efectivo en $'], true);
            $claseComprobante = $esPagoEfectivo
                ? 'img-comprobante img-comprobante-no-interactivo'
                : 'img-comprobante';
        ?>
            <tr data-id="<?= htmlspecialchars($dato['id_detalles']); ?>"
                data-summary-status="<?= htmlspecialchars($dato['estatus'], ENT_QUOTES, 'UTF-8'); ?>">
                <td>
                    <span class="campo-texto">
                        <?= date('d/m/Y', strtotime($dato['fecha'])) ?>
                    </span>
                </td>
                <td>
                    <span class="campo-texto">
                        <?= htmlspecialchars($dato['nombre_cuenta']); ?>
                    </span>
                </td>
                <td>
                    <span class="campo-texto">
                        <?= htmlspecialchars($dato['tipo']); ?>
                    </span>
                </td>
                <td>
                    <span class="campo-texto">
                        <?= htmlspecialchars($dato['referencia']); ?>
                    </span>
                </td>
                <td>
                    <span class="role-badge"
                        data-estatus="<?= htmlspecialchars($dato['estatus']); ?>">
                        <?= htmlspecialchars($dato['estatus']); ?>
                    </span>
                </td>
                <td>
                    <span class="campo-texto">
                        <?= isset($dato['id_factura'])
                            ? '#' . htmlspecialchars((string)$dato['id_factura'], ENT_QUOTES, 'UTF-8')
                            : 'N/D'; ?>
                    </span>
                </td>
                <td>
                    <?php if (!empty($dato['comprobante'])):
                        $ruta_comprobante = 'comprobantes/' . $dato['comprobante'];
                        $ruta_alternativa = $dato['comprobante'];

                        if (file_exists($ruta_comprobante)): ?>
                            <img src="<?= htmlspecialchars($ruta_comprobante); ?>"
                                alt="Comprobante"
                                class="<?= $claseComprobante; ?>"
                                style="max-width:80px;max-height:80px;border-radius:6px;border:1px solid #ccc;padding:3px;object-fit:contain;background:#fff;"
                                <?php if (!$esPagoEfectivo): ?>
                                data-src="<?= htmlspecialchars($ruta_comprobante); ?>"
                                data-factura="<?= htmlspecialchars($dato['id_factura']); ?>"
                                data-referencia="<?= htmlspecialchars($dato['referencia']); ?>"
                                <?php endif; ?>>
                        <?php elseif (file_exists($ruta_alternativa)): ?>
                            <img src="<?= htmlspecialchars($ruta_alternativa); ?>"
                                alt="Comprobante"
                                class="<?= $claseComprobante; ?>"
                                style="max-width:80px;max-height:80px;border-radius:6px;border:1px solid #ccc;padding:3px;object-fit:contain;background:#fff;"
                                <?php if (!$esPagoEfectivo): ?>
                                data-src="<?= htmlspecialchars($ruta_alternativa); ?>"
                                data-factura="<?= htmlspecialchars($dato['id_factura']); ?>"
                                data-referencia="<?= htmlspecialchars($dato['referencia']); ?>"
                            <?php endif; ?>>
                        <?php endif; ?>
                    <?php endif; ?>
                </td>
                <?php if ($_SESSION['nombre_rol'] != 'Cliente') {?>
                <td class="action-buttons">
                <?php if ($_SESSION['nombre_rol'] == 'Administrador'|| $_SESSION['nombre_rol'] == 'SuperUsuario' || $_SESSION['nombre_rol'] == 'Almacenista'): ?>
                    <?php if (isset($dato['estatus']) && $dato['estatus'] === 'Pago Procesado'): ?>
                    <span class="text-muted"
                        style="pointer-events: none;">
                        <strong>NO DISPONIBLE</strong>
                    </span>
                    <?php else: ?>
                    <button class="btn-action btn-modificar modificarEstado"
                        title="Cambiar Estatus de Pago"
                        data-id="<?= htmlspecialchars($dato['id_detalles']); ?>"
                        data-factura="<?= htmlspecialchars($dato['id_factura']); ?>"
                        data-estatus="<?= htmlspecialchars($dato['estatus']); ?>"
                        data-observaciones="Pago no verificado aún">
                        <img src="assets/img/pencil.svg">
                    </button>
                    <?php endif; ?>
                <?php else: ?>
                    <span class="text-muted">Sin permisos</span>
                <?php endif; ?>
                </td>
                <?php } ?>
            </tr>
        <?php endforeach; ?>
        </tbody>
    </table>
</div>

<!-- Modal para modificar estatus -->
<div class="modal modal-container" id="modificarEstadoModal" tabindex="-1" role="dialog" aria-modal="true" aria-labelledby="modificarEstadoLabel" aria-hidden="true">
    <div class="modal-narrow">
        <div class="background-blue">
            <div class="modal-header-content">
                <div class="modal-icon background-blue">
                    <i class="fas fa-credit-card"></i>
                </div>
                <div class="modal-title-content">
                    <h2>Cambiar Estatus de Pago</h2>
                    <p>Modificación del estatus del pago seleccionado</p>
                </div>
                <button type="button" class="btn-help blue" title="Ayuda para Cambiar Estatus de Pago" data-contexto="modificar">
                    <img src="assets/img/info-ayuda.svg" alt="Ayuda">
                </button>
            </div>
        </div>

        <div class="modal-body">
            <div class="content-status">
                <div class="status-icon">
                    <i class="fas fa-question-circle"></i>
                </div>
                <h3>Seleccione el nuevo estatus del pago</h3>
                <p>El cambio se reflejará en el listado de pagos.</p>

                <form id="formModificarEstado" method="POST" enctype="multipart/form-data">

                    <input type="hidden" id="estadoIdPago" name="id_detalles">
                    <input type="hidden" name="id_factura" id="modificarIdFactura">
                    <input type="hidden" name="accion" value="modificar_estado">

                    <div class="form-section">
                        <div class="form-row">
                            <div class="form-group">
                                <label for="estatus" class="form-label">Estatus</label>
                                <select class="input-select" id="estatus" name="estatus">
                                    <option value="" disabled selected>Seleccione una opción</option>
                                    <option value="Pago Procesado">Pago Procesado</option>
                                    <option value="Pago No Encontrado">Pago No Encontrado</option>
                                    <option value="Pago Incompleto">Pago Incompleto</option>
                                </select>
                                <span class="span-value" id="spago" role="alert" aria-live="polite"></span>
                            </div>
                        </div>

                        <div class="modal-footer-content">
                            <button type="button" class="btn-confirmar btn-cancel" id="cancelarEstadoPago">
                                <i class="fas fa-times"></i> Cerrar
                            </button>
                            <button type="submit" class="btn-confirmar btn-cambiar">
                                <i class="fas fa-check"></i> Confirmar
                            </button>
                        </div>
                    </div>
                </form>
            </div>
        </div>
    </div>
</div>

<div id="modalComprobante" aria-hidden="true">
    <div class="comprobante-modal-contenido" role="dialog" aria-modal="true" aria-labelledby="modalComprobanteLabel">
        <div class="comprobante-modal-header">
            <h3 id="modalComprobanteLabel">Comprobante de Pago</h3>
            <span class="close-modal" data-bs-dismiss="modal" aria-label="Cerrar">&times;</span>
        </div>
        <div class="modal-body text-center">
            <div class="mb-3">
                <small id="infoComprobante">
                    Factura: <span id="facturaNumero"></span> | Referencia: <span id="referenciaNumero"></span>
                </small>
            </div>
            <img id="imagenComprobante" src="" alt="Comprobante del pago ampliado">
        </div>
        <div class="modal-footer-content">
            <button type="button" class="btn-confirmar btn-cambiar" id="descargarComprobante">
                <i class="fas fa-download"></i> Descargar
            </button>
        </div>
    </div>
</div>

<style>
#modalComprobante {
    position: fixed;
    inset: 0;
    z-index: 2010;
    display: none;
    align-items: center;
    justify-content: center;
    padding: 24px;
    background: rgba(15, 23, 42, .82);
}
#modalComprobante.mostrar { display: flex; }
#modalComprobante .comprobante-modal-contenido {
    position: relative;
    display: flex;
    flex-direction: column;
    width: min(100%, 1000px);
    max-height: 92vh;
    overflow: hidden;
    border-radius: 14px;
    background: #fff;
    box-shadow: 0 16px 48px rgba(0, 0, 0, .35);
}
#modalComprobante .modal-body {
    display: flex;
    flex-direction: column;
    align-items: center;
    gap: 12px;
    padding: 18px;
    overflow: auto;
}
#modalComprobante .comprobante-modal-header {
    display: flex;
    align-items: center;
    justify-content: space-between;
    padding: 14px 20px;
    color: #fff;
    background: linear-gradient(135deg, #2196F3 0%, #1976D2 100%);
}
#modalComprobante .comprobante-modal-header h3 {
    margin: 0;
    font-size: 1.1rem;
}
#modalComprobante .comprobante-modal-cerrar {
    padding: 0 4px;
    border: 0;
    color: #fff;
    background: transparent;
    font-size: 30px;
    line-height: 1;
    cursor: pointer;
}

#imagenComprobante {
    display: block;
    max-width: 100%;
    max-height: calc(92vh - 170px);
    margin: auto;
    object-fit: contain;
}

/* ===== Soporte local de modales Bootstrap 5 (sin bootstrap.min.css global) ===== */
.modal-backdrop {
    position: fixed;
    top: 0;
    left: 0;
    z-index: 1050;
    width: 100vw;
    height: 100vh;
    background-color: #000;
    opacity: 0;
    transition: opacity .15s linear;
}
.modal-backdrop.show { opacity: .5; }

#modificarEstadoModal {
    z-index: 1055 !important;
    overflow-x: hidden;
    overflow-y: auto;
    outline: 0;
}

#modificarEstadoModal .modal-dialog {
    position: relative;
    width: auto;
    max-width: 500px;
    margin: 1.75rem auto;
    pointer-events: none;
}

#modificarEstadoModal.fade .modal-dialog {
    transition: transform .3s ease-out;
    transform: translate(0, -50px);
}
#modificarEstadoModal.show .modal-dialog {
    transform: none;
}

#modificarEstadoModal .modal-content {
    position: relative;
    display: flex;
    flex-direction: column;
    width: 100%;
    margin: 0;
    pointer-events: auto;
    background-color: #fff;
    background-clip: padding-box;
    border: 1px solid rgba(0, 0, 0, .2);
    border-radius: .3rem;
    outline: 0;
    box-shadow: 0 .5rem 1rem rgba(0, 0, 0, .15);
}

#modificarEstadoModal .modal-header {
    display: flex;
    align-items: center;
    justify-content: space-between;
    padding: 1rem;
    border-bottom: 1px solid #dee2e6;
    border-top-left-radius: calc(.3rem - 1px);
    border-top-right-radius: calc(.3rem - 1px);
}
#modificarEstadoModal .modal-header { color: #212529; background-color: #fff; }

#modificarEstadoModal .modal-title {
    margin: 0;
    font-size: 1.25rem;
    font-weight: 500;
    line-height: 1.5;
}

.btn-close {
    box-sizing: content-box;
    width: 1em;
    height: 1em;
    padding: .25em;
    color: #000;
    background: transparent url("data:image/svg+xml,%3csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 16 16' fill='%23000'%3e%3cpath d='M.293.293a1 1 0 0 1 1.414 0L8 6.586 14.293.293a1 1 0 1 1 1.414 1.414L9.414 8l6.293 6.293a1 1 0 0 1-1.414 1.414L8 9.414l-6.293 6.293a1 1 0 0 1-1.414-1.414L6.586 8 .293 1.707a1 1 0 0 1 0-1.414z'/%3e%3c/svg%3e") center/1em auto no-repeat;
    border: 0;
    border-radius: .375rem;
    opacity: .5;
    cursor: pointer;
}
.btn-close:hover { color: #000; opacity: .75; }

#modificarEstadoModal .modal-body {
    position: relative;
    flex: 1 1 auto;
    padding: 1rem;
}
#modificarEstadoModal .modal-footer {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    justify-content: flex-end;
    padding: 1rem;
    border-top: 1px solid #dee2e6;
}

/* ===== Utilidades y controles de formulario usados en los modales ===== */
.mb-3 { margin-bottom: 1rem; }
.text-center { text-align: center !important; }
.text-muted { color: #6c757d !important; }
.img-fluid { max-width: 100%; height: auto; }

.form-label {
    margin-bottom: .5rem;
    font-size: 1rem;
}
.form-select {
    display: block;
    width: 100%;
    padding: .375rem 2.25rem .375rem .75rem;
    font-size: 1rem;
    font-weight: 400;
    line-height: 1.5;
    color: #212529;
    background-color: #fff;
    background-image: url("data:image/svg+xml,%3csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 16 16'%3e%3cpath fill='none' stroke='%23343a40' stroke-linecap='round' stroke-linejoin='round' stroke-width='2' d='m2 5 6 6 6-6'/%3e%3c/svg%3e");
    background-repeat: no-repeat;
    background-position: right .75rem center;
    background-size: 16px 12px;
    border: 1px solid #ced4da;
    border-radius: .375rem;
    appearance: none;
    -webkit-appearance: none;
}
.form-select:focus {
    border-color: #86b7fe;
    outline: 0;
    box-shadow: 0 0 0 .25rem rgba(13, 110, 253, .25);
}

.btn {
    display: inline-block;
    font-weight: 400;
    line-height: 1.5;
    color: #212529;
    text-align: center;
    text-decoration: none;
    vertical-align: middle;
    cursor: pointer;
    user-select: none;
    border: 1px solid transparent;
    padding: .375rem .75rem;
    font-size: 1rem;
    border-radius: .375rem;
    transition: color .15s, background-color .15s, border-color .15s, box-shadow .15s;
}
.btn:focus,
.btn:focus-visible {
    outline: 0;
    box-shadow: 0 0 0 .25rem rgba(13, 110, 253, .25);
}
.btn-primary {
    color: #fff;
    background-color: #0d6efd;
    border-color: #0d6efd;
}
.btn-primary:hover {
    color: #fff;
    background-color: #0b5ed7;
    border-color: #0a58ca;
}
.btn-secondary {
    color: #fff;
    background-color: #6c757d;
    border-color: #6c757d;
}
.btn-secondary:hover {
    color: #fff;
    background-color: #5c636a;
    border-color: #565e64;
}

.img-comprobante {
    transition: all 0.3s ease;
    cursor: zoom-in;
}

.img-comprobante:hover {
    transform: scale(1.05);
    box-shadow: 0 4px 8px rgba(0,0,0,0.2);
    border-color: #007bff !important;
}

.img-comprobante-no-interactivo {
    pointer-events: none;
    cursor: default;
    transition: none;
}

.img-comprobante-no-interactivo:hover {
    transform: none;
    box-shadow: none;
    border-color: #ccc !important;
}

#imagenComprobante {
    border-radius: 8px;
    box-shadow: 0 4px 12px rgba(0,0,0,0.15);
    border: 1px solid #dee2e6;
}

#infoComprobante {
    font-size: 0.9rem;
    font-weight: 500;
}
</style>

<script src="assets/javascript/jwt_validator.js"></script>


<style>
    body { font-size: 1rem; }
    .main-content { min-width: 0; }
    .pasarela-section .section-header {
        display: flex;
        align-items: center;
        justify-content: space-between;
        gap: 16px;
        margin: 0 0 20px;
        padding: 22px 26px;
        background: #fff;
        border: 1px solid #e8edf4;
        border-radius: 16px;
        box-shadow: 0 2px 12px rgba(0, 0, 0, .06);
    }
    .pasarela-section .section-header h2 {
        margin: 0;
        color: #2d3748;
        font-size: 1.45rem;
        font-weight: 700;
    }
    .pasarela-section .section-header p {
        margin: 6px 0 0;
        color: #718096;
    }
    .pasarela-section .contenedor-tabla {
        display: block;
        width: 100%;
        max-width: none;
        margin: 0;
        padding: 24px;
        overflow: hidden;
        background: #fff;
        border: 1px solid #e8edf4;
        border-radius: 16px;
        box-shadow: 0 2px 12px rgba(0, 0, 0, .06);
    }
    .pasarela-section .tabla-header { display: none; }

    #modificarEstadoModal .modal-dialog { max-width: 540px; }
    #modificarEstadoModal .modal-content {
        width: 100%;
        max-width: none;
        padding: 0;
        overflow: hidden;
        border: 0;
        border-radius: 16px;
    }
    #modificarEstadoModal .modal-header { padding: 18px 22px; }
    #modificarEstadoModal .modal-body { padding: 22px; }
    #modificarEstadoModal .modal-footer { padding: 16px 22px; }
</style>

<?php
$contenido_pagina = ob_get_clean();
require_once __DIR__ . '/dashboard_base.php';
?>
