-- phpMyAdmin SQL Dump
-- version 5.2.1
-- https://www.phpmyadmin.net/
--
-- Servidor: 127.0.0.1
-- Tiempo de generación: 29-11-2026 a las 16:50:08
-- Versión del servidor: 10.4.32-MariaDB-log
-- Versión de PHP: 8.2.12

SET SQL_MODE = "NO_AUTO_VALUE_ON_ZERO";
START TRANSACTION;
SET time_zone = "+00:00";


/*!40101 SET @OLD_CHARACTER_SET_CLIENT=@@CHARACTER_SET_CLIENT */;
/*!40101 SET @OLD_CHARACTER_SET_RESULTS=@@CHARACTER_SET_RESULTS */;
/*!40101 SET @OLD_COLLATION_CONNECTION=@@COLLATION_CONNECTION */;
/*!40101 SET NAMES utf8mb4 */;

--
-- Base de datos: `casalai_principal`
--
CREATE DATABASE IF NOT EXISTS `casalai_principal` DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_general_ci;
USE `casalai_principal`;

DELIMITER $$
--
-- Procedimientos
--
DROP PROCEDURE IF EXISTS `sp_anular_despacho`$$
CREATE DEFINER=`root`@`localhost` PROCEDURE `sp_anular_despacho` (IN `p_id_despacho` INT, IN `p_id_usuario_auditor` INT)   BEGIN

    DECLARE v_estado_anterior VARCHAR(20);

    DECLARE v_activo_anterior TINYINT;



    -- Concurrencia Avanzada: Bloqueamos la fila en la tabla de despachos

    SELECT estado, activo INTO v_estado_anterior, v_activo_anterior

    FROM tbl_despachos

    WHERE id_despachos = p_id_despacho

    FOR UPDATE;



    -- Verificación de Existencia

    IF v_estado_anterior IS NULL THEN

        SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'El despacho especificado no existe en el sistema.';

    END IF;



    -- Verificación de doble anulación

    IF v_activo_anterior = 0 THEN

        SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'Operación denegada: El despacho ya se encuentra anulado.';

    END IF;



    -- Regla de Negocio Crítica: Si ya fue despachado, no debería poder anularse sin un proceso de devolución

    IF v_estado_anterior = 'Despachado' THEN

        SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'No se puede anular un despacho que ya figura como "Despachado".';

    END IF;



    -- Actualización Atómica (Eliminación Lógica)

    UPDATE tbl_despachos

    SET activo = 0

    WHERE id_despachos = p_id_despacho;



    -- Auditoría Síncrona Estructurada en JSON (Prioridad ALTA por alteración de integridad)

    INSERT INTO `casalai_seguridad`.`tbl_bitacora` (

        `fecha_hora`, 

        `nombre_modulo`, 

        `accion`, 

        `datos_nuevos`, 

        `datos_viejos`, 

        `id_usuario`, 

        `prioridad`, 

        `descripcion`

    )

    VALUES (

        NOW(),

        'Despachos',

        'ANULAR',

        JSON_OBJECT('id_despachos', p_id_despacho, 'activo', 0),

        JSON_OBJECT('id_despachos', p_id_despacho, 'activo', v_activo_anterior, 'estado', v_estado_anterior),

        p_id_usuario_auditor,

        'alta',

        CONCAT('Se realizó la anulación lógica del despacho con ID: ', p_id_despacho, '.')

    );



END$$

DROP PROCEDURE IF EXISTS `sp_anular_orden_despacho`$$
CREATE DEFINER=`root`@`localhost` PROCEDURE `sp_anular_orden_despacho` (IN `p_id_orden` INT, IN `p_id_usuario_auditor` INT)   BEGIN

    -- 1. Declaración de variables locales para auditoría e integridad

    DECLARE v_activo_anterior INT DEFAULT NULL;

    DECLARE v_estado_anterior VARCHAR(50);



    -- 2. Manejador de excepciones transaccionales

    DECLARE EXIT HANDLER FOR SQLEXCEPTION 

    BEGIN 

        -- Si ocurre un fallo, se deshacen todos los cambios concurrentes

        ROLLBACK;

        SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'Error transaccional: No se pudo anular la orden de despacho.'; 

    END;



    -- Configuración estricta de aislamiento

    SET TRANSACTION ISOLATION LEVEL REPEATABLE READ;

    START TRANSACTION;



    -- CONTROL DE CONCURRENCIA: Bloqueamos la fila y extraemos el estado actual

    SELECT activo, estado INTO v_activo_anterior, v_estado_anterior

    FROM tbl_orden_despachos 

    WHERE id_orden_despachos = p_id_orden 

    FOR UPDATE;



    -- CONTROL DE INTEGRIDAD 1: Verificar si la orden realmente existe

    IF v_activo_anterior IS NULL THEN

        ROLLBACK;

        SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'Error: La orden de despacho solicitada no existe o ya fue eliminada.';

    END IF;



    -- CONTROL DE INTEGRIDAD 2: Verificar si ya se encuentra anulada para evitar redundancia

    IF v_activo_anterior = 0 THEN

        ROLLBACK;

        SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'Error: La orden de despacho ya se encuentra anulada en el sistema.';

    END IF;



    -- 3. Ejecución de la eliminación lógica

    UPDATE tbl_orden_despachos 

    SET activo = 0 

    WHERE id_orden_despachos = p_id_orden;



    -- 4. Registro síncrono de auditoría en la base de datos de seguridad

    INSERT INTO `casalai_seguridad`.`tbl_bitacora` (

        `fecha_hora`, `nombre_modulo`, `accion`, `datos_nuevos`, `datos_viejos`, `id_usuario`, `prioridad`, `descripcion`

    )

    VALUES (

        NOW(), 

        'Ordenes de despacho', 

        'ANULAR', 

        JSON_OBJECT('id_orden_despachos', p_id_orden, 'activo', 0), 

        JSON_OBJECT('id_orden_despachos', p_id_orden, 'activo', v_activo_anterior, 'estado', v_estado_anterior), 

        p_id_usuario_auditor, 

        'alta', 

        CONCAT('Se anuló lógicamente la orden de despacho ID: ', p_id_orden, '.')

    );



    COMMIT;



END$$

DROP PROCEDURE IF EXISTS `sp_anular_recepcion`$$
CREATE DEFINER=`root`@`localhost` PROCEDURE `sp_anular_recepcion` (IN `p_correlativo` VARCHAR(255), IN `p_id_usuario_auditor` INT, OUT `p_resultado` INT)   BEGIN

    DECLARE v_id_recepcion INT DEFAULT NULL;

    DECLARE v_estado VARCHAR(20) DEFAULT NULL;

    DECLARE v_stock_aplicado TINYINT DEFAULT 0;
    DECLARE v_productos_reversion INT DEFAULT 0;
    DECLARE v_existe INT DEFAULT 0;



    DECLARE EXIT HANDLER FOR SQLEXCEPTION

    BEGIN

        ROLLBACK;

        SET p_resultado = 0;

        RESIGNAL;

    END;



    SET p_resultado = 0;

    START TRANSACTION;



    SELECT COUNT(*) INTO v_existe

    FROM tbl_recepcion_productos

    WHERE correlativo = p_correlativo;

    IF v_existe = 0 THEN

        SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'La recepción no existe.';

    END IF;



    SELECT id_recepcion, estado, stock_aplicado
    INTO v_id_recepcion, v_estado, v_stock_aplicado
    FROM tbl_recepcion_productos

    WHERE correlativo = p_correlativo

    ORDER BY id_recepcion DESC

    LIMIT 1

    FOR UPDATE;



    IF v_estado = 'anulado' THEN

        SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'La recepción ya está anulada.';

    END IF;



    IF v_stock_aplicado = 1 THEN
        SELECT COUNT(DISTINCT id_producto)
        INTO v_productos_reversion
        FROM tbl_detalle_recepcion_productos
        WHERE id_recepcion = v_id_recepcion;

        UPDATE tbl_productos p
        INNER JOIN (
            SELECT id_producto, SUM(cantidad) AS cantidad
            FROM tbl_detalle_recepcion_productos
            WHERE id_recepcion = v_id_recepcion
            GROUP BY id_producto
        ) d ON d.id_producto = p.id_producto
        SET p.stock = COALESCE(p.stock, 0) - d.cantidad
        WHERE COALESCE(p.stock, 0) >= d.cantidad;

        IF ROW_COUNT() <> v_productos_reversion THEN
            SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'No se puede anular la recepción porque el stock actual no alcanza para revertirla.';
        END IF;
    END IF;

    UPDATE tbl_recepcion_productos

    SET estado = 'anulado'

    WHERE id_recepcion = v_id_recepcion;



    INSERT INTO `casalai_seguridad`.`tbl_bitacora`

        (fecha_hora, nombre_modulo, accion, datos_nuevos, datos_viejos, id_usuario, prioridad, descripcion)

    VALUES

        (NOW(), 'Recepcion', 'ANULAR',

         JSON_OBJECT('id_recepcion', v_id_recepcion, 'correlativo', p_correlativo, 'estado', 'anulado'),

         JSON_OBJECT('id_recepcion', v_id_recepcion, 'correlativo', p_correlativo, 'estado', v_estado),

         p_id_usuario_auditor, 'media', CONCAT('Se anuló la recepción ', p_correlativo, '.'));



    SET p_resultado = 1;

    COMMIT;

END$$

DROP PROCEDURE IF EXISTS `sp_buscar_clientes_compra_presencial`$$
CREATE DEFINER=`root`@`localhost` PROCEDURE `sp_buscar_clientes_compra_presencial` (IN `p_query` VARCHAR(50))   BEGIN
    SELECT id_clientes, nombre, cedula, telefono
    FROM tbl_clientes
    WHERE activo = 1
        AND (nombre LIKE CONCAT('%', p_query, '%') OR cedula LIKE CONCAT('%', p_query, '%'))
    ORDER BY
        CASE
            WHEN nombre LIKE CONCAT(p_query, '%') THEN 1
            WHEN cedula LIKE CONCAT(p_query, '%') THEN 2
            ELSE 3
        END,
        nombre
    LIMIT 20;
END$$

DROP PROCEDURE IF EXISTS `sp_cambiar_estado_cuenta`$$
CREATE DEFINER=`root`@`localhost` PROCEDURE `sp_cambiar_estado_cuenta` (IN `p_id_cuenta` INT, IN `p_nuevo_estado` ENUM('habilitado','inhabilitado'), IN `p_id_usuario_auditor` INT)   BEGIN

    DECLARE v_nombre_banco VARCHAR(255);

    DECLARE v_estado_previo ENUM('habilitado','inhabilitado');



    -- Manejador general de excepciones

    DECLARE EXIT HANDLER FOR SQLEXCEPTION

    BEGIN

        ROLLBACK;

        SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'Error interno: No se pudo alterar el estado de la cuenta.';

    END;



    SET TRANSACTION ISOLATION LEVEL REPEATABLE READ;

    START TRANSACTION;



    -- Bloqueo exclusivo y extracción del estado previo

    SELECT `nombre_banco`, `estado` INTO v_nombre_banco, v_estado_previo

    FROM `tbl_cuentas`

    WHERE `id_cuenta` = p_id_cuenta

    LIMIT 1 

    FOR UPDATE;



    -- Modificación física del campo ENUM

    UPDATE `tbl_cuentas`

    SET `estado` = p_nuevo_estado

    WHERE `id_cuenta` = p_id_cuenta;



    -- Registro conciso en bitácora

    INSERT INTO `casalai_seguridad`.`tbl_bitacora` (`fecha_hora`, `nombre_modulo`, `accion`, `datos_nuevos`, `datos_viejos`, `id_usuario`, `prioridad`, `descripcion`)

    VALUES (

        NOW(), 

        'Cuentas bancarias', 

        'MODIFICAR', 

        JSON_OBJECT('id_cuenta', p_id_cuenta, 'estado', p_nuevo_estado), 

        JSON_OBJECT('id_cuenta', p_id_cuenta, 'estado', v_estado_previo), 

        p_id_usuario_auditor, 

        'media',

        CONCAT('Se cambió el estado de la cuenta bancaria "', IFNULL(v_nombre_banco, 'Desconocido'), '" a: ', p_nuevo_estado, '.')

    );



    COMMIT;

END$$

DROP PROCEDURE IF EXISTS `sp_cambiar_estado_despacho`$$
CREATE DEFINER=`root`@`localhost` PROCEDURE `sp_cambiar_estado_despacho` (IN `p_id_despacho` INT, IN `p_nuevo_estado` VARCHAR(20), IN `p_id_usuario_auditor` INT)   BEGIN

    DECLARE v_estado_anterior VARCHAR(20);

    DECLARE v_activo_anterior TINYINT;



    -- Manejador de excepciones para garantizar el ROLLBACK ante errores imprevistos

    DECLARE EXIT HANDLER FOR SQLEXCEPTION

    BEGIN

        ROLLBACK;

        SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'Error interno: No se pudo modificar el estado del despacho.';

    END;



    SET TRANSACTION ISOLATION LEVEL REPEATABLE READ;

    START TRANSACTION;



    -- Concurrencia Avanzada: Bloqueo de fila exclusivo para evitar actualizaciones fantasmas

    SELECT estado, activo INTO v_estado_anterior, v_activo_anterior

    FROM tbl_despachos

    WHERE id_despachos = p_id_despacho

    FOR UPDATE;



    -- Control de flujo de datos (Verificación de existencia y consistencia)

    IF v_estado_anterior IS NULL THEN

        ROLLBACK;

        SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'El despacho especificado no existe en el sistema.';

    END IF;



    IF v_activo_anterior = 0 THEN

        ROLLBACK;

        SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'Operación inválida: El despacho se encuentra anulado.';

    END IF;



    -- Actualización de estado atómica

    UPDATE tbl_despachos

    SET estado = p_nuevo_estado

    WHERE id_despachos = p_id_despacho;



    -- Auditoría Síncrona: Inserción directa en la base de datos de seguridad

    INSERT INTO `casalai_seguridad`.`tbl_bitacora` (

        `fecha_hora`, 

        `nombre_modulo`, 

        `accion`, 

        `datos_nuevos`, 

        `datos_viejos`, 

        `id_usuario`, 

        `prioridad`, 

        `descripcion`

    )

    VALUES (

        NOW(),

        'Despacho',

        'CAMBIAR ESTADO',

        JSON_OBJECT('id_despachos', p_id_despacho, 'estado', p_nuevo_estado),

        JSON_OBJECT('id_despachos', p_id_despacho, 'estado', v_estado_anterior),

        p_id_usuario_auditor,

        'media',

        CONCAT('Se cambió el estado del despacho con ID: ', p_id_despacho, ' a ', p_nuevo_estado, '.')

    );



    COMMIT;

END$$

DROP PROCEDURE IF EXISTS `sp_cambiar_estado_orden_despacho`$$
CREATE DEFINER=`root`@`localhost` PROCEDURE `sp_cambiar_estado_orden_despacho` (IN `p_id_orden` INT, IN `p_nuevo_estado` ENUM('Por Entregar','Entregada'), IN `p_id_usuario_auditor` INT)   BEGIN

    -- 1. Declaración de variables locales

    DECLARE v_id_factura INT DEFAULT NULL;

    DECLARE v_fecha_despacho DATE;

    DECLARE v_id_cliente INT;

    DECLARE v_id_despacho INT;

    DECLARE v_id_producto INT;

    DECLARE v_cantidad INT;

    DECLARE v_estado_anterior VARCHAR(50);

    DECLARE v_fin INT DEFAULT 0;



    -- 2. Declaración del Cursor para procesar los detalles de la factura en lote

    DECLARE cur_detalles CURSOR FOR 

        SELECT id_producto, cantidad 

        FROM tbl_factura_detalle 

        WHERE factura_id = v_id_factura;



    -- 3. Manejadores de condiciones y errores (Mantiene la integridad ante fallos)

    DECLARE CONTINUE HANDLER FOR NOT FOUND SET v_fin = 1;



    DECLARE EXIT HANDLER FOR SQLEXCEPTION 

    BEGIN 

        -- Si algo falla, deshace absolutamente todos los cambios concurrentes

        ROLLBACK;

        SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'Error transaccional: No se pudo actualizar el estado ni procesar el despacho.'; 

    END;



    -- Configuración estricta de aislamiento de transacciones concurrentes

    SET TRANSACTION ISOLATION LEVEL REPEATABLE READ;

    START TRANSACTION;



    -- CONTROL DE CONCURRENCIA: Bloqueamos la fila de la orden con FOR UPDATE

    SELECT id_factura, fecha_despacho, estado 

    INTO v_id_factura, v_fecha_despacho, v_estado_anterior

    FROM tbl_orden_despachos 

    WHERE id_orden_despachos = p_id_orden 

    FOR UPDATE;



    -- CONTROL DE INTEGRIDAD: Verificar si la orden realmente existe

    IF v_id_factura IS NULL THEN

        ROLLBACK;

        SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'Error: La orden de despacho solicitada no existe o fue eliminada.';

    END IF;



    -- Reiniciamos la bandera de control por si el SELECT anterior levantó un flag NOT FOUND

    SET v_fin = 0;



    -- Actualización directa del estado

    UPDATE tbl_orden_despachos 

    SET estado = p_nuevo_estado 

    WHERE id_orden_despachos = p_id_orden;



    -- Lógica interna optimizada si pasa a "Entregada"

    IF p_nuevo_estado = 'Entregada' THEN

        

        -- Obtener el cliente de la factura asociada

        SELECT cliente INTO v_id_cliente 

        FROM tbl_facturas 

        WHERE id_factura = v_id_factura;

        

        -- Insertar cabecera en la tabla de despachos finales

        INSERT INTO tbl_despachos (id_clientes, fecha_despacho, tipocompra, estado, activo) 

        VALUES (v_id_cliente, v_fecha_despacho, 'Online', 'Por Despachar', 1);

        

        -- Capturamos el ID generado de forma aislada

        SET v_id_despacho = LAST_INSERT_ID();

        

        -- Reiniciamos la bandera de control antes de abrir el cursor de detalles

        SET v_fin = 0;

        

        -- Procesamiento del bucle directamente en la Base de Datos mediante el Cursor

        OPEN cur_detalles;

        read_loop: LOOP

            FETCH cur_detalles INTO v_id_producto, v_cantidad;

            IF v_fin = 1 THEN 

                LEAVE read_loop; 

            END IF;

            

            -- Inserción del detalle del despacho

            INSERT INTO tbl_despacho_detalle (id_despacho, id_producto, cantidad) 

            VALUES (v_id_despacho, v_id_producto, v_cantidad);

        END LOOP;

        CLOSE cur_detalles;

        

    END IF;



    INSERT INTO `casalai_seguridad`.`tbl_bitacora` (

        `fecha_hora`, `nombre_modulo`, `accion`, `datos_nuevos`, `datos_viejos`, `id_usuario`, `prioridad`, `descripcion`

    )

    VALUES (

        NOW(), 

        'Ordenes de despacho', 

        'CAMBIAR ESTADO', 

        JSON_OBJECT('id_orden_despachos', p_id_orden, 'estado', p_nuevo_estado), 

        JSON_OBJECT('id_orden_despachos', p_id_orden, 'estado', v_estado_anterior), 

        p_id_usuario_auditor, 

        'media', 

        CONCAT('Se cambió el estado de la orden de despacho ID: ', p_id_orden, ' a ', p_nuevo_estado, '.')

    );



    COMMIT;



END$$

DROP PROCEDURE IF EXISTS `sp_cambiar_estado_proveedor`$$
CREATE DEFINER=`root`@`localhost` PROCEDURE `sp_cambiar_estado_proveedor` (IN `p_id_proveedor` INT, IN `p_nuevo_estado` ENUM('habilitado','inhabilitado'), IN `p_id_usuario_auditor` INT)   BEGIN

    DECLARE v_nombre_proveedor VARCHAR(2048);

    DECLARE v_rif_proveedor VARCHAR(15);

    DECLARE v_estado_viejo ENUM('habilitado', 'inhabilitado');



    DECLARE EXIT HANDLER FOR SQLEXCEPTION 

    BEGIN 

        ROLLBACK; 

        SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'Error interno: No se pudo conmutar el estado del proveedor.'; 

    END;



    SET TRANSACTION ISOLATION LEVEL REPEATABLE READ;

    START TRANSACTION;



    -- Bloqueo exclusivo y obtención forense corta

    SELECT `nombre_proveedor`, `rif_proveedor`, `estado`

    INTO v_nombre_proveedor, v_rif_proveedor, v_estado_viejo

    FROM `tbl_proveedores`

    WHERE `id_proveedor` = p_id_proveedor

    LIMIT 1

    FOR UPDATE;



    -- Modificación de estado energético

    UPDATE `tbl_proveedores` SET `estado` = p_nuevo_estado WHERE `id_proveedor` = p_id_proveedor;



    -- Reporte de auditoría síncrono

    INSERT INTO `casalai_seguridad`.`tbl_bitacora` (

        `fecha_hora`, `nombre_modulo`, `accion`, `datos_nuevos`, `datos_viejos`, `id_usuario`, `prioridad`, `descripcion`

    ) VALUES (

        NOW(), 

        'Proveedores', 

        'MODIFICAR', 

        JSON_OBJECT('id_proveedor', p_id_proveedor, 'estado', p_nuevo_estado), 

        JSON_OBJECT('id_proveedor', p_id_proveedor, 'estado', v_estado_viejo), 

        p_id_usuario_auditor, 

        'media', 

        CONCAT('Se cambió el estado del proveedor "', IFNULL(v_nombre_proveedor, 'Desconocido'), '" a: ', UPPER(p_nuevo_estado), '.')

    );



    COMMIT;

END$$

DROP PROCEDURE IF EXISTS `sp_consultar_cliente`$$
CREATE DEFINER=`root`@`localhost` PROCEDURE `sp_consultar_cliente` ()   BEGIN

    -- Manejador general de excepciones

    DECLARE EXIT HANDLER FOR SQLEXCEPTION

    BEGIN

        ROLLBACK;

        SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'Error interno: No se pudo realizar la consulta de los clientes.';

    END;



    SET TRANSACTION ISOLATION LEVEL REPEATABLE READ;

    START TRANSACTION;



    -- Seleccionamos los datos visibles + los campos de control del Frontend

    SELECT `id_clientes`, `nombre`, `cedula`, `direccion`, `telefono`, `correo`, `activo` 

    FROM `tbl_clientes` 

    ORDER BY `id_clientes` DESC

    FOR UPDATE;



    COMMIT;

END$$

DROP PROCEDURE IF EXISTS `sp_consultar_compras_presenciales`$$
CREATE DEFINER=`root`@`localhost` PROCEDURE `sp_consultar_compras_presenciales` ()   BEGIN
    DROP TEMPORARY TABLE IF EXISTS tmp_comprafisica_compras;
    CREATE TEMPORARY TABLE tmp_comprafisica_compras (
        clave_compra VARCHAR(32) NOT NULL,
        id_compra INT NOT NULL,
        id_factura INT NULL,
        id_despachos INT NOT NULL,
        fecha_despacho DATE NOT NULL,
        estatus VARCHAR(20) NOT NULL,
        id_clientes INT NOT NULL,
        PRIMARY KEY (clave_compra)
    ) ENGINE=MEMORY;

    INSERT INTO tmp_comprafisica_compras (
        clave_compra, id_compra, id_factura, id_despachos, fecha_despacho, estatus, id_clientes
    )
    SELECT
        CONCAT(IF(f.id_factura IS NULL, 'D:', 'F:'), COALESCE(f.id_factura, despacho.id_despachos)),
        COALESCE(f.id_factura, despacho.id_despachos),
        MAX(f.id_factura),
        MAX(despacho.id_despachos),
        MAX(despacho.fecha_despacho),
        MAX(despacho.estado),
        MAX(despacho.id_clientes)
    FROM (
        SELECT
            d.id_despachos,
            d.id_clientes,
            d.fecha_despacho,
            d.estado,
            (
                SELECT CAST(SUBSTRING_INDEX(SUBSTRING_INDEX(ie.descripcion, '#', -1), ' - ', 1) AS UNSIGNED)
                FROM tbl_ingresos_egresos ie
                WHERE ie.id_despacho = d.id_despachos
                    AND ie.tipo = 'ingreso'
                    AND ie.estado = 1
                    AND ie.descripcion LIKE 'Venta presencial #%'
                ORDER BY ie.id_finanzas DESC
                LIMIT 1
            ) AS id_factura
        FROM tbl_despachos d
        WHERE d.tipocompra = 'Presencial'
    ) despacho
    LEFT JOIN tbl_facturas f ON f.id_factura = despacho.id_factura
    GROUP BY CONCAT(IF(f.id_factura IS NULL, 'D:', 'F:'), COALESCE(f.id_factura, despacho.id_despachos));

    SELECT
        compra.clave_compra,
        compra.id_despachos,
        compra.id_compra AS id_factura,
        COALESCE(f.fecha, compra.fecha_despacho) AS fecha_factura,
        compra.estatus,
        c.id_clientes,
        c.cedula,
        c.nombre AS nombre_cliente,
        c.direccion,
        c.telefono,
        c.correo,
        CASE
            WHEN compra.id_factura IS NOT NULL THEN COALESCE(
                (
                    SELECT SUM(ie.monto)
                    FROM tbl_ingresos_egresos ie
                    WHERE ie.tipo = 'ingreso'
                        AND ie.estado = 1
                        AND ie.descripcion LIKE CONCAT('Venta presencial #', compra.id_factura, ' - %')
                ),
                (
                    SELECT SUM(COALESCE(NULLIF(fd.precio_unitario, 0), p.precio) * fd.cantidad)
                    FROM tbl_factura_detalle fd
                    INNER JOIN tbl_productos p ON p.id_producto = fd.id_producto
                    WHERE fd.factura_id = compra.id_factura
                ),
                0
            )
            ELSE COALESCE(
                (
                    SELECT SUM(p.precio * dd.cantidad)
                    FROM tbl_despacho_detalle dd
                    INNER JOIN tbl_productos p ON p.id_producto = dd.id_producto
                    WHERE dd.id_despacho = compra.id_despachos
                ),
                0
            )
        END AS total_usd
    FROM tmp_comprafisica_compras compra
    INNER JOIN tbl_clientes c ON c.id_clientes = compra.id_clientes
    LEFT JOIN tbl_facturas f ON f.id_factura = compra.id_factura
    ORDER BY compra.fecha_despacho DESC, compra.id_compra DESC;

    SELECT
        compra.clave_compra,
        compra.id_compra AS id_factura,
        p.id_producto,
        p.id_producto AS codigo,
        p.nombre_producto AS nombre,
        p.descripcion_producto AS descripcion,
        m.nombre_modelo AS modelo,
        mar.nombre_marca AS marca,
        p.serial,
        p.imagen,
        COALESCE(NULLIF(fd.precio_unitario, 0), p.precio) AS precio,
        fd.cantidad
    FROM tmp_comprafisica_compras compra
    INNER JOIN tbl_factura_detalle fd ON fd.factura_id = compra.id_factura
    INNER JOIN tbl_productos p ON p.id_producto = fd.id_producto
    LEFT JOIN tbl_modelos m ON m.id_modelo = p.id_modelo
    LEFT JOIN tbl_marcas mar ON mar.id_marca = m.id_marca
    WHERE compra.id_factura IS NOT NULL

    UNION ALL

    SELECT
        compra.clave_compra,
        compra.id_compra AS id_factura,
        p.id_producto,
        p.id_producto AS codigo,
        p.nombre_producto AS nombre,
        p.descripcion_producto AS descripcion,
        m.nombre_modelo AS modelo,
        mar.nombre_marca AS marca,
        p.serial,
        p.imagen,
        p.precio,
        dd.cantidad
    FROM tmp_comprafisica_compras compra
    INNER JOIN tbl_despacho_detalle dd ON dd.id_despacho = compra.id_despachos
    INNER JOIN tbl_productos p ON p.id_producto = dd.id_producto
    LEFT JOIN tbl_modelos m ON m.id_modelo = p.id_modelo
    LEFT JOIN tbl_marcas mar ON mar.id_marca = m.id_marca
    WHERE compra.id_factura IS NULL
    ORDER BY id_factura, nombre;

    SELECT
        compra.clave_compra,
        compra.id_compra AS id_factura,
        dp.id_detalles,
        dp.id_cuenta,
        cta.nombre_banco AS cuenta,
        dp.referencia,
        dp.fecha,
        dp.tipo,
        dp.monto,
        COALESCE(dp.comprobante, '') AS comprobante,
        COALESCE(dp.estatus, '') AS estatus,
        COALESCE(dp.observaciones, '') AS observaciones
    FROM tmp_comprafisica_compras compra
    INNER JOIN tbl_detalles_pago dp ON dp.id_factura = compra.id_factura
    LEFT JOIN tbl_cuentas cta ON cta.id_cuenta = dp.id_cuenta
    WHERE compra.id_factura IS NOT NULL
    ORDER BY compra.id_compra, dp.id_detalles;

    DROP TEMPORARY TABLE IF EXISTS tmp_comprafisica_compras;
END$$

DROP PROCEDURE IF EXISTS `sp_consultar_cuenta`$$
CREATE DEFINER=`root`@`localhost` PROCEDURE `sp_consultar_cuenta` ()   BEGIN

    DECLARE EXIT HANDLER FOR SQLEXCEPTION

    BEGIN

        SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'Error estructural al cargar la tabla de cuentas.';

    END;



    SELECT * FROM `tbl_cuentas` 

    ORDER BY `id_cuenta` DESC;

END$$

DROP PROCEDURE IF EXISTS `sp_consultar_despachos_activos`$$
CREATE DEFINER=`root`@`localhost` PROCEDURE `sp_consultar_despachos_activos` ()   BEGIN

    SELECT 

        r.id_despachos,

        r.fecha_despacho AS fecha,

        r.tipocompra,

        r.estado,

        c.nombre AS nombre_cliente,

        c.cedula AS cedula_cliente,

        SUM(d.cantidad) AS total_productos,

        SUM(d.cantidad * p.precio) AS valor_total

    FROM tbl_despachos AS r

    INNER JOIN tbl_despacho_detalle AS d ON d.id_despacho = r.id_despachos

    INNER JOIN tbl_clientes AS c ON c.id_clientes = r.id_clientes

    INNER JOIN tbl_productos AS p ON p.id_producto = d.id_producto

    WHERE r.activo = 1

    GROUP BY r.id_despachos, r.fecha_despacho, r.tipocompra, r.estado, c.nombre, c.cedula

    ORDER BY r.fecha_despacho DESC;

END$$

DROP PROCEDURE IF EXISTS `sp_consultar_marcas`$$
CREATE DEFINER=`root`@`localhost` PROCEDURE `sp_consultar_marcas` ()   BEGIN

    SET TRANSACTION ISOLATION LEVEL REPEATABLE READ;

    START TRANSACTION;



    SELECT `id_marca`, `nombre_marca` 

    FROM `tbl_marcas` 

    ORDER BY `nombre_marca` ASC

    FOR UPDATE;



    COMMIT;

END$$

DROP PROCEDURE IF EXISTS `sp_consultar_modelos`$$
CREATE DEFINER=`root`@`localhost` PROCEDURE `sp_consultar_modelos` ()   BEGIN

    -- Selección estructurada con INNER JOIN y ordenamiento descendente por ID

    SELECT 

        mo.`id_modelo`,

        mo.`id_marca`,

        mo.`nombre_modelo`,

        ma.`nombre_marca` 

    FROM `tbl_modelos` AS mo

    INNER JOIN `tbl_marcas` AS ma ON mo.`id_marca` = ma.`id_marca`

    ORDER BY mo.`id_modelo` DESC

    FOR UPDATE;

END$$

DROP PROCEDURE IF EXISTS `sp_consultar_ordenes_despacho`$$
CREATE DEFINER=`root`@`localhost` PROCEDURE `sp_consultar_ordenes_despacho` ()   BEGIN

    DECLARE EXIT HANDLER FOR SQLEXCEPTION 

    BEGIN 

        SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'Error interno: No se pudo cargar el listado de órdenes de despacho.'; 

    END;



    -- Consulta optimizada con indices nativos

    SELECT 

        od.id_orden_despachos,

        od.id_factura,

        c.cedula,

        od.cliente,

        od.fecha_despacho,

        od.estado,

        od.activo

    FROM tbl_orden_despachos AS od

    INNER JOIN tbl_facturas f ON f.id_factura = od.id_factura

    INNER JOIN tbl_clientes c ON c.id_clientes = f.cliente

    WHERE od.activo = 1

    ORDER BY od.fecha_despacho DESC, od.id_orden_despachos DESC;

END$$

DROP PROCEDURE IF EXISTS `sp_consultar_productos_recepcion`$$
CREATE DEFINER=`root`@`localhost` PROCEDURE `sp_consultar_productos_recepcion` ()   BEGIN

    SELECT p.id_producto, p.nombre_producto, m.nombre_modelo, mar.nombre_marca, p.serial

    FROM tbl_productos p

    INNER JOIN tbl_modelos m ON m.id_modelo = p.id_modelo

    INNER JOIN tbl_marcas mar ON mar.id_marca = m.id_marca

    ORDER BY p.nombre_producto, p.id_producto;

END$$

DROP PROCEDURE IF EXISTS `sp_consultar_proveedores`$$
CREATE DEFINER=`root`@`localhost` PROCEDURE `sp_consultar_proveedores` ()   BEGIN

    DECLARE EXIT HANDLER FOR SQLEXCEPTION 

    BEGIN 

        SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'Error interno: No se pudo obtener la lista de proveedores.'; 

    END;



    SELECT 

        `id_proveedor`, 

        `nombre_proveedor`, 

        `rif_proveedor`, 

        `nombre_representante`, 

        `rif_representante`, 

        `correo_proveedor`, 

        `direccion_proveedor`, 

        `telefono_1`, 

        `telefono_2`, 

        `observacion`, 

        `estado`

    FROM `tbl_proveedores`

    ORDER BY `nombre_proveedor`

    FOR UPDATE;

END$$

DROP PROCEDURE IF EXISTS `sp_consultar_proveedores_recepcion`$$
CREATE DEFINER=`root`@`localhost` PROCEDURE `sp_consultar_proveedores_recepcion` ()   BEGIN

    SELECT id_proveedor, nombre_proveedor

    FROM tbl_proveedores

    ORDER BY nombre_proveedor, id_proveedor;

END$$

DROP PROCEDURE IF EXISTS `sp_consultar_recepciones`$$
CREATE DEFINER=`root`@`localhost` PROCEDURE `sp_consultar_recepciones` (IN `p_id_recepcion` INT, IN `p_correlativo` VARCHAR(255), IN `p_id_proveedor` INT, IN `p_fecha_inicio` DATE, IN `p_fecha_fin` DATE, IN `p_estado` VARCHAR(20), IN `p_pagina` INT, IN `p_limite` INT, OUT `p_total` INT)   BEGIN

    DECLARE v_offset INT DEFAULT 0;

    SET p_pagina = IFNULL(NULLIF(p_pagina, 0), 1);

    SET p_limite = IFNULL(NULLIF(p_limite, 0), 100);

    SET v_offset = (p_pagina - 1) * p_limite;



    SELECT COUNT(*) INTO p_total

    FROM tbl_recepcion_productos r

    INNER JOIN tbl_proveedores p ON p.id_proveedor = r.id_proveedor

    WHERE (p_id_recepcion IS NULL OR r.id_recepcion = p_id_recepcion)

      AND (p_correlativo IS NULL OR r.correlativo LIKE CONCAT('%', p_correlativo, '%'))

      AND (p_id_proveedor IS NULL OR r.id_proveedor = p_id_proveedor)

      AND (p_fecha_inicio IS NULL OR r.fecha >= p_fecha_inicio)

      AND (p_fecha_fin IS NULL OR r.fecha <= p_fecha_fin)

      AND (p_estado IS NULL OR r.estado = p_estado);



    SELECT r.id_recepcion, r.fecha, r.correlativo, p.nombre_proveedor,

           COALESCE(SUM(d.cantidad * d.costo), 0) AS costo_inversion,

           r.subtotal_factura, r.porcentaje_iva, r.monto_iva, r.total_factura, r.estado

    FROM tbl_recepcion_productos r

    INNER JOIN tbl_proveedores p ON p.id_proveedor = r.id_proveedor

    LEFT JOIN tbl_detalle_recepcion_productos d ON d.id_recepcion = r.id_recepcion

    WHERE (p_id_recepcion IS NULL OR r.id_recepcion = p_id_recepcion)

      AND (p_correlativo IS NULL OR r.correlativo LIKE CONCAT('%', p_correlativo, '%'))

      AND (p_id_proveedor IS NULL OR r.id_proveedor = p_id_proveedor)

      AND (p_fecha_inicio IS NULL OR r.fecha >= p_fecha_inicio)

      AND (p_fecha_fin IS NULL OR r.fecha <= p_fecha_fin)

      AND (p_estado IS NULL OR r.estado = p_estado)

    GROUP BY r.id_recepcion, r.fecha, r.correlativo, p.nombre_proveedor,

             r.subtotal_factura, r.porcentaje_iva, r.monto_iva, r.total_factura, r.estado

    ORDER BY r.fecha DESC, r.correlativo DESC

    LIMIT v_offset, p_limite;

END$$

DROP PROCEDURE IF EXISTS `sp_eliminar_categoria`$$
CREATE DEFINER=`root`@`localhost` PROCEDURE `sp_eliminar_categoria` (IN `p_id_categoria` INT, IN `p_nombre_tabla` VARCHAR(255), IN `p_id_usuario_auditor` INT)   BEGIN

    -- 1. DECLARACIÓN DE VARIABLES LOCALES AL INICIO ESTRICTO

    DECLARE v_nombre_categoria VARCHAR(255);

    DECLARE v_productos_count INT;

    DECLARE v_datos_viejos JSON;

    DECLARE v_error_msg VARCHAR(500);



    -- 2. MANEJAdores de EXCEPCIONES (Deben ir antes de cualquier comando ejecutable)

    -- MANEJADOR ESPECÍFICO PARA EL ESCENARIO DE LLAVE FORÁNEA (Error 1451)

    DECLARE EXIT HANDLER FOR 1451

    BEGIN

        ROLLBACK;

        SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'Operación denegada: No se puede eliminar la categoría porque posee registros históricos asociados.';

    END;



    -- Manejador general para cualquier otro tipo de error

    DECLARE EXIT HANDLER FOR SQLEXCEPTION

    BEGIN

        ROLLBACK;

        GET DIAGNOSTICS CONDITION 1

        @sqlstate = RETURNED_SQLSTATE, @errno = MYSQL_ERRNO, @text = MESSAGE_TEXT;

        

        -- Mensajes específicos según el código de error

        IF @errno = 1146 THEN

            SET v_error_msg = 'Error: La tabla especificada no existe en la base de datos';

        ELSEIF @errno = 1050 THEN

            SET v_error_msg = 'Error: La tabla ya existe (conflicto de nombres)';

        ELSEIF @errno = 1062 THEN

            SET v_error_msg = 'Error: Duplicidad de datos en la base de datos';

        ELSEIF @errno = 1213 THEN

            SET v_error_msg = 'Error: Conflicto de bloqueo, intente nuevamente';

        ELSE

            SET v_error_msg = CONCAT('Error interno (Código: ', @errno, '): ', @text);

        END IF;

        

        SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = v_error_msg;

    END;



    -- 3. INICIO DE LÓGICA Y TRANSACCIONES



    -- Validación de parámetros de entrada (Movido aquí de forma segura)

    IF p_id_categoria IS NULL OR p_id_categoria <= 0 THEN

        ROLLBACK;

        SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'ID de categoría inválido';

    END IF;

    

    IF p_nombre_tabla IS NULL OR p_nombre_tabla = '' THEN

        ROLLBACK;

        SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'Nombre de tabla inválido';

    END IF;

    

    IF p_id_usuario_auditor IS NULL OR p_id_usuario_auditor <= 0 THEN

        ROLLBACK;

        SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'ID de usuario auditor inválido';

    END IF;



    -- Bloqueo exclusivo de seguridad y captura pre-mortem

    SELECT nombre_categoria INTO v_nombre_categoria 

    FROM tbl_categoria 

    WHERE id_categoria = p_id_categoria

    LIMIT 1

    FOR UPDATE;

        

    -- Validación de existencia

    IF v_nombre_categoria IS NULL THEN

        ROLLBACK;

        SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'Categoría no encontrada';

    END IF;

        

    -- Preparación del objeto JSON de auditoría

    SET v_datos_viejos = JSON_OBJECT('id_categoria', p_id_categoria, 'nombre_categoria', v_nombre_categoria, 'tabla', p_nombre_tabla);

        

    -- Verificar si la tabla dinámica existe

    SET @table_exists = 0;

    SELECT COUNT(*) INTO @table_exists

    FROM INFORMATION_SCHEMA.TABLES 

    WHERE TABLE_SCHEMA = 'casalai_principal' 

    AND TABLE_NAME = p_nombre_tabla;

        

    IF @table_exists > 0 THEN

        -- Inicializamos la variable de usuario para el conteo

        SET @prod_count = 0;

        

        -- Construcción limpia del SQL dinámico

        SET @count_sql = CONCAT('SELECT COUNT(*) INTO @prod_count FROM `', p_nombre_tabla, '`');

        PREPARE stmt FROM @count_sql;

        EXECUTE stmt;

        DEALLOCATE PREPARE stmt;

                

        SET v_productos_count = @prod_count;

                

        IF v_productos_count > 0 THEN

            ROLLBACK;

            SET v_error_msg = CONCAT('No se puede eliminar porque tiene ', v_productos_count, ' productos asociados');

            SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = v_error_msg;

        END IF;

                

        -- Eliminar la tabla dinámica

        SET @drop_sql = CONCAT('DROP TABLE IF EXISTS `', p_nombre_tabla, '`');

        PREPARE stmt FROM @drop_sql;

        EXECUTE stmt;

        DEALLOCATE PREPARE stmt;

        

        -- Verificar que la tabla se eliminó correctamente

        SET @table_exists_after = 0;

        SELECT COUNT(*) INTO @table_exists_after

        FROM INFORMATION_SCHEMA.TABLES 

        WHERE TABLE_SCHEMA = 'casalai_principal' 

        AND TABLE_NAME = p_nombre_tabla;

        

        IF @table_exists_after > 0 THEN

            ROLLBACK;

            SET v_error_msg = CONCAT('No se pudo eliminar la tabla dinámica: ', p_nombre_tabla);

            SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = v_error_msg;

        END IF;

    END IF;

        

    -- Remoción física del registro

    DELETE FROM tbl_categoria WHERE id_categoria = p_id_categoria;

    

    -- Verificar que la categoría se eliminó correctamente

    SET @categoria_deleted = 0;

    SELECT COUNT(*) INTO @categoria_deleted

    FROM tbl_categoria 

    WHERE id_categoria = p_id_categoria;

    

    IF @categoria_deleted > 0 THEN

        ROLLBACK;

        SET v_error_msg = CONCAT('No se pudo eliminar el registro de la categoría con ID: ', p_id_categoria);

        SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = v_error_msg;

    END IF;

        

    -- Registro de expulsión en bitácora con prioridad ALTA

    INSERT INTO `casalai_seguridad`.`tbl_bitacora` (`fecha_hora`, `nombre_modulo`, `accion`, `datos_nuevos`, `datos_viejos`, `id_usuario`, `prioridad`, `descripcion`)

    VALUES (

        NOW(), 

        'Categorías', 

        'ELIMINAR', 

        NULL, 

        v_datos_viejos, 

        p_id_usuario_auditor, 

        'alta', 

        CONCAT('Se eliminó físicamente la categoría "', IFNULL(v_nombre_categoria, 'Desconocido'), '" del sistema y su tabla asociada: ', p_nombre_tabla)

    );





END$$

DROP PROCEDURE IF EXISTS `sp_eliminar_cliente`$$
CREATE DEFINER=`root`@`localhost` PROCEDURE `sp_eliminar_cliente` (IN `p_id_cliente` INT, IN `p_id_usuario_auditor` INT)   BEGIN

    DECLARE v_nombre_eliminado VARCHAR(255);

    DECLARE v_cedula_eliminado VARCHAR(10);



    -- MANEJADOR ESPECÍFICO PARA EL ESCENARIO DE LLAVE FORÁNEA (Error 1451)

    DECLARE EXIT HANDLER FOR 1451

    BEGIN

        ROLLBACK;

        SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'Operación denegada: No se puede eliminar el cliente porque posee registros históricos asociados (Facturas o Despachos).';

    END;



    -- Manejador general para cualquier otro tipo de error

    DECLARE EXIT HANDLER FOR SQLEXCEPTION

    BEGIN

        ROLLBACK;

        SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'Error interno: No se pudo procesar la eliminación física del cliente.';

    END;



    SET TRANSACTION ISOLATION LEVEL REPEATABLE READ;

    START TRANSACTION;



    -- Bloqueo exclusivo de seguridad y captura pre-mortem

    SELECT `nombre`, `cedula` INTO v_nombre_eliminado, v_cedula_eliminado

    FROM `tbl_clientes`

    WHERE `id_clientes` = p_id_cliente

    LIMIT 1 

    FOR UPDATE;



    -- Remoción física del registro

    DELETE FROM `tbl_clientes`

    WHERE `id_clientes` = p_id_cliente;



    -- Registro de expulsión en bitácora con prioridad ALTA

    INSERT INTO `casalai_seguridad`.`tbl_bitacora` (`fecha_hora`, `nombre_modulo`, `accion`, `datos_nuevos`, `datos_viejos`, `id_usuario`, `prioridad`, `descripcion`)

    VALUES (

        NOW(), 

        'Clientes', 

        'ELIMINAR', 

        NULL, 

        JSON_OBJECT('id_clientes', p_id_cliente, 'nombre', v_nombre_eliminado, 'cedula', v_cedula_eliminado), 

        p_id_usuario_auditor, 

        'alta', 

        CONCAT('Se eliminó físicamente al cliente "', IFNULL(v_nombre_eliminado, 'Desconocido'), '" (C.I: ', IFNULL(v_cedula_eliminado, 'Desconocido'), ') del sistema.')

    );



    COMMIT;

END$$

DROP PROCEDURE IF EXISTS `sp_eliminar_cuenta`$$
CREATE DEFINER=`root`@`localhost` PROCEDURE `sp_eliminar_cuenta` (IN `p_id_cuenta` INT, IN `p_id_usuario_auditor` INT)   BEGIN

    DECLARE v_nombre_banco_eliminar VARCHAR(255);

    DECLARE v_rif_cuenta_eliminar VARCHAR(15);



    -- MANEJADOR ESPECÍFICO PARA RESTRICCIÓN RELACIONAL (Error 1451)

    -- Si la cuenta ya está vinculada a pagos de facturas o compras, impide el borrado.

    DECLARE EXIT HANDLER FOR 1451

    BEGIN

        ROLLBACK;

        SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'Operación denegada: No se puede eliminar la cuenta porque registra movimientos históricos en el sistema. Considere inhabilitarla.';

    END;



    -- Manejador de fallas generales

    DECLARE EXIT HANDLER FOR SQLEXCEPTION

    BEGIN

        ROLLBACK;

        SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'Error interno: No se pudo procesar la eliminación física de la cuenta.';

    END;



    SET TRANSACTION ISOLATION LEVEL REPEATABLE READ;

    START TRANSACTION;



    -- Bloqueo exclusivo de seguridad y extracción forense pre-mortem

    SELECT `nombre_banco`, `rif_cuenta` INTO v_nombre_banco_eliminar, v_rif_cuenta_eliminar

    FROM `tbl_cuentas`

    WHERE `id_cuenta` = p_id_cuenta

    LIMIT 1 

    FOR UPDATE;



    -- Remoción física del registro

    DELETE FROM `tbl_cuentas`

    WHERE `id_cuenta` = p_id_cuenta;



    -- Envío síncrono a bitácora con prioridad ALTA

    INSERT INTO `casalai_seguridad`.`tbl_bitacora` (`fecha_hora`, `nombre_modulo`, `accion`, `datos_nuevos`, `datos_viejos`, `id_usuario`, `prioridad`, `descripcion`)

    VALUES (

        NOW(), 

        'Cuentas bancarias', 

        'ELIMINAR', 

        NULL, 

        JSON_OBJECT('id_cuenta', p_id_cuenta, 'nombre_banco', v_nombre_banco_eliminar, 'rif_cuenta', v_rif_cuenta_eliminar), 

        p_id_usuario_auditor, 

        'alta', 

        CONCAT('Se eliminó físicamente del sistema la cuenta bancaria "', IFNULL(v_nombre_banco_eliminar, 'Desconocido'), '" (RIF: ', IFNULL(v_rif_cuenta_eliminar, 'Desconocido'), ').')

    );



    COMMIT;

END$$

DROP PROCEDURE IF EXISTS `sp_eliminar_marca`$$
CREATE DEFINER=`root`@`localhost` PROCEDURE `sp_eliminar_marca` (IN `p_id_marca` INT, IN `p_id_usuario_auditor` INT)   BEGIN

    DECLARE v_nombre_marca_eliminar VARCHAR(25);



    -- El manejador interceptará también fallos por restricción de clave foránea (FK)

    DECLARE EXIT HANDLER FOR SQLEXCEPTION

    BEGIN

        ROLLBACK;

        SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'No se puede eliminar la marca. Es posible que esté asociada a productos existentes.';

    END;



    SET TRANSACTION ISOLATION LEVEL REPEATABLE READ;

    START TRANSACTION;



    -- Bloqueo defensivo FOR UPDATE del registro candidato a eliminación

    SELECT `nombre_marca` INTO v_nombre_marca_eliminar 

    FROM `tbl_marcas` 

    WHERE `id_marca` = p_id_marca 

    FOR UPDATE;



    DELETE FROM `tbl_marcas` 

    WHERE `id_marca` = p_id_marca;



    -- Envío síncrono a bitácora con prioridad ALTA por ser destrucción de datos

    INSERT INTO `casalai_seguridad`.`tbl_bitacora` (

        `fecha_hora`, `nombre_modulo`, `accion`, `datos_nuevos`, `datos_viejos`, `id_usuario`, `prioridad`, `descripcion`

    )

    VALUES (

        NOW(),

        'Marcas',

        'ELIMINAR',

        NULL,

        JSON_OBJECT('id_marca', p_id_marca, 'nombre_marca', v_nombre_marca_eliminar),

        p_id_usuario_auditor,

        'alta',

        CONCAT('Se eliminó físicamente del sistema la marca "', v_nombre_marca_eliminar, '" (ID: ', p_id_marca, ').')

    );



    COMMIT;

END$$

DROP PROCEDURE IF EXISTS `sp_eliminar_modelo`$$
CREATE DEFINER=`root`@`localhost` PROCEDURE `sp_eliminar_modelo` (IN `p_id_modelo` INT, IN `p_id_usuario_auditor` INT)   BEGIN

    DECLARE v_nombre_modelo_eliminar VARCHAR(25);

    DECLARE v_id_marca_eliminar INT;



    -- Intercepta excepciones de integridad referencial si el modelo está en uso por otra tabla (FK)

    DECLARE EXIT HANDLER FOR SQLEXCEPTION

    BEGIN

        ROLLBACK;

        SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'No se puede eliminar el modelo. Es posible que esté asociado a productos u otras entidades del sistema.';

    END;



    SET TRANSACTION ISOLATION LEVEL REPEATABLE READ;

    START TRANSACTION;



    -- Bloqueo defensivo FOR UPDATE antes de la destrucción del registro

    SELECT `nombre_modelo`, `id_marca` INTO v_nombre_modelo_eliminar, v_id_marca_eliminar

    FROM `tbl_modelos` 

    WHERE `id_modelo` = p_id_modelo 

    FOR UPDATE;



    -- Eliminación física

    DELETE FROM `tbl_modelos` 

    WHERE `id_modelo` = p_id_modelo;



    -- Auditoría de destrucción física con prioridad Alta

    INSERT INTO `casalai_seguridad`.`tbl_bitacora` (

        `fecha_hora`, `nombre_modulo`, `accion`, `datos_nuevos`, `datos_viejos`, `id_usuario`, `prioridad`, `descripcion`

    )

    VALUES (

        NOW(),

        'Modelos',

        'ELIMINAR',

        NULL,

        JSON_OBJECT('id_modelo', p_id_modelo, 'nombre_modelo', v_nombre_modelo_eliminar, 'id_marca', v_id_marca_eliminar),

        p_id_usuario_auditor,

        'alta',

        CONCAT('Se eliminó físicamente del sistema el modelo "', v_nombre_modelo_eliminar, '" (ID: ', p_id_modelo, ').')

    );



    COMMIT;

END$$

DROP PROCEDURE IF EXISTS `sp_eliminar_producto`$$
CREATE DEFINER=`root`@`localhost` PROCEDURE `sp_eliminar_producto` (IN `p_id_producto` INT, IN `p_id_usuario_auditor` INT)   BEGIN

    DECLARE v_nombre_producto_eliminar VARCHAR(255);

    DECLARE v_serial_producto_eliminar VARCHAR(15);



    -- MANEJADOR ESPECÍFICO PARA RESTRICCIÓN RELACIONAL (Error 1451)

    -- Si la cuenta ya está vinculada a pagos de facturas o compras, impide el borrado.

    DECLARE EXIT HANDLER FOR 1451

    BEGIN

        ROLLBACK;

        SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'Operación denegada: No se puede eliminar producto porque registra movimientos históricos en el sistema. Considere inhabilitarla.';

    END;



    -- Manejador de fallas generales

    DECLARE EXIT HANDLER FOR SQLEXCEPTION

    BEGIN

        ROLLBACK;

        SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'Error interno: No se pudo procesar la eliminación física del producto';

    END;



    START TRANSACTION;



    -- Bloqueo exclusivo de seguridad y extracción forense pre-mortem

    SELECT `nombre_producto`, `serial` INTO v_nombre_producto_eliminar, v_serial_producto_eliminar

    FROM `tbl_productos`

    WHERE `id_producto` = p_id_producto

    LIMIT 1 

    FOR UPDATE;



    -- Remoción física del registro

    DELETE FROM `tbl_productos`

    WHERE `id_producto` = p_id_producto;



    -- Envío síncrono a bitácora con prioridad ALTA

    INSERT INTO `casalai_seguridad`.`tbl_bitacora` (`fecha_hora`, `nombre_modulo`, `accion`, `datos_nuevos`, `datos_viejos`, `id_usuario`, `prioridad`, `descripcion`)

    VALUES (

        NOW(), 

        'Productos', 

        'ELIMINAR', 

        NULL, 

        JSON_OBJECT('id_producto', p_id_producto, 'nombre_producto', v_nombre_producto_eliminar, 'serial', v_serial_producto_eliminar), 

        p_id_usuario_auditor, 

        'alta', 

        CONCAT('Se eliminó físicamente del sistema el producto "', IFNULL(v_nombre_producto_eliminar, 'Desconocido'), '" (SERIAL: ', IFNULL(v_serial_producto_eliminar, 'Desconocido'), ').')

    );



    COMMIT;

END$$

DROP PROCEDURE IF EXISTS `sp_eliminar_proveedor`$$
CREATE DEFINER=`root`@`localhost` PROCEDURE `sp_eliminar_proveedor` (IN `p_id_proveedor` INT, IN `p_id_usuario_auditor` INT)   BEGIN

    DECLARE v_nombre_proveedor_eliminar VARCHAR(50);

    DECLARE v_rif_proveedor_eliminar VARCHAR(15);



    -- Manejo controlado de fallas de integridad referencial (Error MySQL 1451)

    DECLARE EXIT HANDLER FOR 1451

    BEGIN

        ROLLBACK;

        SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'Operación denegada: El proveedor registra dependencias o movimientos históricos en el inventario. Considere inhabilitarlo.';

    END;



    -- Manejador general

    DECLARE EXIT HANDLER FOR SQLEXCEPTION 

    BEGIN 

        ROLLBACK; 

        SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'Error interno: No se pudo completar la eliminación del proveedor.'; 

    END;



    SET TRANSACTION ISOLATION LEVEL REPEATABLE READ;

    START TRANSACTION;



    -- Bloqueo atómico pre-mortem para asegurar consistencia del registro a borrar

    SELECT `nombre_proveedor`, `rif_proveedor` 

    INTO v_nombre_proveedor_eliminar, v_rif_proveedor_eliminar

    FROM `tbl_proveedores`

    WHERE `id_proveedor` = p_id_proveedor

    LIMIT 1

    FOR UPDATE;



    -- Remoción física

    DELETE FROM `tbl_proveedores` WHERE `id_proveedor` = p_id_proveedor;



    -- Registro forense completo en bitácora de seguridad

    INSERT INTO `casalai_seguridad`.`tbl_bitacora` (

        `fecha_hora`, `nombre_modulo`, `accion`, `datos_nuevos`, `datos_viejos`, `id_usuario`, `prioridad`, `descripcion`

    ) VALUES (

        NOW(), 

        'Proveedores', 

        'ELIMINAR', 

        NULL, 

        JSON_OBJECT('id_proveedor', p_id_proveedor, 'nombre_proveedor', v_nombre_proveedor_eliminar, 'rif_proveedor', v_rif_proveedor_eliminar), 

        p_id_usuario_auditor, 

        'alta', 

        CONCAT('Se eliminó físicamente del sistema el proveedor "', IFNULL(v_nombre_proveedor_eliminar, 'Desconocido'), '" (RIF: ', IFNULL(v_rif_proveedor_eliminar, 'N/A'), ').')

    );



    COMMIT;

END$$

DROP PROCEDURE IF EXISTS `sp_listar_productos_compra_presencial`$$
CREATE DEFINER=`root`@`localhost` PROCEDURE `sp_listar_productos_compra_presencial` ()   BEGIN
    SELECT
        p.id_producto,
        p.nombre_producto,
        m.nombre_modelo,
        mar.nombre_marca,
        p.serial,
        p.precio
    FROM tbl_productos p
    INNER JOIN tbl_modelos m ON m.id_modelo = p.id_modelo
    INNER JOIN tbl_marcas mar ON mar.id_marca = m.id_marca
    ORDER BY p.nombre_producto, p.id_producto;
END$$

DROP PROCEDURE IF EXISTS `sp_modificar_categoria`$$
CREATE DEFINER=`root`@`localhost` PROCEDURE `sp_modificar_categoria` (IN `p_id_categoria` INT, IN `p_nuevo_nombre` VARCHAR(255), IN `p_caracteristicas` JSON, IN `p_id_usuario_auditor` INT)   BEGIN

    DECLARE v_nombre_actual VARCHAR(255);

    DECLARE v_tabla_antigua VARCHAR(255);

    DECLARE v_tabla_nueva VARCHAR(255);

    DECLARE v_datos_viejos JSON;

    DECLARE v_contador INT DEFAULT 0;

    DECLARE v_total_caracteristicas INT;

    DECLARE v_nombre_campo VARCHAR(255);

    DECLARE v_tipo_campo VARCHAR(50);

    DECLARE v_max_length INT;

    DECLARE v_max_length_raw JSON;

    DECLARE v_tipo_sql VARCHAR(100);

    DECLARE done INT DEFAULT FALSE;

    DECLARE v_column_name VARCHAR(255);

    DECLARE v_column_type VARCHAR(100);

    DECLARE v_column_exists INT;

    

    

    DECLARE cur_columns CURSOR FOR 

        SELECT COLUMN_NAME, COLUMN_TYPE 

        FROM INFORMATION_SCHEMA.COLUMNS 

        WHERE TABLE_SCHEMA = 'casalai_principal' 

        AND TABLE_NAME = v_tabla_antigua 

        AND COLUMN_NAME NOT IN ('id', 'id_producto');

    

    DECLARE CONTINUE HANDLER FOR NOT FOUND SET done = TRUE;

    

    

    DECLARE EXIT HANDLER FOR SQLEXCEPTION

    BEGIN

        GET DIAGNOSTICS CONDITION 1

        @sqlstate = RETURNED_SQLSTATE, @errno = MYSQL_ERRNO, @text = MESSAGE_TEXT;

        SET @error_message = CONCAT('Error interno: ', @text, ' (SQLSTATE: ', @sqlstate, ', Errno: ', @errno, ')');

        SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = @error_message;

    END;



    

    SELECT nombre_categoria INTO v_nombre_actual 

    FROM tbl_categoria 

    WHERE id_categoria = p_id_categoria;

    

    IF v_nombre_actual IS NULL THEN

        SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'Categor??a no encontrada';

    END IF;

    

    

    IF p_nuevo_nombre IS NULL OR TRIM(p_nuevo_nombre) = '' THEN

        SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'El nombre de la categor??a no puede estar vac??o';

    END IF;

    

    

    SET v_tabla_antigua = CONCAT('cat_', LOWER(REPLACE(v_nombre_actual, ' ', '_')));

    SET v_tabla_nueva = CONCAT('cat_', LOWER(REPLACE(p_nuevo_nombre, ' ', '_')));

    

    

    SET v_datos_viejos = JSON_OBJECT('id_categoria', p_id_categoria, 'nombre_categoria', v_nombre_actual, 'tabla', v_tabla_antigua);

    

    

    SET done = FALSE;

    OPEN cur_columns;

    

    read_loop: LOOP

        FETCH cur_columns INTO v_column_name, v_column_type;

        IF done THEN

            LEAVE read_loop;

        END IF;

        

        

        SET v_contador = 0;

        SET v_total_caracteristicas = JSON_LENGTH(p_caracteristicas);

        SET v_column_exists = 0;

        

        WHILE v_contador < v_total_caracteristicas DO

            SET v_nombre_campo = LOWER(REPLACE(JSON_UNQUOTE(JSON_EXTRACT(p_caracteristicas, CONCAT('$[', v_contador, '].nombre'))), ' ', '_'));

            

            IF v_nombre_campo = v_column_name THEN

                SET v_column_exists = 1;

            END IF;

            

            SET v_contador = v_contador + 1;

        END WHILE;

        

        

        IF v_column_exists = 0 THEN

            SET @drop_sql = CONCAT('ALTER TABLE `', v_tabla_antigua, '` DROP COLUMN `', v_column_name, '`');

            PREPARE stmt FROM @drop_sql;

            EXECUTE stmt;

            DEALLOCATE PREPARE stmt;

        END IF;

    END LOOP;

    

    CLOSE cur_columns;

    

    

    UPDATE tbl_categoria 

    SET nombre_categoria = p_nuevo_nombre 

    WHERE id_categoria = p_id_categoria;

    

    

    IF v_tabla_antigua != v_tabla_nueva THEN

        SET @rename_sql = CONCAT('RENAME TABLE `', v_tabla_antigua, '` TO `', v_tabla_nueva, '`');

        PREPARE stmt FROM @rename_sql;

        EXECUTE stmt;

        DEALLOCATE PREPARE stmt;

    END IF;

    

    

    SET v_total_caracteristicas = JSON_LENGTH(p_caracteristicas);

    SET v_contador = 0;

    

    WHILE v_contador < v_total_caracteristicas DO

        SET v_nombre_campo = LOWER(REPLACE(JSON_UNQUOTE(JSON_EXTRACT(p_caracteristicas, CONCAT('$[', v_contador, '].nombre'))), ' ', '_'));

        SET v_tipo_campo = JSON_UNQUOTE(JSON_EXTRACT(p_caracteristicas, CONCAT('$[', v_contador, '].tipo')));

        SET v_max_length_raw = JSON_EXTRACT(p_caracteristicas, CONCAT('$[', v_contador, '].max'));

        

        

        IF v_max_length_raw IS NULL THEN

            SET v_max_length = 255;

        ELSE

            

            SET v_max_length = CAST(JSON_UNQUOTE(v_max_length_raw) AS UNSIGNED);

            IF v_max_length = 0 OR v_max_length > 255 THEN

                SET v_max_length = 255;

            END IF;

        END IF;

        

        

        CASE v_tipo_campo

            WHEN 'int' THEN

                SET v_tipo_sql = 'INT';

            WHEN 'float' THEN

                SET v_tipo_sql = 'FLOAT';

            WHEN 'string' THEN

                SET v_tipo_sql = CONCAT('VARCHAR(', v_max_length, ')');

            ELSE

                SET v_tipo_sql = CONCAT('VARCHAR(', v_max_length, ')');

        END CASE;

        

        

        SELECT COUNT(*) INTO v_column_exists

        FROM INFORMATION_SCHEMA.COLUMNS 

        WHERE TABLE_SCHEMA = 'casalai_principal' 

        AND TABLE_NAME = v_tabla_nueva 

        AND COLUMN_NAME = v_nombre_campo;

        

        IF v_column_exists = 0 THEN

            

            SET @add_sql = CONCAT('ALTER TABLE `', v_tabla_nueva, '` ADD COLUMN `', v_nombre_campo, '` ', v_tipo_sql);

            PREPARE stmt FROM @add_sql;

            EXECUTE stmt;

            DEALLOCATE PREPARE stmt;

        ELSE

            

            SELECT COLUMN_TYPE INTO v_column_type

            FROM INFORMATION_SCHEMA.COLUMNS 

            WHERE TABLE_SCHEMA = 'casalai_principal' 

            AND TABLE_NAME = v_tabla_nueva 

            AND COLUMN_NAME = v_nombre_campo;

            

            

            IF v_column_type != v_tipo_sql THEN

                SET @modify_sql = CONCAT('ALTER TABLE `', v_tabla_nueva, '` MODIFY COLUMN `', v_nombre_campo, '` ', v_tipo_sql);

                PREPARE stmt FROM @modify_sql;

                EXECUTE stmt;

                DEALLOCATE PREPARE stmt;

            END IF;

        END IF;

        

        SET v_contador = v_contador + 1;

    END WHILE;

    

    

    INSERT INTO `casalai_seguridad`.`tbl_bitacora` (`fecha_hora`, `nombre_modulo`, `accion`, `datos_nuevos`, `datos_viejos`, `id_usuario`, `prioridad`, `descripcion`)

    VALUES (

        NOW(), 

        'Categor??as', 

        'MODIFICAR', 

        JSON_OBJECT('id_categoria', p_id_categoria, 'nombre_categoria', p_nuevo_nombre, 'tabla', v_tabla_nueva, 'caracteristicas', p_caracteristicas), 

        v_datos_viejos, 

        p_id_usuario_auditor,

        'media', 

        CONCAT('Se modific?? la categor??a: ', v_nombre_actual, ' -> ', p_nuevo_nombre)

    );

END$$

DROP PROCEDURE IF EXISTS `sp_modificar_cliente`$$
CREATE DEFINER=`root`@`localhost` PROCEDURE `sp_modificar_cliente` (IN `p_id_cliente` INT, IN `p_nombre` VARCHAR(400), IN `p_cedula` VARCHAR(10), IN `p_direccion` TEXT, IN `p_telefono` VARCHAR(400), IN `p_correo` VARCHAR(550), IN `p_activo` TINYINT, IN `p_id_usuario_auditor` INT)   BEGIN

    -- Declaración estricta de variables de respaldo histórico al inicio

    DECLARE v_nombre_viejo VARCHAR(255);

    DECLARE v_cedula_viejo VARCHAR(10);

    DECLARE v_direccion_viejo TEXT;

    DECLARE v_telefono_viejo VARCHAR(255);

    DECLARE v_correo_viejo VARCHAR(255);

    DECLARE v_activo_viejo TINYINT;



    -- Manejador general de excepciones

    DECLARE EXIT HANDLER FOR SQLEXCEPTION

    BEGIN

        ROLLBACK;

        SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'Error interno: No se pudieron actualizar los datos del cliente.';

    END;



    SET TRANSACTION ISOLATION LEVEL REPEATABLE READ;

    START TRANSACTION;



    -- Bloqueo exclusivo de fila y extracción del estado previo completo

    SELECT `nombre`, `cedula`, `direccion`, `telefono`, `correo`, `activo`

    INTO v_nombre_viejo, v_cedula_viejo, v_direccion_viejo, v_telefono_viejo, v_correo_viejo, v_activo_viejo

    FROM `tbl_clientes`

    WHERE `id_clientes` = p_id_cliente

    LIMIT 1 

    FOR UPDATE;



    -- Actualización física de la fila

    UPDATE `tbl_clientes` 

    SET `nombre` = p_nombre, 

        `cedula` = p_cedula, 

        `direccion` = p_direccion, 

        `telefono` = p_telefono, 

        `correo` = p_correo,

        `activo` = p_activo 

    WHERE `id_clientes` = p_id_cliente;



    -- Volcado síncrono a bitácora mapeando estados (JSON Viejo vs JSON Nuevo)

    INSERT INTO `casalai_seguridad`.`tbl_bitacora` (`fecha_hora`, `nombre_modulo`, `accion`, `datos_nuevos`, `datos_viejos`, `id_usuario`, `prioridad`, `descripcion`)

    VALUES (

        NOW(),

        'Clientes',

        'MODIFICAR',

        JSON_OBJECT('id_clientes', p_id_cliente, 'nombre', p_nombre, 'cedula', p_cedula, 'direccion', p_direccion, 'telefono', p_telefono, 'correo', p_correo, 'activo', p_activo),

        JSON_OBJECT('id_clientes', p_id_cliente, 'nombre', v_nombre_viejo, 'cedula', v_cedula_viejo, 'direccion', v_direccion_viejo, 'telefono', v_telefono_viejo, 'correo', v_correo_viejo, 'activo', v_activo_viejo),

        p_id_usuario_auditor, 

        'media',

        CONCAT('Se actualizaron los datos de contacto del cliente: ', p_nombre, '.')

    );



    COMMIT;

END$$

DROP PROCEDURE IF EXISTS `sp_modificar_cuenta`$$
CREATE DEFINER=`root`@`localhost` PROCEDURE `sp_modificar_cuenta` (IN `p_id_cuenta` INT, IN `p_nombre_banco` VARCHAR(500), IN `p_numero_cuenta` VARCHAR(25), IN `p_rif_cuenta` VARCHAR(15), IN `p_telefono_cuenta` VARCHAR(500), IN `p_correo_cuenta` VARCHAR(500), IN `p_metodos` SET('Pago Movil','Transferencia','Zelle','Efectivo','Efectivo $'), IN `p_id_usuario_auditor` INT)   BEGIN

    -- Agrupación estricta de declaraciones de variables al inicio del bloque

    DECLARE v_nombre_banco_viejo VARCHAR(500);

    DECLARE v_numero_cuenta_viejo VARCHAR(25);

    DECLARE v_rif_cuenta_viejo VARCHAR(15);

    DECLARE v_telefono_cuenta_viejo VARCHAR(500);

    DECLARE v_correo_cuenta_viejo VARCHAR(500);

    DECLARE v_metodos_viejo SET('Pago Movil','Transferencia','Zelle','Efectivo','Efectivo $');

    DECLARE v_estado_viejo ENUM('habilitado','inhabilitado');



    -- Manejador general de excepciones

    DECLARE EXIT HANDLER FOR SQLEXCEPTION

    BEGIN

        ROLLBACK;

        SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'Error interno: No se pudieron actualizar los datos de la cuenta.';

    END;



    SET TRANSACTION ISOLATION LEVEL REPEATABLE READ;

    START TRANSACTION;



    -- Bloqueo exclusivo de fila (FOR UPDATE) y extracción del estado histórico viejo

    SELECT `nombre_banco`, `numero_cuenta`, `rif_cuenta`, `telefono_cuenta`, `correo_cuenta`, `metodos`, `estado`

    INTO v_nombre_banco_viejo, v_numero_cuenta_viejo, v_rif_cuenta_viejo, v_telefono_cuenta_viejo, v_correo_cuenta_viejo, v_metodos_viejo, v_estado_viejo

    FROM `tbl_cuentas`

    WHERE `id_cuenta` = p_id_cuenta

    LIMIT 1 

    FOR UPDATE;



    -- Actualización física de la tupla

    UPDATE `tbl_cuentas` 

    SET `nombre_banco` = p_nombre_banco, 

        `numero_cuenta` = p_numero_cuenta, 

        `rif_cuenta` = p_rif_cuenta, 

        `telefono_cuenta` = p_telefono_cuenta, 

        `correo_cuenta` = p_correo_cuenta, 

        `metodos` = p_metodos 

    WHERE `id_cuenta` = p_id_cuenta;



    -- Volcado a bitácora mapeando los objetos JSON de estado antiguo y nuevo

    INSERT INTO `casalai_seguridad`.`tbl_bitacora` (`fecha_hora`, `nombre_modulo`, `accion`, `datos_nuevos`, `datos_viejos`, `id_usuario`, `prioridad`, `descripcion`)

    VALUES (

        NOW(),

        'Cuentas bancarias',

        'MODIFICAR',

        JSON_OBJECT('id_cuenta', p_id_cuenta, 'nombre_banco', p_nombre_banco, 'numero_cuenta', p_numero_cuenta, 'rif_cuenta', p_rif_cuenta, 'telefono_cuenta', p_telefono_cuenta, 'correo_cuenta', p_correo_cuenta, 'metodos', p_metodos, 'estado', v_estado_viejo),

        JSON_OBJECT('id_cuenta', p_id_cuenta, 'nombre_banco', v_nombre_banco_viejo, 'numero_cuenta', v_numero_cuenta_viejo, 'rif_cuenta', v_rif_cuenta_viejo, 'telefono_cuenta', v_telefono_cuenta_viejo, 'correo_cuenta', v_correo_cuenta_viejo, 'metodos', v_metodos_viejo, 'estado', v_estado_viejo),

        p_id_usuario_auditor, 

        'media',

        CONCAT('Se actualizaron los datos de la cuenta bancaria: ', p_nombre_banco, '.')

    );



    COMMIT;

END$$

DROP PROCEDURE IF EXISTS `sp_modificar_marca`$$
CREATE DEFINER=`root`@`localhost` PROCEDURE `sp_modificar_marca` (IN `p_id_marca` INT, IN `p_nombre_marca` VARCHAR(25), IN `p_id_usuario_auditor` INT)   BEGIN

    -- Variables para almacenar estados anteriores y validaciones

    DECLARE v_nombre_marca_viejo VARCHAR(25);



    DECLARE EXIT HANDLER FOR SQLEXCEPTION

    BEGIN

        ROLLBACK;

        SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'Error al modificar la marca. Cambios revertidos.';

    END;



    SET TRANSACTION ISOLATION LEVEL REPEATABLE READ;

    START TRANSACTION;



    SELECT `nombre_marca` INTO v_nombre_marca_viejo 

    FROM `tbl_marcas` 

    WHERE `id_marca` = p_id_marca 

    FOR UPDATE;



    -- Actualización efectiva del registro

    UPDATE `tbl_marcas` 

    SET `nombre_marca` = p_nombre_marca 

    WHERE `id_marca` = p_id_marca;



    -- Registro detallado en bitácora mapeando el estado de antes y después

    INSERT INTO `casalai_seguridad`.`tbl_bitacora` (

        `fecha_hora`, `nombre_modulo`, `accion`, `datos_nuevos`, `datos_viejos`, `id_usuario`, `prioridad`, `descripcion`

    )

    VALUES (

        NOW(),

        'Marcas',

        'MODIFICAR',

        JSON_OBJECT('id_marca', p_id_marca, 'nombre_marca', p_nombre_marca),

        JSON_OBJECT('id_marca', p_id_marca, 'nombre_marca', v_nombre_marca_viejo),

        p_id_usuario_auditor,

        'media',

        CONCAT('Se modificó la marca con ID ', p_id_marca, '. Nombre anterior: "', v_nombre_marca_viejo, '", Nombre nuevo: "', p_nombre_marca, '".')

    );



    COMMIT;

END$$

DROP PROCEDURE IF EXISTS `sp_modificar_modelo`$$
CREATE DEFINER=`root`@`localhost` PROCEDURE `sp_modificar_modelo` (IN `p_id_modelo` INT, IN `p_nombre_modelo` VARCHAR(25), IN `p_id_marca` INT, IN `p_id_usuario_auditor` INT)   BEGIN

    DECLARE v_nombre_modelo_viejo VARCHAR(25);

    DECLARE v_id_marca_viejo INT;



    DECLARE EXIT HANDLER FOR SQLEXCEPTION

    BEGIN

        ROLLBACK;

        SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'Error interno en el servidor de datos al modificar el modelo.';

    END;



    SET TRANSACTION ISOLATION LEVEL REPEATABLE READ;

    START TRANSACTION;



    -- CONCURRENCIA: Bloqueo de fila exclusivo para evitar lecturas sucias o sobreescritura asíncrona

    SELECT `nombre_modelo`, `id_marca` INTO v_nombre_modelo_viejo, v_id_marca_viejo

    FROM `tbl_modelos` 

    WHERE `id_modelo` = p_id_modelo 

    FOR UPDATE;



    -- Actualización de los campos

    UPDATE `tbl_modelos` 

    SET `nombre_modelo` = p_nombre_modelo, 

        `id_marca` = p_id_marca 

    WHERE `id_modelo` = p_id_modelo;



    -- Registro en la bitácora guardando estados anteriores y nuevos

    INSERT INTO `casalai_seguridad`.`tbl_bitacora` (

        `fecha_hora`, `nombre_modulo`, `accion`, `datos_nuevos`, `datos_viejos`, `id_usuario`, `prioridad`, `descripcion`

    )

    VALUES (

        NOW(),

        'Modelos',

        'MODIFICAR',

        JSON_OBJECT('id_modelo', p_id_modelo, 'nombre_modelo', p_nombre_modelo, 'id_marca', p_id_marca),

        JSON_OBJECT('id_modelo', p_id_modelo, 'nombre_modelo', v_nombre_modelo_viejo, 'id_marca', v_id_marca_viejo),

        p_id_usuario_auditor,

        'media',

        CONCAT('Se modificó el modelo con ID ', p_id_modelo, '. Nombre anterior: "', v_nombre_modelo_viejo, '", Nombre nuevo: "', p_nombre_modelo, '".')

    );



    COMMIT;

END$$

DROP PROCEDURE IF EXISTS `sp_modificar_producto`$$
CREATE DEFINER=`root`@`localhost` PROCEDURE `sp_modificar_producto` (IN `p_id_producto` INT, IN `p_serial` VARCHAR(20), IN `p_nombre_producto` VARCHAR(20), IN `p_descripcion_producto` VARCHAR(255), IN `p_id_modelo` INT(11), IN `p_stock` INT(3), IN `p_stock_minimo` INT(3), IN `p_stock_maximo` INT(3), IN `p_clausula_garantia` VARCHAR(255), IN `p_precio` FLOAT(10,2), IN `p_estado` VARCHAR(20), IN `p_nombre_categoria` VARCHAR(20), IN `p_id_usuario_auditor` INT, IN `p_caracteristicas` JSON, IN `p_imagen` VARCHAR(255), OUT `p_resultado` INT)   BEGIN

    DECLARE v_id_categoria INT;

    DECLARE v_nombre_categoria_normalizado VARCHAR(50);

    DECLARE v_nombre_tabla_caracteristicas VARCHAR(100);

    DECLARE v_nombre_categoria_actual VARCHAR(50);

    DECLARE v_nombre_tabla_caracteristicas_actual VARCHAR(100);



    -- Manejador de excepciones simplificado

    DECLARE EXIT HANDLER FOR SQLEXCEPTION

    BEGIN

        ROLLBACK;

        SET p_resultado = 0;

        RESIGNAL;

    END;



    START TRANSACTION;

    

    SET v_nombre_categoria_normalizado = LOWER(TRIM(p_nombre_categoria));

    

    SET v_id_categoria = (SELECT id_categoria FROM tbl_categoria WHERE LOWER(TRIM(nombre_categoria)) = v_nombre_categoria_normalizado LIMIT 1);



    IF v_id_categoria IS NULL THEN

        SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'La categoría especificada no existe.';

    END IF;



    -- Obtener categoría actual del producto

    SELECT c.nombre_categoria INTO v_nombre_categoria_actual

    FROM tbl_productos p

    LEFT JOIN tbl_categoria c ON p.id_categoria = c.id_categoria

    WHERE p.id_producto = p_id_producto;



    -- Si la categoría cambió, eliminar de la tabla anterior

    IF v_nombre_categoria_actual IS NOT NULL AND v_nombre_categoria_actual != v_nombre_categoria_normalizado THEN

        SET v_nombre_tabla_caracteristicas_actual = CONCAT('cat_', REPLACE(LOWER(v_nombre_categoria_actual), ' ', '_'));

        

        IF EXISTS (

            SELECT 1 FROM information_schema.tables 

            WHERE table_schema = DATABASE() 

            AND table_name = v_nombre_tabla_caracteristicas_actual

        ) THEN

            SET @sql = CONCAT('DELETE FROM ', v_nombre_tabla_caracteristicas_actual, ' WHERE id_producto = ', p_id_producto);

            PREPARE stmt FROM @sql;

            EXECUTE stmt;

            DEALLOCATE PREPARE stmt;

        END IF;

    END IF;



    -- Actualizar producto principal

    UPDATE tbl_productos 

    SET serial = p_serial,

        nombre_producto = p_nombre_producto,

        descripcion_producto = p_descripcion_producto,

        id_modelo = p_id_modelo,

        id_categoria = v_id_categoria,

        stock = p_stock,

        stock_minimo = p_stock_minimo,

        stock_maximo = p_stock_maximo,

        clausula_garantia = p_clausula_garantia,

        precio = p_precio,

        estado = p_estado,

        imagen = p_imagen

    WHERE id_producto = p_id_producto;



    -- Insertar o actualizar características en la nueva tabla de categoría

    SET v_nombre_tabla_caracteristicas = CONCAT('cat_', REPLACE(v_nombre_categoria_normalizado, ' ', '_'));

    

    IF EXISTS (

        SELECT 1 FROM information_schema.tables 

        WHERE table_schema = DATABASE() 

        AND table_name = v_nombre_tabla_caracteristicas

    ) THEN

        IF p_caracteristicas IS NOT NULL AND JSON_LENGTH(p_caracteristicas) > 0 THEN

            -- Verificar si ya existe registro de características

            SET @sql = CONCAT('SELECT COUNT(*) FROM ', v_nombre_tabla_caracteristicas, ' WHERE id_producto = ', p_id_producto);

            PREPARE stmt FROM @sql;

            EXECUTE stmt;

            DEALLOCATE PREPARE stmt;

            

            -- Usar la variable de sesión para obtener el resultado

            SET @existe = FOUND_ROWS();

            

            IF @existe > 0 THEN

                -- Actualizar características existentes

                SET @sql = CONCAT('UPDATE ', v_nombre_tabla_caracteristicas, ' SET ');

                

                SET @keys = JSON_KEYS(p_caracteristicas);

                SET @key_count = JSON_LENGTH(@keys);

                SET @i = 0;

                

                WHILE @i < @key_count DO

                    SET @key = JSON_UNQUOTE(JSON_EXTRACT(@keys, CONCAT('$[', @i, ']')));

                    SET @value = JSON_UNQUOTE(JSON_EXTRACT(p_caracteristicas, CONCAT('$.', @key)));

                    

                    IF @i > 0 THEN

                        SET @sql = CONCAT(@sql, ', ');

                    END IF;

                    

                    SET @sql = CONCAT(@sql, @key, ' = ', QUOTE(@value));

                    

                    SET @i = @i + 1;

                END WHILE;

                

                SET @sql = CONCAT(@sql, ' WHERE id_producto = ', p_id_producto);

                PREPARE stmt FROM @sql;

                EXECUTE stmt;

                DEALLOCATE PREPARE stmt;

            ELSE

                -- Insertar nuevas características

                SET @sql = CONCAT('INSERT INTO ', v_nombre_tabla_caracteristicas, ' SET id_producto = ', p_id_producto);

                

                SET @keys = JSON_KEYS(p_caracteristicas);

                SET @key_count = JSON_LENGTH(@keys);

                SET @i = 0;

                

                WHILE @i < @key_count DO

                    SET @key = JSON_UNQUOTE(JSON_EXTRACT(@keys, CONCAT('$[', @i, ']')));

                    SET @value = JSON_UNQUOTE(JSON_EXTRACT(p_caracteristicas, CONCAT('$.', @key)));

                    

                    SET @sql = CONCAT(@sql, ', ', @key, ' = ', QUOTE(@value));

                    

                    SET @i = @i + 1;

                END WHILE;

                

                PREPARE stmt FROM @sql;

                EXECUTE stmt;

                DEALLOCATE PREPARE stmt;

            END IF;

        ELSE

            -- Asegurar que exista un registro aunque no haya características

            SET @sql = CONCAT('INSERT IGNORE INTO ', v_nombre_tabla_caracteristicas, ' (id_producto) VALUES (', p_id_producto, ')');

            PREPARE stmt FROM @sql;

            EXECUTE stmt;

            DEALLOCATE PREPARE stmt;

        END IF;

    END IF;



    INSERT INTO casalai_seguridad.tbl_bitacora (fecha_hora, nombre_modulo, accion, datos_nuevos, datos_viejos, id_usuario, prioridad, descripcion)

    VALUES (

        NOW(), 

        'Productos', 

        'MODIFICAR', 

        JSON_OBJECT('id_producto', p_id_producto, 'serial', p_serial, 'nombre_producto', p_nombre_producto, 'descripcion_producto', p_descripcion_producto, 'id_modelo', p_id_modelo, 'id_categoria', v_id_categoria, 'stock', p_stock, 'stock_minimo', p_stock_minimo, 'stock_maximo', p_stock_maximo, 'clausula_garantia', p_clausula_garantia, 'precio', p_precio, 'estado', p_estado, 'caracteristicas', p_caracteristicas, 'imagen', p_imagen), 

        NULL, 

        p_id_usuario_auditor,

        'media', 

        CONCAT('Se modificó el producto: ', p_nombre_producto, ' (ID: ', p_id_producto, ', Serial: ', p_serial, ', Categoría: ', p_nombre_categoria, ')')

    );



    COMMIT;

    SET p_resultado = 1;

END$$

DROP PROCEDURE IF EXISTS `sp_modificar_proveedor`$$
CREATE DEFINER=`root`@`localhost` PROCEDURE `sp_modificar_proveedor` (IN `p_id_proveedor` INT, IN `p_nombre_proveedor` VARCHAR(2048), IN `p_rif_proveedor` VARCHAR(15), IN `p_nombre_representante` VARCHAR(2048), IN `p_rif_representante` VARCHAR(15), IN `p_correo_proveedor` VARCHAR(2048), IN `p_direccion_proveedor` VARCHAR(2048), IN `p_telefono_1` VARCHAR(2048), IN `p_telefono_2` VARCHAR(2048), IN `p_observacion` TEXT, IN `p_id_usuario_auditor` INT)   BEGIN

    -- Variables para la extracción forense de los datos anteriores

    DECLARE v_nombre_proveedor_viejo VARCHAR(2048);

    DECLARE v_rif_proveedor_viejo VARCHAR(15);

    DECLARE v_nombre_representante_viejo VARCHAR(2048);

    DECLARE v_rif_representante_viejo VARCHAR(15);

    DECLARE v_correo_proveedor_viejo VARCHAR(2048);

    DECLARE v_direccion_proveedor_viejo VARCHAR(2048);

    DECLARE v_telefono_1_viejo VARCHAR(2048);

    DECLARE v_telefono_2_viejo VARCHAR(2048);

    DECLARE v_observacion_viejo TEXT;

    DECLARE v_estado_viejo ENUM('habilitado','inhabilitado');



    DECLARE EXIT HANDLER FOR SQLEXCEPTION 

    BEGIN 

        ROLLBACK; 

        SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'Error interno: No se pudieron guardar los cambios del proveedor.'; 

    END;



    SET TRANSACTION ISOLATION LEVEL REPEATABLE READ;

    START TRANSACTION;



    -- Bloqueo exclusivo de la fila (X-Lock) para resguardar la consistencia y capturar datos viejos

    SELECT 

        `nombre_proveedor`, `rif_proveedor`, `nombre_representante`, `rif_representante`, 

        `correo_proveedor`, `direccion_proveedor`, `telefono_1`, `telefono_2`, `observacion`, `estado`

    INTO 

        v_nombre_proveedor_viejo, v_rif_proveedor_viejo, v_nombre_representante_viejo, v_rif_representante_viejo, 

        v_correo_proveedor_viejo, v_direccion_proveedor_viejo, v_telefono_1_viejo, v_telefono_2_viejo, v_observacion_viejo, v_estado_viejo

    FROM `tbl_proveedores` 

    WHERE `id_proveedor` = p_id_proveedor 

    LIMIT 1 

    FOR UPDATE;



    -- Ejecución de la actualización física

    UPDATE `tbl_proveedores` SET 

        `nombre_proveedor` = p_nombre_proveedor,

        `rif_proveedor` = p_rif_proveedor,

        `nombre_representante` = p_nombre_representante,

        `rif_representante` = p_rif_representante,

        `correo_proveedor` = p_correo_proveedor,

        `direccion_proveedor` = p_direccion_proveedor,

        `telefono_1` = p_telefono_1,

        `telefono_2` = p_telefono_2,

        `observacion` = p_observacion

    WHERE `id_proveedor` = p_id_proveedor;



    -- Inserción en bitácora mapeando los cambios en formato JSON

    INSERT INTO `casalai_seguridad`.`tbl_bitacora` (

        `fecha_hora`, `nombre_modulo`, `accion`, `datos_nuevos`, `datos_viejos`, `id_usuario`, `prioridad`, `descripcion`

    ) VALUES (

        NOW(), 

        'Proveedores', 

        'MODIFICAR', 

        JSON_OBJECT(

            'id_proveedor', p_id_proveedor, 'nombre_proveedor', p_nombre_proveedor, 'rif_proveedor', p_rif_proveedor,

            'nombre_representante', p_nombre_representante, 'rif_representante', p_rif_representante,

            'correo_proveedor', p_correo_proveedor, 'direccion_proveedor', p_direccion_proveedor,

            'telefono_1', p_telefono_1, 'telefono_2', p_telefono_2, 'observacion', p_observacion, 'estado', v_estado_viejo

        ), 

        JSON_OBJECT(

            'id_proveedor', p_id_proveedor, 'nombre_proveedor', v_nombre_proveedor_viejo, 'rif_proveedor', v_rif_proveedor_viejo,

            'nombre_representante', v_nombre_representante_viejo, 'rif_representante', v_rif_representante_viejo,

            'correo_proveedor', v_correo_proveedor_viejo, 'direccion_proveedor', v_direccion_proveedor_viejo,

            'telefono_1', v_telefono_1_viejo, 'telefono_2', v_telefono_2_viejo, 'observacion', v_observacion_viejo, 'estado', v_estado_viejo

        ), 

        p_id_usuario_auditor, 

        'media', 

        CONCAT('Se actualizaron los datos comerciales del proveedor: "', p_nombre_proveedor, '" (ID: ', p_id_proveedor, ').')

    );



    COMMIT;

END$$

DROP PROCEDURE IF EXISTS `sp_obtener_cliente_por_id`$$
CREATE DEFINER=`root`@`localhost` PROCEDURE `sp_obtener_cliente_por_id` (IN `p_id_cliente` INT)   BEGIN

    -- Manejador de fallas generales con mensaje personalizado

    DECLARE EXIT HANDLER FOR SQLEXCEPTION

    BEGIN

        SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'Error interno: No se pudo obtener la información del cliente.';

    END;



    SELECT * FROM `tbl_clientes` 

    WHERE `id_clientes` = p_id_cliente

    LIMIT 1

    FOR UPDATE;

END$$

DROP PROCEDURE IF EXISTS `sp_obtener_cuenta_por_id`$$
CREATE DEFINER=`root`@`localhost` PROCEDURE `sp_obtener_cuenta_por_id` (IN `p_id_cuenta` INT)   BEGIN

    -- Manejador de fallas generales con mensaje personalizado

    DECLARE EXIT HANDLER FOR SQLEXCEPTION

    BEGIN

        SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'Error interno: No se pudo obtener la información de la cuenta bancaria.';

    END;



    SELECT * FROM `tbl_cuentas` 

    WHERE `id_cuenta` = p_id_cuenta

    LIMIT 1

    FOR UPDATE;

END$$

DROP PROCEDURE IF EXISTS `sp_obtener_despacho_por_id`$$
CREATE DEFINER=`root`@`localhost` PROCEDURE `sp_obtener_despacho_por_id` (IN `p_id_despacho` INT)   BEGIN

    SELECT 

        r.id_despachos,

        r.fecha_despacho AS fecha,

        r.tipocompra,

        r.estado,

        r.id_clientes,

        c.nombre AS nombre_cliente,

        c.cedula AS cedula_cliente,

        SUM(d.cantidad) AS total_productos,

        SUM(d.cantidad * p.precio) AS valor_total

    FROM tbl_despachos AS r

    INNER JOIN tbl_despacho_detalle AS d ON d.id_despacho = r.id_despachos

    INNER JOIN tbl_clientes AS c ON c.id_clientes = r.id_clientes

    INNER JOIN tbl_productos AS p ON p.id_producto = d.id_producto

    WHERE r.id_despachos = p_id_despacho AND r.activo = 1

    GROUP BY r.id_despachos, r.fecha_despacho, r.tipocompra, r.estado, c.nombre, c.cedula;

END$$

DROP PROCEDURE IF EXISTS `sp_obtener_detalle_despacho`$$
CREATE DEFINER=`root`@`localhost` PROCEDURE `sp_obtener_detalle_despacho` (IN `p_id_despacho` INT)   BEGIN

    SELECT 

        p.id_producto AS codigo,

        p.nombre_producto AS producto,

        m.nombre_modelo AS modelo,

        mar.nombre_marca AS marca,

        p.serial,

        d.cantidad,

        d.id_detalle AS id_detalle,

        p.precio AS precio_unitario,

        (d.cantidad * p.precio) AS subtotal

    FROM tbl_despacho_detalle AS d

    INNER JOIN tbl_productos AS p ON p.id_producto = d.id_producto

    INNER JOIN tbl_modelos AS m ON p.id_modelo = m.id_modelo

    INNER JOIN tbl_marcas AS mar ON m.id_marca = mar.id_marca

    WHERE d.id_despacho = p_id_despacho;

END$$

DROP PROCEDURE IF EXISTS `sp_obtener_marca_por_id`$$
CREATE DEFINER=`root`@`localhost` PROCEDURE `sp_obtener_marca_por_id` (IN `p_id_marca` INT)   BEGIN

    -- Manejador de fallas generales con mensaje personalizado

    DECLARE EXIT HANDLER FOR SQLEXCEPTION

    BEGIN

        SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'Error interno: No se pudo obtener la información de la marca.';

    END;



    SELECT * FROM `tbl_marcas` 

    WHERE `id_marca` = p_id_marca

    LIMIT 1

    FOR UPDATE;

END$$

DROP PROCEDURE IF EXISTS `sp_obtener_modelo_por_id`$$
CREATE DEFINER=`root`@`localhost` PROCEDURE `sp_obtener_modelo_por_id` (IN `p_id_modelo` INT)   BEGIN

    SELECT 

        mo.`id_modelo`, 

        mo.`nombre_modelo`, 

        mo.`id_marca`,

        ma.`nombre_marca`

    FROM `tbl_modelos` mo

    LEFT JOIN `tbl_marcas` ma ON mo.`id_marca` = ma.`id_marca`

    WHERE mo.`id_modelo` = p_id_modelo

    LIMIT 1

    FOR UPDATE;

END$$

DROP PROCEDURE IF EXISTS `sp_obtener_orden_despacho_por_id`$$
CREATE DEFINER=`root`@`localhost` PROCEDURE `sp_obtener_orden_despacho_por_id` (IN `p_id_orden` INT)   BEGIN

    DECLARE EXIT HANDLER FOR SQLEXCEPTION 

    BEGIN 

        SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'Error interno: No se encontró la orden de despacho solicitada.'; 

    END;



    SELECT * FROM tbl_orden_despachos 

    WHERE id_orden_despachos = p_id_orden 

    LIMIT 1

    FOR UPDATE;

END$$

DROP PROCEDURE IF EXISTS `sp_obtener_productos_factura_despacho`$$
CREATE DEFINER=`root`@`localhost` PROCEDURE `sp_obtener_productos_factura_despacho` (IN `p_id_factura` INT)   BEGIN

    DECLARE EXIT HANDLER FOR SQLEXCEPTION 

    BEGIN 

        SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'Error interno: No se pudieron extraer los productos del despacho.'; 

    END;



    SELECT 

        p.imagen,

        p.id_producto AS codigo,

        p.nombre_producto AS producto,

        m.nombre_modelo AS modelo,

        mar.nombre_marca AS marca,

        p.serial,

        d.cantidad,

        d.id AS id_detalle,

        p.precio AS precio_unitario,

        (d.cantidad * p.precio) AS subtotal

    FROM tbl_factura_detalle AS d

    INNER JOIN tbl_productos AS p ON p.id_producto = d.id_producto

    INNER JOIN tbl_modelos AS m ON p.id_modelo = m.id_modelo

    INNER JOIN tbl_marcas AS mar ON m.id_marca = mar.id_marca

    WHERE d.factura_id = p_id_factura;

END$$

DROP PROCEDURE IF EXISTS `sp_obtener_productos_recepcion`$$
CREATE DEFINER=`root`@`localhost` PROCEDURE `sp_obtener_productos_recepcion` (IN `p_id_recepcion` INT)   BEGIN

    SELECT p.id_producto AS codigo, p.nombre_producto AS nombre_producto,

           m.nombre_modelo AS modelo, mar.nombre_marca AS marca, p.serial,

           d.cantidad, d.costo

    FROM tbl_detalle_recepcion_productos d

    INNER JOIN tbl_productos p ON p.id_producto = d.id_producto

    INNER JOIN tbl_modelos m ON m.id_modelo = p.id_modelo

    INNER JOIN tbl_marcas mar ON mar.id_marca = m.id_marca

    WHERE d.id_recepcion = p_id_recepcion

    ORDER BY d.id_detalle_recepcion_productos;

END$$

DROP PROCEDURE IF EXISTS `sp_obtener_proveedor_por_id`$$
CREATE DEFINER=`root`@`localhost` PROCEDURE `sp_obtener_proveedor_por_id` (IN `p_id_proveedor` INT)   BEGIN

    DECLARE EXIT HANDLER FOR SQLEXCEPTION 

    BEGIN 

        SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'Error interno: No se pudo extraer la información del proveedor solicitado.'; 

    END;



    -- Consulta unitaria limpia

    SELECT * FROM `tbl_proveedores`

    WHERE `id_proveedor` = p_id_proveedor

    LIMIT 1 FOR UPDATE;

END$$

DROP PROCEDURE IF EXISTS `sp_obtener_recepcion_por_correlativo`$$
CREATE DEFINER=`root`@`localhost` PROCEDURE `sp_obtener_recepcion_por_correlativo` (IN `p_correlativo` VARCHAR(255))   BEGIN

    SELECT r.id_recepcion, r.id_proveedor, p.nombre_proveedor, r.fecha, r.correlativo, r.estado,

           (SELECT COALESCE(SUM(d.cantidad * d.costo), 0)

            FROM tbl_detalle_recepcion_productos d WHERE d.id_recepcion = r.id_recepcion) AS costo_inversion,

           r.subtotal_factura, r.porcentaje_iva, r.monto_iva, r.total_factura

    FROM tbl_recepcion_productos r

    INNER JOIN tbl_proveedores p ON p.id_proveedor = r.id_proveedor

    WHERE r.correlativo = p_correlativo

    ORDER BY r.id_recepcion DESC

    LIMIT 1;

END$$

DROP PROCEDURE IF EXISTS `sp_obtener_ultima_recepcion`$$
CREATE DEFINER=`root`@`localhost` PROCEDURE `sp_obtener_ultima_recepcion` ()   BEGIN

    SELECT r.id_recepcion, r.id_proveedor, p.nombre_proveedor, r.fecha, r.correlativo, r.estado,

           (SELECT COALESCE(SUM(d.cantidad * d.costo), 0)

            FROM tbl_detalle_recepcion_productos d WHERE d.id_recepcion = r.id_recepcion) AS costo_inversion,

           r.subtotal_factura, r.porcentaje_iva, r.monto_iva, r.total_factura

    FROM tbl_recepcion_productos r

    INNER JOIN tbl_proveedores p ON p.id_proveedor = r.id_proveedor

    ORDER BY r.id_recepcion DESC

    LIMIT 1;

END$$

DROP PROCEDURE IF EXISTS `sp_registrar_categoria`$$
CREATE DEFINER=`root`@`localhost` PROCEDURE `sp_registrar_categoria` (IN `p_nombre_categoria` VARCHAR(255), IN `p_caracteristicas` JSON, IN `p_id_usuario_auditor` INT)   BEGIN

    DECLARE v_nuevo_id_categoria INT;

    DECLARE v_nombre_tabla VARCHAR(255);

    DECLARE v_sql_create TEXT;

    DECLARE v_contador INT DEFAULT 0;

    DECLARE v_total_caracteristicas INT;

    DECLARE v_nombre_campo VARCHAR(255);

    DECLARE v_tipo_campo VARCHAR(50);

    DECLARE v_max_length INT;

    DECLARE v_max_length_raw JSON;

    

    DECLARE EXIT HANDLER FOR SQLEXCEPTION

    BEGIN

        GET DIAGNOSTICS CONDITION 1

        @sqlstate = RETURNED_SQLSTATE, @errno = MYSQL_ERRNO, @text = MESSAGE_TEXT;

        SET @error_message = CONCAT('Error interno: ', @text, ' (SQLSTATE: ', @sqlstate, ', Errno: ', @errno, ')');

        SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = @error_message;

    END;



    SET v_nombre_tabla = CONCAT('cat_', LOWER(REPLACE(p_nombre_categoria, ' ', '_')));



    INSERT INTO `tbl_categoria` (`nombre_categoria`)

    VALUES (p_nombre_categoria);



    SET v_nuevo_id_categoria = LAST_INSERT_ID();



    SET v_sql_create = CONCAT('CREATE TABLE IF NOT EXISTS `', v_nombre_tabla, '` (

        id INT AUTO_INCREMENT PRIMARY KEY,

        id_producto INT NOT NULL,');

    

    SET v_total_caracteristicas = JSON_LENGTH(p_caracteristicas);

    

    WHILE v_contador < v_total_caracteristicas DO

        SET v_nombre_campo = LOWER(REPLACE(JSON_UNQUOTE(JSON_EXTRACT(p_caracteristicas, CONCAT('$[', v_contador, '].nombre'))), ' ', '_'));

        SET v_tipo_campo = JSON_UNQUOTE(JSON_EXTRACT(p_caracteristicas, CONCAT('$[', v_contador, '].tipo')));

        SET v_max_length_raw = JSON_EXTRACT(p_caracteristicas, CONCAT('$[', v_contador, '].max'));

        

        IF v_max_length_raw IS NULL THEN

            SET v_max_length = 255;

        ELSE

            SET v_max_length = CAST(JSON_UNQUOTE(v_max_length_raw) AS UNSIGNED);

            IF v_max_length = 0 OR v_max_length > 255 THEN

                SET v_max_length = 255;

            END IF;

        END IF;

        

        CASE v_tipo_campo

            WHEN 'int' THEN

                SET v_sql_create = CONCAT(v_sql_create, CONCAT(' `', v_nombre_campo, '` INT,'));

            WHEN 'float' THEN

                SET v_sql_create = CONCAT(v_sql_create, CONCAT(' `', v_nombre_campo, '` FLOAT,'));

            WHEN 'string' THEN

                SET v_sql_create = CONCAT(v_sql_create, CONCAT(' `', v_nombre_campo, '` VARCHAR(', v_max_length, '),'));

        END CASE;

        

        SET v_contador = v_contador + 1;

    END WHILE;

    

    SET v_sql_create = CONCAT(LEFT(v_sql_create, LENGTH(v_sql_create) - 1), 

        ', FOREIGN KEY (id_producto) REFERENCES tbl_productos(id_producto) ON DELETE CASCADE

    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;');

    

    SET @sql = v_sql_create;

    PREPARE stmt FROM @sql;

    EXECUTE stmt;

    DEALLOCATE PREPARE stmt;



    INSERT INTO `casalai_seguridad`.`tbl_bitacora` (`fecha_hora`, `nombre_modulo`, `accion`, `datos_nuevos`, `datos_viejos`, `id_usuario`, `prioridad`, `descripcion`)

    VALUES (

        NOW(), 

        'Categor??as', 

        'INCLUIR', 

        JSON_OBJECT('id_categoria', v_nuevo_id_categoria, 'nombre_categoria', p_nombre_categoria, 'tabla', v_nombre_tabla, 'caracteristicas', p_caracteristicas), 

        NULL, 

        p_id_usuario_auditor,

        'media', 

        CONCAT('Se incluy?? una nueva categor??a en el sistema: ', p_nombre_categoria)

    );

END$$

DROP PROCEDURE IF EXISTS `sp_registrar_cliente`$$
CREATE DEFINER=`root`@`localhost` PROCEDURE `sp_registrar_cliente` (IN `p_nombre` VARCHAR(400), IN `p_cedula` VARCHAR(10), IN `p_direccion` TEXT, IN `p_telefono` VARCHAR(400), IN `p_correo` VARCHAR(550), IN `p_activo` TINYINT(1), IN `p_id_usuario_auditor` INT)   BEGIN

    DECLARE v_nuevo_id_cliente INT;



    -- Manejador general de excepciones

    DECLARE EXIT HANDLER FOR SQLEXCEPTION

    BEGIN

        ROLLBACK;

        SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'Error interno: No se pudo procesar el registro del cliente.';

    END;



    SET TRANSACTION ISOLATION LEVEL REPEATABLE READ;

    START TRANSACTION;



    -- Inserción física (Por defecto inicia activo = 1)

    INSERT INTO `tbl_clientes` (`nombre`, `cedula`, `direccion`, `telefono`, `correo`, `activo`)

    VALUES (p_nombre, p_cedula, p_direccion, p_telefono, p_correo, 1);



    -- Captura síncrona del ID asignado

    SET v_nuevo_id_cliente = LAST_INSERT_ID();



    -- Auditoría atómica en bitácora

    INSERT INTO `casalai_seguridad`.`tbl_bitacora` (`fecha_hora`, `nombre_modulo`, `accion`, `datos_nuevos`, `datos_viejos`, `id_usuario`, `prioridad`, `descripcion`)

    VALUES (

        NOW(), 

        'Clientes', 

        'INCLUIR', 

        JSON_OBJECT('id_clientes', v_nuevo_id_cliente, 'nombre', p_nombre, 'cedula', p_cedula, 'correo', p_correo, 'activo', 1), 

        NULL, 

        p_id_usuario_auditor,

        'media', 

        CONCAT('Se incluyó un nuevo cliente en el sistema: ', p_nombre, ' (C.I: ', p_cedula, ')')

    );



    COMMIT;

END$$

DROP PROCEDURE IF EXISTS `sp_registrar_compra_presencial`$$
CREATE DEFINER=`root`@`localhost` PROCEDURE `sp_registrar_compra_presencial` (IN `p_id_cliente` INT, IN `p_productos` JSON, IN `p_pagos` JSON, IN `p_fecha` DATE, IN `p_id_usuario_auditor` INT, OUT `p_resultado` JSON)   BEGIN
    -- Declaración de variables
    DECLARE v_id_despacho INT;
    DECLARE v_id_factura INT;
    DECLARE v_monto_total DECIMAL(10,2) DEFAULT 0;
    DECLARE v_descripcion TEXT DEFAULT 'Venta: ';
    DECLARE v_contador INT DEFAULT 0;
    DECLARE v_total_productos INT;
    DECLARE v_total_pagos INT;
    DECLARE v_id_producto INT;
    DECLARE v_cantidad INT;
    DECLARE v_precio DECIMAL(10,2);
    DECLARE v_nombre_producto VARCHAR(255);
    DECLARE v_nombre_modelo VARCHAR(255);
    DECLARE v_nombre_marca VARCHAR(255);
    DECLARE v_serial VARCHAR(100);
    DECLARE v_subtotal DECIMAL(10,2);
    DECLARE v_nombre_cliente VARCHAR(255);
    DECLARE v_cedula VARCHAR(50);
    DECLARE v_telefono VARCHAR(50);
    DECLARE v_correo VARCHAR(255);
    DECLARE v_pago_tipo VARCHAR(50);
    DECLARE v_pago_monto DECIMAL(10,2);
    DECLARE v_pago_referencia VARCHAR(2048);
    DECLARE v_pago_id_cuenta INT;
    DECLARE v_pago_comprobante VARCHAR(255);
    DECLARE v_error_msg VARCHAR(500);
    
    -- Variables para construir JSON de productos y pagos
    DECLARE v_productos_json JSON DEFAULT '[]';
    DECLARE v_pagos_json JSON DEFAULT '[]';
    DECLARE v_producto_item JSON;
    DECLARE v_pago_item JSON;
    
    -- Variable para depuración
    DECLARE v_debug_log TEXT DEFAULT '';
    
    -- Manejador de excepciones
    DECLARE EXIT HANDLER FOR SQLEXCEPTION
    BEGIN
        GET DIAGNOSTICS CONDITION 1
        @sqlstate = RETURNED_SQLSTATE, @errno = MYSQL_ERRNO, @text = MESSAGE_TEXT;
        
        SET v_debug_log = CONCAT(v_debug_log, '[ERROR] Código: ', @errno, ', Mensaje: ', @text);
        
        SET p_resultado = JSON_OBJECT(
            'status', 'error',
            'mensaje', CONCAT('Error interno: ', @text),
            'debug', v_debug_log,
            'codigo_error', @errno
        );
        
        ROLLBACK;
    END;

    IF p_id_usuario_auditor IS NULL OR p_id_usuario_auditor <= 0 THEN
        SIGNAL SQLSTATE '45000'
            SET MESSAGE_TEXT = 'El usuario auditor de la venta no es válido.';
    END IF;

    -- Nota: PHP ya maneja la transacción a través de ejecutarConConexionSegura
    SET v_debug_log = CONCAT(v_debug_log, '[INFO] Iniciando lógica dentro de transacción existente\n');
    
    -- 1️⃣ Crear despacho
    INSERT INTO tbl_despachos (id_clientes, fecha_despacho, tipocompra, activo)
    VALUES (p_id_cliente, p_fecha, 'Presencial', 1);
    
    SET v_id_despacho = LAST_INSERT_ID();
    SET v_debug_log = CONCAT(v_debug_log, '[INFO] Despacho creado ID: ', v_id_despacho, '\n');
    
    -- 2️⃣ Procesar productos
    SET v_total_productos = JSON_LENGTH(p_productos);
    SET v_debug_log = CONCAT(v_debug_log, '[INFO] Total productos: ', v_total_productos, '\n');
    
    WHILE v_contador < v_total_productos DO
        -- Extraer datos del producto del JSON
        SET v_id_producto = JSON_UNQUOTE(JSON_EXTRACT(p_productos, CONCAT('$[', v_contador, '].id_producto')));
        SET v_cantidad = JSON_UNQUOTE(JSON_EXTRACT(p_productos, CONCAT('$[', v_contador, '].cantidad')));
        
        -- Convertir cantidad a número si viene como string
        SET v_cantidad = CAST(v_cantidad AS UNSIGNED);
        
        SET v_debug_log = CONCAT(v_debug_log, '[INFO] Procesando producto ID: ', v_id_producto, ', Cantidad: ', v_cantidad, '\n');
        
        -- Insertar detalle de despacho
        INSERT INTO tbl_despacho_detalle (id_despacho, id_producto, cantidad)
        VALUES (v_id_despacho, v_id_producto, v_cantidad);
        
        -- Consultar información del producto
        SELECT 
            p.nombre_producto,
            m.nombre_modelo,
            mar.nombre_marca,
            p.serial,
            p.precio
        INTO v_nombre_producto, v_nombre_modelo, v_nombre_marca, v_serial, v_precio
        FROM tbl_productos p
        INNER JOIN tbl_modelos m ON p.id_modelo = m.id_modelo
        INNER JOIN tbl_marcas mar ON m.id_marca = mar.id_marca
        WHERE p.id_producto = v_id_producto
        FOR UPDATE; -- Bloqueo para concurrencia
        
        -- Calcular subtotal
        SET v_subtotal = v_precio * v_cantidad;
        SET v_monto_total = v_monto_total + v_subtotal;
        
        -- Construir descripción
        SET v_descripcion = CONCAT(v_descripcion, v_nombre_producto, ' (', v_cantidad, '), ');
        
        -- Construir JSON del producto
        SET v_producto_item = JSON_OBJECT(
            'id_producto', v_id_producto,
            'codigo', v_id_producto,
            'nombre', v_nombre_producto,
            'modelo', v_nombre_modelo,
            'marca', v_nombre_marca,
            'serial', v_serial,
            'precio', v_precio,
            'cantidad', v_cantidad,
            'subtotal', v_subtotal
        );
        
        -- Agregar al array de productos
        SET v_productos_json = JSON_ARRAY_APPEND(v_productos_json, '$', v_producto_item);
        
        SET v_debug_log = CONCAT(v_debug_log, '[INFO] Producto: ', v_nombre_producto, ', Subtotal: ', v_subtotal, '\n');
        
        SET v_contador = v_contador + 1;
    END WHILE;
    
    -- Limpiar descripción (quitar última coma)
    SET v_descripcion = TRIM(TRAILING ', ' FROM v_descripcion);
    SET v_debug_log = CONCAT(v_debug_log, '[INFO] Monto total: ', v_monto_total, '\n');
    
    -- 3️⃣ Crear factura
    INSERT INTO tbl_facturas (cliente, fecha, descuento, estatus)
    VALUES (p_id_cliente, p_fecha, 0, 'Pagada en Oficina');
    
    SET v_id_factura = LAST_INSERT_ID();
    SET v_debug_log = CONCAT(v_debug_log, '[INFO] Factura creada ID: ', v_id_factura, '\n');
    
    -- 4️⃣ Insertar detalles de factura
    SET v_contador = 0;
    WHILE v_contador < v_total_productos DO
        SET v_id_producto = JSON_UNQUOTE(JSON_EXTRACT(p_productos, CONCAT('$[', v_contador, '].id_producto')));
        SET v_cantidad = JSON_UNQUOTE(JSON_EXTRACT(p_productos, CONCAT('$[', v_contador, '].cantidad')));
        SET v_cantidad = CAST(v_cantidad AS UNSIGNED);
        
        INSERT INTO tbl_factura_detalle (factura_id, id_producto, cantidad)
        VALUES (v_id_factura, v_id_producto, v_cantidad);
        
        SET v_contador = v_contador + 1;
    END WHILE;
    
    SET v_debug_log = CONCAT(v_debug_log, '[INFO] Detalles de factura insertados\n');
    
    -- 5️⃣ Consultar cliente
    SELECT nombre, cedula, telefono, correo
    INTO v_nombre_cliente, v_cedula, v_telefono, v_correo
    FROM tbl_clientes
    WHERE id_clientes = p_id_cliente;
    
    SET v_debug_log = CONCAT(v_debug_log, '[INFO] Cliente: ', v_nombre_cliente, '\n');
    
    -- 6️⃣ Registrar pagos
    IF p_pagos IS NOT NULL AND JSON_LENGTH(p_pagos) > 0 THEN
        SET v_contador = 0;
        SET v_total_pagos = JSON_LENGTH(p_pagos);
        
        WHILE v_contador < v_total_pagos DO
            SET v_pago_tipo = JSON_UNQUOTE(JSON_EXTRACT(p_pagos, CONCAT('$[', v_contador, '].tipo')));
            SET v_pago_monto = JSON_UNQUOTE(JSON_EXTRACT(p_pagos, CONCAT('$[', v_contador, '].monto')));
            SET v_pago_referencia = JSON_UNQUOTE(JSON_EXTRACT(p_pagos, CONCAT('$[', v_contador, '].referencia')));
            SET v_pago_id_cuenta = JSON_EXTRACT(p_pagos, CONCAT('$[', v_contador, '].cuenta'));
            SET v_pago_comprobante = JSON_UNQUOTE(JSON_EXTRACT(p_pagos, CONCAT('$[', v_contador, '].comprobante')));
            
            -- Convertir monto a número
            SET v_pago_monto = CAST(v_pago_monto AS DECIMAL(10,2));
            
            INSERT INTO tbl_detalles_pago (id_factura, tipo, id_cuenta, referencia, monto, comprobante, fecha)
            VALUES (v_id_factura, v_pago_tipo, v_pago_id_cuenta, v_pago_referencia, v_pago_monto, v_pago_comprobante, NOW());
            
            -- Construir JSON del pago
            SET v_pago_item = JSON_OBJECT(
                'tipo', v_pago_tipo,
                'monto', v_pago_monto,
                'referencia', v_pago_referencia,
                'id_cuenta', v_pago_id_cuenta,
                'comprobante', v_pago_comprobante,
                'estatus', 'Pago Procesado'
            );
            
            -- Agregar al array de pagos
            SET v_pagos_json = JSON_ARRAY_APPEND(v_pagos_json, '$', v_pago_item);
            
            SET v_debug_log = CONCAT(v_debug_log, '[INFO] Pago registrado: ', v_pago_tipo, ', Monto: ', v_pago_monto, '\n');
            
            SET v_contador = v_contador + 1;
        END WHILE;
    END IF;
    
    -- 7️⃣ Registrar ingreso en finanzas
    INSERT INTO tbl_ingresos_egresos (id_despacho, tipo, monto, descripcion, fecha, estado)
    VALUES (v_id_despacho, 'ingreso', v_monto_total, CONCAT('Venta presencial #', v_id_factura, ' - ', v_descripcion), NOW(), 1);
    
    SET v_debug_log = CONCAT(v_debug_log, '[INFO] Ingreso registrado en finanzas\n');
    
    -- Nota: PHP maneja el COMMIT/ROLLBACK a través de ejecutarConConexionSegura
    
    -- 8️⃣ Construir resultado JSON
    SET p_resultado = JSON_OBJECT(
        'status', 'success',
        'id_factura', v_id_factura,
        'fecha_factura', p_fecha,
        'id_despacho', v_id_despacho,
        'nombre_cliente', v_nombre_cliente,
        'cedula', v_cedula,
        'telefono', v_telefono,
        'correo', v_correo,
        'monto_total', v_monto_total,
        'descripcion', v_descripcion,
        'debug', v_debug_log
    );
    
    -- Insertar arrays JSON correctamente
    SET p_resultado = JSON_SET(p_resultado, '$.productos', v_productos_json);
    SET p_resultado = JSON_SET(p_resultado, '$.pagos', v_pagos_json);

    -- Auditoría síncrona en la base de datos de seguridad.
    INSERT INTO `casalai_seguridad`.`tbl_bitacora` (
        `fecha_hora`, `nombre_modulo`, `accion`, `datos_nuevos`, `datos_viejos`,
        `id_usuario`, `prioridad`, `descripcion`
    ) VALUES (
        NOW(),
        'Compra Fisica',
        'INCLUIR',
        JSON_OBJECT(
            'id_despacho', v_id_despacho,
            'id_factura', v_id_factura,
            'id_cliente', p_id_cliente,
            'nombre_cliente', v_nombre_cliente,
            'productos', JSON_EXTRACT(v_productos_json, '$'),
            'pagos', JSON_EXTRACT(v_pagos_json, '$'),
            'monto_total', v_monto_total,
            'fecha', p_fecha,
            'descripcion', v_descripcion
        ),
        NULL,
        p_id_usuario_auditor,
        'media',
        CONCAT(
            'Se registró una venta presencial #', v_id_factura,
            ' para el cliente "', IFNULL(v_nombre_cliente, 'N/A'), '".'
        )
    );
    
END$$

DROP PROCEDURE IF EXISTS `sp_registrar_cuenta`$$
CREATE DEFINER=`root`@`localhost` PROCEDURE `sp_registrar_cuenta` (IN `p_nombre_banco` VARCHAR(500), IN `p_numero_cuenta` VARCHAR(25), IN `p_rif_cuenta` VARCHAR(15), IN `p_telefono_cuenta` VARCHAR(500), IN `p_correo_cuenta` VARCHAR(500), IN `p_metodos` SET('Pago Movil','Transferencia','Zelle','Efectivo','Efectivo $'), IN `p_id_usuario_auditor` INT)   BEGIN

    DECLARE v_nueva_id_cuenta INT;



    -- Manejador general de excepciones transaccionales

    DECLARE EXIT HANDLER FOR SQLEXCEPTION

    BEGIN

        ROLLBACK;

        SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'Error interno: No se pudo registrar la cuenta bancaria.';

    END;



    SET TRANSACTION ISOLATION LEVEL REPEATABLE READ;

    START TRANSACTION;



    -- Inserción física en la tabla (Inicia por defecto como 'habilitado')

    INSERT INTO `tbl_cuentas` 

    (`nombre_banco`, `numero_cuenta`, `rif_cuenta`, `telefono_cuenta`, `correo_cuenta`, `metodos`, `estado`)

    VALUES 

    (p_nombre_banco, p_numero_cuenta, p_rif_cuenta, p_telefono_cuenta, p_correo_cuenta, p_metodos, 'habilitado');



    -- Captura síncrona del ID autogenerado

    SET v_nueva_id_cuenta = LAST_INSERT_ID();



    -- Registro atómico en la bitácora de seguridad

    INSERT INTO `casalai_seguridad`.`tbl_bitacora` (`fecha_hora`, `nombre_modulo`, `accion`, `datos_nuevos`, `datos_viejos`, `id_usuario`, `prioridad`, `descripcion`)

    VALUES (

        NOW(), 

        'Cuentas bancarias', 

        'INCLUIR', 

        JSON_OBJECT('id_cuenta', v_nueva_id_cuenta, 'nombre_banco', p_nombre_banco, 'numero_cuenta', p_numero_cuenta, 'rif_cuenta', p_rif_cuenta, 'metodos', p_metodos, 'estado', 'habilitado'), 

        NULL, 

        p_id_usuario_auditor,

        'media', 

        CONCAT('Se registró una nueva cuenta bancaria: ', p_nombre_banco, ' (RIF: ', p_rif_cuenta, ')')

    );



    COMMIT;

END$$

DROP PROCEDURE IF EXISTS `sp_registrar_marca`$$
CREATE DEFINER=`root`@`localhost` PROCEDURE `sp_registrar_marca` (IN `p_nombre_marca` VARCHAR(25), IN `p_id_usuario_auditor` INT)   BEGIN

    DECLARE v_id_marca INT;

    

    DECLARE EXIT HANDLER FOR SQLEXCEPTION

    BEGIN

        ROLLBACK;

        SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'Error al registrar la marca. Operación cancelada.';

    END;



    SET TRANSACTION ISOLATION LEVEL REPEATABLE READ;

    START TRANSACTION;



    INSERT INTO `tbl_marcas` (`nombre_marca`) 

    VALUES (p_nombre_marca);



    SET v_id_marca = LAST_INSERT_ID();



    INSERT INTO `casalai_seguridad`.`tbl_bitacora` (

        `fecha_hora`, `nombre_modulo`, `accion`, `datos_nuevos`, `datos_viejos`, `id_usuario`, `prioridad`, `descripcion`

    )

    VALUES (

        NOW(),

        'Marcas',

        'INCLUIR',

        JSON_OBJECT('id_marca', v_id_marca, 'nombre_marca', TRIM(p_nombre_marca)),

        NULL,

        p_id_usuario_auditor,

        'media',

        CONCAT('El usuario incluyó una nueva marca en el sistema: "', TRIM(p_nombre_marca), '".')

    );



    COMMIT;

END$$

DROP PROCEDURE IF EXISTS `sp_registrar_modelo`$$
CREATE DEFINER=`root`@`localhost` PROCEDURE `sp_registrar_modelo` (IN `p_nombre_modelo` VARCHAR(25), IN `p_id_marca` INT, IN `p_id_usuario_auditor` INT)   BEGIN

    DECLARE v_id_modelo INT;



    -- Manejador de excepciones para asegurar la atomicidad ante fallas del motor

    DECLARE EXIT HANDLER FOR SQLEXCEPTION

    BEGIN

        ROLLBACK;

        SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'Error interno en el servidor de datos al registrar el modelo.';

    END;



    SET TRANSACTION ISOLATION LEVEL REPEATABLE READ;

    START TRANSACTION;



    -- Inserción directa (la validación de datos viene resuelta desde PHP)

    INSERT INTO `tbl_modelos` (`nombre_modelo`, `id_marca`) 

    VALUES (p_nombre_modelo, p_id_marca);



    SET v_id_modelo = LAST_INSERT_ID();



    -- Registro síncrono en la bitácora con mapeo estructurado JSON

    INSERT INTO `casalai_seguridad`.`tbl_bitacora` (

        `fecha_hora`, `nombre_modulo`, `accion`, `datos_nuevos`, `datos_viejos`, `id_usuario`, `prioridad`, `descripcion`

    )

    VALUES (

        NOW(),

        'Modelos',

        'INCLUIR',

        JSON_OBJECT('id_modelo', v_id_modelo, 'nombre_modelo', p_nombre_modelo, 'id_marca', p_id_marca),

        NULL,

        p_id_usuario_auditor,

        'media',

        CONCAT('El usuario incluyó un nuevo modelo en el sistema: "', p_nombre_modelo, '".')

    );



    COMMIT;

END$$

DROP PROCEDURE IF EXISTS `sp_registrar_producto`$$
CREATE DEFINER=`root`@`localhost` PROCEDURE `sp_registrar_producto` (IN `p_serial` VARCHAR(20), IN `p_nombre_producto` VARCHAR(20), IN `p_descripcion_producto` VARCHAR(255), IN `p_id_modelo` INT(11), IN `p_stock` INT(3), IN `p_stock_minimo` INT(3), IN `p_stock_maximo` INT(3), IN `p_clausula_garantia` VARCHAR(255), IN `p_precio` FLOAT(10,2), IN `p_estado` VARCHAR(20), IN `p_nombre_categoria` VARCHAR(20), IN `p_id_usuario_auditor` INT, IN `p_caracteristicas` JSON, IN `p_imagen` VARCHAR(255), OUT `p_id_producto` INT)   BEGIN

    DECLARE v_id_categoria INT;

    DECLARE v_nombre_categoria_normalizado VARCHAR(50);

    DECLARE v_nombre_tabla_caracteristicas VARCHAR(100);



    -- Manejador de excepciones simplificado

    DECLARE EXIT HANDLER FOR SQLEXCEPTION

    BEGIN

        ROLLBACK;

        RESIGNAL;

    END;



    START TRANSACTION;

    

    SET v_nombre_categoria_normalizado = LOWER(TRIM(p_nombre_categoria));

    

    SET v_id_categoria = (SELECT id_categoria FROM tbl_categoria WHERE LOWER(TRIM(nombre_categoria)) = v_nombre_categoria_normalizado LIMIT 1);



    IF v_id_categoria IS NULL THEN

        SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'La categoría especificada no existe.';

    END IF;



    INSERT INTO tbl_productos 

    (serial, nombre_producto, descripcion_producto, id_modelo, id_categoria, stock, stock_minimo, stock_maximo, clausula_garantia, precio, estado, imagen)

    VALUES 

    (p_serial, p_nombre_producto, p_descripcion_producto, p_id_modelo, v_id_categoria, p_stock, p_stock_minimo, p_stock_maximo, p_clausula_garantia, p_precio, p_estado, p_imagen);



    SET p_id_producto = LAST_INSERT_ID();



    SET v_nombre_tabla_caracteristicas = CONCAT('cat_', REPLACE(v_nombre_categoria_normalizado, ' ', '_'));

    

    IF EXISTS (

        SELECT 1 FROM information_schema.tables 

        WHERE table_schema = DATABASE() 

        AND table_name = v_nombre_tabla_caracteristicas

    ) THEN

        IF p_caracteristicas IS NOT NULL AND JSON_LENGTH(p_caracteristicas) > 0 THEN

            SET @sql = CONCAT('INSERT INTO ', v_nombre_tabla_caracteristicas, ' SET id_producto = ', p_id_producto);

            

            SET @keys = JSON_KEYS(p_caracteristicas);

            SET @key_count = JSON_LENGTH(@keys);

            SET @i = 0;

            

            WHILE @i < @key_count DO

                SET @key = JSON_UNQUOTE(JSON_EXTRACT(@keys, CONCAT('$[', @i, ']')));

                SET @value = JSON_UNQUOTE(JSON_EXTRACT(p_caracteristicas, CONCAT('$.', @key)));

                

                SET @sql = CONCAT(@sql, ', ', @key, ' = ', QUOTE(@value));

                

                SET @i = @i + 1;

            END WHILE;

            

            PREPARE stmt FROM @sql;

            EXECUTE stmt;

            DEALLOCATE PREPARE stmt;

        ELSE

            SET @sql = CONCAT('INSERT INTO ', v_nombre_tabla_caracteristicas, ' (id_producto) VALUES (', p_id_producto, ')');

            PREPARE stmt FROM @sql;

            EXECUTE stmt;

            DEALLOCATE PREPARE stmt;

        END IF;

    END IF;



    INSERT INTO casalai_seguridad.tbl_bitacora (fecha_hora, nombre_modulo, accion, datos_nuevos, datos_viejos, id_usuario, prioridad, descripcion)

    VALUES (

        NOW(), 

        'Productos', 

        'INCLUIR', 

        JSON_OBJECT('id_producto', p_id_producto, 'serial', p_serial, 'nombre_producto', p_nombre_producto, 'descripcion_producto', p_descripcion_producto, 'id_modelo', p_id_modelo, 'id_categoria', v_id_categoria, 'stock', p_stock, 'stock_minimo', p_stock_minimo, 'stock_maximo', p_stock_maximo, 'clausula_garantia', p_clausula_garantia, 'precio', p_precio, 'estado', p_estado, 'caracteristicas', p_caracteristicas, 'imagen', p_imagen), 

        NULL, 

        p_id_usuario_auditor,

        'media', 

        CONCAT('Se registró un nuevo producto: ', p_nombre_producto, ' (Serial: ', p_serial, ', Categoría: ', p_nombre_categoria, ')')

    );



    COMMIT;

END$$

DROP PROCEDURE IF EXISTS `sp_registrar_proveedor`$$
CREATE DEFINER=`root`@`localhost` PROCEDURE `sp_registrar_proveedor` (IN `p_nombre_proveedor` VARCHAR(2048), IN `p_rif_proveedor` VARCHAR(15), IN `p_nombre_representante` VARCHAR(2048), IN `p_rif_representante` VARCHAR(15), IN `p_correo_proveedor` VARCHAR(2048), IN `p_direccion_proveedor` VARCHAR(2048), IN `p_telefono_1` VARCHAR(2048), IN `p_telefono_2` VARCHAR(2048), IN `p_observacion` TEXT, IN `p_id_usuario_auditor` INT)   BEGIN

    DECLARE v_nuevo_id INT;



    -- Manejador de fallas generales con reversión completa

    DECLARE EXIT HANDLER FOR SQLEXCEPTION 

    BEGIN 

        ROLLBACK; 

        SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'Error interno: No se pudo registrar el proveedor de forma segura.'; 

    END;



    SET TRANSACTION ISOLATION LEVEL REPEATABLE READ;

    START TRANSACTION;



    -- Inserción física en la tabla (Inicia habilitado por defecto)

    INSERT INTO `tbl_proveedores` (

        `nombre_proveedor`, `rif_proveedor`, `nombre_representante`, `rif_representante`, 

        `correo_proveedor`, `direccion_proveedor`, `telefono_1`, `telefono_2`, `observacion`

    ) VALUES (

        p_nombre_proveedor, p_rif_proveedor, p_nombre_representante, p_rif_representante, 

        p_correo_proveedor, p_direccion_proveedor, p_telefono_1, p_telefono_2, p_observacion

    );



    -- Captura atómica del ID asignado

    SET v_nuevo_id = LAST_INSERT_ID();



    -- Auditoría síncrona en la base de datos de seguridad

    INSERT INTO `casalai_seguridad`.`tbl_bitacora` (

        `fecha_hora`, `nombre_modulo`, `accion`, `datos_nuevos`, `datos_viejos`, `id_usuario`, `prioridad`, `descripcion`

    ) VALUES (

        NOW(), 

        'Proveedores', 

        'INCLUIR', 

        JSON_OBJECT(

            'id_proveedor', v_nuevo_id, 'nombre_proveedor', p_nombre_proveedor, 'rif_proveedor', p_rif_proveedor,

            'nombre_representante', p_nombre_representante, 'rif_representante', p_rif_representante,

            'correo_proveedor', p_correo_proveedor, 'direccion_proveedor', p_direccion_proveedor,

            'telefono_1', p_telefono_1, 'telefono_2', p_telefono_2, 'observacion', p_observacion

        ), 

        NULL, 

        p_id_usuario_auditor, 

        'media', 

        CONCAT('Se registró un nuevo proveedor en el sistema: "', p_nombre_proveedor, '" (RIF: ', IFNULL(p_rif_proveedor, 'N/A'), ').')

    );



    COMMIT;

END$$

DROP PROCEDURE IF EXISTS `sp_registrar_recepcion`$$
CREATE DEFINER=`root`@`localhost` PROCEDURE `sp_registrar_recepcion` (IN `p_id_proveedor` INT, IN `p_correlativo` VARCHAR(255), IN `p_estado` VARCHAR(20), IN `p_porcentaje_iva` DECIMAL(7,2), IN `p_productos` JSON, IN `p_id_usuario_auditor` INT, OUT `p_id_recepcion` INT)   BEGIN

    DECLARE v_fecha DATE;

    DECLARE v_indice INT DEFAULT 0;

    DECLARE v_cantidad_items INT DEFAULT 0;

    DECLARE v_id_producto INT;

    DECLARE v_cantidad INT;

    DECLARE v_costo DECIMAL(12,2);

    DECLARE v_nombre_producto VARCHAR(255);

    DECLARE v_producto_existe INT DEFAULT 0;

    DECLARE v_subtotal DECIMAL(12,2) DEFAULT 0;

    DECLARE v_monto_iva DECIMAL(12,2) DEFAULT 0;

    DECLARE v_total_factura DECIMAL(12,2) DEFAULT 0;

    DECLARE v_id_detalle INT;



    DECLARE EXIT HANDLER FOR SQLEXCEPTION

    BEGIN

        ROLLBACK;

        SET p_id_recepcion = NULL;

        RESIGNAL;

    END;



    SET p_id_recepcion = NULL;

    SET v_fecha = CURDATE();

    SET v_cantidad_items = JSON_LENGTH(p_productos);



    IF p_id_proveedor IS NULL OR NOT EXISTS (

        SELECT 1 FROM tbl_proveedores WHERE id_proveedor = p_id_proveedor

    ) THEN

        SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'El proveedor de la recepción no existe.';

    END IF;

    IF p_correlativo IS NULL OR TRIM(p_correlativo) = '' THEN

        SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'El número de factura es obligatorio.';

    END IF;

    IF EXISTS (

        SELECT 1 FROM tbl_recepcion_productos

        WHERE correlativo = p_correlativo AND estado = 'habilitado'

    ) THEN

        SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'Ya existe una recepción activa con ese número de factura.';

    END IF;

    IF p_porcentaje_iva IS NULL OR p_porcentaje_iva < 0 OR p_porcentaje_iva > 100 THEN

        SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'El porcentaje de IVA debe estar entre 0 y 100.';

    END IF;

    IF p_estado NOT IN ('habilitado', 'anulado') THEN

        SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'El estado de la recepción no es válido.';

    END IF;

    IF p_productos IS NULL OR JSON_VALID(p_productos) = 0 OR v_cantidad_items = 0 THEN

        SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'La recepción debe incluir al menos un producto.';

    END IF;



    START TRANSACTION;



    WHILE v_indice < v_cantidad_items DO

        SET v_id_producto = CAST(JSON_UNQUOTE(JSON_EXTRACT(p_productos, CONCAT('$[', v_indice, '].id_producto'))) AS UNSIGNED);

        SET v_cantidad = CAST(JSON_UNQUOTE(JSON_EXTRACT(p_productos, CONCAT('$[', v_indice, '].cantidad'))) AS UNSIGNED);

        SET v_costo = CAST(JSON_UNQUOTE(JSON_EXTRACT(p_productos, CONCAT('$[', v_indice, '].costo'))) AS DECIMAL(12,2));



        SELECT COUNT(*), MAX(nombre_producto)

        INTO v_producto_existe, v_nombre_producto

        FROM tbl_productos

        WHERE id_producto = v_id_producto;



        IF v_producto_existe = 0 OR v_cantidad IS NULL OR v_cantidad < 1 OR v_costo IS NULL OR v_costo <= 0 THEN

            SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'Uno de los productos, cantidades o costos de la recepción no es válido.';

        END IF;



        SET v_subtotal = v_subtotal + (v_cantidad * v_costo);

        SET v_indice = v_indice + 1;

    END WHILE;



    SET v_subtotal = ROUND(v_subtotal, 2);

    SET v_monto_iva = ROUND(v_subtotal * p_porcentaje_iva / 100, 2);

    SET v_total_factura = ROUND(v_subtotal + v_monto_iva, 2);



    INSERT INTO tbl_recepcion_productos

        (id_proveedor, fecha, correlativo, estado, subtotal_factura, porcentaje_iva, monto_iva, total_factura, stock_aplicado)
    VALUES

        (p_id_proveedor, v_fecha, TRIM(p_correlativo), p_estado, v_subtotal, p_porcentaje_iva, v_monto_iva, v_total_factura, IF(p_estado = 'habilitado', 1, 0));
    SET p_id_recepcion = LAST_INSERT_ID();



    SET v_indice = 0;

    WHILE v_indice < v_cantidad_items DO

        SET v_id_producto = CAST(JSON_UNQUOTE(JSON_EXTRACT(p_productos, CONCAT('$[', v_indice, '].id_producto'))) AS UNSIGNED);

        SET v_cantidad = CAST(JSON_UNQUOTE(JSON_EXTRACT(p_productos, CONCAT('$[', v_indice, '].cantidad'))) AS UNSIGNED);

        SET v_costo = CAST(JSON_UNQUOTE(JSON_EXTRACT(p_productos, CONCAT('$[', v_indice, '].costo'))) AS DECIMAL(12,2));



        INSERT INTO tbl_detalle_recepcion_productos (id_recepcion, id_producto, cantidad, costo)

        VALUES (p_id_recepcion, v_id_producto, v_cantidad, v_costo);

        SET v_id_detalle = LAST_INSERT_ID();



        IF p_estado = 'habilitado' THEN
            UPDATE tbl_productos
            SET stock = COALESCE(stock, 0) + v_cantidad
            WHERE id_producto = v_id_producto;
        END IF;

        SELECT nombre_producto INTO v_nombre_producto

        FROM tbl_productos

        WHERE id_producto = v_id_producto;



        INSERT INTO tbl_ingresos_egresos

            (tipo, monto, descripcion, fecha, estado, id_detalle_recepcion_productos)

        VALUES

            ('egreso', v_costo * v_cantidad, CONCAT('Compra: ', v_nombre_producto, ' (x', v_cantidad, ')'), v_fecha, 1, v_id_detalle);



        SET v_indice = v_indice + 1;

    END WHILE;



    INSERT INTO `casalai_seguridad`.`tbl_bitacora`

        (fecha_hora, nombre_modulo, accion, datos_nuevos, datos_viejos, id_usuario, prioridad, descripcion)

    VALUES

        (NOW(), 'Recepcion', 'INCLUIR',

         JSON_OBJECT('id_recepcion', p_id_recepcion, 'correlativo', p_correlativo, 'subtotal', v_subtotal,

                     'porcentaje_iva', p_porcentaje_iva, 'monto_iva', v_monto_iva, 'total_factura', v_total_factura),

         NULL, p_id_usuario_auditor, 'media', CONCAT('Se registró la recepción ', p_correlativo, '.'));



    COMMIT;

END$$

DROP PROCEDURE IF EXISTS `sp_reporte_productos_recepcion`$$
CREATE DEFINER=`root`@`localhost` PROCEDURE `sp_reporte_productos_recepcion` (IN `p_fecha_inicio` DATE, IN `p_fecha_fin` DATE, IN `p_id_proveedor` INT)   BEGIN

    SELECT pr.nombre_producto AS label, r.fecha, d.cantidad AS value, p.nombre_proveedor AS proveedor

    FROM tbl_detalle_recepcion_productos d

    INNER JOIN tbl_productos pr ON pr.id_producto = d.id_producto

    INNER JOIN tbl_recepcion_productos r ON r.id_recepcion = d.id_recepcion

    INNER JOIN tbl_proveedores p ON p.id_proveedor = r.id_proveedor

    WHERE (p_fecha_inicio IS NULL OR r.fecha >= p_fecha_inicio)

      AND (p_fecha_fin IS NULL OR r.fecha <= p_fecha_fin)

      AND (p_id_proveedor IS NULL OR p_id_proveedor = r.id_proveedor)

    ORDER BY r.fecha DESC;

END$$

DROP PROCEDURE IF EXISTS `sp_reporte_recepciones_mensuales`$$
CREATE DEFINER=`root`@`localhost` PROCEDURE `sp_reporte_recepciones_mensuales` (IN `p_anio` INT)   BEGIN

    SELECT MONTH(r.fecha) AS mes_num, YEAR(r.fecha) AS anio, COUNT(*) AS value

    FROM tbl_recepcion_productos r

    WHERE (p_anio IS NULL OR YEAR(r.fecha) = p_anio)

    GROUP BY YEAR(r.fecha), MONTH(r.fecha)

    ORDER BY anio, mes_num;

END$$

DROP PROCEDURE IF EXISTS `sp_reporte_recepciones_proveedor`$$
CREATE DEFINER=`root`@`localhost` PROCEDURE `sp_reporte_recepciones_proveedor` (IN `p_fecha_inicio` DATE, IN `p_fecha_fin` DATE)   BEGIN

    SELECT p.nombre_proveedor AS label, r.fecha, r.id_recepcion, 1 AS value

    FROM tbl_recepcion_productos r

    INNER JOIN tbl_proveedores p ON p.id_proveedor = r.id_proveedor

    WHERE (p_fecha_inicio IS NULL OR r.fecha >= p_fecha_inicio)

      AND (p_fecha_fin IS NULL OR r.fecha <= p_fecha_fin)

    ORDER BY r.fecha DESC;

END$$

DELIMITER ;

-- --------------------------------------------------------

--
-- Estructura de tabla para la tabla `cat_cartucho_de_tinta`
--

DROP TABLE IF EXISTS `cat_cartucho_de_tinta`;
CREATE TABLE `cat_cartucho_de_tinta` (
  `id` int(11) NOT NULL,
  `id_producto` int(11) NOT NULL,
  `numero` int(11) DEFAULT NULL,
  `color` varchar(50) DEFAULT NULL,
  `capacidad` int(11) DEFAULT NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_general_ci;

--
-- Volcado de datos para la tabla `cat_cartucho_de_tinta`
--

INSERT INTO `cat_cartucho_de_tinta` (`id`, `id_producto`, `numero`, `color`, `capacidad`) VALUES
(1, 34, 1004, 'Multicolor', 1000),
(2, 35, 1005, 'Multicolor', 1000),
(3, 36, 1006, 'Multicolor', 1500);

-- --------------------------------------------------------

--
-- Estructura de tabla para la tabla `cat_impresoras`
--

DROP TABLE IF EXISTS `cat_impresoras`;
CREATE TABLE `cat_impresoras` (
  `id` int(11) NOT NULL,
  `id_producto` int(11) NOT NULL,
  `peso` float DEFAULT NULL,
  `alto` float DEFAULT NULL,
  `ancho` float DEFAULT NULL,
  `largo` float DEFAULT NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_general_ci;

--
-- Volcado de datos para la tabla `cat_impresoras`
--

INSERT INTO `cat_impresoras` (`id`, `id_producto`, `peso`, `alto`, `ancho`, `largo`) VALUES
(1, 28, 10, 10, 10, 10),
(2, 29, 20, 20, 20, 20),
(3, 30, 30, 15, 15, 15);

-- --------------------------------------------------------

--
-- Estructura de tabla para la tabla `cat_otros`
--

DROP TABLE IF EXISTS `cat_otros`;
CREATE TABLE `cat_otros` (
  `id` int(11) NOT NULL,
  `id_producto` int(11) NOT NULL,
  `descripcion` varchar(255) DEFAULT NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_general_ci;

--
-- Volcado de datos para la tabla `cat_otros`
--

INSERT INTO `cat_otros` (`id`, `id_producto`, `descripcion`) VALUES
(1, 40, NULL),
(2, 41, NULL);

-- --------------------------------------------------------

--
-- Estructura de tabla para la tabla `cat_protector_de_voltaje`
--

DROP TABLE IF EXISTS `cat_protector_de_voltaje`;
CREATE TABLE `cat_protector_de_voltaje` (
  `id` int(11) NOT NULL,
  `id_producto` int(11) NOT NULL,
  `voltaje_de_entrada` varchar(50) DEFAULT NULL,
  `voltaje_de_salida` varchar(50) DEFAULT NULL,
  `tomas` int(11) DEFAULT NULL,
  `capacidad` int(11) DEFAULT NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_general_ci;

--
-- Volcado de datos para la tabla `cat_protector_de_voltaje`
--

INSERT INTO `cat_protector_de_voltaje` (`id`, `id_producto`, `voltaje_de_entrada`, `voltaje_de_salida`, `tomas`, `capacidad`) VALUES
(1, 37, '1200W', '800W', 3, 3),
(2, 38, '1500W', '1000W', 1, 5),
(3, 39, '3200W', '1800W', 6, 12);

-- --------------------------------------------------------

--
-- Estructura de tabla para la tabla `cat_tintas`
--

DROP TABLE IF EXISTS `cat_tintas`;
CREATE TABLE `cat_tintas` (
  `id` int(11) NOT NULL,
  `id_producto` int(11) NOT NULL,
  `numero` int(11) DEFAULT NULL,
  `color` varchar(50) DEFAULT NULL,
  `tipo` varchar(50) DEFAULT NULL,
  `volumen` int(11) DEFAULT NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_general_ci;

--
-- Volcado de datos para la tabla `cat_tintas`
--

INSERT INTO `cat_tintas` (`id`, `id_producto`, `numero`, `color`, `tipo`, `volumen`) VALUES
(1, 31, 1001, 'Multicolor', 'Liquidas', 100),
(2, 32, 1002, 'Multicolor', 'Liquidas', 450),
(3, 33, 1003, 'Multicolor', 'Inyeccion', 750);

-- --------------------------------------------------------

--
-- Estructura de tabla para la tabla `dolar_cache`
--

DROP TABLE IF EXISTS `dolar_cache`;
CREATE TABLE `dolar_cache` (
  `id` int(11) NOT NULL,
  `precio` decimal(10,4) NOT NULL,
  `fecha` datetime NOT NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_general_ci;

--
-- Volcado de datos para la tabla `dolar_cache`
--

INSERT INTO `dolar_cache` (`id`, `precio`, `fecha`) VALUES
(7079, 226.1305, '2025-11-04 22:02:43'),
(7080, 915.7476, '2026-11-17 05:37:49'),
(7081, 918.7662, '2026-11-20 06:38:10'),
(7082, 919.8227, '2026-11-22 19:36:14'),
(7083, 922.5637, '2026-11-25 14:09:45'),
(7084, 928.5454, '2026-11-29 11:07:53');

-- --------------------------------------------------------

--
-- Estructura de tabla para la tabla `tbl_analitica_seed_facturas`
--

DROP TABLE IF EXISTS `tbl_analitica_seed_facturas`;
CREATE TABLE `tbl_analitica_seed_facturas` (
  `id_factura` int(11) NOT NULL,
  `creado_en` timestamp NOT NULL DEFAULT current_timestamp()
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_general_ci;

--
-- Volcado de datos para la tabla `tbl_analitica_seed_facturas`
--

INSERT INTO `tbl_analitica_seed_facturas` (`id_factura`, `creado_en`) VALUES
(63, '2026-11-20 10:44:00'),
(64, '2026-11-20 10:44:00'),
(65, '2026-11-20 10:44:00'),
(66, '2026-11-20 10:44:00'),
(67, '2026-11-20 10:44:00'),
(68, '2026-11-20 10:44:00'),
(69, '2026-11-20 10:44:00'),
(70, '2026-11-20 10:44:00'),
(71, '2026-11-20 10:44:00'),
(72, '2026-11-20 10:44:00'),
(73, '2026-11-20 10:44:00'),
(74, '2026-11-20 10:44:00'),
(75, '2026-11-20 10:44:00'),
(76, '2026-11-20 10:44:00'),
(77, '2026-11-20 10:44:00'),
(78, '2026-11-20 10:44:00'),
(79, '2026-11-20 10:44:00'),
(80, '2026-11-20 10:44:00'),
(81, '2026-11-20 10:44:00'),
(82, '2026-11-20 10:44:00'),
(83, '2026-11-20 10:44:00'),
(84, '2026-11-20 10:44:00'),
(85, '2026-11-20 10:44:00'),
(86, '2026-11-20 10:44:00'),
(87, '2026-11-20 10:44:00'),
(88, '2026-11-20 10:44:00'),
(89, '2026-11-20 10:44:00'),
(90, '2026-11-20 10:44:00'),
(91, '2026-11-20 10:44:00'),
(92, '2026-11-20 10:44:00'),
(93, '2026-11-20 10:44:00'),
(94, '2026-11-20 10:44:00'),
(95, '2026-11-20 10:44:00'),
(96, '2026-11-20 10:44:00'),
(97, '2026-11-20 10:44:00'),
(98, '2026-11-20 10:44:00'),
(99, '2026-11-20 10:44:00'),
(100, '2026-11-20 10:44:00'),
(101, '2026-11-20 10:44:00'),
(102, '2026-11-20 10:44:00'),
(103, '2026-11-20 10:44:00'),
(104, '2026-11-20 10:44:00'),
(105, '2026-11-20 10:44:00'),
(106, '2026-11-20 10:44:00'),
(107, '2026-11-20 10:44:00'),
(108, '2026-11-20 10:44:00'),
(109, '2026-11-20 10:44:00'),
(110, '2026-11-20 10:44:00'),
(111, '2026-11-20 10:44:00'),
(112, '2026-11-20 10:44:00'),
(113, '2026-11-20 10:44:00'),
(114, '2026-11-20 10:44:00'),
(115, '2026-11-20 10:44:00'),
(116, '2026-11-20 10:44:00'),
(117, '2026-11-20 10:44:00'),
(118, '2026-11-20 10:44:00'),
(119, '2026-11-20 10:44:00'),
(120, '2026-11-20 10:44:00'),
(121, '2026-11-20 10:44:00'),
(122, '2026-11-20 10:44:00'),
(123, '2026-11-20 10:44:00'),
(124, '2026-11-20 10:44:00'),
(125, '2026-11-20 10:44:00'),
(126, '2026-11-20 10:44:00'),
(127, '2026-11-20 10:44:00'),
(128, '2026-11-20 10:44:00'),
(129, '2026-11-20 10:44:00'),
(130, '2026-11-20 10:44:00'),
(131, '2026-11-20 10:44:00'),
(132, '2026-11-20 10:44:00'),
(133, '2026-11-20 10:44:00'),
(134, '2026-11-20 10:44:00'),
(135, '2026-11-20 10:44:00'),
(136, '2026-11-20 10:44:00'),
(137, '2026-11-20 10:44:00'),
(138, '2026-11-20 10:44:00'),
(139, '2026-11-20 10:44:00'),
(140, '2026-11-20 10:44:00'),
(141, '2026-11-20 10:44:00'),
(142, '2026-11-20 10:44:00'),
(143, '2026-11-20 10:44:00'),
(144, '2026-11-20 10:44:00'),
(145, '2026-11-20 10:44:00'),
(146, '2026-11-20 10:44:00'),
(147, '2026-11-20 10:44:00'),
(148, '2026-11-20 10:44:00'),
(149, '2026-11-20 10:44:00'),
(150, '2026-11-20 10:44:00'),
(151, '2026-11-20 10:44:00'),
(152, '2026-11-20 10:44:00'),
(153, '2026-11-20 10:44:00'),
(154, '2026-11-20 10:44:00'),
(155, '2026-11-20 10:44:00'),
(156, '2026-11-20 10:44:00'),
(157, '2026-11-20 10:44:00'),
(158, '2026-11-20 10:44:00'),
(159, '2026-11-20 10:44:00'),
(160, '2026-11-20 10:44:00'),
(161, '2026-11-20 10:44:00'),
(162, '2026-11-20 10:44:00'),
(163, '2026-11-20 10:44:00'),
(164, '2026-11-20 10:44:00'),
(165, '2026-11-20 10:44:00'),
(166, '2026-11-20 10:44:00'),
(167, '2026-11-20 10:44:00'),
(168, '2026-11-20 10:44:00'),
(169, '2026-11-20 10:44:00'),
(170, '2026-11-20 10:44:00'),
(171, '2026-11-20 10:44:00'),
(172, '2026-11-20 10:44:00'),
(173, '2026-11-20 10:44:00'),
(174, '2026-11-20 10:44:00'),
(175, '2026-11-20 10:44:00'),
(176, '2026-11-20 10:44:00'),
(177, '2026-11-20 10:44:00'),
(178, '2026-11-20 10:44:00'),
(179, '2026-11-20 10:44:00'),
(180, '2026-11-20 10:44:00'),
(181, '2026-11-20 10:44:00'),
(182, '2026-11-20 10:44:00'),
(183, '2026-11-20 10:44:00'),
(184, '2026-11-20 10:44:00'),
(185, '2026-11-20 10:44:00'),
(186, '2026-11-20 10:44:00'),
(187, '2026-11-20 10:44:00'),
(188, '2026-11-20 10:44:00'),
(189, '2026-11-20 10:44:00'),
(190, '2026-11-20 10:44:00'),
(191, '2026-11-20 10:44:00'),
(192, '2026-11-20 10:44:00'),
(193, '2026-11-20 10:44:00'),
(194, '2026-11-20 10:44:00'),
(195, '2026-11-20 10:44:00'),
(196, '2026-11-20 10:44:00'),
(197, '2026-11-20 10:44:00'),
(198, '2026-11-20 10:44:00'),
(199, '2026-11-20 10:44:00'),
(200, '2026-11-20 10:44:00'),
(201, '2026-11-20 10:44:00'),
(202, '2026-11-20 10:44:00'),
(203, '2026-11-20 10:44:00'),
(204, '2026-11-20 10:44:00'),
(205, '2026-11-20 10:44:00'),
(206, '2026-11-20 10:44:00');

-- --------------------------------------------------------

--
-- Estructura de tabla para la tabla `tbl_carrito`
--

DROP TABLE IF EXISTS `tbl_carrito`;
CREATE TABLE `tbl_carrito` (
  `id_carrito` int(11) NOT NULL,
  `id_cliente` int(11) NOT NULL,
  `fecha_creacion` timestamp NOT NULL DEFAULT current_timestamp()
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_general_ci;

--
-- Volcado de datos para la tabla `tbl_carrito`
--

INSERT INTO `tbl_carrito` (`id_carrito`, `id_cliente`, `fecha_creacion`) VALUES
(10, 11, '2025-07-11 16:50:50'),
(11, 3, '2025-09-02 01:21:08');

-- --------------------------------------------------------

--
-- Estructura de tabla para la tabla `tbl_carritodetalle`
--

DROP TABLE IF EXISTS `tbl_carritodetalle`;
CREATE TABLE `tbl_carritodetalle` (
  `id_carrito_detalle` int(11) NOT NULL,
  `id_carrito` int(11) NOT NULL,
  `id_producto` int(11) NOT NULL,
  `cantidad` int(11) NOT NULL,
  `precio_unitario` float NOT NULL DEFAULT 0,
  `id_combo` int(11) DEFAULT NULL,
  `estatus` varchar(20) NOT NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_general_ci;

--
-- Volcado de datos para la tabla `tbl_carritodetalle`
--

INSERT INTO `tbl_carritodetalle` (`id_carrito_detalle`, `id_carrito`, `id_producto`, `cantidad`, `precio_unitario`, `id_combo`, `estatus`) VALUES
(43, 11, 34, 1, 7.16, NULL, 'pendiente'),
(44, 11, 40, 1, 31.52, NULL, 'pendiente'),
(45, 11, 32, 1, 8, NULL, 'pendiente'),
(46, 11, 41, 1, 57.32, NULL, 'pendiente'),
(47, 11, 30, 1, 10.75, NULL, 'pendiente');

-- --------------------------------------------------------

--
-- Estructura de tabla para la tabla `tbl_categoria`
--

DROP TABLE IF EXISTS `tbl_categoria`;
CREATE TABLE `tbl_categoria` (
  `id_categoria` int(2) NOT NULL,
  `nombre_categoria` varchar(20) NOT NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_general_ci;

--
-- Volcado de datos para la tabla `tbl_categoria`
--

INSERT INTO `tbl_categoria` (`id_categoria`, `nombre_categoria`) VALUES
(11, 'Impresoras'),
(12, 'Tintas'),
(13, 'Cartucho de Tinta'),
(14, 'Protector de Voltaje'),
(15, 'Otros');

-- --------------------------------------------------------

--
-- Estructura de tabla para la tabla `tbl_clientes`
--

DROP TABLE IF EXISTS `tbl_clientes`;
CREATE TABLE `tbl_clientes` (
  `id_clientes` int(11) NOT NULL,
  `nombre` varchar(600) DEFAULT NULL,
  `cedula` varchar(10) DEFAULT NULL,
  `direccion` text DEFAULT NULL,
  `telefono` varchar(600) DEFAULT NULL,
  `correo` varchar(600) DEFAULT NULL,
  `activo` tinyint(1) DEFAULT NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_general_ci;

--
-- Volcado de datos para la tabla `tbl_clientes`
--

INSERT INTO `tbl_clientes` (`id_clientes`, `nombre`, `cedula`, `direccion`, `telefono`, `correo`, `activo`) VALUES
(10, 'Gabriel Mujica', '29958676', 'mi casa', '0424-678-8765', 'fhhggjjkkkj@gmail.com', 1),
(11, 'Edith Urdaneta', '10844463', 'Los Horcones', '0416-747-4336', 'urdavedith.pnfi@gmail.com', 1),
(12, 'Diego Lopez', '31766917', 'Venezuela estado Zulia\r\nMaracaibo', '0414-575-3363', 'diego0510lopez@gmail.com', 1),
(13, 'Diego Lopez', '5322432', '', '0414-575-3363', 'diego0510lopez@gmail.com', 1),
(14, 'Juan Lai', '25874668', '', '0412-125-6985', 'juanlai@gmail.com', 1);

-- --------------------------------------------------------

--
-- Estructura de tabla para la tabla `tbl_combo`
--

DROP TABLE IF EXISTS `tbl_combo`;
CREATE TABLE `tbl_combo` (
  `id_combo` int(11) NOT NULL,
  `nombre_combo` varchar(255) NOT NULL,
  `descripcion` text DEFAULT NULL,
  `fecha_creacion` timestamp NOT NULL DEFAULT current_timestamp(),
  `descuento` float NOT NULL DEFAULT 0,
  `activo` tinyint(1) DEFAULT 1
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_general_ci;

--
-- Volcado de datos para la tabla `tbl_combo`
--

INSERT INTO `tbl_combo` (`id_combo`, `nombre_combo`, `descripcion`, `fecha_creacion`, `descuento`, `activo`) VALUES
(14, 'COMBO ANIVERSARIO', 'TODO PARA IMPRIMIR', '2025-09-02 01:59:53', 0, 1);

-- --------------------------------------------------------

--
-- Estructura de tabla para la tabla `tbl_combo_detalle`
--

DROP TABLE IF EXISTS `tbl_combo_detalle`;
CREATE TABLE `tbl_combo_detalle` (
  `id_detalle` int(11) NOT NULL,
  `id_combo` int(11) NOT NULL,
  `id_producto` int(11) NOT NULL,
  `cantidad` int(11) NOT NULL DEFAULT 1,
  `precio_unitario` float NOT NULL DEFAULT 0
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_general_ci;

--
-- Volcado de datos para la tabla `tbl_combo_detalle`
--

INSERT INTO `tbl_combo_detalle` (`id_detalle`, `id_combo`, `id_producto`, `cantidad`, `precio_unitario`) VALUES
(15, 14, 32, 1, 8),
(16, 14, 41, 1, 57.32),
(17, 14, 30, 1, 10.75);

-- --------------------------------------------------------

--
-- Estructura de tabla para la tabla `tbl_cuentas`
--

DROP TABLE IF EXISTS `tbl_cuentas`;
CREATE TABLE `tbl_cuentas` (
  `id_cuenta` int(11) NOT NULL,
  `nombre_banco` varchar(500) NOT NULL,
  `numero_cuenta` varchar(25) DEFAULT NULL,
  `rif_cuenta` varchar(15) NOT NULL,
  `telefono_cuenta` varchar(500) DEFAULT NULL,
  `correo_cuenta` varchar(500) DEFAULT NULL,
  `metodos` set('Pago Movil','Transferencia','Zelle','Efectivo','Efectivo $') NOT NULL,
  `estado` enum('habilitado','inhabilitado') NOT NULL DEFAULT 'habilitado'
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_general_ci;

--
-- Volcado de datos para la tabla `tbl_cuentas`
--

INSERT INTO `tbl_cuentas` (`id_cuenta`, `nombre_banco`, `numero_cuenta`, `rif_cuenta`, `telefono_cuenta`, `correo_cuenta`, `metodos`, `estado`) VALUES
(0, 'Caja en Bs', NULL, 'J406452157', NULL, NULL, 'Efectivo', 'habilitado'),
(1, 'Caja en $', NULL, 'J406452157', NULL, NULL, 'Efectivo $', 'habilitado'),
(8, 'Banesco', '1234567890', '0123456789', '0990812808', 'ejemplo@gmail.com', 'Transferencia', 'habilitado'),
(9, 'Bancamiga', '1234-5678-90-5857575765', 'J-01234567-8', '0990-812-8088', 'ejemplo@gmail.com68', 'Pago Movil', 'habilitado'),
(10, 'Venezuela', '87654321', '0123456789', '04141580151', 'ejemplo@gmail.com', 'Pago Movil,Transferencia', 'habilitado'),
(24, 'Mercantil', '1247-8624-44-4444355559', 'J-12345678-9', '0414-158-0151', 'diego0510lopez@gmail.com', 'Pago Movil,Transferencia', 'habilitado'),
(25, 'Mercantil', '1247-8624-44-4444355389', 'J-12345678-9', '0414-158-0151', 'diego0510lopez@gmail.com', 'Pago Movil,Transferencia', 'habilitado'),
(26, 'Mercantil', '1247-8624-56-3452253234', 'J-12345678-9', '0414-158-0151', 'diego0510lopez@gmail.com', 'Pago Movil,Transferencia', 'habilitado'),
(27, 'Mercantil', '1247-8624-44-4444355554', 'J-12345678-9', '2414-124-3241', 'diego0510lopez@gmail.com', 'Pago Movil,Transferencia', 'habilitado'),
(28, 'Mercantil', '1247-8624-44-4444355550', 'J-12345678-9', '2414-124-3241', 'diego0510lopez@gmail.com', 'Pago Movil,Transferencia', 'habilitado'),
(29, 'Mercantil', '1247-8624-44-4444355504', 'J-12345678-9', '2414-124-3241', 'diego0510lopez@gmail.com', 'Pago Movil,Transferencia', 'habilitado'),
(30, 'Mercantil', '1247-8624-44-4444359550', 'J-12345678-9', '2414-124-3241', 'diego0510lopez@gmail.com', 'Pago Movil,Transferencia', 'habilitado'),
(31, 'Zelle', '1247-8624-56-0876896596', 'J-12345678-9', '0414-158-0151', 'diego0510lopez@gmail.com', 'Zelle', 'habilitado'),
(34, 'BNC', '1247862', '143123423442', '24141243241', 'EJEMPLO@GMAIL.COM', 'Pago Movil,Transferencia', 'habilitado');

-- --------------------------------------------------------

--
-- Estructura de tabla para la tabla `tbl_despachos`
--

DROP TABLE IF EXISTS `tbl_despachos`;
CREATE TABLE `tbl_despachos` (
  `id_despachos` int(11) NOT NULL,
  `id_clientes` int(11) NOT NULL,
  `fecha_despacho` date NOT NULL,
  `tipocompra` varchar(10) NOT NULL,
  `estado` enum('Por Despachar','Despachado') NOT NULL DEFAULT 'Por Despachar',
  `activo` tinyint(1) DEFAULT NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_general_ci;

--
-- Volcado de datos para la tabla `tbl_despachos`
--

INSERT INTO `tbl_despachos` (`id_despachos`, `id_clientes`, `fecha_despacho`, `tipocompra`, `estado`, `activo`) VALUES
(3, 12, '2025-07-23', 'Presencial', 'Despachado', 1),
(4, 12, '2025-09-01', 'Online', 'Por Despachar', 1),
(5, 12, '2025-09-01', 'Presencial', 'Por Despachar', 1),
(7, 12, '2025-10-12', 'Presencial', 'Por Despachar', 0),
(8, 12, '2025-10-12', 'Presencial', 'Por Despachar', 0),
(9, 12, '2025-10-12', 'Presencial', 'Por Despachar', 0),
(11, 12, '2025-10-12', 'Presencial', 'Por Despachar', 0),
(12, 12, '2025-10-13', 'Presencial', 'Por Despachar', 0),
(13, 12, '2025-10-13', 'Presencial', 'Por Despachar', 0),
(14, 12, '2025-10-13', 'Presencial', 'Por Despachar', 0),
(15, 12, '2025-10-13', 'Presencial', 'Por Despachar', 0),
(16, 12, '2025-10-13', 'Presencial', 'Por Despachar', 0),
(17, 12, '2025-10-13', 'Presencial', 'Por Despachar', 0),
(18, 12, '2025-10-13', 'Presencial', 'Por Despachar', 0),
(19, 12, '2025-10-13', 'Presencial', 'Por Despachar', 0),
(20, 12, '2025-10-13', 'Presencial', 'Por Despachar', 0),
(21, 12, '2025-10-13', 'Presencial', 'Por Despachar', 0),
(22, 12, '2025-10-13', 'Presencial', 'Por Despachar', 0),
(23, 12, '2025-10-13', 'Presencial', 'Por Despachar', 0),
(24, 12, '2025-10-13', 'Presencial', 'Por Despachar', 0),
(25, 12, '2025-10-13', 'Presencial', 'Por Despachar', 0),
(26, 12, '2025-10-13', 'Presencial', 'Por Despachar', 0),
(32, 12, '2025-10-13', 'Presencial', 'Por Despachar', 0),
(34, 12, '2025-10-13', 'Presencial', 'Por Despachar', 0),
(35, 13, '2026-11-22', 'Presencial', 'Por Despachar', 1),
(36, 10, '2026-11-25', 'Presencial', 'Por Despachar', 1),
(37, 10, '2026-11-25', 'Presencial', 'Por Despachar', 1),
(38, 11, '2026-11-25', 'Presencial', 'Por Despachar', 1),
(39, 10, '2026-11-25', 'Presencial', 'Por Despachar', 1),
(40, 11, '2026-11-25', 'Presencial', 'Por Despachar', 1),
(41, 12, '2026-11-29', 'Presencial', 'Por Despachar', 1);

-- --------------------------------------------------------

--
-- Estructura de tabla para la tabla `tbl_despacho_detalle`
--

DROP TABLE IF EXISTS `tbl_despacho_detalle`;
CREATE TABLE `tbl_despacho_detalle` (
  `id_detalle` int(11) NOT NULL,
  `id_despacho` int(11) NOT NULL,
  `id_producto` int(11) NOT NULL,
  `cantidad` int(11) NOT NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_general_ci;

--
-- Volcado de datos para la tabla `tbl_despacho_detalle`
--

INSERT INTO `tbl_despacho_detalle` (`id_detalle`, `id_despacho`, `id_producto`, `cantidad`) VALUES
(2, 3, 31, 1),
(3, 3, 32, 1),
(4, 4, 28, 1),
(5, 5, 41, 1),
(7, 7, 41, 1),
(8, 8, 40, 1),
(9, 9, 41, 1),
(11, 11, 41, 1),
(12, 12, 41, 1),
(13, 13, 41, 1),
(14, 14, 28, 1),
(15, 15, 28, 1),
(16, 16, 31, 1),
(17, 17, 31, 1),
(18, 18, 31, 1),
(19, 19, 31, 1),
(20, 20, 31, 1),
(21, 21, 31, 1),
(22, 22, 31, 1),
(23, 23, 31, 1),
(24, 24, 31, 1),
(25, 25, 31, 1),
(26, 26, 41, 1),
(32, 32, 41, 1),
(34, 34, 41, 1),
(35, 35, 28, 2),
(36, 35, 29, 1),
(37, 36, 31, 1),
(38, 36, 30, 1),
(39, 36, 32, 1),
(40, 37, 35, 1),
(41, 38, 31, 1),
(42, 38, 32, 1),
(43, 38, 33, 1),
(44, 39, 29, 1),
(45, 40, 31, 1),
(46, 41, 29, 1),
(47, 41, 41, 1),
(48, 41, 38, 1);

-- --------------------------------------------------------

--
-- Estructura de tabla para la tabla `tbl_detalles_pago`
--

DROP TABLE IF EXISTS `tbl_detalles_pago`;
CREATE TABLE `tbl_detalles_pago` (
  `id_detalles` int(11) NOT NULL,
  `id_factura` int(11) NOT NULL,
  `id_cuenta` int(11) NOT NULL,
  `observaciones` varchar(200) NOT NULL,
  `referencia` varchar(2048) NOT NULL,
  `fecha` date NOT NULL,
  `tipo` varchar(20) NOT NULL,
  `monto` float(8,2) NOT NULL,
  `comprobante` varchar(255) NOT NULL,
  `estatus` varchar(20) NOT NULL DEFAULT 'En Proceso'
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_general_ci;

--
-- Volcado de datos para la tabla `tbl_detalles_pago`
--

INSERT INTO `tbl_detalles_pago` (`id_detalles`, `id_factura`, `id_cuenta`, `observaciones`, `referencia`, `fecha`, `tipo`, `monto`, `comprobante`, `estatus`) VALUES
(43, 33, 29, '', '2423452', '2025-08-28', 'Pago Movil', 170000.00, 'assets/img/comprobantes/comprobante_1756429769_0.jpg', 'En Proceso'),
(44, 33, 25, '', '123456', '2025-08-28', 'Transferencia', 615.70, 'assets/img/comprobantes/comprobante_1756428648_0.jpg', 'En Proceso'),
(45, 35, 25, '', '1253257578', '2025-09-01', 'Pago Movil', 148444.00, 'assets/img/comprobantes/1756772165_imagen_2025-09-01_201134160.png', 'Pago Procesado'),
(46, 36, 27, '', '098098', '2025-09-01', 'Transferencia', 448.40, 'assets/img/comprobantes/1756773692_Imagen_de_WhatsApp_2025-08-06_a_las_20.29.40_9e358cd4-removebg-previ', 'Pago Procesado'),
(47, 33, 30, '', '998787', '2025-10-12', 'Pago Movil', 226488.95, 'assets/img/comprobantes/comprobante_1760307198_0.png', 'En Proceso'),
(48, 33, 10, '', '0979633', '2025-10-12', 'Pago Movil', 226488.95, 'assets/img/comprobantes/comprobante_1760308540_0.png', 'En Proceso'),
(49, 33, 28, '', '754353', '2025-10-12', 'Pago Movil', 226488.95, 'assets/img/comprobantes/comprobante_1760308787_0.png', 'En Proceso'),
(50, 60, 30, '', '884675465463', '2025-10-13', 'Pago Movil', 686.41, 'assets/img/comprobantes/1760406723_Grafico_Despachos_Estado.png', 'En Proceso'),
(52, 62, 30, '', '8747857544', '2025-10-13', 'Pago Movil', 686.00, 'assets/img/comprobantes/1760407024_Grafico_Despachos_Estado.png', 'En Proceso'),
(53, 207, 25, '', 'AAABAFpKllWBsbRUcJxXlpHifj1XXquJcP3Ko3mn6EWC4i23JHS1zCqtUDN4SBhxflbKCXiSDizOiHvh4OjQoP/UJ/zF5dqzjMmKpn1Fwh0MbBRPUMLTpEr83dJyvUJ3yJ7g7AjU1jcq4WrDpO8LFyRyLSRGUlH0DUMc/2ET5YKQagxO+xZOWNIHL4t0qyjOe2qDHrUWcKaCgi+E0dhBy27pbldx68aUjJUm1l9Rr2DysOb7gGD5ZSPv3mAYZinekwLQqhSAX5DVqQNe+ucKZEMKVVSqw5B5dhvRCYT0o6ZgtYf2B/RYZ4XpohENS3uiSmx0P/33RjUtqGqr7DPlTy1qQGNbUZ0GOgmeLPKm5bdOqG7EJB7QJzBWiWIEgR8LL/Ya/w==', '2026-11-22', 'Pago Movil', 8535.95, 'comprobante_1795386359_0.jpeg', 'En Proceso'),
(54, 208, 34, 'Tel. Pagador: 0412-432-3456', 'AAABAAbu1zO/8svzfOgWfhBiAS1tSpzUipY1ND/lltJhyICT2e8l+8+TVAYh0+Icna09p4CZaj7FQmGXc1xxVN726ex2uwhSt60hz2PjfGIA//GOMSHmJA74IUfP0JAW6onAWp7zaFLwdk6TASZaWcaDvJy0kZWkQIDr4JlKC4ZPu6MxJ9Z0LQIBF2ObEJUBCtRnZP0wJjk9yAYLoMtx1GzifmQbbABVEfwJ/UQJjOjzvuUnPC9JrpyCIoqqH5dWACR4qUcxAoQpODBPmNpSq2m2W+bk/TqZX409JssAVjO1itA2rN2MR/syqOlO00o4aitAF86tK7DUVpW04Qw6vZKmxqR8u2alikkafVfh/C7rBtB8lT+JH1/EjXkpGVzJeZfG6g==', '2026-11-22', 'Pago Movil', 37.97, 'assets/img/comprobantes/comprobante_6b03746b8452c_1795388523.jpg', 'En Proceso'),
(55, 209, 0, '', 'AAABAAxopJARwrh5v8BYyPMl7rpTbjJ/9RObdUyNelGbjdni7uPWwZmOSUg1YNzl9cTy2w+eR2+2LR+683unjxEFaIWHqepJS2dfj+awK8cj1Tj1R2GorVYAthsQG+XPYwZUQlkHvXglrJitDwKd7eKyNIBBz0+yiNA/WT42OPNsXHe/vTRrz8ZuYRAAs3CdA/ehTT2sVt0b4FHeMpezMXeqWhr1H9wr5Xb86OethTg2HBJmCjXf8iw50EB5+J8LB5K0GaXO1epSDWSx7UABXDiFcNCN+QvPxafn8eYh0bo4OMZD7shNhAe/F0udcesLyuDVr9uxK8il0SSDxshrOwWyvt0x8Br+poQfo7XrGEcPnch4xwd0tcB1W3iFu89VhP7sHQ==', '2026-11-22', 'Pago Movil', 909383.00, 'assets/img/uploads/comprobantes/1795393580_Diagrama de Secuencia CasaLai-2. Gestionas Recepcion.jpg', 'En Proceso'),
(56, 210, 0, '', 'AAABAIjsTXE4q4ymoD59z9cMl1/GHZehozqzfm12W7c9ugDVWBoC9FKMcbn86gmF0rJHB6W1upPezuuKj2mim7z/auUH2ov5Nb6FAEVCVkjT09DMbHi7HnecwoVvFsEtP9wRYFTla66zQfi47f0nyP3/RtfINkW0+3v3ziXXdzPBPldCpJcf1EK99Q7N4YaY8BbKEfLTUVlHGPGSwLezzjE459+ROIglv9vLP+cUEjq3VQe0PMwIIuLT3AQEZ46bLJgy7EjUJ8uqPTeqT6csK/QsTtechN+bMxdHViwXjw7bWFEEbHtrp/yUXVZL80U/Jb/sHrpAOBZ2CbrxABtpogPpaY18ZGseAnvJO81eNt4CpN/X3ghpWT5zd7peX7wybndP9Q==', '2026-11-25', 'Pago Movil', 23904.00, 'assets/img/uploads/comprobantes/1795631482_code6.png', 'En Proceso'),
(57, 211, 9, '', 'AAABACzb+tVk38kiU3yJVSMHMaJKjIX/3QuGLiwhNUxI1cB394f9fwp02a/4+YPcdHiqs5SwQPJTyH9hoZBFruSK59toh53JlIS/1Zr6Uwqc0bOmCYlcnJKibnwwqJfcES+wwrSWsrKjqPa7UcoEKqgXr/pocdtKvIPfIVDniIUNIvkHWoxBJgWnewwDrIl8x0mPjICMc/iHjeDNrqiMiOgObKiDJN7ySkIrXlHo8OaYa3nLDq8dfHIBqcE+zRE3+qm/9vzkYANFlRAlU37hD4nULTIo7U66/ICryP2XiAux841aX2d0xmW2IxZKOaj9ifl2pBasdM7mT+he14ZEhoDrU5stdvuFRNVOMFx2MT/P0anjyd75sgLhQCZUEfjMAOP9eA==', '2026-11-25', 'Pago Movil', 8156.00, 'assets/img/uploads/comprobantes/1795631920_Diapositiva1.JPG', 'Pago Procesado'),
(58, 212, 0, '', '', '2026-11-25', 'Efectivo', 1000.00, 'assets/img/uploads/comprobantes/bolivar.png', 'Pago Procesado'),
(59, 212, 10, '', 'AAABAASU6w+0dY2dw3Pi2PoncytLe6L9ZYagolAEZxkY8qsAvEIBxj1c/gYPkQqLSwpPtGeOZGaehhvK+nIfZdnDnRkNYGmDH4LRYf97OY4/5a9RkSjVXLk5ugR1ermQPf6mNH75+qTgKTk+kkGJyyDpphmJ5WmeVbAPKwwxID9j/D+uVdJ1jzMFT8UZvNAsShCMejR6B0tv2BnxSicr5zy0nFVLmoYG6Rwctrz/ocmrYbQGN3fTigCdCNEvbsvMpLXghoJoKwboPUALT5UQ/Z/zypiX97TP/TSVNrJr56lMK4AWBjx/Eqp4LT6xe92cdxQrTJxz75PHg+QZpW6GNzFwJQkRvVWpWScrwJ9o/1fj/oItZFSmO2eRziOHQKciLo11Zg==', '2026-11-25', 'Pago Movil', 19608.38, 'assets/img/uploads/comprobantes/1795632452_WhatsApp Image 2026-11-04 at 4.58.07 PM.jpeg', 'Pago Procesado'),
(60, 213, 1, '', '', '2026-11-25', 'Efectivo en $', 225105.55, 'assets/img/uploads/comprobantes/dolar.png', 'Pago Procesado'),
(61, 214, 31, '', 'AAABAI3RgFXtzMzUZ2zXB6fJongiir08REgufnKvfn7P7sEZEB/hGrVMvfSdFrUyJvuhhgw8it3pFqL7WfSuJiQiQiIJE2FTQR21mJQ9u6xVpoUTfDwd5hm5sg9geT2Ff5X1ispUXVNiPfaO34sw9I0d28xlqFqekvtTf+BuDRihzx1Ahhby+3/VOtb4gz9V5AYgY03e0OknluYvvNHZ5O0vg2mjC4DF7XbsicJ7ptXtM52xlVcH5sBWjvGNTaXg/IoLgw1YZofSmgIajoUc+FLMnh8Ceb3QV0KA1XVRF/cjuMj2fHDcUOQ7ndACkkojYOYkLP03upYYkLkWzGonLsplTDQ3UxLemyn7c2a2NcT1RiyE0lzJaNu00CmB65+d+P9BJA==', '2026-11-25', 'Zelle', 6605.56, 'assets/img/uploads/comprobantes/1795633583_WhatsApp Image 2026-11-04 at 4.58.08 PM.jpeg', 'Pago Procesado'),
(62, 215, 1, '', '', '2026-11-29', 'Efectivo en $', 314776.88, 'assets/img/uploads/comprobantes/dolar.png', 'Pago Procesado');

-- --------------------------------------------------------

--
-- Estructura de tabla para la tabla `tbl_detalle_recepcion_productos`
--

DROP TABLE IF EXISTS `tbl_detalle_recepcion_productos`;
CREATE TABLE `tbl_detalle_recepcion_productos` (
  `id_detalle_recepcion_productos` int(11) NOT NULL,
  `id_recepcion` int(11) NOT NULL,
  `id_producto` int(11) NOT NULL,
  `costo` decimal(12,2) NOT NULL,
  `cantidad` int(11) NOT NULL DEFAULT 1
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_general_ci;

--
-- Volcado de datos para la tabla `tbl_detalle_recepcion_productos`
--

INSERT INTO `tbl_detalle_recepcion_productos` (`id_detalle_recepcion_productos`, `id_recepcion`, `id_producto`, `costo`, `cantidad`) VALUES
(12, 10, 33, 20.00, 2),
(13, 10, 32, 30.00, 4),
(14, 11, 32, 2500.00, 1),
(15, 11, 29, 123.00, 1),
(16, 11, 28, 1.00, 1),
(17, 12, 28, 295.00, 2),
(18, 12, 29, 135.00, 6),
(19, 12, 30, 22.00, 15),
(20, 12, 31, 16.00, 20),
(21, 12, 32, 120.00, 3),
(22, 12, 33, 42.00, 12),
(23, 12, 36, 14.50, 10),
(24, 12, 35, 10.50, 15),
(25, 12, 34, 8.00, 30),
(26, 12, 37, 6.60, 25),
(27, 12, 38, 35.00, 8),
(28, 12, 39, 12.50, 12),
(29, 12, 40, 20.00, 10),
(30, 12, 41, 45.00, 8),
(31, 13, 28, 280.00, 3),
(32, 13, 29, 150.00, 4),
(33, 13, 30, 25.00, 10),
(34, 13, 31, 18.50, 12),
(35, 13, 32, 115.00, 2),
(36, 13, 33, 45.00, 8),
(37, 13, 36, 16.00, 15),
(38, 13, 35, 12.00, 20),
(39, 13, 34, 9.50, 25),
(40, 13, 37, 7.00, 15),
(41, 13, 38, 32.00, 6),
(42, 13, 39, 14.00, 10),
(43, 13, 40, 22.00, 8),
(44, 13, 41, 48.00, 5),
(45, 14, 28, 295.00, 2),
(46, 14, 29, 145.00, 6),
(47, 14, 37, 6.50, 20),
(48, 14, 39, 13.50, 12),
(49, 14, 41, 50.00, 4),
(50, 14, 33, 42.00, 10),
(51, 14, 40, 24.00, 6),
(52, 15, 28, 280.00, 3),
(53, 15, 29, 150.00, 4),
(54, 15, 37, 7.00, 15),
(55, 15, 39, 14.00, 10),
(56, 15, 41, 48.00, 5),
(57, 15, 33, 45.00, 8),
(58, 15, 40, 22.00, 8),
(59, 16, 38, 32.00, 6),
(60, 16, 37, 7.00, 15),
(61, 16, 36, 16.00, 15),
(62, 16, 34, 9.50, 25),
(63, 16, 35, 12.00, 20),
(64, 17, 28, 250.00, 15),
(65, 18, 32, 115.00, 2),
(66, 18, 30, 25.00, 10),
(67, 18, 31, 18.50, 12),
(68, 18, 33, 45.00, 8);

-- --------------------------------------------------------

--
-- Estructura de tabla para la tabla `tbl_facturas`
--

DROP TABLE IF EXISTS `tbl_facturas`;
CREATE TABLE `tbl_facturas` (
  `id_factura` int(11) NOT NULL,
  `fecha` date NOT NULL,
  `cliente` int(11) NOT NULL,
  `descuento` int(3) DEFAULT NULL,
  `estatus` varchar(20) NOT NULL DEFAULT 'Borrador'
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_general_ci;

--
-- Volcado de datos para la tabla `tbl_facturas`
--

INSERT INTO `tbl_facturas` (`id_factura`, `fecha`, `cliente`, `descuento`, `estatus`) VALUES
(33, '2025-07-11', 11, 0, 'En Proceso'),
(34, '2025-07-22', 10, 0, 'Borrador'),
(35, '2025-09-01', 12, 0, 'Pagada'),
(36, '2025-09-01', 12, 0, 'Pagada'),
(37, '2025-10-12', 11, 0, 'Borrador'),
(38, '2025-10-12', 11, 0, 'Borrador'),
(39, '2025-10-12', 12, 0, 'Borrador'),
(40, '2025-10-13', 12, 0, 'Borrador'),
(41, '2025-10-13', 12, 0, 'Borrador'),
(42, '2025-10-13', 12, 0, 'Borrador'),
(43, '2025-10-13', 12, 0, 'Borrador'),
(44, '2025-10-13', 12, 0, 'Borrador'),
(45, '2025-10-13', 12, 0, 'Borrador'),
(46, '2025-10-13', 12, 0, 'Borrador'),
(47, '2025-10-13', 12, 0, 'Borrador'),
(48, '2025-10-13', 12, 0, 'Borrador'),
(49, '2025-10-13', 12, 0, 'Borrador'),
(50, '2025-10-13', 12, 0, 'Borrador'),
(51, '2025-10-13', 12, 0, 'Borrador'),
(52, '2025-10-13', 12, 0, 'Borrador'),
(53, '2025-10-13', 12, 0, 'Borrador'),
(54, '2025-10-13', 12, 0, 'Borrador'),
(60, '2025-10-13', 12, 0, 'Borrador'),
(62, '2025-10-13', 12, 0, 'Borrador'),
(63, '2026-06-01', 10, 0, 'Pago Procesado'),
(64, '2026-06-09', 11, 0, 'Pago Procesado'),
(65, '2026-06-17', 12, 0, 'Pago Procesado'),
(66, '2026-06-25', 13, 0, 'Pago Procesado'),
(67, '2026-07-03', 14, 0, 'Pago Procesado'),
(68, '2026-07-11', 10, 0, 'Pago Procesado'),
(69, '2026-07-13', 11, 0, 'Pago Procesado'),
(70, '2026-07-21', 12, 0, 'Pago Procesado'),
(71, '2026-07-29', 13, 0, 'Pago Procesado'),
(72, '2026-08-06', 14, 0, 'Pago Procesado'),
(73, '2026-08-14', 10, 0, 'Pago Procesado'),
(74, '2026-08-22', 11, 0, 'Pago Procesado'),
(75, '2026-08-24', 12, 0, 'Pago Procesado'),
(76, '2026-09-01', 13, 0, 'Pago Procesado'),
(77, '2026-09-09', 14, 0, 'Pago Procesado'),
(78, '2026-09-17', 10, 0, 'Pago Procesado'),
(79, '2026-09-25', 11, 0, 'Pago Procesado'),
(80, '2026-10-03', 12, 0, 'Pago Procesado'),
(81, '2026-10-05', 13, 0, 'Pago Procesado'),
(82, '2026-10-13', 14, 0, 'Pago Procesado'),
(83, '2026-10-21', 10, 0, 'Pago Procesado'),
(84, '2026-10-29', 11, 0, 'Pago Procesado'),
(85, '2026-11-06', 12, 0, 'Pago Procesado'),
(86, '2026-11-14', 13, 0, 'Pago Procesado'),
(87, '2026-06-02', 14, 0, 'Pago Procesado'),
(88, '2026-06-10', 10, 0, 'Pago Procesado'),
(89, '2026-06-18', 11, 0, 'Pago Procesado'),
(90, '2026-06-26', 12, 0, 'Pago Procesado'),
(91, '2026-07-04', 13, 0, 'Pago Procesado'),
(92, '2026-07-06', 14, 0, 'Pago Procesado'),
(93, '2026-07-14', 10, 0, 'Pago Procesado'),
(94, '2026-07-22', 11, 0, 'Pago Procesado'),
(95, '2026-07-30', 12, 0, 'Pago Procesado'),
(96, '2026-08-07', 13, 0, 'Pago Procesado'),
(97, '2026-08-15', 14, 0, 'Pago Procesado'),
(98, '2026-08-17', 10, 0, 'Pago Procesado'),
(99, '2026-08-25', 11, 0, 'Pago Procesado'),
(100, '2026-09-02', 12, 0, 'Pago Procesado'),
(101, '2026-09-10', 13, 0, 'Pago Procesado'),
(102, '2026-09-18', 14, 0, 'Pago Procesado'),
(103, '2026-09-26', 10, 0, 'Pago Procesado'),
(104, '2026-09-28', 11, 0, 'Pago Procesado'),
(105, '2026-10-06', 12, 0, 'Pago Procesado'),
(106, '2026-10-14', 13, 0, 'Pago Procesado'),
(107, '2026-10-22', 14, 0, 'Pago Procesado'),
(108, '2026-10-30', 10, 0, 'Pago Procesado'),
(109, '2026-11-07', 11, 0, 'Pago Procesado'),
(110, '2026-11-09', 12, 0, 'Pago Procesado'),
(111, '2026-06-03', 13, 0, 'Pago Procesado'),
(112, '2026-06-11', 14, 0, 'Pago Procesado'),
(113, '2026-06-19', 10, 0, 'Pago Procesado'),
(114, '2026-06-27', 11, 0, 'Pago Procesado'),
(115, '2026-06-29', 12, 0, 'Pago Procesado'),
(116, '2026-07-07', 13, 0, 'Pago Procesado'),
(117, '2026-07-15', 14, 0, 'Pago Procesado'),
(118, '2026-07-23', 10, 0, 'Pago Procesado'),
(119, '2026-07-31', 11, 0, 'Pago Procesado'),
(120, '2026-08-08', 12, 0, 'Pago Procesado'),
(121, '2026-08-10', 13, 0, 'Pago Procesado'),
(122, '2026-08-18', 14, 0, 'Pago Procesado'),
(123, '2026-08-26', 10, 0, 'Pago Procesado'),
(124, '2026-09-03', 11, 0, 'Pago Procesado'),
(125, '2026-09-11', 12, 0, 'Pago Procesado'),
(126, '2026-09-19', 13, 0, 'Pago Procesado'),
(127, '2026-09-21', 14, 0, 'Pago Procesado'),
(128, '2026-09-29', 10, 0, 'Pago Procesado'),
(129, '2026-10-07', 11, 0, 'Pago Procesado'),
(130, '2026-10-15', 12, 0, 'Pago Procesado'),
(131, '2026-10-23', 13, 0, 'Pago Procesado'),
(132, '2026-10-31', 14, 0, 'Pago Procesado'),
(133, '2026-11-02', 10, 0, 'Pago Procesado'),
(134, '2026-11-10', 11, 0, 'Pago Procesado'),
(135, '2026-06-04', 12, 0, 'Pago Procesado'),
(136, '2026-06-12', 13, 0, 'Pago Procesado'),
(137, '2026-06-20', 14, 0, 'Pago Procesado'),
(138, '2026-06-22', 10, 0, 'Pago Procesado'),
(139, '2026-06-30', 11, 0, 'Pago Procesado'),
(140, '2026-07-08', 12, 0, 'Pago Procesado'),
(141, '2026-07-16', 13, 0, 'Pago Procesado'),
(142, '2026-07-24', 14, 0, 'Pago Procesado'),
(143, '2026-08-01', 10, 0, 'Pago Procesado'),
(144, '2026-08-03', 11, 0, 'Pago Procesado'),
(145, '2026-08-11', 12, 0, 'Pago Procesado'),
(146, '2026-08-19', 13, 0, 'Pago Procesado'),
(147, '2026-08-27', 14, 0, 'Pago Procesado'),
(148, '2026-09-04', 10, 0, 'Pago Procesado'),
(149, '2026-09-12', 11, 0, 'Pago Procesado'),
(150, '2026-09-14', 12, 0, 'Pago Procesado'),
(151, '2026-09-22', 13, 0, 'Pago Procesado'),
(152, '2026-09-30', 14, 0, 'Pago Procesado'),
(153, '2026-10-08', 10, 0, 'Pago Procesado'),
(154, '2026-10-16', 11, 0, 'Pago Procesado'),
(155, '2026-10-24', 12, 0, 'Pago Procesado'),
(156, '2026-10-26', 13, 0, 'Pago Procesado'),
(157, '2026-11-03', 14, 0, 'Pago Procesado'),
(158, '2026-11-11', 10, 0, 'Pago Procesado'),
(159, '2026-06-05', 11, 0, 'Pago Procesado'),
(160, '2026-06-13', 12, 0, 'Pago Procesado'),
(161, '2026-06-15', 13, 0, 'Pago Procesado'),
(162, '2026-06-23', 14, 0, 'Pago Procesado'),
(163, '2026-07-01', 10, 0, 'Pago Procesado'),
(164, '2026-07-09', 11, 0, 'Pago Procesado'),
(165, '2026-07-17', 12, 0, 'Pago Procesado'),
(166, '2026-07-25', 13, 0, 'Pago Procesado'),
(167, '2026-07-27', 14, 0, 'Pago Procesado'),
(168, '2026-08-04', 10, 0, 'Pago Procesado'),
(169, '2026-08-12', 11, 0, 'Pago Procesado'),
(170, '2026-08-20', 12, 0, 'Pago Procesado'),
(171, '2026-08-28', 13, 0, 'Pago Procesado'),
(172, '2026-09-05', 14, 0, 'Pago Procesado'),
(173, '2026-09-07', 10, 0, 'Pago Procesado'),
(174, '2026-09-15', 11, 0, 'Pago Procesado'),
(175, '2026-09-23', 12, 0, 'Pago Procesado'),
(176, '2026-10-01', 13, 0, 'Pago Procesado'),
(177, '2026-10-09', 14, 0, 'Pago Procesado'),
(178, '2026-10-17', 10, 0, 'Pago Procesado'),
(179, '2026-10-19', 11, 0, 'Pago Procesado'),
(180, '2026-10-27', 12, 0, 'Pago Procesado'),
(181, '2026-11-04', 13, 0, 'Pago Procesado'),
(182, '2026-11-12', 14, 0, 'Pago Procesado'),
(183, '2026-06-06', 10, 0, 'Pago Procesado'),
(184, '2026-06-08', 11, 0, 'Pago Procesado'),
(185, '2026-06-16', 12, 0, 'Pago Procesado'),
(186, '2026-06-24', 13, 0, 'Pago Procesado'),
(187, '2026-07-02', 14, 0, 'Pago Procesado'),
(188, '2026-07-10', 10, 0, 'Pago Procesado'),
(189, '2026-07-18', 11, 0, 'Pago Procesado'),
(190, '2026-07-20', 12, 0, 'Pago Procesado'),
(191, '2026-07-28', 13, 0, 'Pago Procesado'),
(192, '2026-08-05', 14, 0, 'Pago Procesado'),
(193, '2026-08-13', 10, 0, 'Pago Procesado'),
(194, '2026-08-21', 11, 0, 'Pago Procesado'),
(195, '2026-08-29', 12, 0, 'Pago Procesado'),
(196, '2026-08-31', 13, 0, 'Pago Procesado'),
(197, '2026-09-08', 14, 0, 'Pago Procesado'),
(198, '2026-09-16', 10, 0, 'Pago Procesado'),
(199, '2026-09-24', 11, 0, 'Pago Procesado'),
(200, '2026-10-02', 12, 0, 'Pago Procesado'),
(201, '2026-10-10', 13, 0, 'Pago Procesado'),
(202, '2026-10-12', 14, 0, 'Pago Procesado'),
(203, '2026-10-20', 10, 0, 'Pago Procesado'),
(204, '2026-10-28', 11, 0, 'Pago Procesado'),
(205, '2026-11-05', 12, 0, 'Pago Procesado'),
(206, '2026-11-13', 13, 0, 'Pago Procesado'),
(207, '2026-11-22', 11, 0, 'En Proceso'),
(208, '2026-11-22', 11, 0, 'En Proceso'),
(209, '2026-11-22', 13, 0, 'Pagada en Oficina'),
(210, '2026-11-25', 10, 0, 'Pagada en Oficina'),
(211, '2026-11-25', 10, 0, 'Pagada en Oficina'),
(212, '2026-11-25', 11, 0, 'Pagada en Oficina'),
(213, '2026-11-25', 10, 0, 'Pagada en Oficina'),
(214, '2026-11-25', 11, 0, 'Pagada en Oficina'),
(215, '2026-11-29', 12, 0, 'Pagada en Oficina');

-- --------------------------------------------------------

--
-- Estructura de tabla para la tabla `tbl_factura_detalle`
--

DROP TABLE IF EXISTS `tbl_factura_detalle`;
CREATE TABLE `tbl_factura_detalle` (
  `id` int(11) NOT NULL,
  `factura_id` int(11) NOT NULL,
  `id_producto` int(11) NOT NULL,
  `cantidad` int(11) NOT NULL DEFAULT 1,
  `precio_unitario` float NOT NULL DEFAULT 0,
  `id_combo` int(11) DEFAULT NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_general_ci;

--
-- Volcado de datos para la tabla `tbl_factura_detalle`
--

INSERT INTO `tbl_factura_detalle` (`id`, `factura_id`, `id_producto`, `cantidad`, `precio_unitario`, `id_combo`) VALUES
(21, 33, 28, 1, 372.66, NULL),
(22, 35, 28, 1, 372.66, NULL),
(23, 36, 41, 1, 57.32, NULL),
(24, 37, 32, 3, 8, NULL),
(25, 37, 41, 1, 57.32, NULL),
(26, 37, 30, 1, 10.75, NULL),
(27, 38, 28, 1, 372.66, NULL),
(28, 38, 32, 1, 8, NULL),
(29, 38, 41, 1, 57.32, NULL),
(30, 38, 30, 1, 10.75, NULL),
(31, 39, 41, 1, 57.32, NULL),
(32, 40, 41, 1, 57.32, NULL),
(33, 41, 41, 1, 57.32, NULL),
(34, 42, 28, 1, 372.66, NULL),
(35, 43, 28, 1, 372.66, NULL),
(36, 44, 31, 1, 7.16, NULL),
(37, 45, 31, 1, 7.16, NULL),
(38, 46, 31, 1, 7.16, NULL),
(39, 47, 31, 1, 7.16, NULL),
(40, 48, 31, 1, 7.16, NULL),
(41, 49, 31, 1, 7.16, NULL),
(42, 50, 31, 1, 7.16, NULL),
(43, 51, 31, 1, 7.16, NULL),
(44, 52, 31, 1, 7.16, NULL),
(45, 53, 31, 1, 7.16, NULL),
(46, 54, 41, 1, 57.32, NULL),
(52, 60, 41, 1, 57.32, NULL),
(54, 62, 41, 1, 57.32, NULL),
(55, 63, 28, 1, 0, NULL),
(56, 64, 28, 4, 0, NULL),
(57, 65, 28, 3, 0, NULL),
(58, 66, 28, 2, 0, NULL),
(59, 67, 28, 1, 0, NULL),
(60, 68, 28, 4, 0, NULL),
(61, 69, 28, 3, 0, NULL),
(62, 70, 28, 2, 0, NULL),
(63, 71, 28, 1, 0, NULL),
(64, 72, 28, 4, 0, NULL),
(65, 73, 28, 3, 0, NULL),
(66, 74, 28, 2, 0, NULL),
(67, 75, 28, 1, 0, NULL),
(68, 76, 28, 4, 0, NULL),
(69, 77, 28, 3, 0, NULL),
(70, 78, 28, 2, 0, NULL),
(71, 79, 28, 1, 0, NULL),
(72, 80, 28, 4, 0, NULL),
(73, 81, 28, 3, 0, NULL),
(74, 82, 28, 2, 0, NULL),
(75, 83, 28, 1, 0, NULL),
(76, 84, 28, 4, 0, NULL),
(77, 85, 28, 3, 0, NULL),
(78, 86, 28, 2, 0, NULL),
(79, 87, 29, 2, 0, NULL),
(80, 88, 29, 1, 0, NULL),
(81, 89, 29, 4, 0, NULL),
(82, 90, 29, 3, 0, NULL),
(83, 91, 29, 2, 0, NULL),
(84, 92, 29, 1, 0, NULL),
(85, 93, 29, 4, 0, NULL),
(86, 94, 29, 3, 0, NULL),
(87, 95, 29, 2, 0, NULL),
(88, 96, 29, 1, 0, NULL),
(89, 97, 29, 4, 0, NULL),
(90, 98, 29, 3, 0, NULL),
(91, 99, 29, 2, 0, NULL),
(92, 100, 29, 1, 0, NULL),
(93, 101, 29, 4, 0, NULL),
(94, 102, 29, 3, 0, NULL),
(95, 103, 29, 2, 0, NULL),
(96, 104, 29, 1, 0, NULL),
(97, 105, 29, 4, 0, NULL),
(98, 106, 29, 3, 0, NULL),
(99, 107, 29, 2, 0, NULL),
(100, 108, 29, 1, 0, NULL),
(101, 109, 29, 4, 0, NULL),
(102, 110, 29, 3, 0, NULL),
(103, 111, 30, 3, 0, NULL),
(104, 112, 30, 2, 0, NULL),
(105, 113, 30, 1, 0, NULL),
(106, 114, 30, 4, 0, NULL),
(107, 115, 30, 3, 0, NULL),
(108, 116, 30, 2, 0, NULL),
(109, 117, 30, 1, 0, NULL),
(110, 118, 30, 4, 0, NULL),
(111, 119, 30, 3, 0, NULL),
(112, 120, 30, 2, 0, NULL),
(113, 121, 30, 1, 0, NULL),
(114, 122, 30, 4, 0, NULL),
(115, 123, 30, 3, 0, NULL),
(116, 124, 30, 2, 0, NULL),
(117, 125, 30, 1, 0, NULL),
(118, 126, 30, 4, 0, NULL),
(119, 127, 30, 3, 0, NULL),
(120, 128, 30, 2, 0, NULL),
(121, 129, 30, 1, 0, NULL),
(122, 130, 30, 4, 0, NULL),
(123, 131, 30, 3, 0, NULL),
(124, 132, 30, 2, 0, NULL),
(125, 133, 30, 1, 0, NULL),
(126, 134, 30, 4, 0, NULL),
(127, 135, 31, 4, 0, NULL),
(128, 136, 31, 3, 0, NULL),
(129, 137, 31, 2, 0, NULL),
(130, 138, 31, 1, 0, NULL),
(131, 139, 31, 4, 0, NULL),
(132, 140, 31, 3, 0, NULL),
(133, 141, 31, 2, 0, NULL),
(134, 142, 31, 1, 0, NULL),
(135, 143, 31, 4, 0, NULL),
(136, 144, 31, 3, 0, NULL),
(137, 145, 31, 2, 0, NULL),
(138, 146, 31, 1, 0, NULL),
(139, 147, 31, 4, 0, NULL),
(140, 148, 31, 3, 0, NULL),
(141, 149, 31, 2, 0, NULL),
(142, 150, 31, 1, 0, NULL),
(143, 151, 31, 4, 0, NULL),
(144, 152, 31, 3, 0, NULL),
(145, 153, 31, 2, 0, NULL),
(146, 154, 31, 1, 0, NULL),
(147, 155, 31, 4, 0, NULL),
(148, 156, 31, 3, 0, NULL),
(149, 157, 31, 2, 0, NULL),
(150, 158, 31, 1, 0, NULL),
(151, 159, 32, 1, 0, NULL),
(152, 160, 32, 4, 0, NULL),
(153, 161, 32, 3, 0, NULL),
(154, 162, 32, 2, 0, NULL),
(155, 163, 32, 1, 0, NULL),
(156, 164, 32, 4, 0, NULL),
(157, 165, 32, 3, 0, NULL),
(158, 166, 32, 2, 0, NULL),
(159, 167, 32, 1, 0, NULL),
(160, 168, 32, 4, 0, NULL),
(161, 169, 32, 3, 0, NULL),
(162, 170, 32, 2, 0, NULL),
(163, 171, 32, 1, 0, NULL),
(164, 172, 32, 4, 0, NULL),
(165, 173, 32, 3, 0, NULL),
(166, 174, 32, 2, 0, NULL),
(167, 175, 32, 1, 0, NULL),
(168, 176, 32, 4, 0, NULL),
(169, 177, 32, 3, 0, NULL),
(170, 178, 32, 2, 0, NULL),
(171, 179, 32, 1, 0, NULL),
(172, 180, 32, 4, 0, NULL),
(173, 181, 32, 3, 0, NULL),
(174, 182, 32, 2, 0, NULL),
(175, 183, 33, 2, 0, NULL),
(176, 184, 33, 1, 0, NULL),
(177, 185, 33, 4, 0, NULL),
(178, 186, 33, 3, 0, NULL),
(179, 187, 33, 2, 0, NULL),
(180, 188, 33, 1, 0, NULL),
(181, 189, 33, 4, 0, NULL),
(182, 190, 33, 3, 0, NULL),
(183, 191, 33, 2, 0, NULL),
(184, 192, 33, 1, 0, NULL),
(185, 193, 33, 4, 0, NULL),
(186, 194, 33, 3, 0, NULL),
(187, 195, 33, 2, 0, NULL),
(188, 196, 33, 1, 0, NULL),
(189, 197, 33, 4, 0, NULL),
(190, 198, 33, 3, 0, NULL),
(191, 199, 33, 2, 0, NULL),
(192, 200, 33, 1, 0, NULL),
(193, 201, 33, 4, 0, NULL),
(194, 202, 33, 3, 0, NULL),
(195, 203, 33, 2, 0, NULL),
(196, 204, 33, 1, 0, NULL),
(197, 205, 33, 4, 0, NULL),
(198, 206, 33, 3, 0, NULL),
(199, 207, 32, 1, 8, NULL),
(200, 208, 38, 1, 37.97, NULL),
(201, 209, 28, 2, 0, NULL),
(202, 209, 29, 1, 0, NULL),
(203, 210, 31, 1, 0, NULL),
(204, 210, 30, 1, 0, NULL),
(205, 210, 32, 1, 0, NULL),
(206, 211, 35, 1, 0, NULL),
(207, 212, 31, 1, 0, NULL),
(208, 212, 32, 1, 0, NULL),
(209, 212, 33, 1, 0, NULL),
(210, 213, 29, 1, 0, NULL),
(211, 214, 31, 1, 0, NULL),
(212, 215, 29, 1, 0, NULL),
(213, 215, 41, 1, 0, NULL),
(214, 215, 38, 1, 0, NULL);

--
-- Disparadores `tbl_factura_detalle`
--
DROP TRIGGER IF EXISTS `trg_descontar_stock_detalle_insert`;
DELIMITER $$
CREATE TRIGGER `trg_descontar_stock_detalle_insert` AFTER INSERT ON `tbl_factura_detalle` FOR EACH ROW BEGIN

    DECLARE v_estatus VARCHAR(50);

    DECLARE v_stock_actual INT;

    DECLARE v_mensaje_error VARCHAR(255);



    -- 1. Obtener el estatus de la factura a la que pertenece este detalle

    SELECT estatus INTO v_estatus 

    FROM tbl_facturas 

    WHERE id_factura = NEW.factura_id;



    -- 2. Si la factura está "Pagada en Oficina", procesamos el inventario

    IF v_estatus = 'Pagada en Oficina' THEN

        

        -- Obtener el stock actual del producto que se está intentando insertar

        SELECT stock INTO v_stock_actual 

        FROM tbl_productos 

        WHERE id_producto = NEW.id_producto;



        -- 3. Validar si hay suficiente stock para la cantidad solicitada

        IF v_stock_actual < NEW.cantidad THEN

            SET v_mensaje_error = CONCAT('Error: Stock insuficiente para el producto ID ', NEW.id_producto, '. Disponible: ', v_stock_actual, ', Solicitado: ', NEW.cantidad);

            SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = v_mensaje_error;

        ELSE

            -- 4. Si hay stock, se descuenta de inmediato

            UPDATE tbl_productos 

            SET stock = stock - NEW.cantidad

            WHERE id_producto = NEW.id_producto;

        END IF;



    END IF;

END
$$
DELIMITER ;
DROP TRIGGER IF EXISTS `trg_descontar_stock_online`;
DELIMITER $$
CREATE TRIGGER `trg_descontar_stock_online` AFTER INSERT ON `tbl_factura_detalle` FOR EACH ROW BEGIN

    DECLARE v_estatus VARCHAR(50);

    DECLARE v_stock_actual INT;

    DECLARE v_mensaje_error VARCHAR(255);



    -- 1. Obtener el estatus de la factura a la que pertenece este detalle

    SELECT estatus INTO v_estatus 

    FROM tbl_facturas 

    WHERE id_factura = NEW.factura_id;



    -- 2. Si la factura está en "Borrador", procesamos el inventario

    IF v_estatus = 'Borrador' THEN

        

        -- Obtener el stock actual del producto que se está intentando insertar

        SELECT stock INTO v_stock_actual 

        FROM tbl_productos 

        WHERE id_producto = NEW.id_producto;



        -- 3. Validar si hay suficiente stock para la cantidad solicitada

        IF v_stock_actual < NEW.cantidad THEN

            SET v_mensaje_error = CONCAT('Error: Stock insuficiente para el producto ID ', NEW.id_producto, '. Disponible: ', v_stock_actual, ', Solicitado: ', NEW.cantidad);

            SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = v_mensaje_error;

        ELSE

            -- 4. Si hay stock, se descuenta de inmediato

            UPDATE tbl_productos 

            SET stock = stock - NEW.cantidad

            WHERE id_producto = NEW.id_producto;

        END IF;



    END IF;

END
$$
DELIMITER ;

-- --------------------------------------------------------

--
-- Estructura de tabla para la tabla `tbl_ingresos_egresos`
--

DROP TABLE IF EXISTS `tbl_ingresos_egresos`;
CREATE TABLE `tbl_ingresos_egresos` (
  `id_finanzas` int(11) NOT NULL,
  `id_despacho` int(11) DEFAULT NULL,
  `id_detalle_recepcion_productos` int(11) DEFAULT NULL,
  `tipo` enum('ingreso','egreso') NOT NULL,
  `monto` float(12,2) NOT NULL,
  `descripcion` varchar(255) DEFAULT NULL,
  `fecha` date NOT NULL,
  `estado` int(1) NOT NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_general_ci;

--
-- Volcado de datos para la tabla `tbl_ingresos_egresos`
--

INSERT INTO `tbl_ingresos_egresos` (`id_finanzas`, `id_despacho`, `id_detalle_recepcion_productos`, `tipo`, `monto`, `descripcion`, `fecha`, `estado`) VALUES
(8, NULL, 12, 'egreso', 40.00, 'Compra: ImpriColor (x2)', '2025-07-22', 1),
(9, NULL, 13, 'egreso', 120.00, 'Compra: Tinta Arcoiris (x4)', '2025-07-22', 1),
(10, 3, NULL, 'ingreso', 18.00, 'Venta: Colormedia (x1), Tinta Arcoiris (x1)', '2025-07-23', 1),
(11, NULL, 14, 'egreso', 2500.00, 'Compra: Tinta Arcoiris (x1)', '2025-07-27', 1),
(12, NULL, 15, 'egreso', 123.00, 'Compra: Impresora Maxi (x1)', '2025-07-27', 1),
(13, NULL, 16, 'egreso', 1.00, 'Compra: Impresora Super (x1)', '2025-07-27', 1),
(14, 4, NULL, 'ingreso', 1000.00, 'Venta: Impresora Super (x1)', '2025-09-01', 1),
(15, 5, NULL, 'ingreso', 3.00, 'Venta: Rema de Papel  (x1)', '2025-09-01', 1),
(16, NULL, 17, 'egreso', 590.00, 'Compra: Impresora Digital (x2)', '2026-11-17', 1),
(17, NULL, 18, 'egreso', 810.00, 'Compra: Botellas de Tinta Epson (x6)', '2026-11-17', 1),
(18, NULL, 19, 'egreso', 330.00, 'Compra: Cutter 360 (x15)', '2026-11-17', 1),
(19, NULL, 20, 'egreso', 320.00, 'Compra: Pegamento para Papel (x20)', '2026-11-17', 1),
(20, NULL, 21, 'egreso', 360.00, 'Compra: Cortadoras de papel (x3)', '2026-11-17', 1),
(21, NULL, 22, 'egreso', 504.00, 'Compra: Resma de Papel (x12)', '2026-11-17', 1),
(22, NULL, 23, 'egreso', 145.00, 'Compra: Pendrive 128GB (x10)', '2026-11-17', 1),
(23, NULL, 24, 'egreso', 157.50, 'Compra: Tarjeta microSD (x15)', '2026-11-17', 1),
(24, NULL, 25, 'egreso', 240.00, 'Compra: Pendrive 64GB (x30)', '2026-11-17', 1),
(25, NULL, 26, 'egreso', 165.00, 'Compra: Cable USB (x25)', '2026-11-17', 1),
(26, NULL, 27, 'egreso', 280.00, 'Compra: Auriculares Bluetooth (x8)', '2026-11-17', 1),
(27, NULL, 28, 'egreso', 150.00, 'Compra: Cinta de Impresora (x12)', '2026-11-17', 1),
(28, NULL, 29, 'egreso', 200.00, 'Compra: Botellas de Tinta HP (x10)', '2026-11-17', 1),
(29, NULL, 30, 'egreso', 360.00, 'Compra: Botellas de Tinta Canon (x8)', '2026-11-17', 1),
(30, NULL, 31, 'egreso', 840.00, 'Compra: Impresora Digital (x3)', '2026-11-17', 1),
(31, NULL, 32, 'egreso', 600.00, 'Compra: Botellas de Tinta Epson (x4)', '2026-11-17', 1),
(32, NULL, 33, 'egreso', 250.00, 'Compra: Cutter 360 (x10)', '2026-11-17', 1),
(33, NULL, 34, 'egreso', 222.00, 'Compra: Pegamento para Papel (x12)', '2026-11-17', 1),
(34, NULL, 35, 'egreso', 230.00, 'Compra: Cortadoras de papel (x2)', '2026-11-17', 1),
(35, NULL, 36, 'egreso', 360.00, 'Compra: Resma de Papel (x8)', '2026-11-17', 1),
(36, NULL, 37, 'egreso', 240.00, 'Compra: Pendrive 128GB (x15)', '2026-11-17', 1),
(37, NULL, 38, 'egreso', 240.00, 'Compra: Tarjeta microSD (x20)', '2026-11-17', 1),
(38, NULL, 39, 'egreso', 237.50, 'Compra: Pendrive 64GB (x25)', '2026-11-17', 1),
(39, NULL, 40, 'egreso', 105.00, 'Compra: Cable USB (x15)', '2026-11-17', 1),
(40, NULL, 41, 'egreso', 192.00, 'Compra: Auriculares Bluetooth (x6)', '2026-11-17', 1),
(41, NULL, 42, 'egreso', 140.00, 'Compra: Cinta de Impresora (x10)', '2026-11-17', 1),
(42, NULL, 43, 'egreso', 176.00, 'Compra: Botellas de Tinta HP (x8)', '2026-11-17', 1),
(43, NULL, 44, 'egreso', 240.00, 'Compra: Botellas de Tinta Canon (x5)', '2026-11-17', 1),
(44, NULL, 45, 'egreso', 590.00, 'Compra: Impresora Digital (x2)', '2026-11-17', 1),
(45, NULL, 46, 'egreso', 870.00, 'Compra: Botellas de Tinta Epson (x6)', '2026-11-17', 1),
(46, NULL, 47, 'egreso', 130.00, 'Compra: Cable USB (x20)', '2026-11-17', 1),
(47, NULL, 48, 'egreso', 162.00, 'Compra: Cinta de Impresora (x12)', '2026-11-17', 1),
(48, NULL, 49, 'egreso', 200.00, 'Compra: Botellas de Tinta Canon (x4)', '2026-11-17', 1),
(49, NULL, 50, 'egreso', 420.00, 'Compra: Resma de Papel (x10)', '2026-11-17', 1),
(50, NULL, 51, 'egreso', 144.00, 'Compra: Botellas de Tinta HP (x6)', '2026-11-17', 1),
(51, NULL, 52, 'egreso', 840.00, 'Compra: Impresora Digital (x3)', '2026-11-17', 1),
(52, NULL, 53, 'egreso', 600.00, 'Compra: Botellas de Tinta Epson (x4)', '2026-11-17', 1),
(53, NULL, 54, 'egreso', 105.00, 'Compra: Cable USB (x15)', '2026-11-17', 1),
(54, NULL, 55, 'egreso', 140.00, 'Compra: Cinta de Impresora (x10)', '2026-11-17', 1),
(55, NULL, 56, 'egreso', 240.00, 'Compra: Botellas de Tinta Canon (x5)', '2026-11-17', 1),
(56, NULL, 57, 'egreso', 360.00, 'Compra: Resma de Papel (x8)', '2026-11-17', 1),
(57, NULL, 58, 'egreso', 176.00, 'Compra: Botellas de Tinta HP (x8)', '2026-11-17', 1),
(58, NULL, 59, 'egreso', 192.00, 'Compra: Auriculares Bluetooth (x6)', '2026-11-17', 1),
(59, NULL, 60, 'egreso', 105.00, 'Compra: Cable USB (x15)', '2026-11-17', 1),
(60, NULL, 61, 'egreso', 240.00, 'Compra: Pendrive 128GB (x15)', '2026-11-17', 1),
(61, NULL, 62, 'egreso', 237.50, 'Compra: Pendrive 64GB (x25)', '2026-11-17', 1),
(62, NULL, 63, 'egreso', 240.00, 'Compra: Tarjeta microSD (x20)', '2026-11-17', 1),
(63, NULL, 64, 'egreso', 3750.00, 'Compra: Impresora Digital (x15)', '2026-11-17', 1),
(64, NULL, 65, 'egreso', 230.00, 'Compra: Cortadoras de papel (x2)', '2026-11-20', 1),
(65, NULL, 66, 'egreso', 250.00, 'Compra: Cutter 360 (x10)', '2026-11-20', 1),
(66, NULL, 67, 'egreso', 222.00, 'Compra: Pegamento para Papel (x12)', '2026-11-20', 1),
(67, NULL, 68, 'egreso', 360.00, 'Compra: Resma de Papel (x8)', '2026-11-20', 1),
(68, 35, NULL, 'ingreso', 988.65, 'Venta presencial #209 - Venta: Impresora Digital (2), Botellas de Tinta Epson (1)', '2026-11-22', 1),
(69, 36, NULL, 'ingreso', 25.91, 'Venta presencial #210 - Venta: Pegamento para Papel (1), Cutter 360 (1), Cortadoras de papel (1)', '2026-11-25', 1),
(70, 37, NULL, 'ingreso', 8.84, 'Venta presencial #211 - Venta: Tarjeta microSD (1)', '2026-11-25', 1),
(71, 38, NULL, 'ingreso', 22.32, 'Venta presencial #212 - Venta: Pegamento para Papel (1), Cortadoras de papel (1), Resma de Papel (1)', '2026-11-25', 1),
(72, 39, NULL, 'ingreso', 243.33, 'Venta presencial #213 - Venta: Botellas de Tinta Epson (1)', '2026-11-25', 1),
(73, 40, NULL, 'ingreso', 7.16, 'Venta presencial #214 - Venta: Pegamento para Papel (1)', '2026-11-25', 1),
(74, 41, NULL, 'ingreso', 338.62, 'Venta presencial #215 - Venta: Botellas de Tinta Epson (1), Botellas de Tinta Canon (1), Auriculares Bluetooth (1)', '2026-11-29', 1);

-- --------------------------------------------------------

--
-- Estructura de tabla para la tabla `tbl_marcas`
--

DROP TABLE IF EXISTS `tbl_marcas`;
CREATE TABLE `tbl_marcas` (
  `id_marca` int(11) NOT NULL,
  `nombre_marca` varchar(25) NOT NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_general_ci;

--
-- Volcado de datos para la tabla `tbl_marcas`
--

INSERT INTO `tbl_marcas` (`id_marca`, `nombre_marca`) VALUES
(1, 'Epson'),
(2, 'HP'),
(3, 'Canon'),
(4, 'Inktec'),
(5, 'TexPrint'),
(6, 'Sawgrass'),
(7, 'Cosmos Ink'),
(8, 'Azon'),
(9, 'Sublimagic'),
(10, 'Brother'),
(11, 'Forza'),
(12, 'Tripp Lite'),
(13, 'CDP'),
(14, 'Koblenz'),
(15, 'Redmi'),
(16, 'Simbi'),
(17, 'Kingston');

-- --------------------------------------------------------

--
-- Estructura de tabla para la tabla `tbl_modelos`
--

DROP TABLE IF EXISTS `tbl_modelos`;
CREATE TABLE `tbl_modelos` (
  `id_modelo` int(11) NOT NULL,
  `nombre_modelo` varchar(25) NOT NULL,
  `id_marca` int(11) DEFAULT NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_general_ci;

--
-- Volcado de datos para la tabla `tbl_modelos`
--

INSERT INTO `tbl_modelos` (`id_modelo`, `nombre_modelo`, `id_marca`) VALUES
(1, 'L32508', 1),
(2, 'L32106', 1),
(3, 'L8055', 1),
(4, 'L18001', 1),
(5, 'L13001', 1),
(6, 'F170911', 2),
(7, 'F5709', 2),
(8, 'Smart Tank 515', 2),
(9, 'DeskJet 2775', 2),
(10, 'LaserJet Pro M404dn', 2),
(11, 'PIXMA G3110', 3),
(12, 'PIXMA G6010', 3),
(13, 'i-SENSYS MF445dw', 3),
(14, 'Sublinova', 4),
(15, 'SubliJet', 6),
(16, 'L3250', 1),
(17, 'L3210', 1),
(18, 'L805', 1),
(19, 'L1800', 1),
(20, 'L1300', 1),
(21, 'F170', 1),
(22, 'F570', 1),
(23, 'Buds 6 Lite', 15),
(24, 'S0156312', 1),
(25, '544', 1),
(26, 'GT52', 2),
(27, 'Pegamento', 16),
(28, '64GB', 17),
(29, '128GB', 17),
(30, 'Office20', 2),
(31, 'Sublime', 8),
(32, 'Durabrite', 1),
(33, 'Innobella', 10),
(34, 'ChromaLife 100+', 3),
(35, 'T664 ', 1),
(36, 'T673 ', 1),
(37, 'T774', 1),
(38, '664 ', 2),
(39, '662 ', 2),
(40, '680 ', 2),
(41, '955 ', 2),
(42, '950', 2),
(43, 'PG-145 ', 3),
(44, 'CL-146 ', 3),
(45, 'GI-190', 3),
(46, 'FVR-1211', 11),
(47, 'FVR-2202', 11),
(48, 'LR2000', 12),
(49, 'AVR750U', 12),
(50, 'R2-1200 ', 13),
(51, 'UPS 600VA', 13),
(52, '1000VA', 13),
(53, 'AVR-1000', 14),
(54, '520 Joules', 14),
(55, 'GT52', 3),
(78, '520 Joulesj', 3);

-- --------------------------------------------------------

--
-- Estructura de tabla para la tabla `tbl_modulos`
--

DROP TABLE IF EXISTS `tbl_modulos`;
CREATE TABLE `tbl_modulos` (
  `id_modulo` int(11) NOT NULL,
  `nombre_modulo` varchar(50) NOT NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_general_ci;

--
-- Volcado de datos para la tabla `tbl_modulos`
--

INSERT INTO `tbl_modulos` (`id_modulo`, `nombre_modulo`) VALUES
(1, 'Usuario'),
(2, 'Recepcion'),
(3, 'Despacho'),
(4, 'Marcas'),
(5, 'Modelos'),
(6, 'Productos'),
(7, 'Categorias'),
(8, 'Proveedores'),
(9, 'Clientes'),
(10, 'Catalogo'),
(11, 'Carrito'),
(12, 'Pasarela'),
(13, 'Prefactura'),
(14, 'Ordenes de despacho'),
(15, 'Cuentas bancarias'),
(16, 'Finanzas'),
(17, 'Permisos'),
(18, 'Roles'),
(19, 'Bitacora'),
(20, 'Backup'),
(21, 'Venta Presencial');

-- --------------------------------------------------------

--
-- Estructura de tabla para la tabla `tbl_orden_despachos`
--

DROP TABLE IF EXISTS `tbl_orden_despachos`;
CREATE TABLE `tbl_orden_despachos` (
  `id_orden_despachos` int(11) NOT NULL,
  `id_factura` int(11) NOT NULL,
  `cliente` varchar(50) NOT NULL,
  `fecha_despacho` date NOT NULL,
  `estado` enum('Por Entregar','Entregada') NOT NULL DEFAULT 'Por Entregar',
  `activo` tinyint(1) DEFAULT NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_general_ci;

--
-- Volcado de datos para la tabla `tbl_orden_despachos`
--

INSERT INTO `tbl_orden_despachos` (`id_orden_despachos`, `id_factura`, `cliente`, `fecha_despacho`, `estado`, `activo`) VALUES
(3, 33, 'David Medina', '2025-07-23', 'Por Entregar', 1),
(4, 33, 'David Medina', '2025-07-24', 'Por Entregar', 1),
(5, 33, 'David Medina', '2025-07-24', 'Por Entregar', 1);

-- --------------------------------------------------------

--
-- Estructura de tabla para la tabla `tbl_productos`
--

DROP TABLE IF EXISTS `tbl_productos`;
CREATE TABLE `tbl_productos` (
  `id_producto` int(11) NOT NULL,
  `serial` varchar(20) NOT NULL,
  `nombre_producto` varchar(40) NOT NULL,
  `descripcion_producto` varchar(255) DEFAULT NULL,
  `id_modelo` int(11) DEFAULT NULL,
  `id_categoria` int(2) DEFAULT NULL,
  `stock` int(3) DEFAULT NULL,
  `stock_minimo` int(3) DEFAULT NULL,
  `stock_maximo` int(3) DEFAULT NULL,
  `clausula_garantia` varchar(150) NOT NULL,
  `precio` float(10,2) DEFAULT NULL,
  `estado` varchar(20) DEFAULT '1',
  `imagen` varchar(255) DEFAULT NULL COMMENT 'Ruta de la imagen del producto en formato IMGProductosproducto_X.jpeg donde X es el id_producto'
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_general_ci;

--
-- Volcado de datos para la tabla `tbl_productos`
--

INSERT INTO `tbl_productos` (`id_producto`, `serial`, `nombre_producto`, `descripcion_producto`, `id_modelo`, `id_categoria`, `stock`, `stock_minimo`, `stock_maximo`, `clausula_garantia`, `precio`, `estado`, `imagen`) VALUES
(28, '0001', 'Impresora Digital', 'Impresora multifuncional imprime, copia, escanea y Wi‑Fi', 16, 11, 48, 10, 100, 'Garantia Valida hasta los 3 meses ', 372.66, 'habilitado', 'assets\\img\\productos\\producto_29.jpg'),
(29, '0002', 'Botellas de Tinta Epson', 'Botellas de tinta, colores negro, azul, rosado y amarillo.', 25, 12, 47, 10, 100, 'Garantía para 1 mes', 243.33, 'habilitado', 'assets\\img\\productos\\producto_31.jpg'),
(30, '0003', 'Cutter 360', 'Corta en todas direcciones. Ideal para manualidades.', 31, 15, 59, 10, 100, 'Garantía valida en los primeros 365 días', 10.75, 'habilitado', 'assets\\img\\productos\\producto_42.jpg'),
(31, '0004', 'Pegamento para Papel', 'Pegamento para papel. Ideal para reparar billetes.', 27, 15, 29, 10, 50, 'Sin Garantía', 7.16, 'habilitado', 'assets\\img\\productos\\producto_43.jpg'),
(32, '0005', 'Cortadoras de papel', 'Cortadoras especiales para papelería.', 33, 15, 19, 5, 50, 'Sin Garantía', 8.00, 'habilitado', 'assets\\img\\productos\\producto_44.jpg'),
(33, '0006', 'Resma de Papel', 'Resmas de papel originales HP. Calidad en cada hoja, perfecta para oficina (tamaño carta).', 30, 15, 37, 10, 70, 'Sin Garantía', 7.16, 'habilitado', 'assets\\img\\productos\\producto_45.jpg'),
(34, '0007', 'Pendrive 64GB', 'Unidad flash USB 3.2 Gen 1. Compatible y de alto rendimiento de 64GB.', 28, 15, 10, 5, 20, 'Garantía de 1 mes de duración', 7.16, 'habilitado', 'assets\\img\\productos\\producto_46.jpg'),
(35, '0008', 'Tarjeta microSD', 'Tarjeta microSD con adaptador. Velocidades de hasta 150MB/s en lectura.', 28, 15, 6, 5, 20, 'Garantía de 1 mes de duración', 8.84, 'habilitado', 'assets\\img\\productos\\producto_47.jpg'),
(36, '0009', 'Pendrive 128GB', 'Unidad flash USB 3.2 Gen 1 con capacidad de 128GB para tus archivos.', 29, 15, 10, 5, 25, 'Garantía de 1 mes de duración', 10.96, 'habilitado', 'assets\\img\\productos\\producto_48.jpg'),
(37, '0010', 'Cable USB', 'Cable USB para impresoras, dos metros de largo.', 31, 11, 12, 10, 40, 'Garantía de 1 mes de duración', 7.16, 'habilitado', 'assets\\img\\productos\\producto_49.jpg'),
(38, '0011', 'Auriculares Bluetooth', 'Sonido de alta fidelidad con cancelación de ruido.', 23, 15, 14, 5, 20, 'Garantía de 1 mes de duración', 37.97, 'habilitado', 'assets\\img\\productos\\producto_50.jpg'),
(39, '0012', 'Cinta de Impresora', 'Cinta original para impresoras Epson LX300 y LX350.', 24, 15, 7, 3, 15, 'Garantía de 1 mes de duración', 20.00, 'habilitado', 'assets\\img\\productos\\producto_51.jpg'),
(40, '0013', 'Botellas de Tinta HP', 'Botella de tinta original HP GT52.', 26, 12, 20, 10, 100, 'Garantía de 1 mes de duración', 31.52, 'habilitado', 'assets\\img\\productos\\producto_52.jpg'),
(41, '0014', 'Botellas de Tinta Canon', 'Botella de tinta Canon GT52.', 55, 12, 14, 5, 50, 'Sin Garantia', 57.32, 'habilitado', 'assets\\img\\productos\\producto_53.jpg');

-- --------------------------------------------------------

--
-- Estructura de tabla para la tabla `tbl_proveedores`
--

DROP TABLE IF EXISTS `tbl_proveedores`;
CREATE TABLE `tbl_proveedores` (
  `id_proveedor` int(11) NOT NULL,
  `nombre_proveedor` varchar(2048) NOT NULL,
  `rif_proveedor` varchar(15) DEFAULT NULL,
  `nombre_representante` varchar(2048) DEFAULT NULL,
  `rif_representante` varchar(15) DEFAULT NULL,
  `correo_proveedor` varchar(2048) DEFAULT NULL,
  `direccion_proveedor` varchar(2048) DEFAULT NULL,
  `telefono_1` varchar(2048) DEFAULT NULL,
  `telefono_2` varchar(2048) DEFAULT NULL,
  `observacion` text DEFAULT NULL,
  `estado` enum('habilitado','inhabilitado') NOT NULL DEFAULT 'habilitado'
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_general_ci;

--
-- Volcado de datos para la tabla `tbl_proveedores`
--

INSERT INTO `tbl_proveedores` (`id_proveedor`, `nombre_proveedor`, `rif_proveedor`, `nombre_representante`, `rif_representante`, `correo_proveedor`, `direccion_proveedor`, `telefono_1`, `telefono_2`, `observacion`, `estado`) VALUES
(1, 'Grupo PC Depot', 'V-12332125-7', 'Brayan Mendoza', 'J-98778954-7', 'ejemplo@gmail.com', 'calle 32 con carrera 18 y 19', '0412-258-8989', '0424-654-4554', 'Buena calidad de productos', 'habilitado'),
(2, 'DISOFI', 'V-12878897-7', 'Paula Rivero', 'J-97781346-2', 'paula@gmail.com', 'AV. Lara, Calle Los Mangos', '0412-554-0466', '0424-181-4733', 'Envio gratis', 'habilitado'),
(3, 'HP Paper', 'V-12354557-7', 'Simón Freitez', 'J-93423334-2', 'simon@gmail.com', 'AV. Los Leones, Trinitarias', '0424-545-9876', '0424-889-4013', 'Calidad, precio', 'habilitado'),
(4, 'Amazon Business', 'J-00234578-2', 'Diego Lopez', 'J-93423334-2', 'amazon@gmail.com', 'EE. UU.', '0424-511-4156', '0424-748-9837', 'Se consigue de todo', 'habilitado');

-- --------------------------------------------------------

--
-- Estructura de tabla para la tabla `tbl_recepcion_productos`
--

DROP TABLE IF EXISTS `tbl_recepcion_productos`;
CREATE TABLE `tbl_recepcion_productos` (
  `id_recepcion` int(11) NOT NULL,
  `id_proveedor` int(11) NOT NULL,
  `fecha` date NOT NULL,
  `correlativo` varchar(255) NOT NULL,
  `estado` enum('habilitado','anulado') NOT NULL DEFAULT 'habilitado',
  `subtotal_factura` decimal(12,2) DEFAULT NULL,
  `porcentaje_iva` decimal(7,2) DEFAULT NULL,
  `monto_iva` decimal(12,2) DEFAULT NULL,
  `total_factura` decimal(12,2) DEFAULT NULL,
  `stock_aplicado` tinyint(1) NOT NULL DEFAULT 0
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_general_ci;

--
-- Volcado de datos para la tabla `tbl_recepcion_productos`
--

INSERT INTO `tbl_recepcion_productos` (`id_recepcion`, `id_proveedor`, `fecha`, `correlativo`, `estado`, `subtotal_factura`, `porcentaje_iva`, `monto_iva`, `total_factura`, `stock_aplicado`) VALUES
(10, 2, '2025-07-22', '938215', 'habilitado', 2624.00, 16.00, 419.84, 3043.84, 0),
(11, 1, '2025-07-27', '012537', 'habilitado', 160.00, 16.00, 25.60, 185.60, 0),
(12, 4, '2026-11-17', '852914', 'habilitado', 4611.50, 16.00, 737.84, 5349.34, 0),
(13, 4, '2026-11-17', '749281', 'habilitado', 4072.50, 16.00, 651.60, 4724.10, 0),
(14, 2, '2026-11-17', '841030', 'habilitado', 2516.00, 16.00, 402.56, 2918.56, 0),
(15, 2, '2026-11-17', '841029', 'habilitado', 2461.00, 16.00, 393.76, 2854.76, 0),
(16, 1, '2026-11-17', '938210', 'habilitado', 1014.50, 16.00, 162.32, 1176.82, 0),
(17, 4, '2026-11-17', '216573', 'habilitado', 3750.00, 16.00, 600.00, 4350.00, 0),
(18, 3, '2026-11-20', '849201', 'habilitado', 1062.00, 16.00, 169.92, 1231.92, 1);

-- --------------------------------------------------------

--
-- Estructura Stand-in para la vista `vw_catalogo`
-- (Véase abajo para la vista actual)
--
DROP VIEW IF EXISTS `vw_catalogo`;
CREATE TABLE `vw_catalogo` (
`tipo_item` varchar(8)
,`id` int(11)
,`nombre` varchar(255)
,`descripcion` mediumtext
,`categoria` varchar(20)
,`marca` varchar(25)
,`precio` double(19,2)
,`stock` int(11)
,`estado` varchar(1)
,`imagen` varchar(255)
);

-- --------------------------------------------------------

--
-- Estructura para la vista `vw_catalogo`
--
DROP TABLE IF EXISTS `vw_catalogo`;

DROP VIEW IF EXISTS `vw_catalogo`;
CREATE ALGORITHM=UNDEFINED DEFINER=`root`@`localhost` SQL SECURITY DEFINER VIEW `vw_catalogo`  AS SELECT 'producto' AS `tipo_item`, `p`.`id_producto` AS `id`, `p`.`nombre_producto` AS `nombre`, `p`.`descripcion_producto` AS `descripcion`, coalesce(`c`.`nombre_categoria`,'General') AS `categoria`, coalesce(`m`.`nombre_marca`,'Sin Marca') AS `marca`, `p`.`precio` AS `precio`, coalesce(`p`.`stock`,0) AS `stock`, CASE WHEN `p`.`estado` in ('1',1,'habilitado','activo') THEN '1' ELSE '0' END AS `estado`, `p`.`imagen` AS `imagen` FROM (((`tbl_productos` `p` left join `tbl_categoria` `c` on(`p`.`id_categoria` = `c`.`id_categoria`)) left join `tbl_modelos` `mo` on(`p`.`id_modelo` = `mo`.`id_modelo`)) left join `tbl_marcas` `m` on(`mo`.`id_marca` = `m`.`id_marca`))union all select 'combo' AS `tipo_item`,`cb`.`id_combo` AS `id`,`cb`.`nombre_combo` AS `nombre`,`cb`.`descripcion` AS `descripcion`,'Combos' AS `categoria`,'CasaLai' AS `marca`,coalesce(sum(`p`.`precio` * `cd`.`cantidad`),0) AS `precio`,1 AS `stock`,case when `cb`.`activo` = 1 then '1' else '0' end AS `estado`,NULL AS `imagen` from ((`tbl_combo` `cb` left join `tbl_combo_detalle` `cd` on(`cb`.`id_combo` = `cd`.`id_combo`)) left join `tbl_productos` `p` on(`cd`.`id_producto` = `p`.`id_producto`)) group by `cb`.`id_combo`,`cb`.`nombre_combo`,`cb`.`descripcion`,`cb`.`activo`  ;

--
-- Índices para tablas volcadas
--

--
-- Indices de la tabla `cat_cartucho_de_tinta`
--
ALTER TABLE `cat_cartucho_de_tinta`
  ADD PRIMARY KEY (`id`),
  ADD KEY `id_producto` (`id_producto`);

--
-- Indices de la tabla `cat_impresoras`
--
ALTER TABLE `cat_impresoras`
  ADD PRIMARY KEY (`id`),
  ADD KEY `id_producto` (`id_producto`);

--
-- Indices de la tabla `cat_otros`
--
ALTER TABLE `cat_otros`
  ADD PRIMARY KEY (`id`),
  ADD KEY `id_producto` (`id_producto`);

--
-- Indices de la tabla `cat_protector_de_voltaje`
--
ALTER TABLE `cat_protector_de_voltaje`
  ADD PRIMARY KEY (`id`),
  ADD KEY `id_producto` (`id_producto`);

--
-- Indices de la tabla `cat_tintas`
--
ALTER TABLE `cat_tintas`
  ADD PRIMARY KEY (`id`),
  ADD KEY `id_producto` (`id_producto`);

--
-- Indices de la tabla `dolar_cache`
--
ALTER TABLE `dolar_cache`
  ADD PRIMARY KEY (`id`);

--
-- Indices de la tabla `tbl_analitica_seed_facturas`
--
ALTER TABLE `tbl_analitica_seed_facturas`
  ADD PRIMARY KEY (`id_factura`);

--
-- Indices de la tabla `tbl_carrito`
--
ALTER TABLE `tbl_carrito`
  ADD PRIMARY KEY (`id_carrito`),
  ADD KEY `id_cliente` (`id_cliente`);

--
-- Indices de la tabla `tbl_carritodetalle`
--
ALTER TABLE `tbl_carritodetalle`
  ADD PRIMARY KEY (`id_carrito_detalle`),
  ADD KEY `id_carrito` (`id_carrito`),
  ADD KEY `id_producto` (`id_producto`),
  ADD KEY `id_combo` (`id_combo`);

--
-- Indices de la tabla `tbl_categoria`
--
ALTER TABLE `tbl_categoria`
  ADD PRIMARY KEY (`id_categoria`);

--
-- Indices de la tabla `tbl_clientes`
--
ALTER TABLE `tbl_clientes`
  ADD PRIMARY KEY (`id_clientes`),
  ADD UNIQUE KEY `cedula` (`cedula`);

--
-- Indices de la tabla `tbl_combo`
--
ALTER TABLE `tbl_combo`
  ADD PRIMARY KEY (`id_combo`);

--
-- Indices de la tabla `tbl_combo_detalle`
--
ALTER TABLE `tbl_combo_detalle`
  ADD PRIMARY KEY (`id_detalle`),
  ADD KEY `id_combo` (`id_combo`),
  ADD KEY `id_producto` (`id_producto`);

--
-- Indices de la tabla `tbl_cuentas`
--
ALTER TABLE `tbl_cuentas`
  ADD PRIMARY KEY (`id_cuenta`);

--
-- Indices de la tabla `tbl_despachos`
--
ALTER TABLE `tbl_despachos`
  ADD PRIMARY KEY (`id_despachos`),
  ADD KEY `id_clientes` (`id_clientes`),
  ADD KEY `idx_despachos_estado_fecha` (`estado`,`fecha_despacho`);

--
-- Indices de la tabla `tbl_despacho_detalle`
--
ALTER TABLE `tbl_despacho_detalle`
  ADD PRIMARY KEY (`id_detalle`),
  ADD KEY `id_despacho` (`id_despacho`),
  ADD KEY `id_producto` (`id_producto`);

--
-- Indices de la tabla `tbl_detalles_pago`
--
ALTER TABLE `tbl_detalles_pago`
  ADD PRIMARY KEY (`id_detalles`),
  ADD KEY `tbl_detalles_pago` (`id_factura`),
  ADD KEY `tbl_detalles_pago1` (`id_cuenta`),
  ADD KEY `idx_pagos_referencia` (`referencia`(768));

--
-- Indices de la tabla `tbl_detalle_recepcion_productos`
--
ALTER TABLE `tbl_detalle_recepcion_productos`
  ADD PRIMARY KEY (`id_detalle_recepcion_productos`),
  ADD KEY `fk_detalle_recepcion` (`id_recepcion`),
  ADD KEY `fk_detalle_producto` (`id_producto`);

--
-- Indices de la tabla `tbl_facturas`
--
ALTER TABLE `tbl_facturas`
  ADD PRIMARY KEY (`id_factura`),
  ADD KEY `cliente` (`cliente`),
  ADD KEY `idx_facturas_estatus_fecha` (`estatus`,`fecha`);

--
-- Indices de la tabla `tbl_factura_detalle`
--
ALTER TABLE `tbl_factura_detalle`
  ADD PRIMARY KEY (`id`),
  ADD KEY `factura_id` (`factura_id`),
  ADD KEY `tbl_factura_detalle` (`id_producto`),
  ADD KEY `id_combo` (`id_combo`);

--
-- Indices de la tabla `tbl_ingresos_egresos`
--
ALTER TABLE `tbl_ingresos_egresos`
  ADD PRIMARY KEY (`id_finanzas`),
  ADD KEY `id_despacho` (`id_despacho`,`id_detalle_recepcion_productos`),
  ADD KEY `id_detalle_recepcion_productos` (`id_detalle_recepcion_productos`),
  ADD KEY `idx_finanzas_fecha` (`fecha`);

--
-- Indices de la tabla `tbl_marcas`
--
ALTER TABLE `tbl_marcas`
  ADD PRIMARY KEY (`id_marca`);

--
-- Indices de la tabla `tbl_modelos`
--
ALTER TABLE `tbl_modelos`
  ADD PRIMARY KEY (`id_modelo`),
  ADD KEY `fk_modelo_marca` (`id_marca`);

--
-- Indices de la tabla `tbl_modulos`
--
ALTER TABLE `tbl_modulos`
  ADD PRIMARY KEY (`id_modulo`);

--
-- Indices de la tabla `tbl_orden_despachos`
--
ALTER TABLE `tbl_orden_despachos`
  ADD PRIMARY KEY (`id_orden_despachos`),
  ADD KEY `id_factura` (`id_factura`);

--
-- Indices de la tabla `tbl_productos`
--
ALTER TABLE `tbl_productos`
  ADD PRIMARY KEY (`id_producto`),
  ADD UNIQUE KEY `uq_productos_serial` (`serial`),
  ADD KEY `fk_producto_categoria` (`id_categoria`),
  ADD KEY `fk_producto_modelo` (`id_modelo`),
  ADD KEY `idx_productos_nombre` (`nombre_producto`);

--
-- Indices de la tabla `tbl_proveedores`
--
ALTER TABLE `tbl_proveedores`
  ADD PRIMARY KEY (`id_proveedor`),
  ADD KEY `idx_proveedores_nombre` (`nombre_proveedor`(768));

--
-- Indices de la tabla `tbl_recepcion_productos`
--
ALTER TABLE `tbl_recepcion_productos`
  ADD PRIMARY KEY (`id_recepcion`),
  ADD KEY `fk_recepcion_proveedor` (`id_proveedor`);

--
-- AUTO_INCREMENT de las tablas volcadas
--

--
-- AUTO_INCREMENT de la tabla `cat_cartucho_de_tinta`
--
ALTER TABLE `cat_cartucho_de_tinta`
  MODIFY `id` int(11) NOT NULL AUTO_INCREMENT, AUTO_INCREMENT=4;

--
-- AUTO_INCREMENT de la tabla `cat_impresoras`
--
ALTER TABLE `cat_impresoras`
  MODIFY `id` int(11) NOT NULL AUTO_INCREMENT, AUTO_INCREMENT=4;

--
-- AUTO_INCREMENT de la tabla `cat_otros`
--
ALTER TABLE `cat_otros`
  MODIFY `id` int(11) NOT NULL AUTO_INCREMENT, AUTO_INCREMENT=3;

--
-- AUTO_INCREMENT de la tabla `cat_protector_de_voltaje`
--
ALTER TABLE `cat_protector_de_voltaje`
  MODIFY `id` int(11) NOT NULL AUTO_INCREMENT, AUTO_INCREMENT=4;

--
-- AUTO_INCREMENT de la tabla `cat_tintas`
--
ALTER TABLE `cat_tintas`
  MODIFY `id` int(11) NOT NULL AUTO_INCREMENT, AUTO_INCREMENT=4;

--
-- AUTO_INCREMENT de la tabla `dolar_cache`
--
ALTER TABLE `dolar_cache`
  MODIFY `id` int(11) NOT NULL AUTO_INCREMENT, AUTO_INCREMENT=7085;

--
-- AUTO_INCREMENT de la tabla `tbl_carrito`
--
ALTER TABLE `tbl_carrito`
  MODIFY `id_carrito` int(11) NOT NULL AUTO_INCREMENT, AUTO_INCREMENT=12;

--
-- AUTO_INCREMENT de la tabla `tbl_carritodetalle`
--
ALTER TABLE `tbl_carritodetalle`
  MODIFY `id_carrito_detalle` int(11) NOT NULL AUTO_INCREMENT, AUTO_INCREMENT=57;

--
-- AUTO_INCREMENT de la tabla `tbl_categoria`
--
ALTER TABLE `tbl_categoria`
  MODIFY `id_categoria` int(2) NOT NULL AUTO_INCREMENT, AUTO_INCREMENT=16;

--
-- AUTO_INCREMENT de la tabla `tbl_clientes`
--
ALTER TABLE `tbl_clientes`
  MODIFY `id_clientes` int(11) NOT NULL AUTO_INCREMENT, AUTO_INCREMENT=15;

--
-- AUTO_INCREMENT de la tabla `tbl_combo`
--
ALTER TABLE `tbl_combo`
  MODIFY `id_combo` int(11) NOT NULL AUTO_INCREMENT, AUTO_INCREMENT=15;

--
-- AUTO_INCREMENT de la tabla `tbl_combo_detalle`
--
ALTER TABLE `tbl_combo_detalle`
  MODIFY `id_detalle` int(11) NOT NULL AUTO_INCREMENT, AUTO_INCREMENT=18;

--
-- AUTO_INCREMENT de la tabla `tbl_cuentas`
--
ALTER TABLE `tbl_cuentas`
  MODIFY `id_cuenta` int(11) NOT NULL AUTO_INCREMENT, AUTO_INCREMENT=36;

--
-- AUTO_INCREMENT de la tabla `tbl_despachos`
--
ALTER TABLE `tbl_despachos`
  MODIFY `id_despachos` int(11) NOT NULL AUTO_INCREMENT, AUTO_INCREMENT=42;

--
-- AUTO_INCREMENT de la tabla `tbl_despacho_detalle`
--
ALTER TABLE `tbl_despacho_detalle`
  MODIFY `id_detalle` int(11) NOT NULL AUTO_INCREMENT, AUTO_INCREMENT=49;

--
-- AUTO_INCREMENT de la tabla `tbl_detalles_pago`
--
ALTER TABLE `tbl_detalles_pago`
  MODIFY `id_detalles` int(11) NOT NULL AUTO_INCREMENT, AUTO_INCREMENT=63;

--
-- AUTO_INCREMENT de la tabla `tbl_detalle_recepcion_productos`
--
ALTER TABLE `tbl_detalle_recepcion_productos`
  MODIFY `id_detalle_recepcion_productos` int(11) NOT NULL AUTO_INCREMENT, AUTO_INCREMENT=69;

--
-- AUTO_INCREMENT de la tabla `tbl_facturas`
--
ALTER TABLE `tbl_facturas`
  MODIFY `id_factura` int(11) NOT NULL AUTO_INCREMENT, AUTO_INCREMENT=216;

--
-- AUTO_INCREMENT de la tabla `tbl_factura_detalle`
--
ALTER TABLE `tbl_factura_detalle`
  MODIFY `id` int(11) NOT NULL AUTO_INCREMENT, AUTO_INCREMENT=215;

--
-- AUTO_INCREMENT de la tabla `tbl_ingresos_egresos`
--
ALTER TABLE `tbl_ingresos_egresos`
  MODIFY `id_finanzas` int(11) NOT NULL AUTO_INCREMENT, AUTO_INCREMENT=75;

--
-- AUTO_INCREMENT de la tabla `tbl_marcas`
--
ALTER TABLE `tbl_marcas`
  MODIFY `id_marca` int(11) NOT NULL AUTO_INCREMENT, AUTO_INCREMENT=32;

--
-- AUTO_INCREMENT de la tabla `tbl_modelos`
--
ALTER TABLE `tbl_modelos`
  MODIFY `id_modelo` int(11) NOT NULL AUTO_INCREMENT, AUTO_INCREMENT=80;

--
-- AUTO_INCREMENT de la tabla `tbl_modulos`
--
ALTER TABLE `tbl_modulos`
  MODIFY `id_modulo` int(11) NOT NULL AUTO_INCREMENT, AUTO_INCREMENT=22;

--
-- AUTO_INCREMENT de la tabla `tbl_orden_despachos`
--
ALTER TABLE `tbl_orden_despachos`
  MODIFY `id_orden_despachos` int(11) NOT NULL AUTO_INCREMENT, AUTO_INCREMENT=6;

--
-- AUTO_INCREMENT de la tabla `tbl_productos`
--
ALTER TABLE `tbl_productos`
  MODIFY `id_producto` int(11) NOT NULL AUTO_INCREMENT, AUTO_INCREMENT=42;

--
-- AUTO_INCREMENT de la tabla `tbl_proveedores`
--
ALTER TABLE `tbl_proveedores`
  MODIFY `id_proveedor` int(11) NOT NULL AUTO_INCREMENT, AUTO_INCREMENT=1003;

--
-- AUTO_INCREMENT de la tabla `tbl_recepcion_productos`
--
ALTER TABLE `tbl_recepcion_productos`
  MODIFY `id_recepcion` int(11) NOT NULL AUTO_INCREMENT, AUTO_INCREMENT=19;

--
-- Restricciones para tablas volcadas
--

--
-- Filtros para la tabla `cat_cartucho_de_tinta`
--
ALTER TABLE `cat_cartucho_de_tinta`
  ADD CONSTRAINT `cat_cartucho_de_tinta_ibfk_1` FOREIGN KEY (`id_producto`) REFERENCES `tbl_productos` (`id_producto`) ON DELETE CASCADE;

--
-- Filtros para la tabla `cat_impresoras`
--
ALTER TABLE `cat_impresoras`
  ADD CONSTRAINT `cat_impresoras_ibfk_1` FOREIGN KEY (`id_producto`) REFERENCES `tbl_productos` (`id_producto`) ON DELETE CASCADE;

--
-- Filtros para la tabla `cat_otros`
--
ALTER TABLE `cat_otros`
  ADD CONSTRAINT `cat_otros_ibfk_1` FOREIGN KEY (`id_producto`) REFERENCES `tbl_productos` (`id_producto`) ON DELETE CASCADE;

--
-- Filtros para la tabla `cat_protector_de_voltaje`
--
ALTER TABLE `cat_protector_de_voltaje`
  ADD CONSTRAINT `cat_protector_de_voltaje_ibfk_1` FOREIGN KEY (`id_producto`) REFERENCES `tbl_productos` (`id_producto`) ON DELETE CASCADE;

--
-- Filtros para la tabla `cat_tintas`
--
ALTER TABLE `cat_tintas`
  ADD CONSTRAINT `cat_tintas_ibfk_1` FOREIGN KEY (`id_producto`) REFERENCES `tbl_productos` (`id_producto`) ON DELETE CASCADE;

--
-- Filtros para la tabla `tbl_analitica_seed_facturas`
--
ALTER TABLE `tbl_analitica_seed_facturas`
  ADD CONSTRAINT `fk_analitica_seed_factura` FOREIGN KEY (`id_factura`) REFERENCES `tbl_facturas` (`id_factura`) ON DELETE CASCADE;

--
-- Filtros para la tabla `tbl_carritodetalle`
--
ALTER TABLE `tbl_carritodetalle`
  ADD CONSTRAINT `tbl_carritodetalle_ibfk_1` FOREIGN KEY (`id_carrito`) REFERENCES `tbl_carrito` (`id_carrito`) ON DELETE CASCADE ON UPDATE CASCADE,
  ADD CONSTRAINT `tbl_carritodetalle_ibfk_2` FOREIGN KEY (`id_producto`) REFERENCES `tbl_productos` (`id_producto`) ON DELETE CASCADE ON UPDATE CASCADE;

--
-- Filtros para la tabla `tbl_combo_detalle`
--
ALTER TABLE `tbl_combo_detalle`
  ADD CONSTRAINT `tbl_combo_detalle_ibfk_1` FOREIGN KEY (`id_combo`) REFERENCES `tbl_combo` (`id_combo`) ON DELETE CASCADE ON UPDATE CASCADE,
  ADD CONSTRAINT `tbl_combo_detalle_ibfk_2` FOREIGN KEY (`id_producto`) REFERENCES `tbl_productos` (`id_producto`) ON DELETE CASCADE ON UPDATE CASCADE;

--
-- Filtros para la tabla `tbl_despachos`
--
ALTER TABLE `tbl_despachos`
  ADD CONSTRAINT `tbl_despachos_ibfk_1` FOREIGN KEY (`id_clientes`) REFERENCES `tbl_clientes` (`id_clientes`) ON UPDATE CASCADE;

--
-- Filtros para la tabla `tbl_despacho_detalle`
--
ALTER TABLE `tbl_despacho_detalle`
  ADD CONSTRAINT `tbl_despacho_detalle_ibfk_1` FOREIGN KEY (`id_despacho`) REFERENCES `tbl_despachos` (`id_despachos`) ON DELETE CASCADE,
  ADD CONSTRAINT `tbl_despacho_detalle_ibfk_2` FOREIGN KEY (`id_producto`) REFERENCES `tbl_productos` (`id_producto`);

--
-- Filtros para la tabla `tbl_detalles_pago`
--
ALTER TABLE `tbl_detalles_pago`
  ADD CONSTRAINT `fk_id_cuenta` FOREIGN KEY (`id_cuenta`) REFERENCES `tbl_cuentas` (`id_cuenta`),
  ADD CONSTRAINT `fk_id_factura` FOREIGN KEY (`id_factura`) REFERENCES `tbl_facturas` (`id_factura`) ON DELETE CASCADE;

--
-- Filtros para la tabla `tbl_detalle_recepcion_productos`
--
ALTER TABLE `tbl_detalle_recepcion_productos`
  ADD CONSTRAINT `fk_detalle_producto` FOREIGN KEY (`id_producto`) REFERENCES `tbl_productos` (`id_producto`),
  ADD CONSTRAINT `fk_detalle_recepcion` FOREIGN KEY (`id_recepcion`) REFERENCES `tbl_recepcion_productos` (`id_recepcion`),
  ADD CONSTRAINT `tbl_detalles_recepcion_productos` FOREIGN KEY (`id_producto`) REFERENCES `tbl_productos` (`id_producto`) ON DELETE CASCADE;

--
-- Filtros para la tabla `tbl_facturas`
--
ALTER TABLE `tbl_facturas`
  ADD CONSTRAINT `tbl_facturas_ibfk_1` FOREIGN KEY (`cliente`) REFERENCES `tbl_clientes` (`id_clientes`) ON UPDATE CASCADE;

--
-- Filtros para la tabla `tbl_factura_detalle`
--
ALTER TABLE `tbl_factura_detalle`
  ADD CONSTRAINT `factura_detalle_ibfk_1` FOREIGN KEY (`factura_id`) REFERENCES `tbl_facturas` (`id_factura`) ON DELETE CASCADE,
  ADD CONSTRAINT `tbl_factura_detalle` FOREIGN KEY (`id_producto`) REFERENCES `tbl_productos` (`id_producto`) ON DELETE CASCADE;

--
-- Filtros para la tabla `tbl_ingresos_egresos`
--
ALTER TABLE `tbl_ingresos_egresos`
  ADD CONSTRAINT `tbl_ingresos_egresos_ibfk_1` FOREIGN KEY (`id_despacho`) REFERENCES `tbl_despachos` (`id_despachos`) ON DELETE CASCADE ON UPDATE CASCADE,
  ADD CONSTRAINT `tbl_ingresos_egresos_ibfk_2` FOREIGN KEY (`id_detalle_recepcion_productos`) REFERENCES `tbl_detalle_recepcion_productos` (`id_detalle_recepcion_productos`) ON DELETE CASCADE ON UPDATE CASCADE;

--
-- Filtros para la tabla `tbl_modelos`
--
ALTER TABLE `tbl_modelos`
  ADD CONSTRAINT `fk_modelo_marca` FOREIGN KEY (`id_marca`) REFERENCES `tbl_marcas` (`id_marca`),
  ADD CONSTRAINT `modelo_ibfk_1` FOREIGN KEY (`id_marca`) REFERENCES `tbl_marcas` (`id_marca`);

--
-- Filtros para la tabla `tbl_orden_despachos`
--
ALTER TABLE `tbl_orden_despachos`
  ADD CONSTRAINT `tbl_orden_despachos_ibfk_1` FOREIGN KEY (`id_factura`) REFERENCES `tbl_facturas` (`id_factura`) ON DELETE CASCADE ON UPDATE CASCADE;

--
-- Filtros para la tabla `tbl_productos`
--
ALTER TABLE `tbl_productos`
  ADD CONSTRAINT `fk_producto_categoria` FOREIGN KEY (`id_categoria`) REFERENCES `tbl_categoria` (`id_categoria`),
  ADD CONSTRAINT `fk_producto_modelo` FOREIGN KEY (`id_modelo`) REFERENCES `tbl_modelos` (`id_modelo`),
  ADD CONSTRAINT `productos_ibfk_1` FOREIGN KEY (`id_modelo`) REFERENCES `tbl_modelos` (`id_modelo`),
  ADD CONSTRAINT `productos_ibfk_2` FOREIGN KEY (`id_categoria`) REFERENCES `tbl_categoria` (`id_categoria`);

--
-- Filtros para la tabla `tbl_recepcion_productos`
--
ALTER TABLE `tbl_recepcion_productos`
  ADD CONSTRAINT `fk_recepcion_proveedor` FOREIGN KEY (`id_proveedor`) REFERENCES `tbl_proveedores` (`id_proveedor`),
  ADD CONSTRAINT `tbl_recepcion_productos` FOREIGN KEY (`id_proveedor`) REFERENCES `tbl_proveedores` (`id_proveedor`) ON DELETE CASCADE;

DELIMITER $$
--
-- Eventos
--
DROP EVENT IF EXISTS `evt_liberar_stock_borradores`$$
CREATE DEFINER=`root`@`localhost` EVENT `evt_liberar_stock_borradores` ON SCHEDULE EVERY 5 MINUTE STARTS '2026-06-16 21:20:47' ON COMPLETION NOT PRESERVE ENABLE DO BEGIN

    -- 1. Devolver los productos al stock de las facturas en 'Borrador' vencidas (más de 2 horas)

    UPDATE tbl_productos p

    JOIN tbl_factura_detalle df ON p.id_producto = df.id_producto

    JOIN tbl_facturas f ON df.factura_id = f.id_factura

    SET p.stock = p.stock + df.cantidad

    WHERE f.estatus = 'Borrador'

      AND f.fecha < NOW() - INTERVAL 1 HOUR;



    -- 2. Cambiar el estatus de esas facturas para que no se procesen de nuevo

    UPDATE tbl_facturas

    SET estatus = 'Anulada por Tiempo'

    WHERE estatus = 'Borrador'

      AND fecha < NOW() - INTERVAL 1 HOUR;



END$$

DELIMITER ;
COMMIT;

/*!40101 SET CHARACTER_SET_CLIENT=@OLD_CHARACTER_SET_CLIENT */;
/*!40101 SET CHARACTER_SET_RESULTS=@OLD_CHARACTER_SET_RESULTS */;
/*!40101 SET COLLATION_CONNECTION=@OLD_COLLATION_CONNECTION */;
