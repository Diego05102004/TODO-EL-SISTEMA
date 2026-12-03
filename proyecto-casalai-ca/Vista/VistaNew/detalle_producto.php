<?php
if (session_status() === PHP_SESSION_NONE) {
    session_start();
}

$usaLayoutDashboard = isset($_SESSION['nombre_rol']) && !empty($_SESSION['nombre_rol']);
if ($usaLayoutDashboard) {
    $pagina_actual = 'catalogo';
    $titulo_pagina = 'Detalle de Producto';
    $carrito_count = 0;
    foreach (($resumenCarrito['productos'] ?? []) as $itemCarrito) {
        $carrito_count += (int)($itemCarrito['cantidad'] ?? 0);
    }
    foreach (($resumenCarrito['combos'] ?? []) as $comboCarrito) {
        $carrito_count += (int)($comboCarrito['cantidad'] ?? 0)
            * array_sum(array_map('intval', $comboCarrito['componentes'] ?? []));
    }
    ob_start();
}
?>
<?php if (!$usaLayoutDashboard): ?>
<!DOCTYPE html>
<html lang="es">
<head>
    <meta charset="UTF-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
    <title>Detalle de Producto</title>
    <?php include __DIR__ . '/../header.php'; ?>
    <link rel="stylesheet" href="https://cdn.jsdelivr.net/npm/bootstrap-icons@1.10.0/font/bootstrap-icons.css">
    <link rel="stylesheet" href="assets/styles/cards.css">
    <link rel="stylesheet" href="assets/styles/buttons.css">
    <link rel="stylesheet" href="assets/styles/storefront.css">
</head>
<body class="fondo" style="background-image: url(assets/img/fondo.jpg); background-size: cover; background-position: center; background-repeat: no-repeat;">

<?php include __DIR__ . '/../NavBar.php'; ?>
<?php else: ?>
<link rel="stylesheet" href="https://cdn.jsdelivr.net/npm/bootstrap-icons@1.10.0/font/bootstrap-icons.css">
<link rel="stylesheet" href="assets/styles/cards.css">
<link rel="stylesheet" href="assets/styles/buttons.css">
<link rel="stylesheet" href="assets/styles/storefront.css">
<?php endif; ?>

<div id="storeContent" class="storefront-detail" data-store-page="detalle_producto">
    <div class="bc-wrap">
        <div class="bc-list">
            <span class="bc-item"><a href="?pagina=catalogo" data-store-link>Catálogo</a></span>
            <?php if (!empty($producto['nombre_categoria'])): ?>
                <span class="bc-sep">/</span>
                <span class="bc-item"><a href="?pagina=catalogo" data-store-link><?= htmlspecialchars($producto['nombre_categoria']) ?></a></span>
            <?php endif; ?>
            <span class="bc-sep">/</span>
            <span class="bc-current"><?= htmlspecialchars($producto['nombre_producto'] ?? 'Detalle') ?></span>
        </div>
    </div>
    <?php if (!$producto): ?>
        <div class="alert alert-danger mt-4">Producto no encontrado.</div>
    <?php else: ?>
        <div class="surface-card">
        <div class="product-hero" data-product-id="<?= (int)$producto['id_producto'] ?>">
            <div>
                <?php 
                $img = $producto['imagen'] ?? '';
                $imgSrc = (!empty($img)) ? htmlspecialchars($img) : 'assets/img/placeholder-product.png';
                ?>
                <img src="<?= $imgSrc ?>" alt="<?= htmlspecialchars($producto['nombre_producto']) ?>" class="product-image" onerror="this.src='assets/img/placeholder-product.png'">
            </div>
            <div>
                <h1 class="product-title"><?= htmlspecialchars($producto['nombre_producto']) ?></h1>
                <div class="product-brand">Marca: <?= htmlspecialchars($producto['nombre_marca']) ?> • Modelo: <?= htmlspecialchars($producto['nombre_modelo']) ?></div>
                <div class="mb-2 text-muted">Serial: <?= htmlspecialchars($producto['serial']) ?></div>
                <div class="mb-3">Categoría: <span class="badge bg-secondary"><?= htmlspecialchars($producto['nombre_categoria']) ?></span></div>
                <p><?= htmlspecialchars($producto['descripcion_producto'] ?? '') ?></p>

                <?php 
                $tasa = floatval($data['monitors']['bcv']['price'] ?? 0);
                $precio = floatval($producto['precio'] ?? 0);
                $precioBs = $tasa > 0 ? $precio * $tasa : 0;
                $stock = intval($producto['stock'] ?? 0);
                ?>
                <div class="price-block">
                    <div class="price-usd">$<?= number_format($precio, 2) ?></div>
                    <div class="price-bs"><?= number_format($precioBs, 2) ?> BS</div>
                </div>
                <div class="mb-3">
                    <?php if ($stock > 10): ?>
                        <span class="badge bg-success badge-stock">En stock (<?= $stock ?>)</span>
                    <?php elseif ($stock > 0): ?>
                        <span class="badge bg-warning text-dark badge-stock">Stock bajo (<?= $stock ?>)</span>
                    <?php else: ?>
                        <span class="badge bg-danger badge-stock">Agotado</span>
                    <?php endif; ?>
                </div>

                <?php
                    $idProductoDetalle = (int)$producto['id_producto'];
                    $estadoProductoDetalle = $resumenCarrito['productos'][$idProductoDetalle] ?? null;
                    $cantidadProductoDetalle = (int)($estadoProductoDetalle['cantidad'] ?? 0);
                    $consumoProductoOtrosDetalle = (int)($resumenCarrito['stock_consumed'][$idProductoDetalle] ?? 0) - $cantidadProductoDetalle;
                    $stockDisponibleDetalle = max(0, $stock - $consumoProductoOtrosDetalle);
                ?>
                <div class="detail-actions mb-3">
                    <?php if ($cantidadProductoDetalle > 0 && !empty($estadoProductoDetalle['valido'])): ?>
                        <div class="cart-stepper"
                            data-cart-detail-id="<?= (int)$estadoProductoDetalle['id_carrito_detalle'] ?>"
                            data-cart-kind="producto"
                            data-quantity="<?= $cantidadProductoDetalle ?>"
                            data-stock="<?= $stockDisponibleDetalle ?>">
                            <button type="button" class="cart-stepper-button" data-cart-decrease aria-label="Disminuir cantidad">−</button>
                            <span class="cart-stepper-value"><i class="bi bi-cart-fill" aria-hidden="true"></i><span><?= $cantidadProductoDetalle ?></span></span>
                            <button type="button" class="cart-stepper-button" data-cart-increase aria-label="Aumentar cantidad" <?= $cantidadProductoDetalle >= $stockDisponibleDetalle ? 'disabled' : '' ?>>+</button>
                        </div>
                    <?php elseif ($cantidadProductoDetalle > 0): ?>
                        <a class="btn btn-outline-secondary" href="?pagina=carrito">Revisar carrito</a>
                    <?php else: ?>
                        <button type="button" class="store-add-product btn btn-primary" <?= $stockDisponibleDetalle <= 0 ? 'disabled' : '' ?>
                            data-id-producto="<?= $idProductoDetalle ?>" data-stock="<?= $stockDisponibleDetalle ?>">
                            <i class="bi bi-cart-plus"></i> Agregar al carrito
                        </button>
                    <?php endif; ?>
                    <a class="btn btn-outline-primary" href="?pagina=catalogo" data-store-link>
                        <i class="bi bi-arrow-left"></i> Seguir comprando
                    </a>
                </div>

                <div class="small text-muted">Garantía: <?= htmlspecialchars($producto['clausula_garantia'] ?? 'N/A') ?></div>
            </div>
        </div>

        <div class="mt-4">
            <h2 class="tabla-titulo-2">Características</h2>
            <?php $caracs = $producto['caracteristicas'] ?? []; ?>
            <?php if (!empty($caracs)): ?>
                <ul class="features-list">
                    <?php foreach ($caracs as $k => $v): ?>
                        <li><span class="label"><?= htmlspecialchars(ucwords(str_replace('_', ' ', $k))) ?></span><span class="value"><?= htmlspecialchars($v) ?></span></li>
                    <?php endforeach; ?>
                </ul>
            <?php else: ?>
                <div class="text-muted">Este producto no tiene características registradas para su categoría.</div>
            <?php endif; ?>
        </div>

        <!-- Relacionados -->
        <?php if (!empty($relacionados)): ?>
        <div class="mt-5">
            <h2 class="tabla-titulo-2">Productos relacionados</h2>
            <div class="row g-3">
                <?php foreach ($relacionados as $rel): 
                    $relImg = $rel['imagen'] ?? '';
                    $relSrc = (!empty($relImg)) ? htmlspecialchars($relImg) : 'assets/img/placeholder-product.png';
                    $relBs  = isset($data['monitors']['bcv']['price']) && isset($rel['precio']) ? ($rel['precio'] * $data['monitors']['bcv']['price']) : 0;
                    $relStock = intval($rel['stock'] ?? 0);
                    ?>
                <div class="col-6 col-md-3">
                    <div class="card h-100 rel-card">
                        <a href="?pagina=detalle_producto&id=<?= (int)$rel['id_producto'] ?>" class="text-decoration-none" data-store-link>
                            <img src="<?= $relSrc ?>" class="card-img-top" alt="<?= htmlspecialchars($rel['nombre_producto']) ?>" onerror="this.src='assets/img/placeholder-product.png'">
                            <div class="card-body">
                                <div class="fw-semibold text-truncate" title="<?= htmlspecialchars($rel['nombre_producto']) ?>"><?= htmlspecialchars($rel['nombre_producto']) ?></div>
                                <div class="text-muted small"><?= htmlspecialchars($rel['nombre_marca'] ?? '') ?></div>
                                <div class="mt-1 fw-bold"><?= number_format($relBs, 2) ?> BS</div>
                            </div>
                        </a>
                        <div class="card-footer bg-transparent border-0 pt-0 pb-3 px-3">
                            <a href="?pagina=detalle_producto&id=<?= (int)$rel['id_producto'] ?>" class="btn btn-sm btn-outline-primary w-100" data-store-link><i class="bi bi-eye"></i> Ver</a>
                        </div>
                    </div>
                </div>
                <?php endforeach; ?>
            </div>
        </div>
        <?php endif; ?>
        </div>
    <?php endif; ?>
</div>

<script src="assets/public/js/jquery-3.7.1.min.js"></script>
<?php if ($usaLayoutDashboard): ?>
<script src="assets/public/bootstrap/js/bootstrap.bundle.min.js"></script>
<?php endif; ?>
<script>window.usuarioNoLogueado = <?= json_encode(!isset($_SESSION['id_usuario'])) ?>;</script>
<script src="assets/javascript/catalogo.js?v=<?php echo filemtime(__DIR__ . '/../../assets/javascript/catalogo.js'); ?>"></script>
<script src="assets/javascript/storefront.js?v=<?php echo filemtime(__DIR__ . '/../../assets/javascript/storefront.js'); ?>"></script>
<?php if (!$usaLayoutDashboard): ?>
<?php include __DIR__ . '/../footer.php'; ?>

<button 
    class="btn-ayuda"
    style="top: 100px; right: 100px;"
    title="Visualizar Ayuda"
    onclick="window.location.href='?pagina=ayuda'">
    <img src="assets/img/info-ayuda.svg" alt="Ayuda" width="20" height="20">
</button>
</body>
</html>
<?php else: ?>
<?php
$contenido_pagina = ob_get_clean();
require_once __DIR__ . '/dashboard_base.php';
?>
<?php endif; ?>