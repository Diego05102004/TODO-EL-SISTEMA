<?php
if (session_status() === PHP_SESSION_NONE) {
    session_start();
}

if (!isset($_SESSION['name'])) {
    header('Location: ../..');
    exit;
}

require_once __DIR__ . '/../../Modelo/Config/Auth.php';
use Usuario\ProyectoCasalaiCa\Config\Auth;

if (!Auth::validateToken() && isset($_SESSION['id_usuario'], $_SESSION['nombre_rol'])) {
    try {
        $token = Auth::generateToken($_SESSION['id_usuario'], $_SESSION['nombre_rol']);
        Auth::setTokenCookie($token);
    } catch (Exception $e) {
        error_log('Error al generar JWT en órdenes de despacho: ' . $e->getMessage());
    }
}

$idRol = $_SESSION['id_rol'] ?? 0;
$esSuperUsuario = ($_SESSION['nombre_rol'] ?? '') === 'SuperUsuario';
$tienePermisoConsultar =
    $esSuperUsuario ||
    (($permisosUsuarioEntrar[$idRol][14]['consultar'] ?? false) === true) ||
    (($permisosUsuario['consultar'] ?? false) === true);

if (!$tienePermisoConsultar) {
    header('Location: ?pagina=acceso-denegado');
    exit;
}

$pagina_actual = 'ordendespacho';
$titulo_pagina = 'Gestionar Órdenes de Despacho';
ob_start();
?>

<script defer src="assets/javascript/ordendespacho-nueva.js?v=<?php echo filemtime(__DIR__ . '/../../assets/javascript/ordendespacho-nueva.js'); ?>"></script>

<div class="table-section">
    <div class="section-header">
        <div>
            <h2>Lista de Órdenes de Despacho</h2>
        </div>
    </div>

    <div class="table-responsive">
        <table
            id="tablaOrdenesDespacho"
            class="table-info"
            data-datatable
            data-page-length="10"
            data-datatable-order='[[0, "desc"]]'
            data-datatable-no-order="5"
            data-datatable-no-search="5">
            <thead>
                <tr>
                    <th>Fecha</th>
                    <th>N.º de Orden</th>
                    <th>Orden de Compra</th>
                    <th>Cliente</th>
                    <th>Estatus</th>
                    <th>Acciones</th>
                </tr>
            </thead>
            <tbody>
                <?php if (empty($ordendespacho)): ?>
                    <tr>
                        <td colspan="6" class="text-center">No hay órdenes de despacho registradas.</td>
                    </tr>
                <?php else: ?>
                    <?php foreach ($ordendespacho as $orden): ?>
                        <?php
                        $fechaRaw = (string)($orden['fecha_despacho'] ?? '');
                        $fechaTimestamp = strtotime($fechaRaw);
                        $fechaOrden = $fechaTimestamp !== false ? date('d/m/Y', $fechaTimestamp) : $fechaRaw;
                        $fechaOrdenable = $fechaTimestamp !== false ? date('Y-m-d H:i:s', $fechaTimestamp) : $fechaRaw;
                        $productosJson = json_encode(
                            $orden['productos'] ?? [],
                            JSON_HEX_APOS | JSON_HEX_QUOT | JSON_HEX_TAG | JSON_HEX_AMP | JSON_INVALID_UTF8_SUBSTITUTE
                        );
                        ?>
                        <tr data-id="<?php echo htmlspecialchars((string)$orden['id_orden_despachos'], ENT_QUOTES, 'UTF-8'); ?>">
                            <td data-order="<?php echo htmlspecialchars($fechaOrdenable, ENT_QUOTES, 'UTF-8'); ?>">
                                <span class="campo-texto"><?php echo htmlspecialchars($fechaOrden, ENT_QUOTES, 'UTF-8'); ?></span>
                            </td>
                            <td>
                                <span class="campo-texto"><?php echo htmlspecialchars((string)$orden['id_orden_despachos'], ENT_QUOTES, 'UTF-8'); ?></span>
                            </td>
                            <td>
                                <span class="campo-texto"><?php echo htmlspecialchars((string)$orden['id_factura'], ENT_QUOTES, 'UTF-8'); ?></span>
                            </td>
                            <td>
                                <span class="campo-texto"><?php echo htmlspecialchars((string)($orden['cliente'] ?? ''), ENT_QUOTES, 'UTF-8'); ?></span>
                            </td>
                            <td>
                                <span class="role-badge"><?php echo htmlspecialchars((string)($orden['estado'] ?? ''), ENT_QUOTES, 'UTF-8'); ?></span>
                            </td>
                            <td class="action-buttons">
                                <button
                                    type="button"
                                    class="btn-action btn-detallar"
                                    data-order-action="detail"
                                    data-order-id="<?php echo htmlspecialchars((string)$orden['id_orden_despachos'], ENT_QUOTES, 'UTF-8'); ?>"
                                    data-invoice-id="<?php echo htmlspecialchars((string)$orden['id_factura'], ENT_QUOTES, 'UTF-8'); ?>"
                                    data-client="<?php echo htmlspecialchars((string)($orden['cliente'] ?? ''), ENT_QUOTES, 'UTF-8'); ?>"
                                    data-cedula="<?php echo htmlspecialchars((string)($orden['cedula'] ?? ''), ENT_QUOTES, 'UTF-8'); ?>"
                                    data-date="<?php echo htmlspecialchars($fechaOrden, ENT_QUOTES, 'UTF-8'); ?>"
                                    data-products="<?php echo htmlspecialchars($productosJson ?: '[]', ENT_QUOTES, 'UTF-8'); ?>"
                                    title="Ver detalles"
                                    aria-label="Ver detalles de la orden <?php echo htmlspecialchars((string)$orden['id_orden_despachos'], ENT_QUOTES, 'UTF-8'); ?>">
                                    <img src="assets/img/eye.svg" alt="">
                                </button>
                                <?php if (!in_array(($orden['estado'] ?? ''), ['Entregada', 'Anulada'], true)): ?>
                                    <button
                                        type="button"
                                        class="btn-action btn-confirmar"
                                        data-order-action="confirm"
                                        data-order-id="<?php echo htmlspecialchars((string)$orden['id_orden_despachos'], ENT_QUOTES, 'UTF-8'); ?>"
                                        data-order-status="<?php echo htmlspecialchars((string)($orden['estado'] ?? ''), ENT_QUOTES, 'UTF-8'); ?>"
                                        title="Confirmar despacho"
                                        aria-label="Confirmar despacho de la orden <?php echo htmlspecialchars((string)$orden['id_orden_despachos'], ENT_QUOTES, 'UTF-8'); ?>">
                                        <img src="assets/img/check.svg" alt="">
                                    </button>
                                <?php endif; ?>
                                <button
                                    type="button"
                                    class="btn-action btn-descargar"
                                    data-order-action="download"
                                    data-order-id="<?php echo htmlspecialchars((string)$orden['id_orden_despachos'], ENT_QUOTES, 'UTF-8'); ?>"
                                    title="Descargar orden PDF"
                                    aria-label="Descargar orden <?php echo htmlspecialchars((string)$orden['id_orden_despachos'], ENT_QUOTES, 'UTF-8'); ?> en PDF">
                                    <img src="assets/img/download.svg" alt="">
                                </button>
                                <?php if ($esSuperUsuario && !in_array(($orden['estado'] ?? ''), ['Entregada', 'Anulada'], true)): ?>
                                    <button
                                        type="button"
                                        class="btn-action btn-anular"
                                        data-order-action="cancel"
                                        data-order-id="<?php echo htmlspecialchars((string)$orden['id_orden_despachos'], ENT_QUOTES, 'UTF-8'); ?>"
                                        title="Anular orden"
                                        aria-label="Anular orden <?php echo htmlspecialchars((string)$orden['id_orden_despachos'], ENT_QUOTES, 'UTF-8'); ?>">
                                        <img src="assets/img/circle-x.svg" alt="">
                                    </button>
                                <?php endif; ?>
                            </td>
                        </tr>
                    <?php endforeach; ?>
                <?php endif; ?>
            </tbody>
        </table>
    </div>
</div>

<div id="detalleOrdenModal" class="modal modal-container" aria-hidden="true">
    <div class="modal-broad" role="dialog" aria-modal="true" aria-labelledby="detalleOrdenTitulo">
        <div class="background-blue">
            <div class="modal-header-content">
                <div class="modal-icon background-blue">
                    <i class="fas fa-file-invoice"></i>
                </div>
                <div class="modal-title-content">
                    <h2 id="detalleOrdenTitulo">Detalles de la Orden</h2>
                    <p>Información del cliente y los productos de la orden</p>
                </div>
                <button type="button" class="close-modal" data-close-details aria-label="Cerrar">&times;</button>
            </div>
        </div>
        <div class="modal-body">
            <div class="od-order-summary">
                <div><strong>N.º de orden:</strong> <span id="detalleOrdenId"></span></div>
                <div><strong>Orden de compra:</strong> <span id="detalleFacturaId"></span></div>
                <div><strong>Fecha:</strong> <span id="detalleOrdenFecha"></span></div>
                <div><strong>Cliente:</strong> <span id="detalleOrdenCliente"></span></div>
                <div><strong>Cédula/RIF:</strong> <span id="detalleOrdenCedula"></span></div>
            </div>
            <h3 class="od-products-title">Productos</h3>
            <div class="table-responsive">
                <table class="table-info od-products-table">
                    <thead>
                        <tr>
                            <th>Código</th>
                            <th>Producto</th>
                            <th>Modelo</th>
                            <th>Marca</th>
                            <th>Serial</th>
                            <th>Cantidad</th>
                            <th>Precio unitario</th>
                            <th>Total</th>
                        </tr>
                    </thead>
                    <tbody id="detalleOrdenProductos"></tbody>
                </table>
            </div>
        </div>
    </div>
</div>

<style>
    #tablaOrdenesDespacho .btn-descargar {
        background: linear-gradient(135deg, #a8e7f7 0%, #059cf3 100%);
    }

    #tablaOrdenesDespacho .btn-confirmar {
        background: #21a141;
        padding: 6px 12px;
        border-radius: 14px;
    }

    #tablaOrdenesDespacho .btn-confirmar:hover {
        background-color: #2ac94f;
        box-shadow: 0 4px 12px rgba(33, 161, 65, 0.35);
    }

    #tablaOrdenesDespacho .btn-confirmar img {
        width: 1.5em;
        height: 1.5em;
        filter: brightness(0) invert(1);
    }

    #detalleOrdenModal .background-blue {
        justify-content: stretch;
    }

    #detalleOrdenModal .modal-header-content {
        width: 100%;
        align-items: center;
        justify-content: space-between;
        gap: 16px;
    }

    #detalleOrdenModal .modal-title-content {
        flex: 1;
        min-width: 0;
    }

    #detalleOrdenModal .close-modal {
        flex: 0 0 auto;
        padding: 0 6px;
        border: 0;
        background: transparent;
        color: #fff;
        line-height: 1;
    }

    #detalleOrdenModal .modal-body {
        padding: 24px;
    }

    #detalleOrdenModal .table-responsive {
        overflow-x: auto;
    }

    .od-order-summary {
        display: grid;
        grid-template-columns: repeat(auto-fit, minmax(220px, 1fr));
        gap: 12px 20px;
        margin-bottom: 24px;
        padding: 18px;
        border-radius: 10px;
        background: #f4f8fc;
    }

    .od-products-title {
        margin: 0 0 12px;
        color: #2d3748;
        font-size: 1.1rem;
    }

    .od-products-table {
        min-width: 760px;
    }

    @media (max-width: 576px) {
        #detalleOrdenModal .background-blue {
            padding: 16px;
        }

        #detalleOrdenModal .modal-title-content h2 {
            font-size: 1.15rem;
        }

        #detalleOrdenModal .modal-title-content p {
            font-size: 0.8rem;
        }
    }
</style>

<?php
$contenido_pagina = ob_get_clean();
require_once __DIR__ . '/dashboard_base.php';
?>
