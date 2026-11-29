
<?php 
// Validar token JWT antes de cualquier otra operación
use Usuario\ProyectoCasalaiCa\Config\Auth;
$payload = Auth::requireAuth();
$idRol = $_SESSION['id_rol']; // o el rol actual del usuario
$idModulo = 21;

$tienePermisoConsultar = (isset($permisosUsuarioEntrar[$idRol][$idModulo]['consultar']) && $permisosUsuarioEntrar[$idRol][$idModulo]['consultar'] === true);
if (!$tienePermisoConsultar && isset($permisosUsuario['consultar']) && $permisosUsuario['consultar'] === true) {
    $tienePermisoConsultar = true;
}

if ($tienePermisoConsultar || $_SESSION['nombre_rol'] == 'SuperUsuario') { ?>
<?php
$pagina_actual = 'comprafisica';
$titulo_pagina = 'Gestionar Ventas Presenciales';
ob_start();
?>

<script src="assets/public/js/jquery-3.7.1.min.js"></script>
<script src="assets/javascript/datatable.js"></script>

<style>
    /* ...otros estilos... */
    #modalp .modal-content {
        border-radius: 12px;
        box-shadow: 0 8px 32px rgba(0,0,0,0.18);
        background: #f8fafc;
    }
    #modalp .modal-header {
        position: relative;
        background: #e0e4eaff;
        color: #fff;
        border-top-left-radius: 12px;
        border-top-right-radius: 12px;
    }
    #modalp .modal-header .close-2 {
        color: #fff;
        opacity: 1;
        font-size: 1.5rem;
    }
    #modalp .tablaConsultas {
        background: #fff;
        border-radius: 8px;
        overflow: hidden;
        box-shadow: 0 2px 8px rgba(0,0,0,0.06);
    }
    #modalp .tablaConsultas th {
        background: #e9ecef;
        color: #333;
        font-weight: 600;
        border-bottom: 2px solid #dee2e6;
    }
    #modalp .tablaConsultas td, #modalp .tablaConsultas th {
        padding: 10px 8px;
        text-align: center;
        vertical-align: middle;
    }
    #modalp .tablaConsultas tr.agregado {
        background: #d1e7dd !important;
        color: #155724;
        font-weight: bold;
        cursor: not-allowed;
    }
    #modalp .tablaConsultas tr:hover:not(.agregado) {
        background: #f1f3f5;
        cursor: pointer;
    }
    #modalp .btn-agregar-prod {
        background: #198754;
        color: #fff;
        border: none;
        border-radius: 4px;
        padding: 4px 10px;
        font-size: 1rem;
        transition: background 0.2s;
    }
    #modalp .btn-agregar-prod:disabled {
        background: #adb5bd;
        color: #fff;
        cursor: not-allowed;
    }
    #registrarCompraFisicaModal .close,
    #modalp .close-2 {
        position: absolute;
        top: 18px;
        right: 24px;
        z-index: 3;
        border: 0;
        background: transparent;
        color: #1976d2;
        font-size: 1.7rem;
        opacity: 1;
        cursor: pointer;
    }

    .table-responsive { overflow-x: auto; }
        
    #modalComprobanteVenta {
        position: fixed;
        inset: 0;
        z-index: 2010;
        display: none;
        align-items: center;
        justify-content: center;
        padding: 24px;
        background: rgba(15, 23, 42, .82);
    }
    #modalComprobanteVenta.mostrar { display: flex; }
    #modalComprobanteVenta .comprobante-modal-contenido {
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
    #modalComprobanteVenta .comprobante-modal-header {
        display: flex;
        align-items: center;
        justify-content: space-between;
        padding: 14px 20px;
        color: #fff;
        background: linear-gradient(135deg, #2196F3 0%, #1976D2 100%);
    }
    #modalComprobanteVenta .comprobante-modal-header h3 {
        margin: 0;
        font-size: 1.1rem;
    }
    #modalComprobanteVenta .comprobante-modal-cerrar {
        padding: 0 4px;
        border: 0;
        color: #fff;
        background: transparent;
        font-size: 30px;
        line-height: 1;
        cursor: pointer;
    }

    #imagenComprobanteVenta {
        display: block;
        max-width: 100%;
        max-height: calc(92vh - 60px);
        margin: auto;
        object-fit: contain;
    }
    #modalp .modal-content { max-width: 900px; padding: 20px; }
    #modalp .modal-dialog { max-width: 900px; }

    #registrarCompraFisicaModal .table-responsive {
        overflow-x: auto;
        border: 1px solid #dee2e6;
        border-radius: 8px;
        background: #fff;
    }
    #registrarCompraFisicaModal #tablarecepcion {
        width: 100%;
        min-width: 700px;
        margin: 0;
        border-collapse: collapse;
    }
    #registrarCompraFisicaModal #tablarecepcion th {
        padding: 12px 8px;
        border: 1px solid #dee2e6;
        background: #4d84e2;
        color: #fff;
        font-weight: 600;
        text-align: center;
        vertical-align: middle;
    }
    #registrarCompraFisicaModal #tablarecepcion td {
        padding: 8px;
        border: 1px solid #dee2e6;
        background: #fff;
        text-align: center;
        vertical-align: middle;
    }
    #registrarCompraFisicaModal #tablarecepcion tbody tr:nth-child(even) td {
        background: #f3f7ff;
    }
    #registrarCompraFisicaModal #tablarecepcion tbody tr:hover td {
        background: #e9f2ff;
    }
    #registrarCompraFisicaModal #recepcion1 tr td {
        transition: background-color .15s;
    }
    #registrarCompraFisicaModal #recepcion1 tr:hover td {
        background: #e9f2ff;
    }
    #registrarCompraFisicaModal .btn-eliminar-pr {
        display: inline-flex;
        align-items: center;
        justify-content: center;
        padding: 6px 10px;
        border: 1px solid #fecdd3;
        border-radius: 6px;
        background: #fff1f2;
        color: #b91c1c;
        font-size: .8rem;
        font-weight: 600;
        cursor: pointer;
        transition: background .15s, border-color .15s;
    }
    #registrarCompraFisicaModal .btn-eliminar-pr:hover {
        border-color: #fda4af;
        background: #ffe4e6;
    }
    #registrarCompraFisicaModal #recepcion1 .cantidad-venta {
        width: 88px;
        height: 36px;
        padding: 6px 8px;
        border: 1px solid #cbd5e1;
        border-radius: 6px;
        background: #fff;
        color: #334155;
        text-align: center;
    }
    #registrarCompraFisicaModal #recepcion1 .cantidad-venta:focus {
        border-color: #3b82f6;
        outline: 0;
        box-shadow: 0 0 0 3px rgba(59, 130, 246, .16);
    }
    #registrarCompraFisicaModal .cliente-busqueda {
        position: relative;
        flex: 1 1 420px;
        width: min(100%, 560px);
        height: auto;
        margin: 0;
    }
    #registrarCompraFisicaModal .cliente-busqueda > label,
    #registrarCompraFisicaModal .bloque-pago label {
        display: block;
        margin: 0 0 7px;
        color: #1976d2;
        font-weight: 600;
    }
    #registrarCompraFisicaModal .cliente-busqueda-controles {
        position: relative;
        display: flex;
        width: 100%;
    }
    #registrarCompraFisicaModal #buscarCliente {
        min-width: 0;
        height: 42px;
        margin: 0;
        padding: 9px 12px;
        border: 1px solid #cbd5e1;
        border-right: 0;
        border-radius: 8px 0 0 8px;
        background: #fff;
        color: #334155;
    }
    #registrarCompraFisicaModal #buscarCliente:focus {
        position: relative;
        z-index: 1;
        border-color: #3b82f6;
        box-shadow: 0 0 0 3px rgba(59, 130, 246, .16);
    }
    #registrarCompraFisicaModal #btnNuevoCliente {
        display: inline-flex;
        align-items: center;
        justify-content: center;
        gap: 7px;
        min-width: 94px;
        padding: 0 14px;
        border: 1px solid #16823b;
        border-radius: 0 8px 8px 0;
        background: #198754;
        color: #fff;
        font-weight: 600;
        white-space: nowrap;
        cursor: pointer;
        transition: background .2s, box-shadow .2s;
    }
    #registrarCompraFisicaModal #btnNuevoCliente:hover {
        background: #157347;
    }
    #registrarCompraFisicaModal #btnNuevoCliente:focus-visible,
    #registrarCompraFisicaModal #listado:focus-visible,
    #registrarCompraFisicaModal #agregarPago:focus-visible {
        outline: 3px solid rgba(59, 130, 246, .3);
        outline-offset: 2px;
    }
    #registrarCompraFisicaModal #clientesDropdown {
        position: absolute;
        top: calc(100% + 4px);
        right: 0;
        left: 0;
        max-height: 240px;
        overflow-y: auto;
        border: 1px solid #d5deea;
        border-radius: 8px;
        background: #fff;
        box-shadow: 0 10px 24px rgba(15, 23, 42, .16);
        z-index: 1100;
    }
    #registrarCompraFisicaModal #clientesDropdown .cliente-item {
        padding: 10px 14px;
        border-bottom: 1px solid #edf1f7;
        color: #334155;
        cursor: pointer;
        transition: background .15s, color .15s;
    }
    #registrarCompraFisicaModal #clientesDropdown .cliente-item:hover,
    #registrarCompraFisicaModal #clientesDropdown .cliente-item.focused,
    #registrarCompraFisicaModal #clientesDropdown .cliente-item:focus {
        outline: none;
        background: #eff6ff;
    }
    #registrarCompraFisicaModal #clientesDropdown .cliente-nombre {
        color: #1e293b;
        font-weight: 600;
    }
    #registrarCompraFisicaModal #clientesDropdown .cliente-cedula {
        margin-left: 8px;
        color: #64748b;
        font-size: .82rem;
    }
    #registrarCompraFisicaModal #clientesDropdown .cliente-telefono,
    #registrarCompraFisicaModal #clientesDropdown .no-results,
    #registrarCompraFisicaModal #clientesDropdown .loading-indicator {
        display: block;
        padding: 8px 14px;
        color: #64748b;
        font-size: .85rem;
    }
    #registrarCompraFisicaModal #clientesDropdown mark {
        border-radius: 2px;
        background: #fef08a;
        color: #713f12;
    }
    #registrarCompraFisicaModal #listado.btn-listado {
        display: inline-flex;
        align-items: center;
        justify-content: center;
        width: auto;
        min-width: 180px;
        height: 42px;
        margin: 0 0 14px;
        padding: 0 18px;
        border: 0;
        border-radius: 8px;
        background: #2563eb;
        color: #fff;
        font-size: .95rem;
        font-weight: 600;
        cursor: pointer;
        transition: background .2s, transform .2s, box-shadow .2s;
    }
    #registrarCompraFisicaModal #listado.btn-listado:hover {
        background: #1d4ed8;
        box-shadow: 0 4px 12px rgba(37, 99, 235, .2);
        transform: translateY(-1px);
    }
    #registrarCompraFisicaModal #agregarPago {
        display: inline-flex;
        align-items: center;
        justify-content: center;
        gap: 8px;
        min-height: 42px;
        padding: 9px 16px;
        border: 0;
        border-radius: 8px;
        background: #2563eb;
        color: #fff;
        font-size: .9rem;
        font-weight: 600;
        cursor: pointer;
        transition: background .2s, box-shadow .2s;
    }
    #registrarCompraFisicaModal #agregarPago:hover {
        background: #1d4ed8;
        box-shadow: 0 4px 12px rgba(37, 99, 235, .2);
    }
    #registrarCompraFisicaModal .bloque-pago .envolver-form {
        margin: 0 0 14px;
    }
    #registrarCompraFisicaModal .bloque-pago .control-form,
    #registrarCompraFisicaModal .bloque-pago .form-select {
        display: block;
        width: 100%;
        min-height: 42px;
        padding: 9px 12px;
        border: 1px solid #cbd5e1;
        border-radius: 7px;
        background-color: #fff;
        color: #334155;
        font-size: .92rem;
        line-height: 1.4;
        transition: border-color .2s, box-shadow .2s;
    }
    #registrarCompraFisicaModal .bloque-pago .form-select {
        padding-right: 36px;
        cursor: pointer;
    }
    #registrarCompraFisicaModal .bloque-pago .control-form:focus,
    #registrarCompraFisicaModal .bloque-pago .form-select:focus {
        border-color: #3b82f6;
        outline: 0;
        box-shadow: 0 0 0 3px rgba(59, 130, 246, .16);
    }
    #registrarCompraFisicaModal .bloque-pago .cuenta-pago:disabled {
        background: #f1f5f9;
        color: #94a3b8;
        cursor: not-allowed;
    }
    #registrarCompraFisicaModal .btn-quitar-pago {
        display: inline-flex;
        align-items: center;
        justify-content: center;
        margin: 0 0 12px;
        padding: 7px 12px;
        border: 0;
        border-radius: 6px;
        background: #dc3545;
        color: #fff;
        font-size: .85rem;
        font-weight: 600;
        cursor: pointer;
    }
    #registrarCompraFisicaModal .btn-quitar-pago:hover {
        background: #bb2d3b;
    }
    #registrarCompraFisicaModal .btn-quitar-pago[hidden] {
        display: none;
    }
    #registrarCompraFisicaModal .preview-comprobante {
        display: flex;
        align-items: center;
        gap: 12px;
        margin-top: 10px;
        padding: 10px;
        border: 1px solid #dbe3ee;
        border-radius: 8px;
        background: #fff;
    }
    #registrarCompraFisicaModal .preview-comprobante[hidden] {
        display: none;
    }
    #registrarCompraFisicaModal .preview-comprobante img {
        width: 96px;
        height: 96px;
        flex: 0 0 96px;
        object-fit: contain;
        border: 1px solid #dee2e6;
        border-radius: 6px;
        background: #f8fafc;
    }
    #registrarCompraFisicaModal .preview-comprobante-info {
        display: flex;
        min-width: 0;
        flex-direction: column;
        gap: 4px;
        color: #334155;
    }
    #registrarCompraFisicaModal .preview-comprobante-nombre {
        overflow-wrap: anywhere;
        color: #64748b;
        font-size: .85rem;
    }
    #modalDetallesVenta .detalle-imagen-producto {
        width: 56px;
        height: 56px;
        object-fit: contain;
        border-radius: 6px;
    }
    #modalDetallesVenta .btn-ver-comprobante {
        padding: 2px;
        border: 0;
        background: transparent;
        cursor: pointer;
    }
    #modalDetallesVenta .detalle-imagen-comprobante {
        display: block;
        width: 60px;
        height: 60px;
        object-fit: contain;
        border-radius: 6px;
    }
</style>

<input type="hidden" id="tasa" value="<?= htmlspecialchars((string)($data['monitors']['bcv']['price'] ?? 0), ENT_QUOTES, 'UTF-8') ?>">
<script type="application/json" id="comprafisica-config"><?= json_encode(
    ['cuentas' => $listadocuentas],
    JSON_HEX_TAG | JSON_HEX_APOS | JSON_HEX_QUOT | JSON_HEX_AMP
) ?: '{}' ?></script>

<!-- Ventas Section -->
<div class="table-section">
    <div class="section-header">
        <h2>Listar Ventas Presenciales</h2>
        <div class="section-actions">
            <button type="button" class="btn-table-superior btn-ayuda" title="Visualizar Ayuda">
                <img src="assets/img/info-ayuda.svg">
            </button>
            <button id="btnIncluirVenta" type="button" class="btn-table-superior btn-incluir" title="Incluir Ventas Presenciales">
                <img src="assets/img/plus.svg">
            </button>
        </div>
    </div>

    <!-- Tabla de Ventas Presenciales -->
    <table id="tablaConsultas" class="table-info" data-datatable data-page-length="10" data-datatable-order='[[0, "desc"]]' data-datatable-no-order="3" data-datatable-no-search="3">
        <thead>
            <tr>
                <th>FECHA</th>
                <th>CLIENTE / CÉDULA</th>
                <th>TOTAL USD / BS <br> (EQUIVALENTE A TASA ACTUAL)</th>
                <th>Acción</th>
            </tr>
        </thead>
        <?php
            foreach ($compras as &$compra) {
                $compra['productos'] = !empty($compra['productos'])
                    ? json_decode('[' . $compra['productos'] . ']', true)
                    : [];
                $compra['pagos'] = !empty($compra['pagos'])
                    ? json_decode('[' . $compra['pagos'] . ']', true)
                    : [];
            }
            unset($compra);
        ?>
        <tbody>
            <?php if (!empty($compras)): ?>
                <?php foreach ($compras as $compra): ?>
                    <?php
                        $montoTotalUsd = (float)($compra['total_usd'] ?? 0);
                        $montoTotalBsActual = $montoTotalUsd * (float)($data['monitors']['bcv']['price'] ?? 0);
                    ?>
                    <tr>
                        <td>
                            <span class="campo-texto">
                                <?= date('d/m/Y', strtotime($compra['fecha_factura'])) ?>
                            </span>
                        </td>
                        <td>
                            <span class="campo-texto">
                                <?= htmlspecialchars($compra['nombre_cliente']) ?>
                            </span>
                            <br>
                            <span class="campo-texto">
                                <strong>(<?= htmlspecialchars($compra['cedula']) ?>)</strong>
                            </span>
                        </td>
                        <td>
                            <span class="campo-texto">
                                <strong style="color: green;"><?= number_format($montoTotalUsd, 2, '.', ',') ?> $</strong>
                                <strong>/ <?= number_format($montoTotalBsActual, 2, '.', ',') ?> Bs</strong>
                            </span>
                        </td>
                        <td class="action-buttons">
                            <button
                                type="button"
                                class="btn-action btn-detallar"
                                data-user-action="details"
                                title="Detallar Ventas Presenciales"
                                data-id="<?= htmlspecialchars($compra['id_factura']) ?>"
                                data-productos="<?= htmlspecialchars(json_encode($compra['productos'], JSON_HEX_APOS | JSON_HEX_QUOT | JSON_HEX_TAG | JSON_HEX_AMP), ENT_QUOTES, 'UTF-8') ?>"
                                data-pagos="<?= htmlspecialchars(json_encode($compra['pagos'], JSON_HEX_APOS | JSON_HEX_QUOT | JSON_HEX_TAG | JSON_HEX_AMP), ENT_QUOTES, 'UTF-8') ?>"
                                data-cliente="<?= htmlspecialchars($compra['nombre_cliente']) ?>"
                                data-cedula="<?= htmlspecialchars($compra['cedula']) ?>"
                                data-telefono="<?= htmlspecialchars($compra['telefono'] ?? '') ?>"  
                                data-correo="<?= htmlspecialchars($compra['correo'] ?? '') ?>"
                                data-fecha="<?= htmlspecialchars($compra['fecha_factura']) ?>">
                                <img src="assets/img/eye.svg">
                            </button>
                        </td>
                    </tr>
                <?php endforeach; ?>
            <?php endif; ?>
        </tbody>
    </table>
</div>

<div id="registrarCompraFisicaModal" class="modal modal-container">
    <div class="modal-broad">
        <div class="background-blue">
            <div class="modal-header-content">
                <div class="modal-icon background-blue">
                    <i class="fas fa-users"></i>
                </div>
                <div class="modal-title-content">
                    <h2 id="modalTitle">Incluir Ventas Presenciales</h2>
                    <p>Complete los datos para incluir una nueva venta presencial</p>
                </div>
                <button type="button" class="btn-help blue" title="Ayuda para Incluir Ventas Presenciales" data-contexto="registrar">
                    <img src="assets/img/info-ayuda.svg">
                </button>
            </div>
        </div>

        <div class="modal-body">
            <form id="ventaForm" enctype="multipart/form-data" novalidate>
                <div class="form-section">
                    <div class="section-title">
                        <i class="fas fa-info-circle"></i>
                        <h3>Información</h3>
                    </div>
                    <input type="hidden" name="accion" value="registrar">

                    <div class="form-row">
                        <div class="form-group cliente-busqueda">
                            <label for="buscarCliente">Cliente (Buscar por nombre o cédula)*</label>
                            <div class="cliente-busqueda-controles">
                                <input type="text" id="buscarCliente" placeholder="Escriba para buscar..." class="input-textnum" maxlength="50" autocomplete="off">
                                <button type="button" id="btnNuevoCliente" title="Registrar nuevo cliente">
                                    <i class="fas fa-plus"></i> Nuevo
                                </button>
                                <div id="clientesDropdown" class="custom-dropdown" style="display: none;"></div>
                            </div>
                            <span id="scliente" class="span-value"></span>
                            <input type="hidden" name="cliente" id="cliente_id">
                            <div id="clienteSeleccionado" class="cliente-info" style="display: none; margin-top: 10px; padding: 10px; background: #f8f9fa; border-radius: 4px;">
                                <strong id="clienteNombre"></strong>
                                <br>
                                <small id="clienteCedula"></small>
                                <button type="button" id="btnCambiarCliente" class="btn-cambiar-cliente" title="Seleccionar otro cliente">
                                    <svg viewBox="0 0 24 24" width="14" height="14">
                                        <path d="M19 8l-4 4h3c0 3.31-2.69 6-6 6-1.01 0-1.97-.25-2.8-.7l-1.46 1.46C8.97 19.54 10.43 20 12 20c4.42 0 8-3.58 8-8h3l-4-4zM6 12c0-3.31 2.69-6 6-6 1.01 0 1.97.25 2.8.7l1.46-1.46C15.03 4.46 13.57 4 12 4c-4.42 0-8 3.58-8 8H1l4 4 4-4H6z"/>
                                    </svg>
                                    Cambiar
                                </button>
                            </div>
                        </div>
                    </div>

                    <div class="form-row">
                        <input class="" type="text" id="codigoproducto" name="codigoproducto" style="display:none"/>
                        <input class="" type="text" id="idproducto" name="idproducto" style="display:none"/>
                        <button type="button" class="btn-listado btn-primary" id="listado" name="listado">Lista de Productos</button>
                    </div>

                    <div class="row">
                        <div class="col">
                            <hr />
                        </div>
                    </div>
                
                    <div class="table-responsive card shadow">
                        <table class="tabla" id="tablarecepcion">
                            <thead class="">
                                <tr>
                                    <th>Acción</th>
                                    <th>Codigo</th>
                                    <th>Nombre</th>
                                    <th>modelo</th>
                                    <th>Marca</th>
                                    <th>Precio en $</th>
                                    <th>Cantidad</th>
                                </tr>
                            </thead>
                            <tbody class="" id="recepcion1">
                            </tbody>
                        </table>
                    </div>
                    <span id="sproductos" class="span-value"></span>
                    <hr>
                    <!-- Monto total y cambio -->

                    <!-- PAGOS DINÁMICOS -->
                    <div id="pagos-container">
                        <!-- Aquí se agregarán los bloques de pago dinámicamente -->
                    </div>
                    <div class="form-row">
                        <div class="form-group">
                            <button type="button" id="agregarPago" class="btn btn-primary" style="margin-top: 25px;"><i class="bi bi-plus-circle"></i> Agregar otro Pago</button>
                        </div>
                        <div class="form-group">
                            <label><strong>TOTAL DE LA COMPRA EN BS:</strong></label>
                            <input class="input-textnum" id="totalCompra" name="totalCompra" readonly style="cursor: default; font-weight: bold; font-size: 1.2rem;">
                        </div>
                    </div>

                    <div class="form-row">
                        <div class="form-group">
                            <label for="monto_total" class="form-label">Monto total Cancelado</label>
                            <input type="text" id="monto_total" name="monto_total" class="input-textnum" value="0.00" style="cursor: default;" readonly>
                        </div>
                        <div class="form-group">
                            <label for="monto_faltante" class="form-label">Monto Faltante</label>
                            <input type="text" id="monto_faltante" name="monto_faltante" class="input-textnum" value="0.00" style="cursor: default;" readonly>
                        </div>
                        <div class="form-group">
                            <label for="cambio_efectivo" class="form-label">Cambio</label>
                            <input type="text" id="cambio_efectivo" name="cambio_efectivo" class="input-textnum" value="0.00" style="cursor: default;" readonly>
                        </div>
                    </div>

                    <div class="modal-footer">
                        <button type="button" class="btn-confirmar btn-cancel">
                            <i class="fas fa-times"></i> Cancelar
                        </button>
                        <button type="button" class="btn-confirmar btn-save">
                            <i class="fas fa-check"></i> Registrar
                        </button>
                    </div>
                </div>
            </form>
        </div>
    </div>
</div>

<div id="modalp" class="modal modal-container" tabindex="-1" role="dialog" aria-modal="true" aria-hidden="true">
    <div class="modal-content" role="document">
        <div class="modal-header">
            <h5 class="titulo-form">Listado de productos</h5>
            <button type="button" class="close-2" aria-label="Cerrar">
                <span aria-hidden="true">&times;</span>
            </button>
        </div>
        <div class="modal-body">
            <table class="tablaConsultas">
                <thead class="text-center">
                    <tr>
                        <th style="display:none">Id</th>
                        <th>Código</th>
                        <th>Nombre</th>
                        <th>modelo</th>
                        <th>Marca</th>
                        <th>Precio</th>
                    </tr>
                </thead>
                <tbody class="text-center" id="listadop"></tbody>
            </table>
        </div>
    </div>
</div>

<div id="modalDetallesVenta" class="modal modal-container" tabindex="-1" role="dialog" aria-hidden="true">
    <div class="modal-broad">
        <div class="background-blue">
            <div class="modal-header-content">
                <div class="modal-icon background-blue">
                    <i class="fas fa-eye"></i>
                </div>
                <div class="modal-title-content">
                    <h2>Detallar Ventas Presenciales</h2>
                    <p>Información del cliente, productos y pagos registrados</p>
                </div>
                <span class="close-modal" id="cerrarModalDetallesVenta" aria-label="Cerrar">&times;</span>
            </div>
        </div>
        <div class="modal-body body-data">
            <section class="detalle-section">
                <div class="section-title">
                    <i class="fas fa-info-circle"></i>
                    <h3>Información de la Venta</h3>
                </div>
                <div class="detallado-row">
                    <div class="detalle-item detalle-column">
                        <strong class="title-data">Fecha:</strong>
                        <span id="detalleFecha"></span>
                    </div>
                    <div class="detalle-item detalle-column">
                        <strong class="title-data">Cliente:</strong>
                        <span id="detalleCliente"></span>
                    </div>
                    <div class="detalle-item detalle-column">
                        <strong class="title-data">Cédula:</strong>
                        <span id="detalleCedula"></span>
                    </div>
                    <div class="detalle-item detalle-column">
                        <strong class="title-data">Teléfono:</strong>
                        <span id="detalleTelefono"></span>
                    </div>
                    <div class="detalle-item detalle-column">
                        <strong class="title-data">Correo electrónico:</strong>
                        <span id="detalleCorreo"></span>
                    </div>
                </div>
            </section>
            <section class="detalle-section">
                <div class="section-title">
                    <i class="fas fa-box-open"></i>
                    <h3>Productos</h3>
                    <span class="detalle-count" id="cantidadDetalleProductos"></span>
                </div>
                <div class="detalle-table">
                    <table>
                        <thead>
                            <tr>
                                <th>Imagen</th>
                                <th>Código</th>
                                <th>Producto</th>
                                <th>Modelo</th>
                                <th>Marca</th>
                                <th>Serial</th>
                                <th>Cantidad</th>
                                <th>Precio (USD)</th>
                                <th>Subtotal (USD)</th>
                            </tr>
                        </thead>
                        <tbody id="detalleProductos"></tbody>
                    </table>
                </div>
            </section>
            <section class="detalle-section">
                <div class="section-title">
                    <i class="fas fa-credit-card"></i>
                    <h3>Pagos</h3>
                    <span class="detalle-count" id="cantidadDetallePagos"></span>
                </div>
                <div class="detalle-table">
                    <table>
                        <thead>
                            <tr>
                                <th>Tipo</th>
                                <th>Cuenta</th>
                                <th>Referencia</th>
                                <th>Monto (Bs.)</th>
                                <th>Fecha</th>
                                <th>Estatus</th>
                                <th>Comprobante</th>
                            </tr>
                        </thead>
                        <tbody id="detallePagos"></tbody>
                    </table>
                </div>
            </section>
        </div>
    </div>
</div>

<div id="modalComprobanteVenta" aria-hidden="true">
    <div class="comprobante-modal-contenido" role="dialog" aria-modal="true" aria-labelledby="tituloModalComprobanteVenta">
        <div class="comprobante-modal-header">
            <h3 id="tituloModalComprobanteVenta">Comprobante de pago</h3>
            <button type="button" class="comprobante-modal-cerrar" id="cerrarModalComprobanteVenta" aria-label="Cerrar">&times;</button>
        </div>
        <img id="imagenComprobanteVenta" src="" alt="Comprobante del pago ampliado">
    </div>
</div>



<!-- Scripts para gráfica y PDF -->



<script src="assets/javascript/comprafisica.js?v=<?php echo filemtime(__DIR__ . '/../../assets/javascript/comprafisica.js'); ?>"></script>
<script src="assets/javascript/jwt_validator.js"></script>

<?php
$contenido_pagina = ob_get_clean();
require_once __DIR__ . '/dashboard_base.php';
} else {
    header("Location: ?pagina=acceso-denegado");
    exit;
}
?>
