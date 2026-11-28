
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
<script src="assets/public/bootstrap/js/bootstrap.bundle.min.js"></script>
<script src="assets/public/js/jquery.dataTables.min.js"></script>
<script src="assets/public/js/dataTables.bootstrap5.min.js"></script>
<script src="assets/javascript/datatable.js"></script>
<script defer src="assets/javascript/comprafisica.js?v=<?php echo filemtime(__DIR__ . '/../../assets/javascript/comprafisica.js'); ?>"></script>

    <style>
        .preview-comprobante {
            margin-top: 10px;
            text-align: center;
            display: none;
        }
        .preview-comprobante img {
            max-width: 200px;
            max-height: 200px;
            border: 1px solid #ddd;
            border-radius: 3px;
            padding: 3px;
        }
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
    </style>

    <style>
        body { font-size: 1rem; }
        .main-content { min-width: 0; }
        .modal-backdrop {
            position: fixed;
            inset: 0;
            z-index: 1050;
            background: #000;
            opacity: 0;
            transition: opacity .15s linear;
        }
        .modal-backdrop.show { opacity: .5; }
        #registrarCompraFisicaModal,
        #modalp {
            z-index: 1055 !important;
            overflow-x: hidden;
            overflow-y: auto;
            outline: 0;
            background: transparent;
        }
        #registrarCompraFisicaModal .modal-dialog,
        #modalp .modal-dialog {
            position: relative;
            width: auto;
            margin: 1.75rem auto;
            pointer-events: none;
        }
        #registrarCompraFisicaModal .modal-dialog-centered,
        #modalp .modal-dialog-centered {
            display: flex;
            align-items: center;
            min-height: calc(100% - 3.5rem);
        }
        #registrarCompraFisicaModal .modal-content,
        #modalp .modal-content {
            position: relative;
            display: flex;
            flex-direction: column;
            width: 100%;
            pointer-events: auto;
            background: #fff;
            background-clip: padding-box;
            border: 1px solid rgba(0, 0, 0, .2);
            border-radius: .3rem;
            outline: 0;
        }
        #registrarCompraFisicaModal .modal-footer {
            display: flex;
            align-items: center;
            justify-content: flex-end;
            gap: 8px;
            padding: 1rem;
            border-top: 1px solid #dee2e6;
        }
        #registrarCompraFisicaModal .form-control {
            display: block;
            width: 100%;
            padding: .375rem .75rem;
            border: 1px solid #ced4da;
            border-radius: .375rem;
            font-size: 1rem;
        }
        #registrarCompraFisicaModal .form-select {
            display: block;
            width: 100%;
            min-height: 42px;
            padding: .375rem 2.25rem .375rem .75rem;
            border: 1px solid #ced4da;
            border-radius: .375rem;
            background-color: #fff;
            color: #495057;
            font-size: 1rem;
            line-height: 1.5;
            cursor: pointer;
        }
        #registrarCompraFisicaModal .form-select:focus {
            border-color: #86b7fe;
            outline: 0;
            box-shadow: 0 0 0 .2rem rgba(13, 110, 253, .2);
        }
        #registrarCompraFisicaModal #agregarPago {
            display: inline-flex;
            align-items: center;
            justify-content: center;
            gap: 8px;
            min-height: 42px;
            margin: 0 !important;
            padding: 8px 16px;
            border: 1px solid #0d6efd;
            border-radius: 6px;
            background: #0d6efd;
            color: #fff;
            font-size: 14px;
            font-weight: 600;
            cursor: pointer;
            transition: background-color .15s ease, border-color .15s ease;
        }
        #registrarCompraFisicaModal #agregarPago:hover {
            border-color: #0a58ca;
            background: #0b5ed7;
        }
        #registrarCompraFisicaModal .bloque-pago {
            position: relative;
            margin-bottom: 16px;
            padding: 20px;
            border: 1px solid #d7deea;
            border-radius: 12px;
            background: #f8fafc;
        }
        #registrarCompraFisicaModal .btn-quitar-pago {
            position: absolute;
            top: 10px;
            right: 10px;
            z-index: 1;
            display: inline-flex;
            align-items: center;
            justify-content: center;
            min-height: 34px;
            padding: 6px 12px;
            border: 1px solid #dc3545;
            border-radius: 6px;
            background: #dc3545;
            color: #fff;
            font-size: 13px;
            font-weight: 600;
            cursor: pointer;
            transition: background-color .15s ease, border-color .15s ease;
        }
        #registrarCompraFisicaModal .btn-quitar-pago:hover {
            border-color: #b02a37;
            background: #bb2d3b;
        }
        #registrarCompraFisicaModal .btn-quitar-pago:focus-visible {
            outline: 3px solid rgba(220, 53, 69, .3);
            outline-offset: 2px;
        }
        #registrarCompraFisicaModal .btn-quitar-pago[hidden] { display: none; }
        #registrarCompraFisicaModal .modal-footer .boton-form,
        #registrarCompraFisicaModal .modal-footer .boton-reset {
            width: 120px;
            height: 42px;
            margin: 0;
            padding: 0 16px;
            font-size: 15px;
            line-height: 1;
        }
        .modal-detalles .table-responsive { overflow-x: auto; }
        #modalDetallesVenta.modal-container { z-index: 2005; }
        #modalDetallesVenta .modal-detalles-venta {
            width: 1100px;
            max-width: 96%;
            height: 88vh;
            max-height: 92vh;
            margin: 6vh auto;
        }
        #modalDetallesVenta .background-blue {
            position: relative;
            justify-content: flex-start;
            padding: 18px 24px;
        }
        #modalDetallesVenta .modal-header-content {
            width: 100%;
            align-items: center;
            gap: 18px;
        }
        #modalDetallesVenta .modal-icon {
            flex: 0 0 50px;
            padding: 0;
            background: rgba(255, 255, 255, .18);
        }
        #modalDetallesVenta .modal-title-content { flex: 1; }
        #modalDetallesVenta .close-modal {
            position: absolute;
            top: 16px;
            right: 20px;
            font-size: 30px;
            line-height: 1;
            color: #fff;
            cursor: pointer;
        }
        #modalDetallesVenta .body-data {
            gap: 14px;
            padding: 20px;
        }
        #modalDetallesVenta .detalle-section {
            margin-bottom: 0;
            text-align: left;
        }
        #modalDetallesVenta .section-title h3 { flex: 1; }
        #modalDetallesVenta .detalle-count {
            color: #4a5568;
            font-size: .85rem;
            font-weight: 600;
        }
        #modalDetallesVenta .detallado-row { text-align: left; }
        #modalDetallesVenta .detalle-item {
            padding: 10px 12px;
            border-radius: 8px;
            background: #fff;
        }
        #modalDetallesVenta .title-data { text-align: left; }
        #modalDetallesVenta .detalle-table {
            width: 100%;
            overflow-x: auto;
            border-radius: 8px;
            background: #fff;
        }
        #modalDetallesVenta .detalle-table table {
            min-width: 720px;
            margin: 0;
        }
        #modalDetallesVenta .detalle-table th {
            padding: 12px 10px;
            background: linear-gradient(135deg, #2196F3 0%, #1976D2 100%);
            color: #fff;
            font-size: .85rem;
            white-space: nowrap;
        }
        #modalDetallesVenta .detalle-table td {
            padding: 10px;
            text-align: center;
            white-space: normal;
        }
        #modalDetallesVenta .detalle-empty {
            padding: 18px;
            color: #718096;
            text-align: center;
        }
        #modalDetallesVenta .comprobante-preview {
            padding: 0;
            border: 0;
            background: transparent;
            cursor: zoom-in;
        }
        #modalDetallesVenta .comprobante-preview img {
            width: 56px;
            height: 56px;
            border-radius: 8px;
            object-fit: cover;
        }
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
        @media (max-width: 576px) {
            #modalDetallesVenta .modal-detalles-venta {
                width: 100%;
                max-width: 100%;
                height: 92vh;
                max-height: 92vh;
                margin: 4vh auto;
            }
            #modalDetallesVenta .body-data { padding: 12px; }
            #modalDetallesVenta .detallado-row { grid-template-columns: 1fr; }
            #modalDetallesVenta .background-blue { padding: 16px; }
            #modalComprobanteVenta { padding: 12px; }
        }
        .comprafisica-section { margin-top: 0; }
        .comprafisica-section .section-header {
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
        .comprafisica-section .section-header h2 {
            margin: 0;
            color: #2d3748;
            font-size: 1.45rem;
            font-weight: 700;
        }
        .comprafisica-section .section-header p {
            margin: 6px 0 0;
            color: #718096;
        }
        .comprafisica-section .contenedor-tabla {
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
        .comprafisica-section .tabla-header { display: none; }

        .modal-registrar .modal-content form { padding: 20px 28px; }
        .modal-registrar .modal-header {
            position: sticky;
            top: 0;
            z-index: 2;
            background: #fff;
        }
        #modalp .modal-content { max-width: 900px; padding: 20px; }
        #modalp .modal-dialog { max-width: 900px; }
        #modalDetallesVenta .modal-dialog { max-width: 900px; }
        #modalDetallesVenta .modal-content { max-width: none; }
        @media (max-width: 767px) {
            .comprafisica-section .section-header { padding: 18px; }
            .comprafisica-section .contenedor-tabla { padding: 14px; }
            .modal-registrar .modal-content form { padding: 16px; }
            .grupo-form { flex-direction: column; }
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
            <button id="btnIncluirVenta" type="button" class="btn-table-superior btn-incluir" title="Incluir Ventas Presenciales" onclick="openModalVentaPresencial()">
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
                            <button type="button" class="btn-action btn-detallar"
                                title="Detallar Ventas Presenciales"
                                data-user-action="details"
                                data-venta="<?= htmlspecialchars(json_encode([
                                    'id_factura' => $compra['id_factura'] ?? '',
                                    'fecha_factura' => $compra['fecha_factura'] ?? '',
                                    'nombre_cliente' => $compra['nombre_cliente'] ?? '',
                                    'cedula' => $compra['cedula'] ?? '',
                                    'telefono' => $compra['telefono'] ?? '',
                                    'correo' => $compra['correo'] ?? '',
                                    'total' => $compra['total_usd'] ?? 0,
                                    'productos' => $compra['productos'] ?? [],
                                    'pagos' => $compra['pagos'] ?? [],
                                ], JSON_HEX_TAG | JSON_HEX_APOS | JSON_HEX_QUOT | JSON_HEX_AMP), ENT_QUOTES, 'UTF-8') ?>">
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
                        <div class="form-group">
                            <label for="buscarCliente">Cliente (Buscar por nombre o cédula)*</label>
                            <input type="text" id="buscarCliente" placeholder="Escriba para buscar..." class="input-textnum" maxlength="50" autocomplete="off">
                            <button type="button" id="btnNuevoCliente" title="Registrar nuevo cliente">
                                <i class="fas fa-plus"></i> Nuevo
                            </button>
                        </div>
                        <span id="scliente" class="span-value"></span>
                        
                        <!-- Este será nuestro dropdown personalizado -->
                        <div id="clientesDropdown" class="custom-dropdown" style="display: none;">
                            <!-- Los resultados se cargarán aquí dinámicamente -->
                        </div>
                        
                        <!-- Campo oculto para almacenar el ID del cliente seleccionado -->
                        <input type="hidden" name="cliente" id="cliente_id">
                        
                        <!-- Mostrar información del cliente seleccionado -->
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
                        <button type="button" class="btn-confirmar btn-cancel" onclick="closeModalVentaPresencial('registrarCompraFisicaModal')">
                            <i class="fas fa-times"></i> Cancelar
                        </button>
                        <button type="button" class="btn-confirmar btn-save">
                            <i class="fas fa-check"></i> Registrar
                        </button>
                    </div>
                </div>
            </form>
        </div>
            <div class="modal fade" tabindex="-1" role="dialog" id="modalp">
                <div class="modal-dialog modal-dialog-centered modal-lg" role="document">
                    <div class="modal-content">
                    <div class="modal-header">
                        <h5 class="titulo-form">Listado de productos</h5>
                        <button type="button" class="close-2" data-bs-dismiss="modal" aria-label="Cerrar">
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
                        <tbody class="text-center" id="listadop">
                        </tbody>
                        </table>
                    </div>
                    </div>
                </div>
            </div>
        </div>
    </div>
</div>

<section class="table-section comprafisica-section">
    <div class="section-header">
        <div>
            <h2>Ventas presenciales</h2>
            <p>Registra ventas en el local y consulta sus detalles. El equivalente en bolívares usa la tasa actual; la tasa histórica no se almacena en la factura.</p>
        </div>
    </div>
    <div class="contenedor-tabla">
    <div class="tabla-header" style="width: 75%;">
        <div class="ghost"></div>

        <h3>Ventas Presenciales</h3>

        <div class="ghost"></div>
    </div>
    
    <table class="tablaConsultas" id="tablaConsultas">
        <thead>
            <tr>
                <th>FECHA</th>
                <th>CLIENTE / CÉDULA</th>
                <th>TOTAL (USD / EQUIVALENTE BS. A TASA ACTUAL)</th>
                <th>ACCIÓN</th>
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
                <span class="campo-numeros">
                    <?= date('d/m/Y', strtotime($compra['fecha_factura'])) ?>
                </span>
            </td>
            <td>
                <span class="campo-nombres">
                    <?= htmlspecialchars($compra['nombre_cliente']) ?>
                </span>
                <span class="campo-numeros">
                    (<?= htmlspecialchars($compra['cedula']) ?>)
                </span>
            </td>
            <td>
                <span class="campo-numeros">
                    <strong>$ <?= number_format($montoTotalUsd, 2, '.', ',') ?></strong>
                    <br><small>Bs. <?= number_format($montoTotalBsActual, 2, '.', ',') ?></small>
                </span>
            </td>
            <td>
                <ul>
                    <button
                        class="btn-detalle"
                        title="Ver Detalles"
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
                </ul>
            </td>
        </tr>
    <?php endforeach; ?>
<?php endif; ?>
</tbody>
    </table>
    </div>
</section>

<div id="modalDetallesVenta" class="modal modal-container" tabindex="-1" role="dialog" aria-hidden="true">
    <div class="modal-narrow modal-detalles-venta">
        <div class="background-blue">
            <div class="modal-header-content">
                <div class="modal-icon">
                    <i class="fas fa-eye"></i>
                </div>
                <div class="modal-title-content">
                    <h2>Detalles de la venta</h2>
                    <p>Información del cliente, productos y pagos registrados</p>
                </div>
                <button type="button" class="close-modal" id="cerrarModalDetallesVenta" aria-label="Cerrar">&times;</button>
            </div>
        </div>
        <div class="modal-body body-data">
            <section class="detalle-section">
                <div class="section-title">
                    <i class="fas fa-info-circle"></i>
                    <h3>Información de la compra</h3>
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
                                <th>Monto</th>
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

<script>
function obtenerArregloDetalle(button, key) {
    const rawAttribute = button.getAttribute(`data-${key}`);
    let value = rawAttribute;

    if (rawAttribute !== null) {
        try {
            value = JSON.parse(rawAttribute);
        } catch (error) {
            console.error(`No se pudo interpretar data-${key} del detalle de venta.`, error);
            value = $(button).data(key);
        }
    } else {
        value = $(button).data(key);
    }

    if (typeof value === 'string') {
        try {
            value = JSON.parse(value);
        } catch (error) {
            console.error(`El dato ${key} del detalle de venta no contiene JSON válido.`, error);
            return [];
        }
    }

    if (value == null) return [];
    if (!Array.isArray(value)) {
        console.error(`El dato ${key} del detalle de venta no es una lista.`);
        return [];
    }
    return value;
}

function agregarCeldaDetalle(fila, valor) {
    const celda = document.createElement('td');
    celda.textContent = valor == null || valor === '' ? '—' : String(valor);
    fila.appendChild(celda);
    return celda;
}

function agregarFilaVaciaDetalle(tbody, columnas, mensaje) {
    const fila = document.createElement('tr');
    const celda = document.createElement('td');
    celda.colSpan = columnas;
    celda.className = 'detalle-empty';
    celda.textContent = mensaje;
    fila.appendChild(celda);
    tbody.appendChild(fila);
}

function abrirModalDetallesVenta(datosVenta) {
    document.getElementById('detalleFecha').textContent = datosVenta.fecha || '—';
    document.getElementById('detalleCliente').textContent = datosVenta.cliente || '—';
    document.getElementById('detalleCedula').textContent = datosVenta.cedula || '—';
    document.getElementById('detalleTelefono').textContent = datosVenta.telefono || '—';
    document.getElementById('detalleCorreo').textContent = datosVenta.correo || '—';

    const tbodyProductos = document.getElementById('detalleProductos');
    tbodyProductos.replaceChildren();
    const productos = Array.isArray(datosVenta.productos) ? datosVenta.productos : [];
    document.getElementById('cantidadDetalleProductos').textContent =
        `${productos.length} ${productos.length === 1 ? 'producto' : 'productos'}`;
    if (productos.length === 0) {
        agregarFilaVaciaDetalle(tbodyProductos, 8, 'Esta compra no tiene productos disponibles para mostrar.');
    } else {
        productos.forEach(producto => {
            const fila = document.createElement('tr');
            const cantidad = Number(producto.cantidad) || 0;
            const precio = Number(producto.precio) || 0;
            agregarCeldaDetalle(fila, producto.codigo || producto.id_producto);
            agregarCeldaDetalle(fila, producto.nombre);
            agregarCeldaDetalle(fila, producto.modelo);
            agregarCeldaDetalle(fila, producto.marca);
            agregarCeldaDetalle(fila, producto.serial);
            agregarCeldaDetalle(fila, cantidad);
            agregarCeldaDetalle(fila, `$ ${precio.toLocaleString('es-VE', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`);
            agregarCeldaDetalle(fila, `$ ${(precio * cantidad).toLocaleString('es-VE', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`);
            tbodyProductos.appendChild(fila);
        });
    }

    const tbodyPagos = document.getElementById('detallePagos');
    tbodyPagos.replaceChildren();
    const pagos = Array.isArray(datosVenta.pagos) ? datosVenta.pagos : [];
    document.getElementById('cantidadDetallePagos').textContent =
        `${pagos.length} ${pagos.length === 1 ? 'pago' : 'pagos'}`;
    if (pagos.length === 0) {
        agregarFilaVaciaDetalle(tbodyPagos, 7, 'Esta compra no tiene pagos disponibles para mostrar.');
    } else {
        pagos.forEach(pago => {
            const fila = document.createElement('tr');
            agregarCeldaDetalle(fila, pago.tipo);
            agregarCeldaDetalle(fila, pago.cuenta);
            agregarCeldaDetalle(fila, pago.referencia);
            const monto = Number(pago.monto);
            agregarCeldaDetalle(fila, Number.isFinite(monto)
                ? monto.toLocaleString('es-VE', { minimumFractionDigits: 2, maximumFractionDigits: 2 })
                : pago.monto);
            agregarCeldaDetalle(fila, pago.fecha);
            agregarCeldaDetalle(fila, pago.estatus);

            const celdaComprobante = document.createElement('td');
            if (pago.comprobante) {
                const botonComprobante = document.createElement('button');
                botonComprobante.type = 'button';
                botonComprobante.className = 'comprobante-preview';
                botonComprobante.dataset.comprobante = String(pago.comprobante);
                botonComprobante.setAttribute('aria-label', 'Ver comprobante');
                const imagen = document.createElement('img');
                imagen.src = String(pago.comprobante);
                imagen.alt = 'Comprobante del pago';
                botonComprobante.appendChild(imagen);
                celdaComprobante.appendChild(botonComprobante);
            } else {
                celdaComprobante.textContent = '—';
            }
            fila.appendChild(celdaComprobante);
            tbodyPagos.appendChild(fila);
        });
    }

    const modal = document.getElementById('modalDetallesVenta');
    modal.style.display = 'block';
    modal.setAttribute('aria-hidden', 'false');
    document.body.classList.add('modal-open');
}

// Evento para abrir el modal de detalles
$(document).on('click', '.btn-detalle', function() {
    const datosVenta = {
        id: $(this).data('id'),
        productos: obtenerArregloDetalle(this, 'productos'),
        pagos: obtenerArregloDetalle(this, 'pagos'),
        cliente: $(this).data('cliente') || '',
        cedula: $(this).data('cedula') || '',
        telefono: $(this).data('telefono') || '',
        correo: $(this).data('correo') || '',
        fecha: $(this).data('fecha') || ''
    };
    abrirModalDetallesVenta(datosVenta);
});

// Evento para cerrar el modal
$('#cerrarModalDetallesVenta').on('click', function () {
    const modal = document.getElementById('modalDetallesVenta');
    modal.style.display = 'none';
    modal.setAttribute('aria-hidden', 'true');
    document.body.classList.remove('modal-open');
});

// Cierre al hacer clic fuera del contenido del modal
$(window).on('click', function (e) {
    const modal = document.getElementById('modalDetallesVenta');
    if (e.target === modal) {
        modal.style.display = 'none';
        modal.setAttribute('aria-hidden', 'true');
        document.body.classList.remove('modal-open');
    }
});
$(document).on('keydown', function (e) {
    if (e.key === 'Escape') {
        const modal = document.getElementById('modalDetallesVenta');
        if (modal.style.display === 'block') {
            modal.style.display = 'none';
            modal.setAttribute('aria-hidden', 'true');
            document.body.classList.remove('modal-open');
        }
        cerrarModalComprobanteVenta();
    }
});
function abrirModalComprobanteVenta(src) {
    const modal = document.getElementById('modalComprobanteVenta');
    document.getElementById('imagenComprobanteVenta').src = src;
    modal.classList.add('mostrar');
    modal.setAttribute('aria-hidden', 'false');
}
function cerrarModalComprobanteVenta() {
    const modal = document.getElementById('modalComprobanteVenta');
    modal.classList.remove('mostrar');
    modal.setAttribute('aria-hidden', 'true');
    document.getElementById('imagenComprobanteVenta').src = '';
}
$(document).on('click', '.comprobante-preview', function () {
    abrirModalComprobanteVenta(this.dataset.comprobante);
});
$('#cerrarModalComprobanteVenta').on('click', cerrarModalComprobanteVenta);
$('#modalComprobanteVenta').on('click', function (e) {
    if (e.target === this) cerrarModalComprobanteVenta();
});
</script>

<!-- Scripts para gráfica y PDF -->

	<script>
const productosDisponibles = <?= json_encode(array_map(function($prod) {
    return [
        'id_producto' => $prod['id_producto'],
        'nombre_producto' => $prod['nombre_producto'],
        'precio' => $prod['precio'],
        ];
}, is_array($productos) ? $productos : [])) ?>;

// Función para crear un nuevo bloque vacío de producto
function crearBloqueProducto(productosDisponibles) {
    return `
        <div class="row mb-2 grupo-producto">
            <div class="col-md-5">
                <label>Producto</label>
                <select class="form-control" name="productos[]">
                    ${productosDisponibles.map(prod => `
                        <option value="${prod.id_producto}">${prod.nombre}</option>
                    `).join('')}
                </select>
            </div>
            <div class="col-md-3">
                <label>Cantidad</label>
                <input type="number" class="form-control" name="cantidades[]" value="1" min="1" max="999999999" step="1" inputmode="numeric" required>
            </div>
            <div class="col-md-2">

                <input type="hidden" name="iddetalles[]" value="">
            </div>
            <div class="col-md-2 d-flex align-items-end">
                <button type="button" class="btn btn-danger btn-eliminar-producto">Eliminar Producto</button>
            </div>
        </div>
    `;
}

// Evento para agregar un nuevo producto al modal
$(document).on('click', '#btnAgregarProducto', function () {
    $('#contenedorDetalles').append(crearBloqueProducto(productosDisponibles));
});

// Evento para eliminar el bloque correspondiente
$(document).on('click', '.btn-eliminar-producto', function () {
    $(this).closest('.grupo-producto').remove();
});
</script>
    <button 
        class="btn-ayuda"
        title="Visualizar Ayuda">
        <img src="assets/img/info-ayuda.svg" alt="Ayuda" width="20" height="20">
    </button>
    
<script src="assets/javascript/jwt_validator.js"></script>

<!-- jQuery primero -->
<link href="https://cdn.jsdelivr.net/npm/select2@4.1.0-rc.0/dist/css/select2.min.css" rel="stylesheet" />
<script src="https://cdn.jsdelivr.net/npm/select2@4.1.0-rc.0/dist/js/select2.min.js"></script>
<script src="assets/javascript/validaciones.js"></script>
<script src="https://cdn.jsdelivr.net/npm/sweetalert2@11"></script>
<script src="assets/public/js/chart.js"></script>
<script src="assets/public/js/html2canvas.min.js"></script>
<script src="assets/public/js/jspdf.umd.min.js"></script>
<script src="assets/javascript/comprafisica.js"></script>

<script>
// Funciones de validación
function validarPropietarioZelle(input) {
    input.value = input.value.replace(/[^A-Za-zÁÉÍÓÚáéíóúñÑ\s]/g, '');
    if (input.validity.patternMismatch) {
        input.setCustomValidity('Por favor, ingrese solo letras y espacios');
    } else {
        input.setCustomValidity('');
    }
}

function validarMontoZelle(input) {
    const value = parsearNumeroFormateado(input.value);
    if (isNaN(value) || value <= 0) {
        input.setCustomValidity('Por favor, ingrese un monto válido mayor a 0');
    } else {
        input.setCustomValidity('');
    }
}

function validarReferenciaZelle(input) {
    input.value = input.value.replace(/[^A-Za-z0-9\s]/g, '');
    if (input.validity.patternMismatch) {
        input.setCustomValidity('Solo se permiten letras y números, sin caracteres especiales');
    } else {
        input.setCustomValidity('');
    }
}

const cuentas = <?php echo json_encode($listadocuentas); ?>;
const todosMetodos = ['Pago Movil', 'Transferencia', 'Efectivo', 'Efectivo en $', 'Zelle'];
 // Lista de todos los métodos posibles

// Función para filtrar cuentas por método de pago
function filtrarCuentasPorMetodo(metodo) {
    return cuentas.filter(cuenta => {
        const metodosCuenta = cuenta.metodos ? cuenta.metodos.split(',') : [];
        return metodosCuenta.includes(metodo);
    });
}

// Función para crear un bloque de pago
function crearBloquePago(idx) {
    return `
    <div class="bloque-pago">
        <button type="button" class="btn-quitar-pago" ${idx === 0 ? 'hidden' : ''}>Quitar</button>

        <!-- Primero seleccionar el tipo de pago -->
        <div class="envolver-form">
            <label for="tipo_${idx}">Tipo de pago*</label>
            <select class="form-select tipo-pago" name="pagos[${idx}][tipo]" id="tipo_${idx}" required>
                <option value="" disabled selected>Seleccione</option>
                ${todosMetodos.map(m => `<option value="${m}">${m}</option>`).join('')}
            </select>
            <span class="span-value" id="stipopago"></span>
        </div>

        <!-- Campos específicos del pago -->
        <div class="campos-pago" id="campos_pago_${idx}">
            <!-- Aquí se insertan los campos según el tipo -->
        </div>
    </div>
    `;
}

function crearCampoMonto(idx, permiteDecimales) {
    return `
        <input type="text" class="control-form monto-input"
       name="pagos[${idx}][monto]" id="monto_${idx}" maxlength="10"
       data-permite-decimales="${permiteDecimales}" inputmode="${permiteDecimales ? 'decimal' : 'numeric'}" required>
        <span class="span-value bolivares-conversion" id="bolivares_${idx}" style="font-weight:bold;color:#0d6efd;"></span>
    `;
}

function camposPorTipo(tipo, idx) {
    const montoField = crearCampoMonto(idx, ["Pago Movil", "Transferencia"].includes(tipo));

    if (tipo === "Pago Movil") {
        return `
            <div class="envolver-form">
                <label for="cuenta_${idx}">Cuenta*</label>
                <select class="form-select cuenta-pago" name="pagos[${idx}][cuenta]" id="cuenta_${idx}" required disabled>
                    <option value="" disabled selected>Seleccione</option>
                </select>
            </div>
            <div class="envolver-form">
                <label for="referencia_${idx}">Referencia*</label>
                <input type="text" class="control-form" name="pagos[${idx}][referencia]" id="referencia_${idx}" maxlength="15" required>
                <span class="span-value" id="sreferencia"></span>
            </div>
            <div class="envolver-form">
                <label for="comprobante_${idx}">Comprobante (imagen)*</label>
                <input type="file" class="control-form comprobante-pago" name="pagos[${idx}][comprobante]" id="comprobante_${idx}" accept="image/*" required>
            </div>
            <div class="envolver-form">
                <label for="monto_${idx}">Monto Recibido (Bs)*</label>
                ${montoField}
                <span class="span-value" id="smonto"></span>
            </div>
        `;
    } 
    else if (tipo === "Transferencia") {
        return `
            <div class="envolver-form">
                <label for="cuenta_${idx}">Cuenta*</label>
                <select class="form-select cuenta-pago" name="pagos[${idx}][cuenta]" id="cuenta_${idx}" required disabled>
                    <option value="" disabled selected>Seleccione</option>
                </select>
            </div>
            <div class="envolver-form">
                <label for="referencia_${idx}">Referencia*</label>
                <input type="text" class="control-form" name="pagos[${idx}][referencia]" id="referencia_${idx}" maxlength="15" required>
                <span class="span-value" id="sreferencia"></span>
            </div>
            <div class="envolver-form">
                <label for="comprobante_${idx}">Comprobante (imagen)*</label>
                <input type="file" class="control-form comprobante-pago" name="pagos[${idx}][comprobante]" id="comprobante_${idx}" accept="image/*" required>
            </div>
            <div class="envolver-form">
                <label for="monto_${idx}">Monto Recibido (Bs)*</label>
                ${montoField}
                <span class="span-value" id="smonto"></span>
            </div>
        `;
    }
    else if (tipo === "Efectivo en $") {
        return `
            <div class="envolver-form">
                <label for="monto_${idx}">Monto Recibido ($)*</label>
                <input type="text"
                     class="control-form monto-input-dolar" 
                     name="pagos[${idx}][monto_dolar]" 
                     id="monto_${idx}" 
                     maxlength="10"
                     data-permite-decimales="false"
                     inputmode="numeric"
                     required>
                <span class="span-value" id="smonto"></span>
                <span class="span-value bolivares-conversion" id="bolivares_${idx}" style="font-weight:bold;color:#0d6efd;"></span>
                <input type="hidden" name="pagos[${idx}][monto]" id="monto_bs_${idx}">
                <small class="text-muted">Se convertirá automáticamente a Bs con la tasa del día.</small>
                <input name="pagos[${idx}][comprobante]" id="comprobante_${idx}" hidden value="/comprobantes/dolar.png">
            </div>
            </div>
        `;
    }
    else if (tipo === "Zelle") {
        return `
                    <div class="envolver-form">
                <label for="cuenta_${idx}">Cuenta*</label>
                <select class="form-select cuenta-pago" name="pagos[${idx}][cuenta]" id="cuenta_${idx}" required disabled>
                    <option value="" disabled selected>Seleccione</option>
                </select>
            </div>
            <div class="envolver-form">
                <label for="propietario_${idx}">Propietario del Zelle*</label>
                <input type="text" 
                       class="control-form" 
                       name="pagos[${idx}][descripcion]" 
                       id="propietario_${idx}" 
                       placeholder="Nombre del Propietario" 
                       pattern="^[A-Za-zÁÉÍÓÚáéíóúñÑ\s]+" 
                       title="Solo se permiten letras y espacios"
                       oninput="validarPropietarioZelle(this)"
                       required>
                <small class="text-muted">Solo letras y espacios</small>
            </div>
            <div class="envolver-form">
                <label for="monto_${idx}">Monto Recibido ($)*</label>
                <input type="text"
                       class="control-form monto-input-dolar"
                       name="pagos[${idx}][monto_dolar]"
                       id="zellemonto_${idx}"
                       maxlength="10"
                       data-permite-decimales="true"
                       inputmode="decimal"
                       oninput="validarMontoZelle(this);"
                       required>
                <span class="span-value" id="smonto"></span>
                <span class="span-value bolivares-conversion" id="bolivares_${idx}" style="font-weight:bold;color:#0d6efd;"></span>
                <input type="hidden" name="pagos[${idx}][monto]" id="monto_bs_${idx}">
                <small class="text-muted">Se convertirá automáticamente a Bs con la tasa del día.</small>
            </div>
            <div class="envolver-form">
                <label for="referencia_${idx}">Referencia*</label>
                <input type="text" 
                       class="control-form" 
                       name="pagos[${idx}][referencia]" 
                       id="refzelle_${idx}" 
                       maxlength="20" 
                       placeholder="Referencia del Zelle" 
                       pattern="^[A-Za-z0-9\s]+"
                       title="Solo letras y números, sin caracteres especiales"
                       oninput="validarReferenciaZelle(this)"
                       required>
                <small class="text-muted">Solo letras y números, sin caracteres especiales</small>
                <span class="span-value" id="sreferencia"></span>
            </div>
            <div class="envolver-form">
                <label for="comprobante_${idx}">Comprobante (imagen)*</label>
                <input type="file" class="control-form comprobante-pago" name="pagos[${idx}][comprobante]" id="comprobante_${idx}" accept="image/*" required>
            </div>
        `;
    }
    else if (tipo === "Efectivo") {
        return `
            <div class="envolver-form">
                <label for="monto_${idx}">Monto Recibido (Bs)*</label>
                ${montoField}
                <span class="span-value" id="smonto"></span>
            </div>
                       <div class="envolver-form">
    <label for="comprobante_${idx}">Comprobante (imagen)*</label>

    <!-- Imagen por defecto -->
    <img src="assets/img/uploads/comprobantes/bolivar.png" 
         alt="Comprobante por defecto" 
         id="preview_${idx}" 
         style="max-width:150px; display:block;">

    <!-- Input file oculto -->
    <input  
           hidden 
           class="control-form comprobante-pago" 
           name="pagos[${idx}][comprobante]" 
           id="comprobante_${idx}" 
           accept="image/*" 
           value="assets/img/uploads/comprobantes/bolivar.png"
           required>
</div>

        `;
    }
}

// Función para formatear números con separadores de miles
function formatearNumero(num, decimales = 2, esMoneda = false) {
    if (isNaN(num)) return '0,00';
    num = parseFloat(num);
    const opciones = {
        minimumFractionDigits: decimales,
        maximumFractionDigits: decimales
    };
    let resultado = num.toLocaleString('es-VE', opciones);
    return esMoneda ? `Bs. ${resultado}` : resultado;
}

// Función para parsear números con formato
function parsearNumeroFormateado(numStr) {
    if (!numStr) return 0;
    const texto = String(numStr).trim();
    const separadorDecimal = Math.max(texto.lastIndexOf(','), texto.lastIndexOf('.'));
    const normalizado = separadorDecimal < 0
        ? texto
        : texto.slice(0, separadorDecimal).replace(/[.,]/g, '') + '.' + texto.slice(separadorDecimal + 1);
    return Number(normalizado) || 0;
}

// Obtener la tasa de cambio actual
function obtenerTasa() {
    const tasaElement = document.getElementById('tasa');
    if (!tasaElement) return 0;
    
    let tasa = tasaElement.textContent || tasaElement.value || '0';
    return parseFloat(tasa) || 0;
}

// Actualizar la conversión de dólares a bolívares
function actualizarConversionDolar(input) {
    const idx = input.id.split('_')[1];
    const montoDolar = parsearNumeroFormateado(input.value);
    const tasa = obtenerTasa();
    const montoBs = (montoDolar * tasa).toFixed(2);

    // Actualizar el campo oculto con el valor calculado
    const montoBsInput = document.getElementById(`monto_bs_${idx}`);
    if (montoBsInput) {
        montoBsInput.value = montoBs;
    }

    // Mostrar el monto en bolívares
    const bolivaresSpan = document.getElementById(`bolivares_${idx}`);
    if (bolivaresSpan) {
        bolivaresSpan.textContent = `Equivalente: Bs. ${montoBs}`;
    }

    // Recalcular totales si la función existe
    if (typeof recalcularTotales === 'function') {
        recalcularTotales();
    }
}

// Manejador de eventos mejorado
document.addEventListener('input', function(e) {
    if (e.target && e.target.matches('.monto-input-dolar')) {
        // Formatear el valor mientras se escribe
        let value = e.target.value.replace(/[^\d,.-]/g, '');
        
        // Reemplazar comas por puntos para el cálculo
        const parts = value.split(',');
        if (parts.length > 1) {
            value = parts[0].replace(/\D/g, '') + '.' + parts[1].replace(/\D/g, '');
        }
        
        // Actualizar el valor formateado
        e.target.value = value;
        
        // Actualizar la conversión
        actualizarConversionDolar(e.target);
    }
});

// Inicialización de los campos de monto
function inicializarCamposMonto() {
    document.querySelectorAll('.monto-input-dolar').forEach(input => {
        input.addEventListener('blur', function() {
            const value = parsearNumeroFormateado(this.value);
            this.value = this.dataset.permiteDecimales === 'true'
                ? value.toFixed(2).replace('.', ',')
                : String(Math.trunc(value));
            actualizarConversionDolar(this);
        });
    });
}

// Inicializar cuando el DOM esté listo
if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', inicializarCamposMonto);
} else {
    inicializarCamposMonto();
}

// Actualizar conversiones para campos existentes
document.querySelectorAll('.monto-input-dolar').forEach(actualizarConversionDolar);

// 🔹 Función para bloquear signos + y - en montos
function validarTeclaMonto(e) {
    // Códigos de teclas para + y -
    if (e.key === '+' || e.key === '-' || e.keyCode === 187 || e.keyCode === 189) {
        return false; // Bloquea la entrada
    }
    return true; // Permite las demás teclas
}




<?php
$contenido_pagina = ob_get_clean();
require_once __DIR__ . '/dashboard_base.php';
} else {
    header("Location: ?pagina=acceso-denegado");
    exit;
}
?>
