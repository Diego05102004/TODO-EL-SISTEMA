ALTER TABLE `tbl_permisos`
    MODIFY COLUMN `accion` VARCHAR(50) NOT NULL;

UPDATE `tbl_permisos`
SET `accion` = 'generar reporte'
WHERE `accion` = 'generar re';
