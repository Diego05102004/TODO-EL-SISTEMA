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
?>

<script src="assets/public/js/jquery-3.7.1.min.js"></script>
<script src="assets/javascript/datatable.js"></script>
<script defer src="assets/javascript/factura.js?v=<?php echo filemtime(__DIR__ . '/../../assets/javascript/factura.js'); ?>"></script>
<link rel="stylesheet" href="assets/styles/cards.css?v=<?php echo filemtime(__DIR__ . '/../../assets/styles/cards.css'); ?>">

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
        <div id="listado" aria-live="polite">
            <p class="orders-loading">Cargando pedidos...</p>
        </div>
    </div>
</div>

<div id="orderDetailsModal" class="modal">
    <div class="modal-content modal-large">
        <div class="modal-header">
            <h2>Detalles del Pedido</h2>
            <span class="close-modal">&times;</span>
        </div>
        <div class="modal-body">
            <div class="order-details-content">
                <div class="order-info-section">
                    <h3>Información del Pedido</h3>
                    <div class="detail-row"><span class="detail-label">Número:</span><span class="detail-value" id="detailNumber">-</span></div>
                    <div class="detail-row"><span class="detail-label">Cliente:</span><span class="detail-value" id="detailClient">-</span></div>
                    <div class="detail-row"><span class="detail-label">Fecha:</span><span class="detail-value" id="detailDate">-</span></div>
                    <div class="detail-row"><span class="detail-label">Estado:</span><span class="detail-value" id="detailStatus">-</span></div>
                    <div class="detail-row"><span class="detail-label">Total:</span><span class="detail-value" id="detailTotal">-</span></div>
                </div>
                <div class="order-products-section">
                    <h3>Productos del Pedido</h3>
                    <div class="products-list" id="detailProducts"></div>
                </div>
            </div>
        </div>
        <div class="modal-footer">
            <button type="button" class="btn-close" onclick="closeDetailsModal()">Cerrar</button>
        </div>
    </div>
</div>

<style>
    #listado .accordion { width: 100%; }
    #listado .accordion-item { border-bottom: 1px solid #e5e7eb; }
    #listado .accordion-header { margin: 0; }
    #listado .accordion-button {
        display: flex;
        width: 100%;
        align-items: center;
        justify-content: space-between;
        gap: 12px;
        padding: 16px;
        border: 0;
        background: #f3f4f6;
        color: #1f2937;
        font: inherit;
        text-align: left;
        cursor: pointer;
    }
    #listado .accordion-button::after {
        width: 8px;
        height: 8px;
        border-right: 2px solid currentColor;
        border-bottom: 2px solid currentColor;
        content: '';
        transform: rotate(45deg);
        transition: transform 0.2s ease;
    }
    #listado .accordion-button[aria-expanded="true"]::after { transform: rotate(225deg); }
    #listado .accordion-button.bg-success { background: #198754; color: #fff; }
    #listado .accordion-button.bg-success.text-white { color: #fff; }
    #listado .accordion-button.bg-warning { background: #ffc107; color: #212529; }
    #listado .accordion-collapse { display: none; }
    #listado .accordion-collapse.show { display: block; }
    #listado .accordion-body { padding: 16px; }
    #listado .table-responsive { overflow-x: auto; }
    #listado table { width: 100%; border-collapse: collapse; }
    #listado th, #listado td { padding: 10px 12px; border: 1px solid #e5e7eb; text-align: left; }
    #listado .alert { margin: 12px 0; padding: 12px 14px; border-radius: 6px; }
    #listado .alert-warning { background: #fff3cd; color: #664d03; }
    #listado .alert-info { background: #cff4fc; color: #055160; }
    #listado .alert-success { background: #d1e7dd; color: #0f5132; }
    #listado .alert-danger { background: #f8d7da; color: #842029; }
    #listado .alert-secondary { background: #e2e3e5; color: #41464b; }
    #listado .badge { display: inline-block; padding: 4px 8px; border-radius: 4px; }
    #listado .badge.bg-success { background: #198754; color: #fff; }
    #listado .badge.bg-warning { background: #ffc107; color: #212529; }
    #listado .btn { display: inline-block; margin: 4px 4px 4px 0; padding: 8px 12px; border: 0; border-radius: 6px; color: #fff; cursor: pointer; }
    #listado .btn-success { background: #198754; }
    #listado .btn-danger { background: #dc3545; }
    #listado .btn-primary { background: #0d6efd; }
    .orders-loading { margin: 0; padding: 30px; color: #666; text-align: center; }
</style>

<script src="assets/public/js/jquery.min.js"></script>

<script>
    function closeDetailsModal() {
        const modal = document.getElementById('orderDetailsModal');
        if (modal) {
            modal.style.display = 'none';
        }
    }

    document.addEventListener('DOMContentLoaded', function () {
        const modal = document.getElementById('orderDetailsModal');
        if (modal) {
            const closeButton = modal.querySelector('.close-modal');
            if (closeButton) {
                closeButton.addEventListener('click', closeDetailsModal);
            }
            modal.addEventListener('click', function (event) {
                if (event.target === modal) {
                    closeDetailsModal();
                }
            });
        }
    });

    document.addEventListener('click', function (event) {
        const button = event.target.closest('#listado .accordion-button[data-bs-target]');
        if (!button) {
            return;
        }

        const target = document.querySelector(button.dataset.bsTarget);
        if (!target) {
            return;
        }

        const expanded = button.getAttribute('aria-expanded') === 'true';
        button.setAttribute('aria-expanded', String(!expanded));
        button.classList.toggle('collapsed', expanded);
        target.classList.toggle('show', !expanded);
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