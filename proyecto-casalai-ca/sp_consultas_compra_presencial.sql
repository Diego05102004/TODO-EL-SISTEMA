USE `casalai_principal`;

DELIMITER $$

DROP PROCEDURE IF EXISTS sp_consultar_compras_presenciales $$
CREATE PROCEDURE sp_consultar_compras_presenciales()
BEGIN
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
END $$

DROP PROCEDURE IF EXISTS sp_listar_productos_compra_presencial $$
CREATE PROCEDURE sp_listar_productos_compra_presencial()
BEGIN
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
END $$

DROP PROCEDURE IF EXISTS sp_buscar_clientes_compra_presencial $$
CREATE PROCEDURE sp_buscar_clientes_compra_presencial(IN p_query VARCHAR(50))
BEGIN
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
END $$

DELIMITER ;
