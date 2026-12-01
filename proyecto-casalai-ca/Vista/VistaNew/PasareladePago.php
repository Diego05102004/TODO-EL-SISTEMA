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
        error_log("Error al generar JWT en PasareladePago: " . $e->getMessage());
    }
}

// Variables para los componentes reutilizables
$pagina_actual = 'Incluir Pagos';
$titulo_pagina = 'Gestionar Pagos';
$cuentasActivas = array_values(array_filter(
    is_array($listadocuentas ?? null) ? $listadocuentas : [],
    static fn($cuenta) => strtolower(trim((string)($cuenta['estado'] ?? ''))) === 'habilitado'
));
$cuentasJson = json_encode(
    $cuentasActivas,
    JSON_HEX_TAG | JSON_HEX_APOS | JSON_HEX_AMP | JSON_HEX_QUOT | JSON_UNESCAPED_UNICODE | JSON_THROW_ON_ERROR
);

// Iniciar el buffer de contenido
ob_start();
?>

<script defer src="assets/javascript/pago.js?v=<?php echo filemtime(__DIR__ . '/../../assets/javascript/pago.js'); ?>"></script>

<!-- Pasarela de Pagos -->
<div class="pasarela-section">
    <div class="section-header">
        <h2>Incluir Pagos</h2>
        <div class="section-actions">
            <button type="button" class="btn-volver-pedidos" style="border: none;">
                <span class="btn-confirmar btn-cancel"><i class="fas fa-arrow-left"></i>Volver a Pedidos</span>
            </button>
        </div>
    </div>

    <!-- Formulario de Pagos -->
    <div class="pagos-container">
        <div class="pagos-layout">
            <!-- Datos Bancarios -->
            <div class="datos-bancarios-section scrollable-section">
                <h3 class="section-title"><i class="fas fa-university"></i> Datos Bancarios</h3>
                <div class="cuentas-list" id="cuentas-list" aria-live="polite">
                    <p class="no-cuentas">Seleccione un método y una cuenta para consultar sus datos de pago.</p>
                </div>
            </div>

            <!-- Formulario de Pagos -->
            <div class="form-pagos-section scrollable-section">
                <form id="formularioPago" method="POST" enctype="multipart/form-data" novalidate
                    data-monto-total="<?php echo htmlspecialchars((string)(float)($monto ?? 0), ENT_QUOTES, 'UTF-8'); ?>"
                    data-tasa-dolar="<?php echo htmlspecialchars((string)(float)($data['monitors']['bcv']['price'] ?? 0), ENT_QUOTES, 'UTF-8'); ?>"
                    data-cuentas="<?php echo htmlspecialchars($cuentasJson, ENT_QUOTES, 'UTF-8'); ?>">
                    <input type="hidden" name="accion" value="ingresar">
                    <input type="hidden" name="id_factura" value="<?php echo $idFactura ?? ''; ?>">

                    <h3 class="section-title"><i class="fas fa-file-invoice-dollar"></i> Información del Pago</h3>

                    <!-- Monto Total -->
                    <div class="monto-section">
                        <label for="monto_total">Monto Total a Pagar</label>
                        <input type="text" class="monto-input" id="monto_total" name="monto_total" value="<?php echo number_format((float)($monto ?? 0), 2, ',', '.'); ?> Bs" readonly>
                    </div>

                    <!-- Contenedor de Pagos -->
                    <div id="pagos-container">
                        <!-- Los bloques de pago se agregarán aquí dinámicamente -->
                    </div>

                    <!-- Resumen de Pagos -->
                    <div id="resumen-pagos" style="display: none;">
                        <h4 class="resumen-title">Resumen de Pagos</h4>
                        <div class="resumen-grid">
                            <div class="resumen-card">
                                <div class="resumen-label">Total Ingresado</div>
                                <div id="total-registrado" class="resumen-value success">0.00 Bs</div>
                            </div>
                            <div class="resumen-card">
                                <div class="resumen-label">Restante por Pagar</div>
                                <div id="restante-pagar" class="resumen-value danger">
                                    <?php echo number_format((float)($monto ?? 0), 2, ',', '.'); ?> Bs
                                </div>
                            </div>
                        </div>
                        <p id="mensaje-validacion" class="error-message"></p>
                    </div>

                    <!-- Botones -->
                    <div class="buttons-section">
                        <button type="button" class="btn-pago btn-secondary" id="agregar-pago">
                            <i class="fas fa-plus"></i> Agregar Método de Pago
                        </button>
                        <button type="submit" class="btn-pago btn-primary" id="btn-registrar" disabled>
                            <i class="fas fa-check"></i> Incluir Pagos
                        </button>
                    </div>
                </form>
            </div>
        </div>
    </div>
</div>

<style>
    /* Estilos de Pasarela de Pagos */
    .pasarela-section {
        margin-top: 30px;
    }

    .pagos-container {
        background: white;
        border-radius: 16px;
        padding: 30px;
        box-shadow: 0 4px 15px rgba(0, 0, 0, 0.08);
        border: 1px solid rgba(33, 150, 243, 0.1);
    }

    .pagos-layout {
        display: grid;
        grid-template-columns: 1.5fr 2fr;
        gap: 30px;
        align-items: start;
    }

    .scrollable-section {
        box-sizing: border-box;
        height: 70vh;
        min-height: 0;
        max-height: 70vh;
        overflow-x: hidden;
        overflow-y: auto;
        padding-right: 10px;
        scrollbar-gutter: stable;
    }

    .pagos-layout .span-value {
        display: block;
        margin-top: 4px;
        color: #dc3545;
        font-size: 0.9rem;
    }

    .pagos-layout .is-invalid {
        border-color: #dc3545;
    }

    .section-title {
        font-size: 1.2rem;
        font-weight: 700;
        color: #2d3748;
        margin-bottom: 20px;
        display: flex;
        align-items: center;
        gap: 10px;
    }

    .section-title i {
        color: #2196F3;
    }

    /* Cuentas Bancarias */
    .cuentas-list {
        display: grid;
        grid-template-columns: repeat(auto-fit, minmax(280px, 1fr));
        gap: 15px;
    }

    .cuenta-card {
        background: linear-gradient(135deg, #f8f9fa 0%, #e9ecef 100%);
        border: 1px solid #dee2e6;
        border-radius: 12px;
        padding: 15px;
        transition: all 0.3s ease;
    }

    .cuenta-card:hover {
        transform: translateY(-2px);
        box-shadow: 0 4px 12px rgba(0, 0, 0, 0.1);
    }

    .cuenta-header {
        display: flex;
        justify-content: space-between;
        align-items: center;
        margin-bottom: 10px;
    }

    .cuenta-banco {
        font-weight: 700;
        color: #2d3748;
    }

    .cuenta-tipo {
        font-size: 0.8rem;
        background: #2196F3;
        color: white;
        padding: 4px 8px;
        border-radius: 20px;
    }

    .cuenta-info {
        display: flex;
        flex-direction: column;
        gap: 8px;
    }

    .cuenta-numero,
    .cuenta-rif {
        font-size: 0.9rem;
        color: #495057;
        display: flex;
        align-items: center;
        gap: 8px;
    }

    .no-cuentas {
        text-align: center;
        color: #718096;
        padding: 20px;
        font-style: italic;
    }

    .monto-section label {
        display: block;
        font-weight: 600;
        color: #2d3748;
        margin-bottom: 8px;
    }

    .monto-input {
        width: 100%;
        padding: 15px;
        border: 2px solid #e9ecef;
        border-radius: 10px;
        font-size: 1.2rem;
        font-weight: 700;
        background: linear-gradient(135deg, #e8f5e8 0%, #d4edda 100%);
        color: #155724;
        text-align: center;
    }

    .bloque-pago {
        flex: 1;
        min-width: 300px;
        background: white;
        border: 2px solid #2196F3;
        border-radius: 12px;
        padding: 20px;
        margin-top: 20px;
        position: relative;
    }

    .campos-pago {
        display: none;
        margin-top: 15px;
        padding-top: 15px;
        border-top: 2px dashed #dee2e6;
    }

    .campos-pago.show {
        display: block;
    }

    .envolver-form {
        margin-bottom: 15px;
    }

    .envolver-form label {
        display: block;
        margin: 0 0 7px;
        color: #2196F3;
        font-weight: 600;
    }

    .control-form {
        width: 100%;
        padding: 10px;
        border: 1px solid #ced4da;
        border-radius: 6px;
        font-size: 0.9rem;
    }

    /* Resumen */
    .resumen-title {
        font-size: 1rem;
        color: #495057;
        margin: 15px 0 10px 0;
    }

    .resumen-grid {
        display: grid;
        grid-template-columns: 1fr 1fr;
        gap: 15px;
    }

    .resumen-card {
        background: white;
        padding: 15px;
        border-radius: 10px;
        border: 1px solid #dee2e6;
    }

    .resumen-label {
        font-size: 0.85rem;
        color: #6c757d;
    }

    .resumen-value {
        font-size: 1.2rem;
        font-weight: 700;
    }

    .resumen-value.success {
        color: #28a745;
    }

    .resumen-value.danger {
        color: #dc3545;
    }

    .error-message {
        text-align: center;
        color: #dc3545;
        font-size: 0.9rem;
        margin: 10px 0 0 0;
    }

    /* Botones */
    .buttons-section {
        display: flex;
        justify-content: center;
        gap: 15px;
        margin-top: 20px;
    }

    .btn-pago {
        padding: 12px 25px;
        border: none;
        border-radius: 10px;
        cursor: pointer;
        font-size: 0.95rem;
        font-weight: 600;
        display: flex;
        align-items: center;
        gap: 8px;
        transition: all 0.3s ease;
    }

    .btn-pago:disabled {
        opacity: 0.5;
        cursor: not-allowed;
    }

    .btn-primary {
        background: linear-gradient(135deg, #2196F3 0%, #1976D2 100%);
        color: white;
    }

    .btn-primary:hover:not(:disabled) {
        transform: translateY(-2px);
        box-shadow: 0 8px 20px rgba(33, 150, 243, 0.3);
    }

    .btn-secondary {
        background: linear-gradient(135deg, #4facfe 0%, #00f2fe 100%);
        color: white;
    }

    .btn-secondary:hover {
        transform: translateY(-2px);
        box-shadow: 0 8px 20px rgba(79, 172, 254, 0.3);
    }

    /* Responsive */
    @media (max-width: 768px) {
        .pagos-container {
            padding: 20px;
        }

        .bloque-pago {
            min-width: 100%;
        }

        .buttons-section {
            flex-direction: column;
        }

        .btn-pago {
            width: 100%;
            justify-content: center;
        }
    }

    @media (max-width: 992px) {
        .pagos-layout {
            grid-template-columns: 1fr;
        }
    }
</style>


<?php
$contenido_pagina = ob_get_clean();

// Incluir la estructura base del dashboard
require_once __DIR__ . '/dashboard_base.php';
?>