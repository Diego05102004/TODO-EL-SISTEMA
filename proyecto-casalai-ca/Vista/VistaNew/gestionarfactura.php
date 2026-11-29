<?php
if (session_status() === PHP_SESSION_NONE) {
    session_start();
}

if (!isset($_SESSION['name'])) {
    header('Location: ../..');
    exit();
}

$pagina_actual = 'gestionarfactura';
$titulo_pagina = 'Gestionar Pedidos';

$rolActual = $_SESSION['id_rol'] ?? null;
$idModulo = 13;
$permiteConsultar = !empty($permisosUsuario[$rolActual][$idModulo]['consultar']) && $permisosUsuario[$rolActual][$idModulo]['consultar'] === true;

if (!$permiteConsultar) {
    header('Location: ?pagina=acceso-denegado');
    exit();
}

$facturas = is_array($facturas ?? null) ? $facturas : [];
$totalFacturas = count($facturas);
$pendientes = 0;
$pagadas = 0;
$canceladas = 0;

foreach ($facturas as $factura) {
    $estado = strtolower(trim((string)($factura['estatus'] ?? '')));

    if (strpos($estado, 'cancel') !== false || strpos($estado, 'anul') !== false) {
        $canceladas++;
    } elseif ($estado === '' || strpos($estado, 'borrador') !== false || strpos($estado, 'proceso') !== false || strpos($estado, 'incompleto') !== false) {
        $pendientes++;
    } else {
        $pagadas++;
    }
}

$porcentajePendientes = $totalFacturas > 0 ? round(($pendientes / $totalFacturas) * 100) : 0;
$porcentajePagadas = $totalFacturas > 0 ? round(($pagadas / $totalFacturas) * 100) : 0;
$porcentajeCanceladas = $totalFacturas > 0 ? round(($canceladas / $totalFacturas) * 100) : 0;

ob_start();
$escapar = static function ($valor): string {
    return htmlspecialchars((string)$valor, ENT_QUOTES, 'UTF-8');
};
$formatearMonto = static function ($valor): string {
    return number_format((float)$valor, 2, ',', '.');
};
?>

<link rel="stylesheet" href="assets/styles/cards.css?v=<?php echo filemtime(__DIR__ . '/../../assets/styles/cards.css'); ?>">
<script src="assets/public/js/jquery-3.7.1.min.js"></script>
<script defer src="assets/javascript/factura.js?v=<?php echo filemtime(__DIR__ . '/../../assets/javascript/factura.js'); ?>"></script>

<!-- Summary Cards para Pedidos -->
<div class="summary-cards">
    <div class="summary-card sales" data-summary-card="pending">
        <div class="card-icon"><i class="fas fa-clock"></i></div>
        <div class="card-content">
            <h3>Pendientes</h3>
            <div class="card-data">
                <p class="card-value"><?php echo $pendientes; ?></p>
                <div class="progress-circle">
                    <svg viewBox="0 0 36 36" class="circular-chart">
                        <path class="circle-bg" d="M18 2.0845 a 15.9155 15.9155 0 0 1 0 31.831 a 15.9155 15.9155 0 0 1 0 -31.831" />
                        <path class="circle" stroke-dasharray="<?php echo $porcentajePendientes; ?>, 100" stroke="#ff6b6b" d="M18 2.0845 a 15.9155 15.9155 0 0 1 0 31.831 a 15.9155 15.9155 0 0 1 0 -31.831" />
                    </svg>
                    <span class="percentage"><?php echo $porcentajePendientes; ?>%</span>
                </div>
            </div>
        </div>
    </div>

    <div class="summary-card income" data-summary-card="completed">
        <div class="card-icon"><i class="fas fa-check-circle"></i></div>
        <div class="card-content">
            <h3>Completados</h3>
            <div class="card-data">
                <p class="card-value"><?php echo $pagadas; ?></p>
                <div class="progress-circle">
                    <svg viewBox="0 0 36 36" class="circular-chart">
                        <path class="circle-bg" d="M18 2.0845 a 15.9155 15.9155 0 0 1 0 31.831 a 15.9155 15.9155 0 0 1 0 -31.831" />
                        <path class="circle" stroke-dasharray="<?php echo $porcentajePagadas; ?>, 100" stroke="#2196F3" d="M18 2.0845 a 15.9155 15.9155 0 0 1 0 31.831 a 15.9155 15.9155 0 0 1 0 -31.831" />
                    </svg>
                    <span class="percentage"><?php echo $porcentajePagadas; ?>%</span>
                </div>
            </div>
        </div>
    </div>

    <div class="summary-card expenses" data-summary-card="cancelled">
        <div class="card-icon"><i class="fas fa-ban"></i></div>
        <div class="card-content">
            <h3>Cancelados</h3>
            <div class="card-data">
                <p class="card-value"><?php echo $canceladas; ?></p>
                <div class="progress-circle">
                    <svg viewBox="0 0 36 36" class="circular-chart">
                        <path class="circle-bg" d="M18 2.0845 a 15.9155 15.9155 0 0 1 0 31.831 a 15.9155 15.9155 0 0 1 0 -31.831" />
                        <path class="circle" stroke-dasharray="<?php echo $porcentajeCanceladas; ?>, 100" stroke="#64748b" d="M18 2.0845 a 15.9155 15.9155 0 0 1 0 31.831 a 15.9155 15.9155 0 0 1 0 -31.831" />
                    </svg>
                    <span class="percentage"><?php echo $porcentajeCanceladas; ?>%</span>
                </div>
            </div>
        </div>
    </div>
</div>

<div class="table-section">
    <div class="section-header">
        <h2>Listar Pedidos</h2>
        <div class="section-actions">
            <button class="btn-table-superior btn-ayuda" title="Visualizar Ayuda">
                <img src="assets/img/info-ayuda.svg">
            </button>
        </div>
    </div>

    <div class="orders-table-container">
        <?php if (!empty($errorPedidos)): ?>
            <div class="alert alert-danger" role="alert"><?php echo $escapar($errorPedidos); ?></div>
        <?php endif; ?>
        <div id="listado" class="table-responsive" aria-live="polite">
            <table
                id="tablaPedidos"
                class="table-info"
                data-datatable
                data-pedidos-server-rendered
                data-page-length="10"
                data-datatable-order='[[0, "desc"]]'
                data-datatable-no-order="5,6"
                data-datatable-no-search="5,6">
                <thead>
                    <tr>
                        <th>Fecha</th>
                        <th>N.º de pedido</th>
                        <th>Cliente</th>
                        <th>Estatus</th>
                        <th>Total</th>
                        <th>Detallar</th>
                        <th>Acciones</th>
                    </tr>
                </thead>
                <tbody>
                    <?php foreach ($facturas as $pedido): ?>
                        <?php
                        $idPedido = (int)($pedido['id_factura'] ?? 0);
                        $fechaRaw = (string)($pedido['fecha'] ?? '');
                        $timestampFecha = strtotime($fechaRaw);
                        $fechaVisible = $timestampFecha !== false ? date('d/m/Y', $timestampFecha) : $fechaRaw;
                        $fechaOrden = $timestampFecha !== false ? date('Y-m-d', $timestampFecha) : $fechaRaw;
                        $estado = (string)($pedido['estatus'] ?? '');
                        $estadoNormalizado = strtolower($estado);
                        $estadoResumen = (string)($pedido['estatus_resumen'] ?? $estado);
                        $estadoPago = (string)($pedido['estatus_pago'] ?? '');
                        $estadoBadge = (strpos($estadoNormalizado, 'anul') !== false || strpos($estadoNormalizado, 'cancel') !== false)
                            ? 'bg-danger'
                            : (($estado === 'Pagada Presencialmente' || $estado === 'Pagada' || $estadoPago === 'Pago Procesado')
                                ? 'bg-success'
                                : (($estado === 'Borrador' || $estadoPago !== '') ? 'bg-warning' : 'bg-secondary'));
                        $estaAnulada = strpos($estadoNormalizado, 'anul') !== false || strpos($estadoNormalizado, 'cancel') !== false;
                        $estaPagada = $estado === 'Pagada Presencialmente' || $estado === 'Pagada' || $estadoPago === 'Pago Procesado';
                        $puedeGestionarBorrador = $estado === 'Borrador' && $estadoPago !== 'En Proceso';
                        $productosPedido = is_array($pedido['productos'] ?? null) ? $pedido['productos'] : [];
                        $totalBase = 0.0;
                        foreach ($productosPedido as $productoPedido) {
                            $totalBase += (float)($productoPedido['precio'] ?? 0) * (int)($productoPedido['cantidad'] ?? 0);
                        }
                        $descuentoPedido = min(100, max(0, (float)($pedido['descuento'] ?? 0)));
                        $totalPedido = ($totalBase * (1 - $descuentoPedido / 100) * 1.16) * (float)$tasaPedidos;
                        $idPlantillaDetalle = 'pedidoDetalle' . $idPedido;
                        ?>
                        <tr data-summary-status="<?php echo $escapar($estadoResumen); ?>">
                            <td data-order="<?php echo $escapar($fechaOrden); ?>"><?php echo $escapar($fechaVisible); ?></td>
                            <td><?php echo $escapar($idPedido); ?></td>
                            <td><?php echo $escapar($pedido['cliente'] ?? 'Cliente no registrado'); ?></td>
                            <td><span class="badge <?php echo $estadoBadge; ?>"><?php echo $escapar($estadoResumen); ?></span></td>
                            <td data-order="<?php echo $escapar(number_format($totalPedido, 2, '.', '')); ?>"><?php echo $formatearMonto($totalPedido); ?> Bs.</td>
                            <td>
                                <button
                                    type="button"
                                    class="btn btn-primary pedido-detallar"
                                    data-detalle="<?php echo $escapar($idPlantillaDetalle); ?>"
                                    data-pedido="<?php echo $escapar($idPedido); ?>">
                                    Detallar
                                </button>
                                <template id="<?php echo $escapar($idPlantillaDetalle); ?>">
                                    <div class="pedido-client-info">
                                        <div><strong>Cliente:</strong> <?php echo $escapar($pedido['cliente'] ?? 'Cliente no registrado'); ?></div>
                                        <div><strong>Cédula/RIF:</strong> <?php echo $escapar($pedido['cedula'] ?? ''); ?></div>
                                        <div><strong>Teléfono:</strong> <?php echo $escapar($pedido['telefono'] ?? ''); ?></div>
                                        <div><strong>Dirección:</strong> <?php echo $escapar($pedido['direccion'] ?? ''); ?></div>
                                        <div><strong>Fecha:</strong> <?php echo $escapar($fechaVisible); ?></div>
                                        <div><strong>Estatus:</strong> <?php echo $escapar($estadoResumen); ?></div>
                                        <div><strong>Descuento:</strong> <?php echo $escapar($descuentoPedido); ?>%</div>
                                    </div>

                                    <?php if ($estadoPago === 'En Proceso'): ?>
                                        <div class="alert alert-info"><strong>En proceso:</strong> El pago está siendo validado. Por favor, espere la confirmación.</div>
                                    <?php elseif ($estado === 'Borrador'): ?>
                                        <div class="alert alert-warning"><strong>Borrador:</strong> El pago aún no ha sido enviado para validación.</div>
                                    <?php elseif ($estaAnulada): ?>
                                        <div class="alert alert-danger"><strong>Anulada:</strong> La factura ha sido anulada.</div>
                                    <?php elseif ($estadoPago === 'Pago Incompleto'): ?>
                                        <div class="alert alert-danger"><strong>Pago incompleto:</strong> <?php echo $escapar($pedido['observaciones_pago'] ?? ''); ?></div>
                                    <?php elseif ($estadoPago === 'Pago No Encontrado'): ?>
                                        <div class="alert alert-danger"><strong>Pago no encontrado:</strong> <?php echo $escapar($pedido['observaciones_pago'] ?? ''); ?></div>
                                    <?php elseif ($estaPagada): ?>
                                        <div class="alert alert-success"><strong>Pago procesado correctamente.</strong></div>
                                    <?php endif; ?>

                                    <div class="table-responsive">
                                        <table class="table-info pedido-products-table">
                                            <thead>
                                                <tr>
                                                    <th>Producto</th>
                                                    <th>Modelo</th>
                                                    <th>Marca</th>
                                                    <th>Cantidad</th>
                                                    <th>Precio unitario</th>
                                                </tr>
                                            </thead>
                                            <tbody>
                                                <?php if ($productosPedido === []): ?>
                                                    <tr><td colspan="5">Esta factura no tiene productos registrados.</td></tr>
                                                <?php else: ?>
                                                    <?php foreach ($productosPedido as $productoPedido): ?>
                                                        <?php
                                                        $nombreProducto = (string)($productoPedido['producto'] ?? '');
                                                        if (!empty($productoPedido['id_combo'])) {
                                                            $nombreProducto .= ' (Combo: ' . (string)($productoPedido['nombre_combo'] ?? ('#' . $productoPedido['id_combo'])) . ')';
                                                        }
                                                        ?>
                                                        <tr>
                                                            <td><?php echo $escapar($nombreProducto); ?></td>
                                                            <td><?php echo $escapar($productoPedido['modelo'] ?? ''); ?></td>
                                                            <td><?php echo $escapar($productoPedido['marca'] ?? ''); ?></td>
                                                            <td><?php echo $escapar($productoPedido['cantidad'] ?? 0); ?></td>
                                                            <td><?php echo $formatearMonto((float)($productoPedido['precio'] ?? 0) * (float)$tasaPedidos); ?> Bs.</td>
                                                        </tr>
                                                    <?php endforeach; ?>
                                                <?php endif; ?>
                                            </tbody>
                                        </table>
                                    </div>

                                    <div class="pedido-detail-total"><strong>Total con impuestos:</strong> <?php echo $formatearMonto($totalPedido); ?> Bs.</div>
                                </template>
                            </td>
                            <td class="pedido-actions-cell">
                                <?php if ($puedeGestionarBorrador && !$estaAnulada): ?>
                                    <form action="?pagina=PasareladePago" method="POST">
                                        <input type="hidden" name="id_factura" value="<?php echo $escapar($idPedido); ?>">
                                        <button type="submit" class="btn btn-success">Pagar</button>
                                    </form>
                                    <button type="button" class="btn btn-danger pedido-cancelar" data-id="<?php echo $escapar($idPedido); ?>">Anular</button>
                                <?php elseif ($estaPagada): ?>
                                    <form action="" method="POST" target="_blank">
                                        <input type="hidden" name="descargarFactura" value="<?php echo $escapar($idPedido); ?>">
                                        <button type="submit" class="btn btn-primary">Descargar</button>
                                    </form>
                                <?php else: ?>
                                    <span class="text-muted">Sin acciones</span>
                                <?php endif; ?>
                            </td>
                        </tr>
                    <?php endforeach; ?>
                </tbody>
            </table>
        </div>
    </div>
</div>

<div id="pedidoDetallesModal" class="modal" aria-hidden="true">
    <div class="modal-content modal-large pedido-modal-content" role="dialog" aria-modal="true" aria-labelledby="pedidoDetallesTitulo">
        <div class="modal-header">
            <h2 id="pedidoDetallesTitulo">Detalle del pedido</h2>
            <button type="button" class="close-modal" data-cerrar-detalle aria-label="Cerrar">&times;</button>
        </div>
        <div class="modal-body" id="pedidoDetallesContenido"></div>
        <div class="modal-footer">
            <button type="button" class="btn btn-primary" data-cerrar-detalle>Cerrar</button>
        </div>
    </div>
</div>

<style>
    #listado .table-responsive, .pedido-modal-content .table-responsive { overflow-x: auto; }
    #listado table, .pedido-modal-content table { width: 100%; border-collapse: collapse; }
    #listado th, #listado td, .pedido-modal-content th, .pedido-modal-content td { padding: 10px 12px; border: 1px solid #e5e7eb; text-align: left; }
    #listado .pedido-actions-cell { min-width: 190px; white-space: nowrap; }
    #listado .pedido-actions-cell form { display: inline-block; }
    #listado .pedido-client-info, .pedido-modal-content .pedido-client-info { display: grid; grid-template-columns: repeat(auto-fit, minmax(220px, 1fr)); gap: 10px; margin-bottom: 16px; }
    #listado .pedido-products-table, .pedido-modal-content .pedido-products-table { margin: 10px 0; }
    .pedido-modal-content { width: min(94%, 1000px); max-width: 1000px; max-height: 90vh; overflow-y: auto; }
    .pedido-modal-content .modal-header { position: sticky; top: 0; z-index: 1; }
    .pedido-modal-content .close-modal { background: transparent; border: 0; line-height: 1; }
    .pedido-modal-content .btn-primary { background: #0d6efd; }
    .pedido-detail-total { margin-top: 12px; text-align: right; font-size: 1.1rem; }
    #listado .alert, .pedido-modal-content .alert { margin: 12px 0; padding: 12px 14px; border-radius: 6px; }
    #listado .alert-warning, .pedido-modal-content .alert-warning { background: #fff3cd; color: #664d03; }
    #listado .alert-info, .pedido-modal-content .alert-info { background: #cff4fc; color: #055160; }
    #listado .alert-success, .pedido-modal-content .alert-success { background: #d1e7dd; color: #0f5132; }
    #listado .alert-danger, .pedido-modal-content .alert-danger { background: #f8d7da; color: #842029; }
    #listado .alert-secondary, .pedido-modal-content .alert-secondary { background: #e2e3e5; color: #41464b; }
    #listado .badge { display: inline-block; padding: 4px 8px; border-radius: 4px; }
    #listado .badge.bg-success { background: #198754; color: #fff; }
    #listado .badge.bg-warning { background: #ffc107; color: #212529; }
    #listado .badge.bg-danger { background: #dc3545; color: #fff; }
    #listado .badge.bg-secondary { background: #6c757d; color: #fff; }
    #listado .btn, .pedido-modal-content .btn { display: inline-block; margin: 4px 4px 4px 0; padding: 8px 12px; border: 0; border-radius: 6px; color: #fff; cursor: pointer; }
    #listado .btn-success { background: #198754; }
    #listado .btn-danger { background: #dc3545; }
    #listado .btn-primary { background: #0d6efd; }
</style>

<script>
    let pedidoDetalleFocus = null;

    document.addEventListener('click', function (event) {
        const botonDetalle = event.target.closest('#listado .pedido-detallar');
        const modal = document.getElementById('pedidoDetallesModal');

        if (botonDetalle && modal) {
            const plantilla = document.getElementById(botonDetalle.dataset.detalle);
            const contenido = document.getElementById('pedidoDetallesContenido');
            if (!plantilla || !contenido) {
                return;
            }

            pedidoDetalleFocus = botonDetalle;
            document.getElementById('pedidoDetallesTitulo').textContent = 'Detalle del pedido #' + botonDetalle.dataset.pedido;
            contenido.replaceChildren(plantilla.content.cloneNode(true));
            modal.style.display = 'block';
            modal.setAttribute('aria-hidden', 'false');
            document.body.style.overflow = 'hidden';
            modal.querySelector('[data-cerrar-detalle]').focus();
            return;
        }

        if (!modal) {
            return;
        }
        if (event.target.closest('[data-cerrar-detalle]') || event.target === modal) {
            modal.style.display = 'none';
            modal.setAttribute('aria-hidden', 'true');
            document.body.style.overflow = '';
            if (pedidoDetalleFocus) {
                pedidoDetalleFocus.focus();
            }
        }
    });

    document.addEventListener('keydown', function (event) {
        const modal = document.getElementById('pedidoDetallesModal');
        if (event.key === 'Escape' && modal && modal.getAttribute('aria-hidden') === 'false') {
            modal.style.display = 'none';
            modal.setAttribute('aria-hidden', 'true');
            document.body.style.overflow = '';
            if (pedidoDetalleFocus) {
                pedidoDetalleFocus.focus();
            }
        }
    });

    // Funciones para el modal de creación de pedidos
    let orderProducts = [];

    function openCreateOrderModal() {
        document.getElementById('createOrderModal').style.display = 'block';
        // Establecer fecha actual por defecto
        document.getElementById('fecha').valueAsDate = new Date();
    }

    function closeCreateOrderModal() {
        document.getElementById('createOrderModal').style.display = 'none';
        document.getElementById('createOrderForm').reset();
        orderProducts = [];
        updateProductsTable();
    }

    function addProduct() {
        const productoSelect = document.getElementById('producto');
        const cantidadInput = document.getElementById('cantidad');
        
        const productoId = productoSelect.value;
        const productoNombre = productoSelect.options[productoSelect.selectedIndex].text;
        const cantidad = parseInt(cantidadInput.value);
        
        if (!productoId || cantidad <= 0) {
            alert('Por favor, seleccione un producto y una cantidad válida');
            return;
        }
        
        // Extraer precio del texto del producto
        const precioTexto = productoNombre.split('-')[1].trim().replace('$', '');
        const precio = parseFloat(precioTexto);
        const nombre = productoNombre.split('-')[0].trim();
        
        // Verificar si el producto ya está en la lista
        const existingIndex = orderProducts.findIndex(p => p.id === productoId);
        if (existingIndex >= 0) {
            orderProducts[existingIndex].cantidad += cantidad;
            orderProducts[existingIndex].subtotal = orderProducts[existingIndex].cantidad * orderProducts[existingIndex].precio;
        } else {
            orderProducts.push({
                id: productoId,
                nombre: nombre,
                precio: precio,
                cantidad: cantidad,
                subtotal: precio * cantidad
            });
        }
        
        updateProductsTable();
        productoSelect.value = '';
        cantidadInput.value = 1;
    }

    function removeProduct(index) {
        orderProducts.splice(index, 1);
        updateProductsTable();
    }

    function updateProductsTable() {
        const tbody = document.getElementById('productsTableBody');
        tbody.innerHTML = '';
        
        let total = 0;
        
        orderProducts.forEach((product, index) => {
            total += product.subtotal;
            const row = document.createElement('tr');
            row.innerHTML = `
                <td>${product.nombre}</td>
                <td>$${product.precio.toFixed(2)}</td>
                <td>${product.cantidad}</td>
                <td>$${product.subtotal.toFixed(2)}</td>
                <td>
                    <button type="button" class="btn-action btn-delete" onclick="removeProduct(${index})">
                        <i class="fas fa-trash"></i>
                    </button>
                </td>
            `;
            tbody.appendChild(row);
        });
        
        document.getElementById('totalAmount').textContent = '$' + total.toFixed(2);
    }

    function submitOrder() {
        const form = document.getElementById('createOrderForm');
        const cliente = form.querySelector('#cliente').value;
        const fecha = form.querySelector('#fecha').value;
        const estatus = form.querySelector('#estatus').value;
        const descuento = form.querySelector('#descuento').value;
        
        if (!cliente || !fecha || !estatus) {
            alert('Por favor, complete todos los campos obligatorios');
            return;
        }
        
        if (orderProducts.length === 0) {
            alert('Por favor, agregue al menos un producto al pedido');
            return;
        }
        
        const formData = new FormData();
        formData.append('accion', 'registrar');
        formData.append('cliente', cliente);
        formData.append('fecha', fecha);
        formData.append('estatus', estatus);
        formData.append('descuento', descuento);
        
        orderProducts.forEach((product, index) => {
            formData.append(`id_producto[${index}]`, product.id);
            formData.append(`cantidad[${index}]`, product.cantidad);
        });
        
        fetch('', {
            method: 'POST',
            body: formData
        })
        .then(response => response.json())
        .then(data => {
            if (data && data.status === 'success') {
                alert('Pedido registrado correctamente');
                closeCreateOrderModal();
                location.reload();
            } else {
                alert('Error al registrar pedido: ' + (data.message || 'Error desconocido'));
            }
        })
        .catch(error => {
            console.error('Error:', error);
            alert('Error al registrar pedido. Por favor, intente nuevamente.');
        });
    }

    // Event listeners para el modal de creación
    document.addEventListener('DOMContentLoaded', function () {
        const createModal = document.getElementById('createOrderModal');
        if (createModal) {
            const closeButton = createModal.querySelector('.close-modal');
            if (closeButton) {
                closeButton.addEventListener('click', closeCreateOrderModal);
            }
            createModal.addEventListener('click', function (event) {
                if (event.target === createModal) {
                    closeCreateOrderModal();
                }
            });
        }
    });
</script>

<?php
$contenido_pagina = ob_get_clean();
require_once __DIR__ . '/dashboard_base.php';
?>