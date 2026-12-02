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
        error_log("Error al generar JWT en dashboard: " . $e->getMessage());
    }
}

$pagina_actual = 'dashboard';
$titulo_pagina = 'Panel Principal';
$escaparDashboard = static function ($valor): string {
    return htmlspecialchars((string)$valor, ENT_QUOTES, 'UTF-8');
};

ob_start();
?>
<link rel="stylesheet" href="assets/styles/cards.css?v=<?php echo filemtime(__DIR__ . '/../../assets/styles/cards.css'); ?>">
<link rel="stylesheet" href="assets/styles/buttons.css?v=<?php echo filemtime(__DIR__ . '/../../assets/styles/buttons.css'); ?>">

<?php foreach ($erroresDashboard as $error): ?>
    <p role="alert"><?php echo $escaparDashboard($error); ?></p>
<?php endforeach; ?>

<?php if ($puedeConsultarPedidos || $finanzasDashboard !== null): ?>
    <div class="summary-cards">
        <?php if ($puedeConsultarPedidos): ?>
            <div class="summary-card sales">
                <div class="card-icon"><i class="fas fa-receipt"></i></div>
                <div class="card-content">
                    <h3><?php echo $esCliente ? 'Mis pedidos' : 'Pedidos registrados'; ?></h3>
                    <p class="card-value"><?php echo number_format($resumenPedidos['total']); ?></p>
                </div>
            </div>
            <div class="summary-card purple">
                <div class="card-icon"><i class="fas fa-hourglass-half"></i></div>
                <div class="card-content">
                    <h3>Pagos en proceso</h3>
                    <p class="card-value"><?php echo number_format($resumenPedidos['en_proceso']); ?></p>
                </div>
            </div>
            <div class="summary-card expenses">
                <div class="card-icon"><i class="fas fa-clock"></i></div>
                <div class="card-content">
                    <h3>Pendientes de pago</h3>
                    <p class="card-value"><?php echo number_format($resumenPedidos['pendientes']); ?></p>
                </div>
            </div>
            <div class="summary-card check">
                <div class="card-icon"><i class="fas fa-circle-check"></i></div>
                <div class="card-content">
                    <h3>Pagos procesados</h3>
                    <p class="card-value"><?php echo number_format($resumenPedidos['procesados']); ?></p>
                </div>
            </div>
        <?php endif; ?>

        <?php if ($finanzasDashboard !== null): ?>
            <div class="summary-card income">
                <div class="card-icon"><i class="fas fa-arrow-trend-up"></i></div>
                <div class="card-content">
                    <h3>Ingresos registrados</h3>
                    <p class="card-value"><?php echo number_format($finanzasDashboard['ingresos'], 2, ',', '.'); ?> Bs.</p>
                    <span><?php echo number_format($finanzasDashboard['cantidad_ingresos']); ?> movimientos activos</span>
                </div>
            </div>
            <div class="summary-card negative">
                <div class="card-icon"><i class="fas fa-arrow-trend-down"></i></div>
                <div class="card-content">
                    <h3>Egresos registrados</h3>
                    <p class="card-value"><?php echo number_format($finanzasDashboard['egresos'], 2, ',', '.'); ?> Bs.</p>
                    <span><?php echo number_format($finanzasDashboard['cantidad_egresos']); ?> movimientos activos</span>
                </div>
            </div>
        <?php endif; ?>
    </div>
<?php endif; ?>

<div class="dashboard-grid">
    <section class="recent-orders">
        <div class="dashboard-section-header">
            <h2><?php echo $esCliente ? 'Mis pedidos recientes' : 'Pedidos recientes'; ?></h2>
            <?php if ($puedeConsultarPedidos): ?>
                <a class="btn btn-primary btn-sm" href="?pagina=gestionarfactura">
                    <i class="fas fa-list"></i> Ver pedidos
                </a>
            <?php endif; ?>
        </div>

        <?php if (!$puedeConsultarPedidos): ?>
            <p>No tienes permiso para consultar pedidos desde este panel.</p>
        <?php else: ?>
            <div class="table-container">
                <table class="orders-table">
                    <thead>
                        <tr>
                            <th>Pedido</th>
                            <th>Fecha</th>
                            <th>Productos</th>
                            <th>Total</th>
                            <th>Estado</th>
                        </tr>
                    </thead>
                    <tbody>
                        <?php if ($pedidosRecientes === []): ?>
                            <tr>
                                <td colspan="5">No hay pedidos registrados.</td>
                            </tr>
                        <?php else: ?>
                            <?php foreach ($pedidosRecientes as $pedido): ?>
                                <?php
                                $idFactura = (int)($pedido['id_factura'] ?? 0);
                                $productosPedido = [];
                                foreach (($pedido['productos'] ?? []) as $productoPedido) {
                                    $nombreProducto = trim((string)($productoPedido['nombre_combo'] ?? ''));
                                    if ($nombreProducto === '') {
                                        $nombreProducto = trim((string)($productoPedido['producto'] ?? ''));
                                    }
                                    if ($nombreProducto !== '') {
                                        $productosPedido[] = $nombreProducto;
                                    }
                                }
                                $textoProductos = $productosPedido === []
                                    ? 'Sin productos'
                                    : implode(', ', array_slice($productosPedido, 0, 2));
                                if (count($productosPedido) > 2) {
                                    $productosAdicionales = count($productosPedido) - 2;
                                    $textoProductos .= ' (+' . $productosAdicionales . ')';
                                }

                                $fechaPedido = strtotime((string)($pedido['fecha'] ?? ''));
                                $fechaTexto = $fechaPedido === false ? 'Sin fecha' : date('d/m/Y H:i', $fechaPedido);
                                $estadoFactura = trim((string)($pedido['estatus_resumen'] ?? $pedido['estatus'] ?? 'Sin estado'));
                                $estadoNormalizado = strtolower($estadoFactura);
                                $pagoNormalizado = strtolower(trim((string)($pedido['estatus_pago'] ?? '')));
                                $estaAnulado = strpos($estadoNormalizado, 'anul') !== false || strpos($estadoNormalizado, 'cancel') !== false;
                                $estaProcesado = in_array($estadoNormalizado, ['pagada', 'pagada presencialmente'], true)
                                    || $pagoNormalizado === 'pago procesado';
                                if ($pagoNormalizado === 'pago procesado' && !$estaAnulado) {
                                    $estadoFactura = 'Pago Procesado';
                                }
                                $claseEstado = $estaAnulado ? 'pending' : ($estaProcesado ? 'completed' : ($pagoNormalizado === 'en proceso' ? 'processing' : 'pending'));
                                $montoPedido = $montosPedidosRecientes[$idFactura] ?? null;
                                ?>
                                <tr>
                                    <td>#<?php echo $idFactura; ?></td>
                                    <td><?php echo $escaparDashboard($fechaTexto); ?></td>
                                    <td><?php echo $escaparDashboard($textoProductos); ?></td>
                                    <td>
                                        <?php echo $montoPedido === null
                                            ? 'No disponible'
                                            : number_format((float)$montoPedido, 2, ',', '.') . ' Bs.'; ?>
                                    </td>
                                    <td><span class="status <?php echo $claseEstado; ?>"><?php echo $escaparDashboard($estadoFactura); ?></span></td>
                                </tr>
                            <?php endforeach; ?>
                        <?php endif; ?>
                    </tbody>
                </table>
            </div>
        <?php endif; ?>
    </section>

    <aside class="right-sidebar">
        <section class="recent-updates">
            <h2>Actividad reciente</h2>
            <div class="updates-list">
                <?php if (!$puedeConsultarPedidos): ?>
                    <p>La actividad de pedidos no está disponible para tu rol.</p>
                <?php elseif ($pedidosRecientes === []): ?>
                    <p>No hay actividad reciente de pedidos.</p>
                <?php else: ?>
                    <?php foreach ($pedidosRecientes as $pedido): ?>
                        <?php
                        $estadoActividad = trim((string)($pedido['estatus_resumen'] ?? $pedido['estatus'] ?? 'Sin estado'));
                        $estadoFacturaActividad = strtolower(trim((string)($pedido['estatus'] ?? '')));
                        $estaAnuladoActividad = strpos($estadoFacturaActividad, 'anul') !== false
                            || strpos($estadoFacturaActividad, 'cancel') !== false;
                        if (!$estaAnuladoActividad && strtolower(trim((string)($pedido['estatus_pago'] ?? ''))) === 'pago procesado') {
                            $estadoActividad = 'Pago Procesado';
                        }
                        $fechaActividad = strtotime((string)($pedido['fecha'] ?? ''));
                        $fechaActividadTexto = $fechaActividad === false ? 'Fecha no disponible' : date('d/m/Y H:i', $fechaActividad);
                        ?>
                        <div class="update-item">
                            <div class="update-icon"><i class="fas fa-receipt"></i></div>
                            <div class="update-content">
                                <p>Pedido #<?php echo (int)($pedido['id_factura'] ?? 0); ?> — <?php echo $escaparDashboard($estadoActividad); ?></p>
                                <span class="update-time"><?php echo $escaparDashboard($fechaActividadTexto); ?></span>
                            </div>
                        </div>
                    <?php endforeach; ?>
                <?php endif; ?>
            </div>
        </section>

        <section class="sales-analytics">
            <h2>Accesos rápidos</h2>
            <?php if ($accesosRapidos === []): ?>
                <p>No hay accesos disponibles para tu rol.</p>
            <?php else: ?>
                <?php foreach ($accesosRapidos as $acceso): ?>
                    <p>
                        <a class="btn btn-outline-primary btn-block" href="<?php echo $escaparDashboard($acceso['url']); ?>">
                            <i class="fas <?php echo $escaparDashboard($acceso['icono']); ?>"></i>
                            <?php echo $escaparDashboard($acceso['label']); ?>
                        </a>
                    </p>
                <?php endforeach; ?>
            <?php endif; ?>
        </section>
    </aside>
</div>

<?php
$contenido_pagina = ob_get_clean();
require_once __DIR__ . '/dashboard_base.php';
?>
