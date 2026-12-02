USE casalai_seguridad;

START TRANSACTION;

UPDATE tbl_permisos p
INNER JOIN tbl_rol r ON r.id_rol = p.id_rol
INNER JOIN tbl_modulos m ON m.id_modulo = p.id_modulo
SET p.estatus = 'Permitido'
WHERE LOWER(TRIM(r.nombre_rol)) = 'cliente'
  AND LOWER(TRIM(m.nombre_modulo)) = 'pasarela'
  AND LOWER(TRIM(p.accion)) = 'incluir';

SELECT r.id_rol, r.nombre_rol, m.id_modulo, m.nombre_modulo, p.accion, p.estatus
FROM tbl_permisos p
INNER JOIN tbl_rol r ON r.id_rol = p.id_rol
INNER JOIN tbl_modulos m ON m.id_modulo = p.id_modulo
WHERE LOWER(TRIM(r.nombre_rol)) = 'cliente'
  AND LOWER(TRIM(m.nombre_modulo)) = 'pasarela'
ORDER BY p.accion;

COMMIT;
