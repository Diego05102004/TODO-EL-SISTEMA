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
        .modal-detalles .table-responsive { overflow-x: auto; }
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

<div id="userDetailsModal" class="modal modal-container">
    <div class="modal-narrow">
        <div class="background-blue">
            <div class="modal-header-content">
                <div class="modal-icon background-blue">
                    <i class="fas fa-eye"></i>
                </div>
                <div class="modal-title-content">
                    <h2>Detallar Ventas Presenciales</h2>
                    <p>Información completa de la venta presencial seleccionada</p>
                </div>
                <button type="button" class="close-modal" aria-label="Cerrar" onclick="closeModalVentaPresencial('userDetailsModal')">&times;</button>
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
                            <strong class="title-data">Fecha de la compra:</strong>
                            <span id="detalleFecha"></span>
                        </div>
                        <div class="detalle-item detalle-column">
                            <strong class="title-data">Cédula:</strong>
                            <span id="detalleCedula"></span>
                        </div>
                        <div class="detalle-item detalle-column">
                            <strong class="title-data">Cliente:</strong>
                            <span id="detalleCliente"></span>
                        </div>
                        <div class="detalle-item detalle-column">
                            <strong class="title-data">Teléfono:</strong>
                            <span id="detalleTelefono"></span>
                        </div>
                        <div class="detalle-item detalle-column">
                            <strong class="title-data">Correo electrónico:</strong>
                            <span id="detalleCorreo"></span>
                        </div>

                        <h6 class="subtitle">Productos</h6>
                        <div class="table-responsive detalle-table">
                            <table class="table-info">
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
                        <h6 class="subtitle">Pagos</h6>
                        <div class="table-responsive detalle-table">
                            <table class="table-info">
                                <thead>
                                    <tr>
                                        <th>Comprobante</th>
                                        <th>Tipo de Compra</th>
                                        <th>Referencia</th>
                                        <th>Monto (Bs.)</th>
                                        <th>Estatus</th>
                                    </tr>
                                </thead>
                                <tbody id="detallePagos"></tbody>
                            </table>
                        </div>
                    </div>
                </div>
            </div>
        </div>
    </div>
</div>



<script src="assets/javascript/jwt_validator.js"></script>

<!-- jQuery primero -->
<link href="https://cdn.jsdelivr.net/npm/select2@4.1.0-rc.0/dist/css/select2.min.css" rel="stylesheet" />
<script src="https://cdn.jsdelivr.net/npm/select2@4.1.0-rc.0/dist/js/select2.min.js"></script>
<script src="assets/javascript/validaciones.js"></script>
<script src="https://cdn.jsdelivr.net/npm/sweetalert2@11"></script>
<script src="assets/public/js/chart.js"></script>
<script src="assets/public/js/html2canvas.min.js"></script>
<script src="assets/public/js/jspdf.umd.min.js"></script>




<?php
$contenido_pagina = ob_get_clean();
require_once __DIR__ . '/dashboard_base.php';
} else {
    header("Location: ?pagina=acceso-denegado");
    exit;
}
?>
