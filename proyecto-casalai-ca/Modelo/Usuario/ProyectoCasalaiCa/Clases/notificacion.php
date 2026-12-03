<?php
namespace Usuario\ProyectoCasalaiCa\Modelo\Clases;

use PDO;
use Usuario\ProyectoCasalaiCa\Config\BD;

class NotificacionModel extends BD {
    
    const TIPOS_NOTIFICACION = ['pago', 'factura', 'despacho', 'sistema', 'general', 'alerta'];
    const PRIORIDADES = ['baja', 'media', 'alta', 'urgente'];
    const ESTADOS_PAGO = ['procesado', 'pendiente', 'rechazado'];
    const ESTADOS_DESPACHO = ['enviado', 'preparado', 'cancelado'];
    const MAX_LONGITUD_TITULO = 200;
    const MAX_LONGITUD_MENSAJE = 1000;
    const MIN_ID_USUARIO = 1;
    const MAX_ID_USUARIO = 999999999;
    const MIN_ID_REFERENCIA = 1;
    const MAX_ID_REFERENCIA = 999999999;
    const MIN_ID_MODULO = 1;
    const MAX_ID_MODULO = 999;
    const MAX_LONGITUD_ACCION = 50;

    public function __construct($tipo = 'S') {
    }
    
    /**
     * @return PDO
     */
    
    public function getConexion() {
        return $this->pdo;
    }
    
    /**
     * @param callable
     * @return mixed
     */

    protected function ejecutarConConexionSegura($operation) {
        try {
            parent::__construct('S'); 
            $pdo = parent::getConexion(); 

            if (!$pdo instanceof \PDO) {
                throw new \RuntimeException("La conexión PDO no es válida o es nula.");
            }

            $pdo->beginTransaction();
            $resultado = $operation($pdo);
            $pdo->commit();
            
            return $resultado;
        } catch (\Exception $e) {
            $pdo = parent::getConexion();
            if ($pdo instanceof \PDO && $pdo->inTransaction()) {
                $pdo->rollBack();
            }
            throw new \RuntimeException("Error en operación de base de datos: " . $e->getMessage());
        } finally {
            $this->cerrar();
        }
    }
    
    public function crear($id_usuario, $tipo, $titulo, $mensaje, $prioridad, $id_modulo, $accion, $id_referencia = null) {
        return $this->ejecutarConConexionSegura(function($pdo) use ($id_usuario, $tipo, $titulo, $mensaje, $prioridad, $id_modulo, $accion, $id_referencia) {
            if ($id_modulo === null || $accion === null) {
                $sql = "
                    INSERT INTO tbl_notificaciones (id_usuario, tipo, titulo, mensaje, id_referencia, prioridad)
                    VALUES (:id_usuario, :tipo, :titulo, :mensaje, :id_referencia, :prioridad)
                ";
                $stmt = $pdo->prepare($sql);
                $stmt->bindParam(':id_usuario', $id_usuario, PDO::PARAM_INT);
                $stmt->bindParam(':tipo', $tipo);
                $stmt->bindParam(':titulo', $titulo);
                $stmt->bindParam(':mensaje', $mensaje);
                $stmt->bindParam(':id_referencia', $id_referencia);
                $stmt->bindParam(':prioridad', $prioridad);
                return $stmt->execute();
            }

            $sql = "
                INSERT INTO tbl_notificaciones (id_usuario, tipo, titulo, mensaje, id_referencia, prioridad)
                SELECT u.id_usuario, :tipo, :titulo, :mensaje, :id_referencia, :prioridad
                FROM tbl_usuarios u
                INNER JOIN tbl_rol r ON u.id_rol = r.id_rol
                INNER JOIN tbl_permisos p ON r.id_rol = p.id_rol
                WHERE p.id_modulo = :id_modulo 
                AND p.accion = :accion
                AND p.estatus = 'Permitido'
                AND NOT EXISTS (
                    SELECT 1 
                    FROM tbl_notificaciones n 
                    WHERE n.id_usuario = u.id_usuario
                        AND n.titulo = :titulo
                        AND n.mensaje = :mensaje
                        AND n.id_referencia = :id_referencia
                )
            ";

            $stmt = $pdo->prepare($sql);
            $stmt->bindParam(':tipo', $tipo);
            $stmt->bindParam(':titulo', $titulo);
            $stmt->bindParam(':mensaje', $mensaje);
            $stmt->bindParam(':id_referencia', $id_referencia);
            $stmt->bindParam(':prioridad', $prioridad);
            $stmt->bindParam(':id_modulo', $id_modulo);
            $stmt->bindParam(':accion', $accion);

            return $stmt->execute();
        });
    }

    // Keep cross-schema notification writes inside the business transaction.
    public function notificarPedidoCreadoEnConexion(PDO $pdo, $idFactura) {
        $idFactura = filter_var($idFactura, FILTER_VALIDATE_INT);
        if ($idFactura === false || $idFactura < 1) {
            throw new \InvalidArgumentException('El ID del pedido no es válido.');
        }

        $stmt = $pdo->prepare("
            SELECT
                f.id_factura,
                c.id_clientes,
                c.nombre,
                c.cedula,
                ROUND(
                    SUM(
                        CASE
                            WHEN df.precio_unitario IS NULL OR (df.id_combo IS NULL AND df.precio_unitario = 0)
                                THEN p.precio
                            ELSE df.precio_unitario
                        END * df.cantidad
                    )
                    * (1 - (GREATEST(0, LEAST(100, COALESCE(f.descuento, 0))) / 100))
                    * 1.16
                    * COALESCE((
                        SELECT CASE
                            WHEN TIMESTAMPDIFF(SECOND, dc.fecha, NOW()) < 86400 THEN dc.precio
                            ELSE 1
                        END
                        FROM dolar_cache dc
                        ORDER BY dc.fecha DESC
                        LIMIT 1
                    ), 1),
                    2
                ) AS monto
            FROM tbl_facturas f
            INNER JOIN tbl_clientes c ON c.id_clientes = f.cliente
            INNER JOIN tbl_factura_detalle df ON df.factura_id = f.id_factura
            INNER JOIN tbl_productos p ON p.id_producto = df.id_producto
            WHERE f.id_factura = :id_factura
            GROUP BY f.id_factura, c.id_clientes, c.nombre, c.cedula, f.descuento
        ");
        $stmt->execute([':id_factura' => $idFactura]);
        $pedido = $stmt->fetch(PDO::FETCH_ASSOC);
        if (!$pedido || trim((string)$pedido['nombre']) === '') {
            throw new \RuntimeException('No se pudo determinar el cliente propietario del pedido.');
        }
        if (!is_numeric($pedido['monto'])) {
            throw new \RuntimeException('No se pudo obtener el monto del pedido para la notificación.');
        }

        $idUsuarioCliente = $this->obtenerIdUsuarioClientePorCedula($pdo, $pedido['cedula']);
        $nombreCliente = mb_substr(trim((string)$pedido['nombre']), 0, 80, 'UTF-8');
        $montoFormato = number_format((float)$pedido['monto'], 2, '.', ',');
        $mensaje = "Pedido #{$idFactura} creado por {$nombreCliente} (usuario #{$idUsuarioCliente}); monto {$montoFormato} Bs.; estado Borrador.";
        $this->crearParaRol($pdo, 'Administrador', 'factura', 'Nuevo pedido creado', $mensaje, 'alta', $idFactura);
        return true;
    }

    public function notificarPagoAsociadoEnConexion(PDO $pdo, $idFactura, $idPago) {
        $idFactura = filter_var($idFactura, FILTER_VALIDATE_INT);
        $idPago = filter_var($idPago, FILTER_VALIDATE_INT);
        if ($idFactura === false || $idFactura < 1 || $idPago === false || $idPago < 1) {
            throw new \InvalidArgumentException('La referencia del pedido o del pago no es válida.');
        }

        $stmt = $pdo->prepare("
            SELECT dp.id_factura, dp.monto, dp.estatus, c.nombre, c.cedula
            FROM tbl_detalles_pago dp
            INNER JOIN tbl_facturas f ON f.id_factura = dp.id_factura
            INNER JOIN tbl_clientes c ON c.id_clientes = f.cliente
            WHERE dp.id_detalles = :id_pago
            LIMIT 1
        ");
        $stmt->execute([':id_pago' => $idPago]);
        $pago = $stmt->fetch(PDO::FETCH_ASSOC);
        if (!$pago || (int)$pago['id_factura'] !== $idFactura) {
            throw new \RuntimeException('El pago no existe o no pertenece al pedido indicado.');
        }
        if (trim((string)$pago['nombre']) === '' ||
            trim((string)$pago['estatus']) === '' ||
            !is_numeric($pago['monto'])) {
            throw new \RuntimeException('Faltan datos del pago para generar la notificación.');
        }

        $idUsuarioCliente = $this->obtenerIdUsuarioClientePorCedula($pdo, $pago['cedula']);
        $nombreCliente = mb_substr(trim((string)$pago['nombre']), 0, 80, 'UTF-8');
        $montoFormato = number_format((float)$pago['monto'], 2, '.', ',');
        $estadoPago = trim((string)$pago['estatus']);
        $mensaje = "Pago #{$idPago} asociado al pedido #{$idFactura} por {$nombreCliente} (usuario #{$idUsuarioCliente}); monto {$montoFormato} Bs.; estado {$estadoPago}.";
        $this->crearParaRol($pdo, 'Administrador', 'pago', 'Pago pendiente de validación', $mensaje, 'alta', $idPago);
        return true;
    }

    public function notificarResultadoPagoEnConexion(PDO $pdo, $idPago, $estadoAnterior) {
        $idPago = filter_var($idPago, FILTER_VALIDATE_INT);
        if ($idPago === false || $idPago < 1) {
            throw new \InvalidArgumentException('El ID del pago no es válido.');
        }

        $stmt = $pdo->prepare("
            SELECT dp.id_factura, dp.monto, dp.estatus, c.cedula
            FROM tbl_detalles_pago dp
            INNER JOIN tbl_facturas f ON f.id_factura = dp.id_factura
            INNER JOIN tbl_clientes c ON c.id_clientes = f.cliente
            WHERE dp.id_detalles = :id_pago
            LIMIT 1
        ");
        $stmt->execute([':id_pago' => $idPago]);
        $pago = $stmt->fetch(PDO::FETCH_ASSOC);
        if (!$pago || (int)$pago['id_factura'] < 1) {
            throw new \RuntimeException('No se encontró el pedido asociado al pago.');
        }

        $idFactura = (int)$pago['id_factura'];
        $estadoPago = trim((string)$pago['estatus']);
        if ($estadoPago === '' || !is_numeric($pago['monto'])) {
            throw new \RuntimeException('Faltan datos del resultado del pago para notificar al cliente.');
        }
        if ($estadoAnterior === $estadoPago) {
            return true;
        }

        $montoFormato = number_format((float)$pago['monto'], 2, '.', ',');
        $titulo = $estadoPago === 'Pago Procesado' ? 'Pago aprobado' : 'Resultado del pago actualizado';
        $fechaCambio = (new \DateTimeImmutable())->format('Y-m-d H:i:s.u');
        $estadoAnterior = $estadoAnterior === '' ? 'sin estado previo' : $estadoAnterior;
        $mensaje = "Pago #{$idPago} del pedido #{$idFactura}; monto {$montoFormato} Bs.; estado de {$estadoAnterior} a {$estadoPago} ({$fechaCambio}).";
        $idUsuarioCliente = $this->obtenerIdUsuarioClientePorCedula($pdo, $pago['cedula']);
        $this->crearParaDestinatario($pdo, $idUsuarioCliente, 'pago', $titulo, $mensaje, 'alta', $idPago);
        return true;
    }

    private function obtenerIdUsuarioClientePorCedula(PDO $pdo, $cedula) {
        $cedulaNormalizada = preg_replace('/\D+/', '', (string)$cedula);
        if ($cedulaNormalizada === '') {
            throw new \RuntimeException('La cédula del propietario del pedido no es válida.');
        }

        $stmt = $pdo->query("
            SELECT u.id_usuario, u.cedula
            FROM casalai_seguridad.tbl_usuarios u
            INNER JOIN casalai_seguridad.tbl_rol r ON r.id_rol = u.id_rol
            WHERE LOWER(TRIM(r.nombre_rol)) = 'cliente'
                AND u.estatus = 'habilitado'
        ");
        $coincidencias = [];
        foreach ($stmt->fetchAll(PDO::FETCH_ASSOC) as $usuario) {
            $cedulaUsuario = preg_replace('/\D+/', '', (string)$usuario['cedula']);
            if ($cedulaUsuario !== '' && hash_equals($cedulaNormalizada, $cedulaUsuario)) {
                $coincidencias[] = (int)$usuario['id_usuario'];
            }
        }

        if (count($coincidencias) !== 1) {
            throw new \RuntimeException(
                count($coincidencias) === 0
                    ? 'No se encontró una cuenta Cliente habilitada para el propietario del pedido.'
                    : 'La cédula del propietario está asociada a más de una cuenta Cliente.'
            );
        }

        return $coincidencias[0];
    }

    private function crearParaRol(PDO $pdo, $nombreRol, $tipo, $titulo, $mensaje, $prioridad, $idReferencia) {
        $stmt = $pdo->prepare("
            SELECT DISTINCT u.id_usuario
            FROM casalai_seguridad.tbl_usuarios u
            INNER JOIN casalai_seguridad.tbl_rol r ON r.id_rol = u.id_rol
            WHERE LOWER(TRIM(r.nombre_rol)) = LOWER(TRIM(:nombre_rol))
                AND u.estatus = 'habilitado'
        ");
        $stmt->execute([':nombre_rol' => $nombreRol]);
        $usuarios = $stmt->fetchAll(PDO::FETCH_COLUMN);
        if (!$usuarios) {
            throw new \RuntimeException("No hay usuarios habilitados con el rol {$nombreRol}.");
        }

        foreach ($usuarios as $idUsuario) {
            $this->crearParaDestinatario(
                $pdo,
                (int)$idUsuario,
                $tipo,
                $titulo,
                $mensaje,
                $prioridad,
                $idReferencia
            );
        }
    }

    private function crearParaDestinatario(PDO $pdo, $idUsuario, $tipo, $titulo, $mensaje, $prioridad, $idReferencia) {
        if (!in_array($tipo, self::TIPOS_NOTIFICACION, true) ||
            !in_array($prioridad, self::PRIORIDADES, true) ||
            mb_strlen($titulo, 'UTF-8') > 100 ||
            mb_strlen($mensaje, 'UTF-8') > 255) {
            throw new \RuntimeException('Los datos de la notificación no cumplen el esquema de la base de datos.');
        }

        $stmt = $pdo->prepare("
            INSERT INTO casalai_seguridad.tbl_notificaciones
                (id_usuario, tipo, titulo, mensaje, id_referencia, prioridad)
            SELECT
                :id_usuario_insert, :tipo_insert, :titulo_insert, :mensaje_insert,
                :id_referencia_insert, :prioridad_insert
            WHERE NOT EXISTS (
                SELECT 1
                FROM casalai_seguridad.tbl_notificaciones n
                WHERE n.id_usuario = :id_usuario_existing
                    AND n.tipo = :tipo_existing
                    AND n.titulo = :titulo_existing
                    AND n.mensaje = :mensaje_existing
                    AND n.id_referencia <=> :id_referencia_existing
            )
        ");
        $stmt->execute([
            ':id_usuario_insert' => $idUsuario,
            ':tipo_insert' => $tipo,
            ':titulo_insert' => $titulo,
            ':mensaje_insert' => $mensaje,
            ':id_referencia_insert' => $idReferencia,
            ':prioridad_insert' => $prioridad,
            ':id_usuario_existing' => $idUsuario,
            ':tipo_existing' => $tipo,
            ':titulo_existing' => $titulo,
            ':mensaje_existing' => $mensaje,
            ':id_referencia_existing' => $idReferencia
        ]);
    }

    public function notificarPago($id_usuario, $id_pago, $estado) {
        $titulo = "Estado de pago actualizado";
        $mensaje = "Su pago ha sido " . ($estado == 'procesado' ? "aprobado" : ($estado == 'pendiente' ? "recibido" : "rechazado"));
        return $this->crear($id_usuario, 'pago', $titulo, $mensaje, 'alta', null, null, $id_pago);
    }
    
    public function notificarDespacho($id_usuario, $id_despacho, $estado) {
        $titulo = "Estado de despacho";
        $mensaje = "Su pedido ha sido " . ($estado == 'enviado' ? "despachado" : "preparado para envío");
        return $this->crear($id_usuario, 'despacho', $titulo, $mensaje, 'media', null, null, $id_despacho);
    }

    public function obtenerNotificacionesUsuario($id_usuario) {
        return $this->ejecutarConConexionSegura(function($pdo) use ($id_usuario) {
            $sql = "SELECT * FROM tbl_notificaciones WHERE id_usuario = :id_usuario ORDER BY id_notificacion DESC";
            $st = $pdo->prepare($sql);
            $st->bindValue(':id_usuario', $id_usuario, PDO::PARAM_INT);
            $st->execute();
            return $st->fetchAll(PDO::FETCH_ASSOC);
        });
    }

    public function marcarComoLeida($id_notificacion, $id_usuario) {
        return $this->ejecutarConConexionSegura(function($pdo) use ($id_notificacion, $id_usuario) {
            $sql = "UPDATE tbl_notificaciones SET leido = 1 WHERE id_notificacion = :id AND id_usuario = :u";
            $st = $pdo->prepare($sql);
            return $st->execute([':id' => $id_notificacion, ':u' => $id_usuario]);
        });
    }

    public function marcarTodasComoLeidas($id_usuario) {
        return $this->ejecutarConConexionSegura(function($pdo) use ($id_usuario) {
            $sql = "UPDATE tbl_notificaciones SET leido = 1 WHERE id_usuario = :u AND leido = 0";
            $st = $pdo->prepare($sql);
            return $st->execute([':u' => $id_usuario]);
        });
    }
    
    public function validarNotificacion($datos) {
        $errores = [];
        
        if (!is_array($datos)) {
            $errores['datos'] = 'Los datos deben ser un array';
            return $errores;
        }
        
        if (!isset($datos['id_usuario'])) {
            $errores['id_usuario'] = 'El ID del usuario es obligatorio';
        } else {
            $id_usuario = (int)$datos['id_usuario'];
            if ($id_usuario < self::MIN_ID_USUARIO || $id_usuario > self::MAX_ID_USUARIO) {
                $errores['id_usuario'] = 'El ID del usuario debe ser un número entre ' . self::MIN_ID_USUARIO . ' y ' . self::MAX_ID_USUARIO;
            }
        }
        
        if (!isset($datos['tipo'])) {
            $errores['tipo'] = 'El tipo de notificación es obligatorio';
        } else {
            $tipo = trim($datos['tipo']);
            if (!in_array($tipo, self::TIPOS_NOTIFICACION)) {
                $errores['tipo'] = 'El tipo de notificación no es válido. Tipos permitidos: ' . implode(', ', self::TIPOS_NOTIFICACION);
            }
        }
        
        if (!isset($datos['titulo'])) {
            $errores['titulo'] = 'El título es obligatorio';
        } else {
            $titulo = trim($datos['titulo']);
            if (empty($titulo)) {
                $errores['titulo'] = 'El título no puede estar vacío';
            } elseif (mb_strlen($titulo) > self::MAX_LONGITUD_TITULO) {
                $errores['titulo'] = 'El título no debe exceder los ' . self::MAX_LONGITUD_TITULO . ' caracteres';
            }
        }
        
        if (!isset($datos['mensaje'])) {
            $errores['mensaje'] = 'El mensaje es obligatorio';
        } else {
            $mensaje = trim($datos['mensaje']);
            if (empty($mensaje)) {
                $errores['mensaje'] = 'El mensaje no puede estar vacío';
            } elseif (mb_strlen($mensaje) > self::MAX_LONGITUD_MENSAJE) {
                $errores['mensaje'] = 'El mensaje no debe exceder los ' . self::MAX_LONGITUD_MENSAJE . ' caracteres';
            }
        }
        
        if (!isset($datos['prioridad'])) {
            $errores['prioridad'] = 'La prioridad es obligatoria';
        } else {
            $prioridad = trim($datos['prioridad']);
            if (!in_array($prioridad, self::PRIORIDADES)) {
                $errores['prioridad'] = 'La prioridad no es válida. Prioridades permitidas: ' . implode(', ', self::PRIORIDADES);
            }
        }
        
        if (isset($datos['id_referencia']) && $datos['id_referencia'] !== null) {
            $id_referencia = (int)$datos['id_referencia'];
            if ($id_referencia < self::MIN_ID_REFERENCIA || $id_referencia > self::MAX_ID_REFERENCIA) {
                $errores['id_referencia'] = 'El ID de referencia debe ser un número entre ' . self::MIN_ID_REFERENCIA . ' y ' . self::MAX_ID_REFERENCIA;
            }
        }
        
        if (isset($datos['id_modulo']) && $datos['id_modulo'] !== null) {
            $id_modulo = (int)$datos['id_modulo'];
            if ($id_modulo < self::MIN_ID_MODULO || $id_modulo > self::MAX_ID_MODULO) {
                $errores['id_modulo'] = 'El ID del módulo debe ser un número entre ' . self::MIN_ID_MODULO . ' y ' . self::MAX_ID_MODULO;
            }
        }
        
        if (isset($datos['accion']) && $datos['accion'] !== null) {
            $accion = trim($datos['accion']);
            if (mb_strlen($accion) > self::MAX_LONGITUD_ACCION) {
                $errores['accion'] = 'La acción no debe exceder los ' . self::MAX_LONGITUD_ACCION . ' caracteres';
            }
        }
        
        return $errores;
    }
    
    public function validarNotificacionPago($datos) {
        $errores = [];
        
        $errores_basicos = $this->validarNotificacion($datos);
        if (!empty($errores_basicos)) {
            return $errores_basicos;
        }
        
        if ($datos['tipo'] !== 'pago') {
            $errores['tipo'] = 'Para notificación de pago, el tipo debe ser "pago"';
        }
        
        if ($datos['prioridad'] !== 'alta') {
            $errores['prioridad'] = 'Para notificación de pago, la prioridad debe ser "alta"';
        }
        
        if (!isset($datos['id_pago'])) {
            $errores['id_pago'] = 'El ID del pago es obligatorio para notificaciones de pago';
        } else {
            $id_pago = (int)$datos['id_pago'];
            if ($id_pago < self::MIN_ID_REFERENCIA || $id_pago > self::MAX_ID_REFERENCIA) {
                $errores['id_pago'] = 'El ID del pago debe ser un número entre ' . self::MIN_ID_REFERENCIA . ' y ' . self::MAX_ID_REFERENCIA;
            }
        }
        
        if (!isset($datos['estado'])) {
            $errores['estado'] = 'El estado del pago es obligatorio';
        } else {
            $estado = trim($datos['estado']);
            if (!in_array($estado, self::ESTADOS_PAGO)) {
                $errores['estado'] = 'El estado del pago no es válido. Estados permitidos: ' . implode(', ', self::ESTADOS_PAGO);
            }
        }
        
        return $errores;
    }
    
    public function validarNotificacionDespacho($datos) {
        $errores = [];
        
        $errores_basicos = $this->validarNotificacion($datos);
        if (!empty($errores_basicos)) {
            return $errores_basicos;
        }
        
        if ($datos['tipo'] !== 'despacho') {
            $errores['tipo'] = 'Para notificación de despacho, el tipo debe ser "despacho"';
        }
        
        if ($datos['prioridad'] !== 'media') {
            $errores['prioridad'] = 'Para notificación de despacho, la prioridad debe ser "media"';
        }
        
        if (!isset($datos['id_despacho'])) {
            $errores['id_despacho'] = 'El ID del despacho es obligatorio para notificaciones de despacho';
        } else {
            $id_despacho = (int)$datos['id_despacho'];
            if ($id_despacho < self::MIN_ID_REFERENCIA || $id_despacho > self::MAX_ID_REFERENCIA) {
                $errores['id_despacho'] = 'El ID del despacho debe ser un número entre ' . self::MIN_ID_REFERENCIA . ' y ' . self::MAX_ID_REFERENCIA;
            }
        }
        
        if (!isset($datos['estado'])) {
            $errores['estado'] = 'El estado del despacho es obligatorio';
        } else {
            $estado = trim($datos['estado']);
            if (!in_array($estado, self::ESTADOS_DESPACHO)) {
                $errores['estado'] = 'El estado del despacho no es válido. Estados permitidos: ' . implode(', ', self::ESTADOS_DESPACHO);
            }
        }
        
        return $errores;
    }
    
    public function validarConsultarNotificaciones($datos) {
        $errores = [];
        
        if (!is_array($datos)) {
            $errores['datos'] = 'Los datos deben ser un array';
            return $errores;
        }
        
        if (!isset($datos['id_usuario'])) {
            $errores['id_usuario'] = 'El ID del usuario es obligatorio para consultar notificaciones';
        } else {
            $id_usuario = (int)$datos['id_usuario'];
            if ($id_usuario < self::MIN_ID_USUARIO || $id_usuario > self::MAX_ID_USUARIO) {
                $errores['id_usuario'] = 'El ID del usuario debe ser un número entre ' . self::MIN_ID_USUARIO . ' y ' . self::MAX_ID_USUARIO;
            }
        }
        
        if (isset($datos['limite'])) {
            $limite = (int)$datos['limite'];
            if ($limite < 1 || $limite > 100) {
                $errores['limite'] = 'El límite debe ser un número entre 1 y 100';
            }
        }
        
        if (isset($datos['leido'])) {
            $leido = $datos['leido'];
            if (!is_bool($leido) && $leido !== '0' && $leido !== '1') {
                $errores['leido'] = 'El estado leído debe ser verdadero, falso, 0 o 1';
            }
        }
        
        return $errores;
    }
    
    public function validarMarcarLeida($datos) {
        $errores = [];
        
        if (!is_array($datos)) {
            $errores['datos'] = 'Los datos deben ser un array';
            return $errores;
        }
        
        if (!isset($datos['id_notificacion'])) {
            $errores['id_notificacion'] = 'El ID de la notificación es obligatorio';
        } else {
            $id_notificacion = (int)$datos['id_notificacion'];
            if ($id_notificacion < self::MIN_ID_REFERENCIA || $id_notificacion > self::MAX_ID_REFERENCIA) {
                $errores['id_notificacion'] = 'El ID de la notificación debe ser un número entre ' . self::MIN_ID_REFERENCIA . ' y ' . self::MAX_ID_REFERENCIA;
            }
        }
        
        if (!isset($datos['id_usuario'])) {
            $errores['id_usuario'] = 'El ID del usuario es obligatorio';
        } else {
            $id_usuario = (int)$datos['id_usuario'];
            if ($id_usuario < self::MIN_ID_USUARIO || $id_usuario > self::MAX_ID_USUARIO) {
                $errores['id_usuario'] = 'El ID del usuario debe ser un número entre ' . self::MIN_ID_USUARIO . ' y ' . self::MAX_ID_USUARIO;
            }
        }
        
        return $errores;
    }
    
    public function validarMarcarTodasLeidas($datos) {
        $errores = [];
        
        if (!is_array($datos)) {
            $errores['datos'] = 'Los datos deben ser un array';
            return $errores;
        }
        
        if (!isset($datos['id_usuario'])) {
            $errores['id_usuario'] = 'El ID del usuario es obligatorio';
        } else {
            $id_usuario = (int)$datos['id_usuario'];
            if ($id_usuario < self::MIN_ID_USUARIO || $id_usuario > self::MAX_ID_USUARIO) {
                $errores['id_usuario'] = 'El ID del usuario debe ser un número entre ' . self::MIN_ID_USUARIO . ' y ' . self::MAX_ID_USUARIO;
            }
        }
        
        return $errores;
    }
}
