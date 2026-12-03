-- ============================================================================
-- CASALAI - BASE DE DATOS DE SEGURIDAD (ENTORNO DE DESARROLLO)
-- Generado a partir de casalai_seguridad.sql con datos depurados.
--
-- DEPURACION APLICADA:
--  * Cifrados los campos personales de tbl_usuarios (nombres, apellidos,
--    correo, telefono) con el cifrador RSA+AES-256-CBC del sistema
--    (Modelo/Config/Encryption.php). password se mantiene en bcrypt
--    (password_hash), que es la convencion del login.
--  * Verificada integridad referencial: sin usuarios huerfanos en
--    tbl_bitacora/tbl_notificaciones, sin permisos con rol o modulo
--    inexistente, sin usuarios con rol inexistente, sin cedulas ni
--    usernames duplicados. No requirio eliminaciones.
--
-- ESTRUCTURA INCLUIDA: tablas, vista v_ips_bloqueadas y procedimientos
-- almacenados de usuarios/roles/permisos.
-- NO incluye CREATE DATABASE: ejecutar dentro de la base casalai_seguridad.
-- ============================================================================

USE `casalai_seguridad`;

-- MariaDB dump 10.19  Distrib 10.4.32-MariaDB, for Win64 (AMD64)
--
-- Host: localhost    Database: dev_seguridad_analisis
-- ------------------------------------------------------
-- Server version	10.4.32-MariaDB-log

/*!40101 SET @OLD_CHARACTER_SET_CLIENT=@@CHARACTER_SET_CLIENT */;
/*!40101 SET @OLD_CHARACTER_SET_RESULTS=@@CHARACTER_SET_RESULTS */;
/*!40101 SET @OLD_COLLATION_CONNECTION=@@COLLATION_CONNECTION */;
/*!40101 SET NAMES utf8mb4 */;
/*!40103 SET @OLD_TIME_ZONE=@@TIME_ZONE */;
/*!40103 SET TIME_ZONE='+00:00' */;
/*!40014 SET @OLD_UNIQUE_CHECKS=@@UNIQUE_CHECKS, UNIQUE_CHECKS=0 */;
/*!40014 SET @OLD_FOREIGN_KEY_CHECKS=@@FOREIGN_KEY_CHECKS, FOREIGN_KEY_CHECKS=0 */;
/*!40101 SET @OLD_SQL_MODE=@@SQL_MODE, SQL_MODE='NO_AUTO_VALUE_ON_ZERO' */;
/*!40111 SET @OLD_SQL_NOTES=@@SQL_NOTES, SQL_NOTES=0 */;

--
-- Table structure for table `seguridad_ip`
--

DROP TABLE IF EXISTS `seguridad_ip`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!40101 SET character_set_client = utf8 */;
CREATE TABLE `seguridad_ip` (
  `id_seguridad_ip` int(11) NOT NULL AUTO_INCREMENT,
  `direccion_ip` varchar(45) NOT NULL COMMENT 'Dirección IP del cliente',
  `username` varchar(50) DEFAULT NULL COMMENT 'Usuario asociado si está logueado',
  `tipo_bloqueo` enum('ip','usuario') NOT NULL DEFAULT 'ip' COMMENT 'Tipo de bloqueo aplicado',
  `motivo_bloqueo` varchar(200) DEFAULT NULL COMMENT 'Motivo del bloqueo',
  `peticiones_totales` int(11) DEFAULT 0 COMMENT 'Total de peticiones registradas',
  `peticiones sospechosas` int(11) DEFAULT 0 COMMENT 'Peticiones consideradas sospechosas',
  `fecha_ultima_peticion` datetime DEFAULT NULL COMMENT 'Fecha y hora de última petición',
  `fecha_bloqueo` datetime DEFAULT NULL COMMENT 'Fecha y hora del bloqueo',
  `fecha_desbloqueo` datetime DEFAULT NULL COMMENT 'Fecha y hora de desbloqueo automático',
  `esta_bloqueado` tinyint(1) NOT NULL DEFAULT 0 COMMENT '1 si está bloqueado, 0 si no',
  `nivel_riesgo` enum('bajo','medio','alto','critico') NOT NULL DEFAULT 'bajo' COMMENT 'Nivel de riesgo asignado',
  `agente_usuario` text DEFAULT NULL COMMENT 'User Agent del navegador',
  `fecha_creacion` datetime NOT NULL DEFAULT current_timestamp() COMMENT 'Fecha de creación del registro',
  `fecha_actualizacion` datetime NOT NULL DEFAULT current_timestamp() ON UPDATE current_timestamp() COMMENT 'Fecha de última actualización',
  PRIMARY KEY (`id_seguridad_ip`),
  UNIQUE KEY `unique_ip_username` (`direccion_ip`,`username`),
  KEY `idx_direccion_ip` (`direccion_ip`),
  KEY `idx_username` (`username`),
  KEY `idx_esta_bloqueado` (`esta_bloqueado`),
  KEY `idx_fecha_bloqueo` (`fecha_bloqueo`),
  KEY `idx_nivel_riesgo` (`nivel_riesgo`),
  KEY `idx_seguridad_direccion_ip` (`direccion_ip`),
  KEY `idx_seguridad_username` (`username`),
  KEY `idx_seguridad_estatus_bloqueo` (`esta_bloqueado`,`fecha_desbloqueo`)
) ENGINE=InnoDB AUTO_INCREMENT=5 DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_general_ci COMMENT='Tabla para control de seguridad y bloqueo de IPs';
/*!40101 SET character_set_client = @saved_cs_client */;

--
-- Dumping data for table `seguridad_ip`
--

LOCK TABLES `seguridad_ip` WRITE;
/*!40000 ALTER TABLE `seguridad_ip` DISABLE KEYS */;
INSERT INTO `seguridad_ip` VALUES (1,'127.0.0.1',NULL,'ip','IP local - confianza',0,0,NULL,NULL,NULL,0,'bajo',NULL,'2026-04-23 07:40:25','2026-04-23 07:40:25'),(2,'::1',NULL,'ip','IPv6 local - confianza',0,0,NULL,NULL,NULL,0,'bajo',NULL,'2026-04-23 07:40:25','2026-04-23 07:40:25'),(3,'127.0.0.1',NULL,'ip','IP local - confianza',0,0,NULL,NULL,NULL,0,'bajo',NULL,'2026-04-23 07:41:15','2026-04-23 07:41:15'),(4,'::1',NULL,'ip','IPv6 local - confianza',0,0,NULL,NULL,NULL,0,'bajo',NULL,'2026-04-23 07:41:15','2026-04-23 07:41:15');
/*!40000 ALTER TABLE `seguridad_ip` ENABLE KEYS */;
UNLOCK TABLES;

--
-- Table structure for table `tbl_bitacora`
--

DROP TABLE IF EXISTS `tbl_bitacora`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!40101 SET character_set_client = utf8 */;
CREATE TABLE `tbl_bitacora` (
  `id_bitacora` int(11) NOT NULL AUTO_INCREMENT,
  `fecha_hora` text NOT NULL,
  `nombre_modulo` varchar(50) NOT NULL,
  `accion` varchar(50) NOT NULL,
  `datos_nuevos` longtext CHARACTER SET utf8mb4 COLLATE utf8mb4_bin DEFAULT NULL CHECK (json_valid(`datos_nuevos`)),
  `datos_viejos` longtext CHARACTER SET utf8mb4 COLLATE utf8mb4_bin DEFAULT NULL CHECK (json_valid(`datos_viejos`)),
  `id_usuario` int(11) NOT NULL,
  `prioridad` enum('Baja','Media','Alta') NOT NULL DEFAULT 'Media',
  `descripcion` text NOT NULL,
  PRIMARY KEY (`id_bitacora`),
  KEY `id_modulo` (`id_usuario`),
  KEY `id_usuario` (`id_usuario`),
  KEY `idx_bitacora_id_usuario` (`id_usuario`),
  KEY `idx_bitacora_modulo_accion` (`nombre_modulo`,`accion`),
  KEY `idx_bitacora_fecha` (`fecha_hora`(768)),
  CONSTRAINT `tbl_bitacora_ibfk_1` FOREIGN KEY (`id_usuario`) REFERENCES `tbl_usuarios` (`id_usuario`) ON DELETE CASCADE ON UPDATE CASCADE
) ENGINE=InnoDB AUTO_INCREMENT=2860 DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_general_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

--
-- Dumping data for table `tbl_bitacora`
--

LOCK TABLES `tbl_bitacora` WRITE;
/*!40000 ALTER TABLE `tbl_bitacora` DISABLE KEYS */;
INSERT INTO `tbl_bitacora` VALUES (2200,'2026-03-05 21:50:52','Catalogo','INGRESAR',NULL,NULL,3,'Media','El usuario accedió al módulo de Catálogo'),(2201,'2026-03-05 22:10:39','Usuario','INGRESAR',NULL,NULL,3,'Media','El usuario accedió al módulo de Usuarios'),(2202,'2026-03-05 22:10:45','Recepcion','INGRESAR',NULL,NULL,3,'Media','El usuario accedió al módulo de Recepcion'),(2203,'2026-03-05 22:11:13','Productos','INGRESAR',NULL,NULL,3,'Media','El usuario accedió al módulo de Productos'),(2204,'2026-03-05 22:11:15','Productos','INGRESAR',NULL,NULL,3,'Media','El usuario accedió al módulo de Productos'),(2205,'2026-03-05 22:11:35','Productos','INGRESAR',NULL,NULL,3,'Media','El usuario accedió al módulo de Productos'),(2206,'2026-03-05 22:11:37','Productos','INGRESAR',NULL,NULL,3,'Media','El usuario accedió al módulo de Productos'),(2207,'2026-03-05 22:38:44','Pagos','INGRESAR',NULL,NULL,3,'Media','El usuario accedió al módulo de Pagos'),(2208,'2026-03-05 22:38:57','Pagos','MODIFICAR',NULL,NULL,3,'Media','El usuario cambió el estatus del pago de la referencia bancaria: 986598 a Pago Procesado'),(2209,'2026-03-05 22:39:03','Pagos','MODIFICAR',NULL,NULL,3,'Media','El usuario cambió el estatus del pago de la referencia bancaria: 876585 a Pago Procesado'),(2210,'2026-03-05 22:39:16','Pedidos','INGRESAR',NULL,NULL,3,'Media','El usuario accedió al módulo de Pedidos'),(2211,'2026-03-05 22:39:31','Pagos','INGRESAR',NULL,NULL,3,'Baja','El usuario accedió al módulo de pasarela de pagos'),(2212,'2026-03-05 22:40:08','Pagos','INGRESAR',NULL,NULL,3,'Baja','El usuario accedió al módulo de pasarela de pagos'),(2213,'2026-03-05 22:47:37','Pagos','INGRESAR',NULL,NULL,3,'Baja','El usuario accedió al módulo de pasarela de pagos'),(2214,'2026-03-05 22:47:40','Pedidos','INGRESAR',NULL,NULL,3,'Media','El usuario accedió al módulo de Pedidos'),(2215,'2026-03-05 22:47:49','Pagos','INGRESAR',NULL,NULL,3,'Baja','El usuario accedió al módulo de pasarela de pagos'),(2216,'2026-03-05 22:48:13','Pagos','INGRESAR',NULL,NULL,3,'Baja','El usuario accedió al módulo de pasarela de pagos'),(2217,'2026-03-05 22:48:33','Pagos','INGRESAR',NULL,NULL,3,'Baja','El usuario accedió al módulo de pasarela de pagos'),(2218,'2026-03-05 22:48:36','Pedidos','INGRESAR',NULL,NULL,3,'Media','El usuario accedió al módulo de Pedidos'),(2219,'2026-03-05 22:48:42','Pagos','INGRESAR',NULL,NULL,3,'Baja','El usuario accedió al módulo de pasarela de pagos'),(2220,'2026-03-05 22:49:03','Pagos','INGRESAR',NULL,NULL,3,'Baja','El usuario accedió al módulo de pasarela de pagos'),(2221,'2026-03-05 22:49:54','Pagos','INGRESAR',NULL,NULL,3,'Baja','El usuario accedió al módulo de pasarela de pagos'),(2222,'2026-03-05 22:49:56','Pedidos','INGRESAR',NULL,NULL,3,'Media','El usuario accedió al módulo de Pedidos'),(2223,'2026-03-05 22:50:01','Pagos','INGRESAR',NULL,NULL,3,'Baja','El usuario accedió al módulo de pasarela de pagos'),(2224,'2026-03-05 22:50:22','Pagos','INGRESAR',NULL,NULL,3,'Baja','El usuario accedió al módulo de pasarela de pagos'),(2225,'2026-03-05 22:54:14','Pagos','INGRESAR',NULL,NULL,3,'Baja','El usuario accedió al módulo de pasarela de pagos'),(2226,'2026-03-05 22:54:16','Pedidos','INGRESAR',NULL,NULL,3,'Media','El usuario accedió al módulo de Pedidos'),(2227,'2026-03-05 22:54:22','Pagos','INGRESAR',NULL,NULL,3,'Baja','El usuario accedió al módulo de pasarela de pagos'),(2228,'2026-03-05 22:55:01','Pagos','INGRESAR',NULL,NULL,3,'Baja','El usuario accedió al módulo de pasarela de pagos'),(2229,'2026-03-05 22:56:17','Pagos','INGRESAR',NULL,NULL,3,'Baja','El usuario accedió al módulo de pasarela de pagos'),(2230,'2026-03-05 22:56:23','Pedidos','INGRESAR',NULL,NULL,3,'Media','El usuario accedió al módulo de Pedidos'),(2231,'2026-03-05 22:56:28','Pagos','INGRESAR',NULL,NULL,3,'Baja','El usuario accedió al módulo de pasarela de pagos'),(2232,'2026-03-05 22:56:48','Pagos','INGRESAR',NULL,NULL,3,'Baja','El usuario accedió al módulo de pasarela de pagos'),(2233,'2026-03-05 22:56:49','Pagos','INGRESAR',NULL,NULL,3,'Alta','Ingreso de pago con referencia 123321'),(2234,'2026-03-05 22:56:52','Pagos','INGRESAR',NULL,NULL,3,'Media','El usuario accedió al módulo de Pagos'),(2235,'2026-03-05 22:57:04','Pagos','MODIFICAR',NULL,NULL,3,'Media','El usuario cambió el estatus del pago de la referencia bancaria: 123321 a Pago Procesado'),(2236,'2026-03-05 22:57:10','Ordenes de despacho','INGRESAR',NULL,NULL,3,'Media','El usuario accedió al módulo de Ordenes de Despacho'),(2237,'2026-03-05 22:57:32','3','INGRESAR',NULL,NULL,3,'Media','El usuario accedió al módulo de Despachos'),(2238,'2026-03-05 22:58:28','Ordenes de despacho','INGRESAR',NULL,NULL,3,'Media','El usuario accedió al módulo de Ordenes de Despacho'),(2239,'2026-03-05 23:12:08','Ordenes de despacho','INGRESAR',NULL,NULL,3,'Media','El usuario accedió al módulo de Ordenes de Despacho'),(2240,'2026-03-05 23:12:18','Pagos','INGRESAR',NULL,NULL,3,'Media','El usuario accedió al módulo de Pagos'),(2241,'2026-03-05 23:12:26','Pagos','MODIFICAR',NULL,NULL,3,'Media','El usuario cambió el estatus del pago de la referencia bancaria: 8747857544 a Pago Procesado'),(2242,'2026-03-05 23:12:38','Pagos','MODIFICAR',NULL,NULL,3,'Media','El usuario cambió el estatus del pago de la referencia bancaria: 8747857544 a Pago Procesado'),(2243,'2026-03-05 23:14:00','Pagos','INGRESAR',NULL,NULL,3,'Media','El usuario accedió al módulo de Pagos'),(2244,'2026-03-05 23:14:19','Pagos','MODIFICAR',NULL,NULL,3,'Media','El usuario cambió el estatus del pago de la referencia bancaria: 884675465463 a Pago Procesado'),(2245,'2026-03-05 23:14:31','Pagos','MODIFICAR',NULL,NULL,3,'Media','El usuario cambió el estatus del pago de la referencia bancaria: 884675465463 a Pago Procesado'),(2246,'2026-03-05 23:16:36','Pagos','INGRESAR',NULL,NULL,3,'Media','El usuario accedió al módulo de Pagos'),(2247,'2026-03-05 23:16:44','Pagos','INGRESAR',NULL,NULL,3,'Media','El usuario accedió al módulo de Pagos'),(2248,'2026-03-05 23:16:45','Pagos','INGRESAR',NULL,NULL,3,'Media','El usuario accedió al módulo de Pagos'),(2249,'2026-03-05 23:16:47','Pagos','INGRESAR',NULL,NULL,3,'Media','El usuario accedió al módulo de Pagos'),(2250,'2026-03-05 23:16:48','Pagos','INGRESAR',NULL,NULL,3,'Media','El usuario accedió al módulo de Pagos'),(2251,'2026-03-05 23:16:49','Pagos','INGRESAR',NULL,NULL,3,'Media','El usuario accedió al módulo de Pagos'),(2252,'2026-03-05 23:16:50','Pagos','INGRESAR',NULL,NULL,3,'Media','El usuario accedió al módulo de Pagos'),(2253,'2026-03-05 23:17:19','Pagos','MODIFICAR',NULL,NULL,3,'Media','El usuario cambió el estatus del pago de la referencia bancaria: 123456 a Pago Procesado'),(2254,'2026-03-05 23:17:38','Ordenes de despacho','INGRESAR',NULL,NULL,3,'Media','El usuario accedió al módulo de Ordenes de Despacho'),(2255,'2026-03-05 23:17:53','Pedidos','INGRESAR',NULL,NULL,3,'Media','El usuario accedió al módulo de Pedidos'),(2256,'2026-03-05 23:18:09','Pagos','INGRESAR',NULL,NULL,3,'Baja','El usuario accedió al módulo de pasarela de pagos'),(2257,'2026-03-05 23:18:42','Pagos','INGRESAR',NULL,NULL,3,'Baja','El usuario accedió al módulo de pasarela de pagos'),(2258,'2026-03-05 23:18:43','Pagos','INGRESAR',NULL,NULL,3,'Alta','Ingreso de pago con referencia 747474'),(2259,'2026-03-05 23:18:45','Pagos','INGRESAR',NULL,NULL,3,'Media','El usuario accedió al módulo de Pagos'),(2260,'2026-03-05 23:19:23','Pagos','MODIFICAR',NULL,NULL,3,'Media','El usuario cambió el estatus del pago de la referencia bancaria: 747474 a Pago Procesado'),(2261,'2026-03-05 23:20:53','Ordenes de despacho','INGRESAR',NULL,NULL,3,'Media','El usuario accedió al módulo de Ordenes de Despacho'),(2262,'2026-03-05 23:21:05','Ordenes de despacho','MODIFICAR',NULL,NULL,3,'Media','El usuario cambió el estado de la orden de despacho con ID: 8 a Entregada'),(2263,'2026-03-06 08:32:37','Ordenes de despacho','INGRESAR',NULL,NULL,3,'Media','El usuario accedió al módulo de Ordenes de Despacho'),(2264,'2026-03-06 08:43:09','Recepcion','INGRESAR',NULL,NULL,3,'Media','El usuario accedió al módulo de Recepcion'),(2265,'2026-03-06 08:43:39','Recepcion','INCLUIR',NULL,NULL,3,'Media','El usuario incluyó una nueva recepción: 097448'),(2266,'2026-03-06 08:43:51','Recepcion','ANULAR',NULL,NULL,3,'Media','El usuario anuló la recepción: 097448'),(2267,'2026-03-08 21:15:50','Categorias','INGRESAR',NULL,NULL,9,'Media','El usuario accedió al módulo de Categorias'),(2268,'2026-03-08 21:18:09','Categorias','INGRESAR',NULL,NULL,9,'Media','El usuario accedió al módulo de Categorias'),(2269,'2026-03-08 21:18:10','Categorias','INGRESAR',NULL,NULL,9,'Media','El usuario accedió al módulo de Categorias'),(2270,'2026-03-08 21:18:11','Categorias','INGRESAR',NULL,NULL,9,'Media','El usuario accedió al módulo de Categorias'),(2271,'2026-03-08 21:18:11','Categorias','INGRESAR',NULL,NULL,9,'Media','El usuario accedió al módulo de Categorias'),(2272,'2026-03-08 21:18:12','Categorias','INGRESAR',NULL,NULL,9,'Media','El usuario accedió al módulo de Categorias'),(2273,'2026-03-08 21:19:15','Categorias','INGRESAR',NULL,NULL,9,'Media','El usuario accedió al módulo de Categorias'),(2274,'2026-03-08 21:19:16','Categorias','INGRESAR',NULL,NULL,9,'Media','El usuario accedió al módulo de Categorias'),(2275,'2026-03-08 21:19:16','Categorias','INGRESAR',NULL,NULL,9,'Media','El usuario accedió al módulo de Categorias'),(2276,'2026-03-08 21:22:24','Categorias','INGRESAR',NULL,NULL,9,'Media','El usuario accedió al módulo de Categorias'),(2277,'2026-03-08 21:23:06','Categorias','INGRESAR',NULL,NULL,9,'Media','El usuario accedió al módulo de Categorias'),(2278,'2026-03-08 21:25:36','Categorias','INGRESAR',NULL,NULL,9,'Media','El usuario accedió al módulo de Categorias'),(2279,'2026-03-08 21:27:43','Categorias','INGRESAR',NULL,NULL,9,'Media','El usuario accedió al módulo de Categorias'),(2280,'2026-03-08 21:28:12','Usuario','INGRESAR',NULL,NULL,9,'Media','El usuario accedió al módulo de Usuarios'),(2281,'2026-03-08 21:28:28','Recepcion','INGRESAR',NULL,NULL,9,'Media','El usuario accedió al módulo de Recepcion'),(2282,'2026-03-08 21:28:46','Marcas','INGRESAR',NULL,NULL,9,'Media','El usuario accedió al módulo de marcas'),(2283,'2026-03-08 21:29:01','Modelos','INGRESAR',NULL,NULL,9,'Media','El usuario accedió al módulo de Modelos'),(2284,'2026-03-08 21:29:19','Productos','INGRESAR',NULL,NULL,9,'Media','El usuario accedió al módulo de Productos'),(2285,'2026-03-08 21:29:31','Productos','INGRESAR',NULL,NULL,9,'Media','El usuario accedió al módulo de Productos'),(2286,'2026-03-08 21:29:41','Proveedores','INGRESAR',NULL,NULL,9,'Media','El usuario accedió al módulo de Proveedores'),(2287,'2026-03-08 21:29:59','9','INGRESAR',NULL,NULL,9,'Media','El usuario accedió al módulo de Clientes'),(2288,'2026-03-08 21:30:39','Catalogo','INGRESAR',NULL,NULL,9,'Media','El usuario accedió al módulo de Catálogo'),(2289,'2026-03-08 22:00:50','Catalogo','INGRESAR',NULL,NULL,9,'Media','El usuario accedió al módulo de Catálogo'),(2290,'2026-03-08 22:01:08','Despacho','INGRESAR',NULL,NULL,9,'Media','El usuario accedió al módulo de Compra Física'),(2291,'2026-03-08 22:02:34','Despacho','INGRESAR',NULL,NULL,9,'Media','El usuario accedió al módulo de Compra Física'),(2292,'2026-03-08 22:02:37','Despacho','INGRESAR',NULL,NULL,9,'Media','El usuario accedió al módulo de Compra Física'),(2293,'2026-03-08 22:09:08','Categorias','INGRESAR',NULL,NULL,9,'Media','El usuario accedió al módulo de Categorias'),(2294,'2026-03-08 22:19:28','Permisos','INGRESAR',NULL,NULL,9,'Media','El usuario accedió al módulo de Permisos'),(2295,'2026-03-08 22:20:12','Permisos','INGRESAR',NULL,NULL,9,'Media','El usuario accedió al módulo de Permisos'),(2296,'2026-03-08 22:20:54','Permisos','MODIFICAR',NULL,NULL,9,'Media','El usuario modificó los permisos de los roles del sistema'),(2297,'2026-03-08 22:20:55','Permisos','INGRESAR',NULL,NULL,9,'Media','El usuario accedió al módulo de Permisos'),(2298,'2026-03-08 22:34:25','Usuario','INGRESAR',NULL,NULL,9,'Media','El usuario accedió al módulo de Usuarios'),(2299,'2026-03-08 22:34:57','Pedidos','INGRESAR',NULL,NULL,9,'Media','El usuario accedió al módulo de Pedidos'),(2300,'2026-03-08 22:35:02','Pagos','INGRESAR',NULL,NULL,9,'Media','El usuario accedió al módulo de Pagos'),(2301,'2026-03-08 22:35:10','Ordenes de despacho','INGRESAR',NULL,NULL,9,'Media','El usuario accedió al módulo de Ordenes de Despacho'),(2302,'2026-03-08 22:35:18','3','INGRESAR',NULL,NULL,9,'Media','El usuario accedió al módulo de Despachos'),(2303,'2026-03-08 22:35:28','15','INGRESAR',NULL,NULL,9,'Media','El usuario accedió al módulo de Cuentas Bancarias'),(2304,'2026-03-08 22:35:40','Ingresos y Egresos','INGRESAR',NULL,NULL,9,'Media','El usuario accedió al módulo de Ingresos y Egresos'),(2305,'2026-03-08 22:35:52','Roles','INGRESAR',NULL,NULL,9,'Media','El usuario accedió al módulo de Roles'),(2306,'2026-03-09 06:37:45','Marcas','INGRESAR',NULL,NULL,3,'Media','El usuario accedió al módulo de marcas'),(2307,'2026-03-09 06:47:01','Despacho','INGRESAR',NULL,NULL,3,'Media','El usuario accedió al módulo de Compra Física'),(2308,'2026-03-09 06:50:33','Despacho','INGRESAR',NULL,NULL,3,'Media','El usuario accedió al módulo de Compra Física'),(2309,'2026-03-09 06:50:52','Despacho','INGRESAR',NULL,NULL,3,'Media','El usuario accedió al módulo de Compra Física'),(2310,'2026-03-09 06:53:04','Despacho','INGRESAR',NULL,NULL,9,'Media','El usuario accedió al módulo de Compra Física'),(2311,'2026-03-11 21:04:47','Despacho','INGRESAR',NULL,NULL,9,'Media','El usuario accedió al módulo de Compra Física'),(2312,'2026-03-11 21:05:18','9','INGRESAR',NULL,NULL,9,'Media','El usuario accedió al módulo de Clientes'),(2313,'2026-03-11 21:07:47','9','INGRESAR',NULL,NULL,9,'Media','El usuario accedió al módulo de Clientes'),(2314,'2026-03-11 21:17:16','9','INGRESAR',NULL,NULL,9,'Media','El usuario accedió al módulo de Clientes'),(2315,'2026-03-11 21:19:58','9','INGRESAR',NULL,NULL,9,'Media','El usuario accedió al módulo de Clientes'),(2316,'2026-03-11 21:22:57','9','INGRESAR',NULL,NULL,9,'Media','El usuario accedió al módulo de Clientes'),(2317,'2026-03-11 21:24:01','9','INGRESAR',NULL,NULL,9,'Media','El usuario accedió al módulo de Clientes'),(2318,'2026-03-11 21:24:49','9','INGRESAR',NULL,NULL,9,'Media','El usuario accedió al módulo de Clientes'),(2319,'2026-03-11 21:26:33','9','INGRESAR',NULL,NULL,9,'Media','El usuario accedió al módulo de Clientes'),(2320,'2026-03-11 21:27:20','9','INGRESAR',NULL,NULL,9,'Media','El usuario accedió al módulo de Clientes'),(2321,'2026-03-11 21:27:41','9','INGRESAR',NULL,NULL,9,'Media','El usuario accedió al módulo de Clientes'),(2322,'2026-03-11 21:29:45','9','INGRESAR',NULL,NULL,9,'Media','El usuario accedió al módulo de Clientes'),(2323,'2026-03-11 21:32:00','9','INGRESAR',NULL,NULL,9,'Media','El usuario accedió al módulo de Clientes'),(2324,'2026-03-11 21:32:48','9','INGRESAR',NULL,NULL,9,'Media','El usuario accedió al módulo de Clientes'),(2325,'2026-03-11 21:36:24','9','INGRESAR',NULL,NULL,9,'Media','El usuario accedió al módulo de Clientes'),(2326,'2026-03-11 21:37:09','9','INGRESAR',NULL,NULL,9,'Media','El usuario accedió al módulo de Clientes'),(2327,'2026-03-11 21:37:10','9','INGRESAR',NULL,NULL,9,'Media','El usuario accedió al módulo de Clientes'),(2328,'2026-03-11 21:37:10','9','INGRESAR',NULL,NULL,9,'Media','El usuario accedió al módulo de Clientes'),(2329,'2026-03-11 21:37:11','9','INGRESAR',NULL,NULL,9,'Media','El usuario accedió al módulo de Clientes'),(2330,'2026-03-11 21:37:13','9','INGRESAR',NULL,NULL,9,'Media','El usuario accedió al módulo de Clientes'),(2331,'2026-03-11 21:37:14','9','INGRESAR',NULL,NULL,9,'Media','El usuario accedió al módulo de Clientes'),(2332,'2026-03-11 21:37:15','9','INGRESAR',NULL,NULL,9,'Media','El usuario accedió al módulo de Clientes'),(2333,'2026-03-11 21:37:16','9','INGRESAR',NULL,NULL,9,'Media','El usuario accedió al módulo de Clientes'),(2334,'2026-03-11 21:37:17','9','INGRESAR',NULL,NULL,9,'Media','El usuario accedió al módulo de Clientes'),(2335,'2026-03-11 21:37:24','9','INGRESAR',NULL,NULL,9,'Media','El usuario accedió al módulo de Clientes'),(2336,'2026-03-11 21:37:26','9','INGRESAR',NULL,NULL,9,'Media','El usuario accedió al módulo de Clientes'),(2337,'2026-03-11 21:37:29','9','INGRESAR',NULL,NULL,9,'Media','El usuario accedió al módulo de Clientes'),(2338,'2026-03-11 21:37:30','9','INGRESAR',NULL,NULL,9,'Media','El usuario accedió al módulo de Clientes'),(2339,'2026-03-11 21:37:32','9','INGRESAR',NULL,NULL,9,'Media','El usuario accedió al módulo de Clientes'),(2340,'2026-03-11 21:41:09','9','INGRESAR',NULL,NULL,9,'Media','El usuario accedió al módulo de Clientes'),(2341,'2026-03-11 21:43:16','9','INGRESAR',NULL,NULL,9,'Media','El usuario accedió al módulo de Clientes'),(2342,'2026-03-11 21:45:49','9','INGRESAR',NULL,NULL,9,'Media','El usuario accedió al módulo de Clientes'),(2343,'2026-03-11 21:51:29','9','INGRESAR',NULL,NULL,9,'Media','El usuario accedió al módulo de Clientes'),(2344,'2026-03-11 21:52:23','Clientes','ELIMINAR',NULL,NULL,9,'Media','El usuario eliminó el cliente ID: 17'),(2345,'2026-03-11 21:52:35','Clientes','MODIFICAR',NULL,NULL,9,'Media','El usuario modificó el cliente ID: 16'),(2346,'2026-03-11 21:52:52','Clientes','ELIMINAR',NULL,NULL,9,'Media','El usuario eliminó el cliente ID: 16'),(2347,'2026-03-11 21:52:58','9','INGRESAR',NULL,NULL,9,'Media','El usuario accedió al módulo de Clientes'),(2348,'2026-03-11 21:53:45','9','INGRESAR',NULL,NULL,9,'Media','El usuario accedió al módulo de Clientes'),(2349,'2026-03-11 21:56:10','9','INGRESAR',NULL,NULL,9,'Media','El usuario accedió al módulo de Clientes'),(2350,'2026-03-11 21:56:46','9','INGRESAR',NULL,NULL,9,'Media','El usuario accedió al módulo de Clientes'),(2351,'2026-03-11 21:57:50','Clientes','ELIMINAR',NULL,NULL,9,'Media','El usuario eliminó el cliente ID: 19'),(2352,'2026-03-11 22:00:36','9','INGRESAR',NULL,NULL,9,'Media','El usuario accedió al módulo de Clientes'),(2353,'2026-03-11 22:00:37','9','INGRESAR',NULL,NULL,9,'Media','El usuario accedió al módulo de Clientes'),(2354,'2026-03-11 22:00:38','9','INGRESAR',NULL,NULL,9,'Media','El usuario accedió al módulo de Clientes'),(2355,'2026-03-11 22:05:58','9','INGRESAR',NULL,NULL,9,'Media','El usuario accedió al módulo de Clientes'),(2356,'2026-03-11 22:05:59','9','INGRESAR',NULL,NULL,9,'Media','El usuario accedió al módulo de Clientes'),(2357,'2026-03-11 22:06:00','9','INGRESAR',NULL,NULL,9,'Media','El usuario accedió al módulo de Clientes'),(2358,'2026-03-11 22:06:02','9','INGRESAR',NULL,NULL,9,'Media','El usuario accedió al módulo de Clientes'),(2359,'2026-03-11 22:06:03','9','INGRESAR',NULL,NULL,9,'Media','El usuario accedió al módulo de Clientes'),(2360,'2026-03-11 22:06:05','9','INGRESAR',NULL,NULL,9,'Media','El usuario accedió al módulo de Clientes'),(2361,'2026-03-11 22:06:06','9','INGRESAR',NULL,NULL,9,'Media','El usuario accedió al módulo de Clientes'),(2362,'2026-03-11 22:06:08','9','INGRESAR',NULL,NULL,9,'Media','El usuario accedió al módulo de Clientes'),(2363,'2026-03-11 22:06:09','9','INGRESAR',NULL,NULL,9,'Media','El usuario accedió al módulo de Clientes'),(2364,'2026-03-11 22:08:23','9','INGRESAR',NULL,NULL,9,'Media','El usuario accedió al módulo de Clientes'),(2365,'2026-03-11 22:09:20','9','INGRESAR',NULL,NULL,9,'Media','El usuario accedió al módulo de Clientes'),(2366,'2026-03-11 22:14:09','9','INGRESAR',NULL,NULL,9,'Media','El usuario accedió al módulo de Clientes'),(2367,'2026-03-11 22:16:29','9','INGRESAR',NULL,NULL,9,'Media','El usuario accedió al módulo de Clientes'),(2368,'2026-03-11 22:16:33','9','INGRESAR',NULL,NULL,9,'Media','El usuario accedió al módulo de Clientes'),(2369,'2026-03-11 22:16:34','9','INGRESAR',NULL,NULL,9,'Media','El usuario accedió al módulo de Clientes'),(2370,'2026-03-11 22:16:38','9','INGRESAR',NULL,NULL,9,'Media','El usuario accedió al módulo de Clientes'),(2371,'2026-03-11 22:16:39','9','INGRESAR',NULL,NULL,9,'Media','El usuario accedió al módulo de Clientes'),(2372,'2026-03-11 22:16:42','9','INGRESAR',NULL,NULL,9,'Media','El usuario accedió al módulo de Clientes'),(2373,'2026-03-11 22:16:45','9','INGRESAR',NULL,NULL,9,'Media','El usuario accedió al módulo de Clientes'),(2374,'2026-03-11 22:17:51','9','INGRESAR',NULL,NULL,9,'Media','El usuario accedió al módulo de Clientes'),(2375,'2026-03-11 22:19:42','9','INGRESAR',NULL,NULL,9,'Media','El usuario accedió al módulo de Clientes'),(2376,'2026-03-11 22:20:07','Clientes','INCLUIR',NULL,NULL,9,'Alta','El usuario incluyó al cliente: Simon Freitez'),(2377,'2026-03-11 22:20:21','Clientes','ELIMINAR',NULL,NULL,9,'Media','El usuario eliminó el cliente ID: 18'),(2378,'2026-03-12 20:28:36','9','INGRESAR',NULL,NULL,9,'Media','El usuario accedió al módulo de Clientes'),(2379,'2026-03-12 20:29:40','Usuario','INGRESAR',NULL,NULL,9,'Media','El usuario accedió al módulo de Usuarios'),(2380,'2026-03-12 20:31:06','Usuario','INCLUIR',NULL,NULL,9,'Media','El usuario incluyó un nuevo usuario: Cualquiera0'),(2381,'2026-03-12 20:31:28','Usuario','MODIFICAR',NULL,NULL,9,'Media','Actualización de usuario (ID: 26). Usuario: Diego Lopez (antes) -> Diego Lopezss (después)'),(2382,'2026-03-12 20:31:34','Usuario','ELIMINAR',NULL,NULL,9,'Media','Eliminación del usuario: Array'),(2383,'2026-03-12 20:31:39','Recepcion','INGRESAR',NULL,NULL,9,'Media','El usuario accedió al módulo de Recepcion'),(2384,'2026-03-12 20:32:19','Recepcion','INCLUIR',NULL,NULL,9,'Media','El usuario incluyó una nueva recepción: 131468'),(2385,'2026-03-12 20:32:26','Recepcion','ANULAR',NULL,NULL,9,'Media','El usuario anuló la recepción: 131468'),(2386,'2026-03-12 20:32:49','Categorias','INGRESAR',NULL,NULL,9,'Media','El usuario accedió al módulo de Categorias'),(2387,'2026-03-12 20:33:52','Categorias','INGRESAR',NULL,NULL,9,'Media','El usuario accedió al módulo de Categorias'),(2388,'2026-03-12 20:43:05','Categorias','INGRESAR',NULL,NULL,9,'Media','El usuario accedió al módulo de Categorias'),(2389,'2026-03-12 20:54:17','Categorias','INGRESAR',NULL,NULL,9,'Media','El usuario accedió al módulo de Categorias'),(2390,'2026-03-12 20:55:41','Categorias','INGRESAR',NULL,NULL,9,'Media','El usuario accedió al módulo de Categorias'),(2391,'2026-03-12 20:57:35','Categorias','INGRESAR',NULL,NULL,9,'Media','El usuario accedió al módulo de Categorias'),(2392,'2026-03-12 22:04:47','Recepcion','INGRESAR',NULL,NULL,9,'Media','El usuario accedió al módulo de Recepcion'),(2393,'2026-03-12 22:05:00','Categorias','INGRESAR',NULL,NULL,9,'Media','El usuario accedió al módulo de Categorias'),(2394,'2026-03-12 22:05:11','Categorias','MODIFICAR',NULL,NULL,9,'Media','El usuario modificó la categoría ID: 17'),(2395,'2026-03-12 22:06:38','Categorias','INCLUIR',NULL,NULL,9,'Media','El usuario incluyó la categoría: Herramientas123'),(2396,'2026-03-12 22:08:24','Categorias','INGRESAR',NULL,NULL,9,'Media','El usuario accedió al módulo de Categorias'),(2397,'2026-03-12 22:08:32','Categorias','ELIMINAR',NULL,NULL,9,'Media','El usuario eliminó la categoría ID: 17'),(2398,'2026-03-12 22:08:36','Categorias','ELIMINAR',NULL,NULL,9,'Media','El usuario eliminó la categoría ID: 18'),(2399,'2026-03-20 20:00:31','Categorias','INGRESAR',NULL,NULL,9,'Media','El usuario accedió al módulo de Categorias'),(2400,'2026-03-20 20:01:12','Usuario','INGRESAR',NULL,NULL,9,'Media','El usuario accedió al módulo de Usuarios'),(2401,'2026-03-20 20:02:33','Usuario','INCLUIR',NULL,NULL,9,'Media','El usuario incluyó un nuevo usuario: PatoCuak'),(2402,'2026-03-20 20:02:55','Usuario','MODIFICAR',NULL,NULL,9,'Media','Actualización de usuario (ID: 27). Usuario: Diego Lopez (antes) -> Diego Lopez (después)'),(2403,'2026-03-20 20:03:03','Usuario','ELIMINAR',NULL,NULL,9,'Media','Eliminación del usuario: Array'),(2404,'2026-03-20 20:03:36','Recepcion','INGRESAR',NULL,NULL,9,'Media','El usuario accedió al módulo de Recepcion'),(2405,'2026-03-20 20:04:13','Recepcion','INCLUIR',NULL,NULL,9,'Media','El usuario incluyó una nueva recepción: 998654'),(2406,'2026-03-20 20:04:50','Marcas','INGRESAR',NULL,NULL,9,'Media','El usuario accedió al módulo de marcas'),(2407,'2026-03-20 20:05:08','Marcas','INCLUIR',NULL,NULL,9,'Media','El usuario incluyó una nueva marca: DK'),(2408,'2026-03-20 20:05:17','Marcas','MODIFICAR',NULL,NULL,9,'Alta','El usuario modifico  la marca DK a DK1'),(2409,'2026-03-20 20:05:21','Marcas','ELIMINAR',NULL,NULL,9,'Alta','El usuario elimino de los registros la marca DK1'),(2410,'2026-03-20 20:05:40','Modelos','INGRESAR',NULL,NULL,9,'Media','El usuario accedió al módulo de Modelos'),(2411,'2026-03-20 20:05:56','Modelos','INCLUIR',NULL,NULL,9,'Media','El usuario incluyó un nuevo modelo: Pikachu'),(2412,'2026-03-20 20:06:08','Modelos','MODIFICAR',NULL,NULL,9,'Media','El usuario modifico el modelo Raiachu'),(2413,'2026-03-20 20:06:11','Modelos','ELIMINAR',NULL,NULL,9,'Media','El usuario eliminó el modelo ID: 80'),(2414,'2026-03-20 20:06:21','Productos','INGRESAR',NULL,NULL,9,'Media','El usuario accedió al módulo de Productos'),(2415,'2026-03-20 20:06:24','Productos','INGRESAR',NULL,NULL,9,'Media','El usuario accedió al módulo de Productos'),(2416,'2026-03-20 20:07:26','Productos','INGRESAR',NULL,NULL,9,'Media','El usuario accedió al módulo de Productos'),(2417,'2026-03-20 20:07:28','Productos','INGRESAR',NULL,NULL,9,'Media','El usuario accedió al módulo de Productos'),(2418,'2026-03-20 20:19:57','Productos','INGRESAR',NULL,NULL,9,'Media','El usuario accedió al módulo de Productos'),(2419,'2026-03-20 20:20:08','Productos','INGRESAR',NULL,NULL,9,'Media','El usuario accedió al módulo de Productos'),(2420,'2026-03-20 20:26:40','Productos','INGRESAR',NULL,NULL,9,'Media','El usuario accedió al módulo de Productos'),(2421,'2026-03-20 20:26:44','Productos','INGRESAR',NULL,NULL,9,'Media','El usuario accedió al módulo de Productos'),(2422,'2026-03-20 20:26:49','Productos','INGRESAR',NULL,NULL,9,'Media','El usuario accedió al módulo de Productos'),(2423,'2026-03-20 20:26:53','Productos','INGRESAR',NULL,NULL,9,'Media','El usuario accedió al módulo de Productos'),(2424,'2026-03-20 20:29:15','Productos','INGRESAR',NULL,NULL,9,'Media','El usuario accedió al módulo de Productos'),(2425,'2026-03-20 20:29:20','Productos','INGRESAR',NULL,NULL,9,'Media','El usuario accedió al módulo de Productos'),(2426,'2026-03-20 20:29:58','Productos','INCLUIR',NULL,NULL,9,'Media','El usuario incluyó un nuevo producto: GigaVolt'),(2427,'2026-03-20 20:33:23','Productos','INGRESAR',NULL,NULL,9,'Media','El usuario accedió al módulo de Productos'),(2428,'2026-03-20 20:33:28','Productos','INGRESAR',NULL,NULL,9,'Media','El usuario accedió al módulo de Productos'),(2429,'2026-03-20 20:39:01','Productos','INGRESAR',NULL,NULL,9,'Media','El usuario accedió al módulo de Productos'),(2430,'2026-03-20 20:39:06','Productos','INGRESAR',NULL,NULL,9,'Media','El usuario accedió al módulo de Productos'),(2431,'2026-03-20 20:39:38','Productos','INGRESAR',NULL,NULL,9,'Media','El usuario accedió al módulo de Productos'),(2432,'2026-03-20 20:39:41','Productos','INGRESAR',NULL,NULL,9,'Media','El usuario accedió al módulo de Productos'),(2433,'2026-03-20 20:43:41','Productos','INGRESAR',NULL,NULL,9,'Media','El usuario accedió al módulo de Productos'),(2434,'2026-03-20 20:43:44','Productos','INGRESAR',NULL,NULL,9,'Media','El usuario accedió al módulo de Productos'),(2435,'2026-03-20 20:44:47','Productos','INGRESAR',NULL,NULL,9,'Media','El usuario accedió al módulo de Productos'),(2436,'2026-03-20 20:44:50','Productos','INGRESAR',NULL,NULL,9,'Media','El usuario accedió al módulo de Productos'),(2437,'2026-03-20 20:51:34','Productos','INGRESAR',NULL,NULL,9,'Media','El usuario accedió al módulo de Productos'),(2438,'2026-03-20 20:51:39','Productos','INGRESAR',NULL,NULL,9,'Media','El usuario accedió al módulo de Productos'),(2439,'2026-03-20 20:57:42','Productos','INGRESAR',NULL,NULL,9,'Media','El usuario accedió al módulo de Productos'),(2440,'2026-03-20 20:57:49','Productos','INGRESAR',NULL,NULL,9,'Media','El usuario accedió al módulo de Productos'),(2441,'2026-03-20 21:03:40','Productos','INGRESAR',NULL,NULL,9,'Media','El usuario accedió al módulo de Productos'),(2442,'2026-03-20 21:03:45','Productos','INGRESAR',NULL,NULL,9,'Media','El usuario accedió al módulo de Productos'),(2443,'2026-03-20 21:04:29','Productos','INCLUIR',NULL,NULL,9,'Media','El usuario incluyó un nuevo producto: GigaVol'),(2444,'2026-03-20 21:06:00','Productos','INGRESAR',NULL,NULL,9,'Media','El usuario accedió al módulo de Productos'),(2445,'2026-03-20 21:06:05','Productos','INGRESAR',NULL,NULL,9,'Media','El usuario accedió al módulo de Productos'),(2446,'2026-03-20 21:07:15','Productos','INCLUIR',NULL,NULL,9,'Media','El usuario incluyó un nuevo producto: Noexiste'),(2447,'2026-03-20 21:07:17','Productos','INGRESAR',NULL,NULL,9,'Media','El usuario accedió al módulo de Productos'),(2448,'2026-03-20 21:07:24','Productos','INGRESAR',NULL,NULL,9,'Media','El usuario accedió al módulo de Productos'),(2449,'2026-03-20 21:07:41','Productos','INGRESAR',NULL,NULL,9,'Media','El usuario accedió al módulo de Productos'),(2450,'2026-03-20 21:07:46','Productos','INGRESAR',NULL,NULL,9,'Media','El usuario accedió al módulo de Productos'),(2451,'2026-03-20 21:12:06','Productos','INGRESAR',NULL,NULL,9,'Media','El usuario accedió al módulo de Productos'),(2452,'2026-03-20 21:12:11','Productos','INGRESAR',NULL,NULL,9,'Media','El usuario accedió al módulo de Productos'),(2453,'2026-03-20 21:15:15','Productos','INGRESAR',NULL,NULL,9,'Media','El usuario accedió al módulo de Productos'),(2454,'2026-03-20 21:15:17','Productos','INGRESAR',NULL,NULL,9,'Media','El usuario accedió al módulo de Productos'),(2455,'2026-03-20 21:15:18','Productos','INGRESAR',NULL,NULL,9,'Media','El usuario accedió al módulo de Productos'),(2456,'2026-03-20 21:15:20','Productos','INGRESAR',NULL,NULL,9,'Media','El usuario accedió al módulo de Productos'),(2457,'2026-03-20 21:15:22','Productos','INGRESAR',NULL,NULL,9,'Media','El usuario accedió al módulo de Productos'),(2458,'2026-03-20 21:15:27','Productos','INGRESAR',NULL,NULL,9,'Media','El usuario accedió al módulo de Productos'),(2459,'2026-03-20 21:19:06','Productos','INGRESAR',NULL,NULL,9,'Media','El usuario accedió al módulo de Productos'),(2460,'2026-03-20 21:19:13','Productos','INGRESAR',NULL,NULL,9,'Media','El usuario accedió al módulo de Productos'),(2462,'2026-03-20 21:19:42','Productos','INGRESAR',NULL,NULL,9,'Media','El usuario accedió al módulo de Productos'),(2463,'2026-03-20 21:19:47','Productos','INGRESAR',NULL,NULL,9,'Media','El usuario accedió al módulo de Productos'),(2464,'2026-03-20 21:21:52','Proveedores','INGRESAR',NULL,NULL,9,'Media','El usuario accedió al módulo de Proveedores'),(2466,'2026-03-20 21:22:25','Despacho','INGRESAR',NULL,NULL,9,'Media','El usuario accedió al módulo de Compra Física'),(2467,'2026-03-20 21:29:07','Despacho','INGRESAR',NULL,NULL,9,'Media','El usuario accedió al módulo de Compra Física'),(2468,'2026-03-20 21:33:02','Despacho','INGRESAR',NULL,NULL,9,'Media','El usuario accedió al módulo de Compra Física'),(2469,'2026-03-20 21:40:39','Despacho','INGRESAR',NULL,NULL,9,'Media','El usuario accedió al módulo de Compra Física'),(2470,'2026-03-20 21:43:30','Despacho','INGRESAR',NULL,NULL,9,'Media','El usuario accedió al módulo de Compra Física'),(2471,'2026-03-20 21:44:07','Despacho','INCLUIR',NULL,NULL,9,'Alta','El usuario CasaLai incluyó la compra física: 65'),(2472,'2026-03-20 21:51:25','Usuario','INGRESAR',NULL,NULL,9,'Media','El usuario accedió al módulo de Usuarios'),(2473,'2026-03-20 21:54:08','Usuario','INGRESAR',NULL,NULL,9,'Media','El usuario accedió al módulo de Usuarios'),(2474,'2026-03-20 21:54:20','Despacho','INGRESAR',NULL,NULL,9,'Media','El usuario accedió al módulo de Compra Física'),(2475,'2026-03-20 21:58:15','Despacho','INGRESAR',NULL,NULL,9,'Media','El usuario accedió al módulo de Compra Física'),(2476,'2026-03-20 21:59:42','Usuario','INGRESAR',NULL,NULL,9,'Media','El usuario accedió al módulo de Usuarios'),(2477,'2026-03-20 22:00:42','Usuario','INCLUIR',NULL,NULL,9,'Media','El usuario incluyó un nuevo usuario: Clarividente'),(2478,'2026-03-20 22:02:22','Pedidos','INGRESAR',NULL,NULL,9,'Media','El usuario accedió al módulo de Pedidos'),(2479,'2026-03-20 22:02:29','Pagos','INGRESAR',NULL,NULL,9,'Media','El usuario accedió al módulo de Pagos'),(2480,'2026-03-20 22:02:37','Pagos','MODIFICAR',NULL,NULL,9,'Media','El usuario cambió el estatus del pago de la referencia bancaria: 0000000000087 a Pago Procesado'),(2481,'2026-03-20 22:02:43','Ordenes de despacho','INGRESAR',NULL,NULL,9,'Media','El usuario accedió al módulo de Ordenes de Despacho'),(2482,'2026-03-20 22:02:47','Ordenes de despacho','MODIFICAR',NULL,NULL,9,'Media','El usuario cambió el estado de la orden de despacho con ID: 9 a Entregada'),(2483,'2026-03-20 22:02:55','3','INGRESAR',NULL,NULL,9,'Media','El usuario accedió al módulo de Despachos'),(2484,'2026-03-20 22:02:59','Despacho','MODIFICAR',NULL,NULL,9,'Media','El usuario cambió el estado del despacho con ID: 5 a Despachado'),(2485,'2026-03-20 22:02:59','Despacho','MODIFICAR',NULL,NULL,9,'Media','El usuario cambió el estado del despacho con ID: 5 a Despachado'),(2486,'2026-03-20 22:03:25','15','INGRESAR',NULL,NULL,9,'Media','El usuario accedió al módulo de Cuentas Bancarias'),(2487,'2026-03-20 22:08:35','15','INGRESAR',NULL,NULL,9,'Media','El usuario accedió al módulo de Cuentas Bancarias'),(2488,'2026-03-20 22:13:18','15','INGRESAR',NULL,NULL,9,'Media','El usuario accedió al módulo de Cuentas Bancarias'),(2489,'2026-03-20 22:13:55','Cuentas bancarias','INCLUIR',NULL,NULL,9,'Media','El usuario incluyó una nueva cuenta bancaria: Mercantil'),(2490,'2026-03-20 22:14:16','Cuentas bancarias','ELIMINAR',NULL,NULL,9,'Media','El usuario eliminó la cuenta bancaria ID: 36'),(2491,'2026-03-21 08:49:25','Recepcion','INGRESAR',NULL,NULL,9,'Media','El usuario accedió al módulo de Recepcion'),(2492,'2026-03-21 08:49:51','Categorias','INGRESAR',NULL,NULL,9,'Media','El usuario accedió al módulo de Categorias'),(2493,'2026-03-21 08:50:45','Categorias','INCLUIR',NULL,NULL,9,'Media','El usuario incluyó la categoría: Imaginaria'),(2494,'2026-03-21 08:50:58','Categorias','MODIFICAR',NULL,NULL,9,'Media','El usuario modificó la categoría ID: 19'),(2495,'2026-03-21 08:51:07','Categorias','ELIMINAR',NULL,NULL,9,'Media','El usuario eliminó la categoría ID: 19'),(2496,'2026-03-21 08:51:21','Proveedores','INGRESAR',NULL,NULL,9,'Media','El usuario accedió al módulo de Proveedores'),(2497,'2026-03-21 08:51:42','Proveedores','INCLUIR',NULL,NULL,9,'Media','El usuario incluyó un nuevo proveedor: Brayan Cable'),(2499,'2026-03-21 08:52:19','Proveedores','MODIFICAR',NULL,NULL,9,'Media','El usuario cambió el estatus del proveedor ID 1003 a inhabilitado'),(2500,'2026-03-21 08:52:20','Proveedores','MODIFICAR',NULL,NULL,9,'Media','El usuario cambió el estatus del proveedor ID 1003 a habilitado'),(2501,'2026-03-21 08:52:46','9','INGRESAR',NULL,NULL,9,'Media','El usuario accedió al módulo de Clientes'),(2502,'2026-03-21 08:52:55','Clientes','ELIMINAR',NULL,NULL,9,'Media','El usuario eliminó el cliente ID: 34'),(2503,'2026-03-21 08:52:59','Clientes','ELIMINAR',NULL,NULL,9,'Media','El usuario eliminó el cliente ID: 33'),(2504,'2026-03-21 08:53:03','Clientes','ELIMINAR',NULL,NULL,9,'Media','El usuario eliminó el cliente ID: 13'),(2505,'2026-03-21 08:53:28','Clientes','MODIFICAR',NULL,NULL,9,'Media','El usuario modificó el cliente ID: 14'),(2506,'2026-03-21 08:54:21','Clientes','INCLUIR',NULL,NULL,9,'Alta','El usuario incluyó al cliente: Paula Medina'),(2507,'2026-03-21 08:55:25','Ordenes de despacho','INGRESAR',NULL,NULL,9,'Media','El usuario accedió al módulo de Ordenes de Despacho'),(2508,'2026-03-21 08:56:09','3','INGRESAR',NULL,NULL,9,'Media','El usuario accedió al módulo de Despachos'),(2509,'2026-03-21 08:56:54','Roles','INGRESAR',NULL,NULL,9,'Media','El usuario accedió al módulo de Roles'),(2510,'2026-03-21 08:57:03','Roles','INCLUIR',NULL,NULL,9,'Media','El usuario incluyó un nuevo rol: Imaginario'),(2511,'2026-03-21 08:57:11','Roles','MODIFICAR',NULL,NULL,9,'Media','El usuario modificó el rol: Ima (Antes: Imaginario)'),(2512,'2026-03-21 08:57:15','Roles','ELIMINAR',NULL,NULL,9,'Media','El usuario eliminó el rol: Ima'),(2513,'2026-03-21 09:12:25','Permisos','INGRESAR',NULL,NULL,9,'Media','El usuario accedió al módulo de Permisos'),(2514,'2026-03-21 09:12:29','Permisos','MODIFICAR',NULL,NULL,9,'Media','El usuario modificó los permisos de los roles del sistema'),(2515,'2026-03-21 09:12:30','Permisos','INGRESAR',NULL,NULL,9,'Media','El usuario accedió al módulo de Permisos'),(2516,'2026-03-21 09:16:15','Recepcion','INGRESAR',NULL,NULL,9,'Media','El usuario accedió al módulo de Recepcion'),(2517,'2026-03-21 09:16:26','Recepcion','INGRESAR',NULL,NULL,9,'Media','El usuario accedió al módulo de Recepcion'),(2518,'2026-03-21 09:16:40','Despacho','INGRESAR',NULL,NULL,9,'Media','El usuario accedió al módulo de Compra Física'),(2519,'2026-03-21 09:16:59','Productos','INGRESAR',NULL,NULL,9,'Media','El usuario accedió al módulo de Productos'),(2520,'2026-03-21 09:17:01','Productos','INGRESAR',NULL,NULL,9,'Media','El usuario accedió al módulo de Productos'),(2521,'2026-03-21 09:17:05','Productos','INGRESAR',NULL,NULL,9,'Media','El usuario accedió al módulo de Productos'),(2522,'2026-03-21 09:17:06','Productos','INGRESAR',NULL,NULL,9,'Media','El usuario accedió al módulo de Productos'),(2523,'2026-03-21 09:17:18','Catalogo','INGRESAR',NULL,NULL,9,'Media','El usuario accedió al módulo de Catálogo'),(2524,'2026-03-21 09:18:10','Catalogo','INGRESAR',NULL,NULL,9,'Media','El usuario accedió al módulo de Catálogo'),(2525,'2026-03-21 09:18:16','Recepcion','INGRESAR',NULL,NULL,9,'Media','El usuario accedió al módulo de Recepcion'),(2526,'2026-03-21 09:19:28','Catalogo','INGRESAR',NULL,NULL,11,'Media','El usuario accedió al módulo de Catálogo'),(2527,'2026-03-21 09:19:50','Carrito','INGRESAR',NULL,NULL,11,'Baja','El usuario accedió al módulo de Carrito'),(2528,'2026-03-21 09:23:07','Catalogo','INGRESAR',NULL,NULL,11,'Media','El usuario accedió al módulo de Catálogo'),(2529,'2026-03-21 09:24:59','Permisos','INGRESAR',NULL,NULL,9,'Media','El usuario accedió al módulo de Permisos'),(2530,'2026-03-21 09:26:38','Permisos','MODIFICAR',NULL,NULL,9,'Media','El usuario modificó los permisos de los roles del sistema'),(2531,'2026-03-21 09:26:38','Permisos','INGRESAR',NULL,NULL,9,'Media','El usuario accedió al módulo de Permisos'),(2532,'2026-03-21 09:28:13','Catalogo','INGRESAR',NULL,NULL,11,'Media','El usuario accedió al módulo de Catálogo'),(2533,'2026-03-21 09:28:23','Carrito','INGRESAR',NULL,NULL,11,'Baja','El usuario accedió al módulo de Carrito'),(2534,'2026-03-21 09:28:30','Catalogo','INGRESAR',NULL,NULL,11,'Media','El usuario accedió al módulo de Catálogo'),(2535,'2026-03-21 09:28:46','Carrito','INGRESAR',NULL,NULL,11,'Baja','El usuario accedió al módulo de Carrito'),(2536,'2026-03-21 09:32:03','Catalogo','INGRESAR',NULL,NULL,11,'Media','El usuario accedió al módulo de Catálogo'),(2537,'2026-03-21 09:32:08','Catalogo','INGRESAR',NULL,NULL,11,'Media','El usuario accedió al módulo de Catálogo'),(2538,'2026-03-21 09:32:24','Catalogo','INGRESAR',NULL,NULL,11,'Media','El usuario accedió al módulo de Catálogo'),(2539,'2026-03-21 09:38:19','Catalogo','INGRESAR',NULL,NULL,11,'Media','El usuario accedió al módulo de Catálogo'),(2540,'2026-03-21 09:38:47','Catalogo','INCLUIR',NULL,NULL,11,'Alta','El usuario agregó producto al carrito: Tinta HP Original GT (Cantidad: 1)'),(2541,'2026-03-21 09:38:49','Catalogo','INGRESAR',NULL,NULL,11,'Baja','El usuario accedió a detalle de producto: Pendrive Kingston 64'),(2542,'2026-03-21 09:39:04','Catalogo','INCLUIR',NULL,NULL,11,'Alta','El usuario agregó producto al carrito: Pendrive Kingston 64 (Cantidad: 1)'),(2543,'2026-03-21 09:39:18','Carrito','INGRESAR',NULL,NULL,11,'Baja','El usuario accedió al módulo de Carrito'),(2544,'2026-03-21 09:39:34','Carrito','INGRESAR',NULL,NULL,11,'Baja','El usuario accedió al módulo de Carrito'),(2545,'2026-03-21 09:47:09','Carrito','INGRESAR',NULL,NULL,11,'Baja','El usuario accedió al módulo de Carrito'),(2546,'2026-03-21 09:47:12','Catalogo','INGRESAR',NULL,NULL,11,'Baja','El usuario accedió a detalle de producto: Pendrive Kingston 64'),(2547,'2026-03-21 09:47:18','Catalogo','INCLUIR',NULL,NULL,11,'Alta','El usuario agregó producto al carrito: Pendrive Kingston 64 (Cantidad: 1)'),(2548,'2026-03-21 09:47:24','Catalogo','INGRESAR',NULL,NULL,11,'Baja','El usuario accedió a detalle de producto: Resma de papel HP ca'),(2549,'2026-03-21 09:47:30','Catalogo','INCLUIR',NULL,NULL,11,'Alta','El usuario agregó producto al carrito: Resma de papel HP ca (Cantidad: 1)'),(2550,'2026-03-21 09:47:34','Carrito','INGRESAR',NULL,NULL,11,'Baja','El usuario accedió al módulo de Carrito'),(2551,'2026-03-21 09:49:38','Carrito','INGRESAR',NULL,NULL,11,'Baja','El usuario accedió al módulo de Carrito'),(2552,'2026-03-21 09:49:42','Catalogo','INGRESAR',NULL,NULL,11,'Baja','El usuario accedió a detalle de producto: Resma de papel HP ca'),(2553,'2026-03-21 09:49:44','Catalogo','INGRESAR',NULL,NULL,11,'Baja','El usuario accedió a detalle de producto: Pendrive Kingston 64'),(2554,'2026-03-21 09:49:50','Catalogo','INGRESAR',NULL,NULL,11,'Media','El usuario accedió al módulo de Catálogo'),(2555,'2026-03-21 09:49:55','Catalogo','INCLUIR',NULL,NULL,11,'Alta','El usuario agregó producto al carrito: Tinta HP Original GT (Cantidad: 1)'),(2556,'2026-03-21 09:49:57','Catalogo','INGRESAR',NULL,NULL,11,'Baja','El usuario accedió a detalle de producto: Resma de papel HP ca'),(2557,'2026-03-21 09:49:59','Carrito','INGRESAR',NULL,NULL,11,'Baja','El usuario accedió al módulo de Carrito'),(2558,'2026-03-21 09:53:12','Carrito','INGRESAR',NULL,NULL,11,'Baja','El usuario accedió al módulo de Carrito'),(2559,'2026-03-21 09:53:28','Carrito','INGRESAR',NULL,NULL,11,'Baja','El usuario accedió al módulo de Carrito'),(2560,'2026-03-21 09:53:29','Carrito','INGRESAR',NULL,NULL,11,'Baja','El usuario accedió al módulo de Carrito'),(2561,'2026-03-21 09:53:30','Carrito','INGRESAR',NULL,NULL,11,'Baja','El usuario accedió al módulo de Carrito'),(2562,'2026-03-21 09:53:31','Carrito','INGRESAR',NULL,NULL,11,'Baja','El usuario accedió al módulo de Carrito'),(2563,'2026-03-21 09:53:33','Carrito','INGRESAR',NULL,NULL,11,'Baja','El usuario accedió al módulo de Carrito'),(2564,'2026-03-21 09:53:36','Carrito','INGRESAR',NULL,NULL,11,'Baja','El usuario accedió al módulo de Carrito'),(2565,'2026-03-21 09:53:37','Carrito','INGRESAR',NULL,NULL,11,'Baja','El usuario accedió al módulo de Carrito'),(2566,'2026-03-21 09:53:38','Carrito','INGRESAR',NULL,NULL,11,'Baja','El usuario accedió al módulo de Carrito'),(2567,'2026-03-21 09:53:40','Carrito','INGRESAR',NULL,NULL,11,'Baja','El usuario accedió al módulo de Carrito'),(2568,'2026-03-21 09:53:41','Carrito','INGRESAR',NULL,NULL,11,'Baja','El usuario accedió al módulo de Carrito'),(2569,'2026-03-21 09:53:43','Carrito','INGRESAR',NULL,NULL,11,'Baja','El usuario accedió al módulo de Carrito'),(2570,'2026-03-21 09:53:44','Carrito','INGRESAR',NULL,NULL,11,'Baja','El usuario accedió al módulo de Carrito'),(2571,'2026-03-21 09:53:46','Carrito','INGRESAR',NULL,NULL,11,'Baja','El usuario accedió al módulo de Carrito'),(2572,'2026-03-21 09:53:48','Carrito','INGRESAR',NULL,NULL,11,'Baja','El usuario accedió al módulo de Carrito'),(2573,'2026-03-21 09:53:55','Catalogo','INGRESAR',NULL,NULL,11,'Media','El usuario accedió al módulo de Catálogo'),(2574,'2026-03-21 09:54:01','Catalogo','INCLUIR',NULL,NULL,11,'Alta','El usuario agregó producto al carrito: Tinta HP Original GT (Cantidad: 1)'),(2575,'2026-03-21 09:54:04','Catalogo','INCLUIR',NULL,NULL,11,'Alta','El usuario agregó producto al carrito: Tarjeta SD Kingston  (Cantidad: 1)'),(2576,'2026-03-21 09:54:08','Carrito','INGRESAR',NULL,NULL,11,'Baja','El usuario accedió al módulo de Carrito'),(2577,'2026-03-21 09:54:46','Carrito','INGRESAR',NULL,NULL,11,'Baja','El usuario accedió al módulo de Carrito'),(2578,'2026-03-21 09:56:04','Catalogo','INGRESAR',NULL,NULL,11,'Media','El usuario accedió al módulo de Catálogo'),(2579,'2026-03-21 09:56:09','Catalogo','INCLUIR',NULL,NULL,11,'Alta','El usuario agregó producto al carrito: Tinta HP Original GT (Cantidad: 1)'),(2580,'2026-03-21 09:56:12','Catalogo','INCLUIR',NULL,NULL,11,'Alta','El usuario agregó producto al carrito: Tarjeta SD Kingston  (Cantidad: 1)'),(2581,'2026-03-21 09:56:15','Catalogo','INCLUIR',NULL,NULL,11,'Alta','El usuario agregó producto al carrito: Pendrive Kingston 64 (Cantidad: 1)'),(2582,'2026-03-21 09:56:20','Carrito','INGRESAR',NULL,NULL,11,'Baja','El usuario accedió al módulo de Carrito'),(2583,'2026-03-21 09:56:32','Carrito','INGRESAR',NULL,NULL,11,'Baja','El usuario accedió al módulo de Carrito'),(2584,'2026-03-21 09:59:03','Carrito','INGRESAR',NULL,NULL,11,'Baja','El usuario accedió al módulo de Carrito'),(2585,'2026-03-21 10:00:47','Carrito','INGRESAR',NULL,NULL,11,'Baja','El usuario accedió al módulo de Carrito'),(2586,'2026-03-21 10:01:54','Carrito','INGRESAR',NULL,NULL,11,'Baja','El usuario accedió al módulo de Carrito'),(2587,'2026-03-21 10:02:18','Pedidos','INGRESAR',NULL,NULL,11,'Media','El usuario accedió al módulo de Pedidos'),(2588,'2026-03-21 10:02:38','Carrito','INGRESAR',NULL,NULL,11,'Baja','El usuario accedió al módulo de Carrito'),(2589,'2026-03-21 10:02:49','Pedidos','INGRESAR',NULL,NULL,11,'Media','El usuario accedió al módulo de Pedidos'),(2590,'2026-03-21 10:05:36','Carrito','INGRESAR',NULL,NULL,11,'Baja','El usuario accedió al módulo de Carrito'),(2591,'2026-03-21 10:06:47','Carrito','INGRESAR',NULL,NULL,11,'Baja','El usuario accedió al módulo de Carrito'),(2592,'2026-03-21 10:12:07','Carrito','INGRESAR',NULL,NULL,11,'Baja','El usuario accedió al módulo de Carrito'),(2593,'2026-03-21 10:37:38','Carrito','INGRESAR',NULL,NULL,11,'Baja','El usuario accedió al módulo de Carrito'),(2594,'2026-03-21 10:37:39','Carrito','INGRESAR',NULL,NULL,11,'Baja','El usuario accedió al módulo de Carrito'),(2595,'2026-03-21 10:37:41','Carrito','INGRESAR',NULL,NULL,11,'Baja','El usuario accedió al módulo de Carrito'),(2596,'2026-03-21 10:37:42','Carrito','INGRESAR',NULL,NULL,11,'Baja','El usuario accedió al módulo de Carrito'),(2597,'2026-03-21 10:37:44','Carrito','INGRESAR',NULL,NULL,11,'Baja','El usuario accedió al módulo de Carrito'),(2598,'2026-03-21 10:37:45','Carrito','INGRESAR',NULL,NULL,11,'Baja','El usuario accedió al módulo de Carrito'),(2599,'2026-03-21 10:37:47','Carrito','INGRESAR',NULL,NULL,11,'Baja','El usuario accedió al módulo de Carrito'),(2600,'2026-03-21 10:37:48','Carrito','INGRESAR',NULL,NULL,11,'Baja','El usuario accedió al módulo de Carrito'),(2601,'2026-03-21 10:37:50','Carrito','INGRESAR',NULL,NULL,11,'Baja','El usuario accedió al módulo de Carrito'),(2602,'2026-03-21 10:37:52','Carrito','INGRESAR',NULL,NULL,11,'Baja','El usuario accedió al módulo de Carrito'),(2603,'2026-03-21 10:38:10','Pedidos','INGRESAR',NULL,NULL,11,'Media','El usuario accedió al módulo de Pedidos'),(2604,'2026-03-21 10:38:36','Despacho','INGRESAR',NULL,NULL,9,'Media','El usuario accedió al módulo de Compra Física'),(2605,'2026-03-21 10:40:18','Despacho','INCLUIR',NULL,NULL,9,'Alta','El usuario CasaLai incluyó la compra física: 67'),(2606,'2026-03-21 10:41:04','Recepcion','INGRESAR',NULL,NULL,9,'Media','El usuario accedió al módulo de Recepcion'),(2607,'2026-03-21 10:48:04','Recepcion','INGRESAR',NULL,NULL,9,'Media','El usuario accedió al módulo de Recepcion'),(2608,'2026-03-21 10:50:32','Pagos','INGRESAR',NULL,NULL,11,'Baja','El usuario accedió al módulo de pasarela de pagos'),(2609,'2026-03-21 10:51:04','Pagos','INGRESAR',NULL,NULL,11,'Baja','El usuario accedió al módulo de pasarela de pagos'),(2610,'2026-03-21 10:51:05','Pagos','INGRESAR',NULL,NULL,11,'Alta','Ingreso de pago con referencia 8663552'),(2611,'2026-03-21 10:51:07','Pagos','INGRESAR',NULL,NULL,11,'Media','El usuario accedió al módulo de Pagos'),(2612,'2026-03-21 11:42:12','Usuario','INGRESAR',NULL,NULL,9,'Media','El usuario accedió al módulo de Usuarios'),(2613,'2026-04-06 21:26:40','Usuario','INGRESAR',NULL,NULL,9,'Media','El usuario accedió al módulo de Usuarios'),(2614,'2026-04-06 21:26:50','1','INGRESAR',NULL,NULL,9,'Media','El usuario accedió al módulo de Reportes de Usuarios'),(2615,'2026-04-06 21:26:55','Usuario','INGRESAR',NULL,NULL,9,'Media','El usuario accedió al módulo de Usuarios'),(2616,'2026-04-06 21:28:07','Usuario','INCLUIR',NULL,NULL,9,'Media','El usuario incluyó un nuevo usuario: Desp'),(2617,'2026-04-06 21:28:28','Usuario','MODIFICAR',NULL,NULL,9,'Media','Actualización de usuario (ID: 29). Usuario: Diego Lopez (antes) -> Diego Lopez (después)'),(2618,'2026-04-06 21:28:44','Usuario','ELIMINAR',NULL,NULL,9,'Media','Eliminación del usuario: Array'),(2619,'2026-04-06 21:28:51','Recepcion','INGRESAR',NULL,NULL,9,'Media','El usuario accedió al módulo de Recepcion'),(2620,'2026-04-06 21:29:21','Recepcion','INCLUIR',NULL,NULL,9,'Media','El usuario incluyó una nueva recepción: 000226'),(2621,'2026-04-06 21:29:37','Recepcion','ANULAR',NULL,NULL,9,'Media','El usuario anuló la recepción: 1235'),(2622,'2026-04-06 21:30:20','Marcas','INGRESAR',NULL,NULL,9,'Media','El usuario accedió al módulo de marcas'),(2623,'2026-04-06 21:30:32','Marcas','MODIFICAR',NULL,NULL,9,'Alta','El usuario modifico  la marca Digimon a Digimon Super'),(2624,'2026-04-06 21:30:36','Marcas','ELIMINAR',NULL,NULL,9,'Alta','El usuario elimino de los registros la marca Digimon Super'),(2625,'2026-04-06 21:30:42','Marcas','INCLUIR',NULL,NULL,9,'Media','El usuario incluyó una nueva marca: Digimon'),(2626,'2026-04-06 21:31:56','Modelos','INGRESAR',NULL,NULL,9,'Media','El usuario accedió al módulo de Modelos'),(2627,'2026-04-06 21:32:21','Modelos','INCLUIR',NULL,NULL,9,'Media','El usuario incluyó un nuevo modelo: Bakumon'),(2628,'2026-04-06 21:32:29','Modelos','MODIFICAR',NULL,NULL,9,'Media','El usuario modifico el modelo Baku'),(2629,'2026-04-06 21:32:34','Modelos','ELIMINAR',NULL,NULL,9,'Media','El usuario eliminó el modelo ID: 81'),(2630,'2026-04-06 21:32:52','Productos','INGRESAR',NULL,NULL,9,'Media','El usuario accedió al módulo de Productos'),(2631,'2026-04-06 21:32:55','Productos','INGRESAR',NULL,NULL,9,'Media','El usuario accedió al módulo de Productos'),(2632,'2026-04-06 21:34:03','Productos','INCLUIR',NULL,NULL,9,'Media','El usuario incluyó un nuevo producto: Voltio'),(2633,'2026-04-06 21:34:05','Productos','INGRESAR',NULL,NULL,9,'Media','El usuario accedió al módulo de Productos'),(2634,'2026-04-06 21:34:11','Productos','INGRESAR',NULL,NULL,9,'Media','El usuario accedió al módulo de Productos'),(2636,'2026-04-06 21:34:28','Productos','INGRESAR',NULL,NULL,9,'Media','El usuario accedió al módulo de Productos'),(2637,'2026-04-06 21:34:31','Productos','INGRESAR',NULL,NULL,9,'Media','El usuario accedió al módulo de Productos'),(2638,'2026-04-06 21:35:27','Productos','INCLUIR',NULL,NULL,9,'Media','El usuario incluyó un nuevo producto: Impresora '),(2639,'2026-04-06 21:35:29','Productos','INGRESAR',NULL,NULL,9,'Media','El usuario accedió al módulo de Productos'),(2640,'2026-04-06 21:35:33','Productos','INGRESAR',NULL,NULL,9,'Media','El usuario accedió al módulo de Productos'),(2642,'2026-04-06 21:35:43','Productos','INGRESAR',NULL,NULL,9,'Media','El usuario accedió al módulo de Productos'),(2643,'2026-04-06 21:35:46','Productos','INGRESAR',NULL,NULL,9,'Media','El usuario accedió al módulo de Productos'),(2644,'2026-04-06 21:36:38','Productos','INCLUIR',NULL,NULL,9,'Media','El usuario incluyó un nuevo producto: Colorm'),(2645,'2026-04-06 21:36:43','Productos','INGRESAR',NULL,NULL,9,'Media','El usuario accedió al módulo de Productos'),(2646,'2026-04-06 21:36:47','Productos','INGRESAR',NULL,NULL,9,'Media','El usuario accedió al módulo de Productos'),(2647,'2026-04-06 21:36:53','Productos','ELIMINAR',NULL,NULL,9,'Media','El usuario eliminó el producto ID: 49'),(2648,'2026-04-06 21:37:01','Productos','INGRESAR',NULL,NULL,9,'Media','El usuario accedió al módulo de Productos'),(2649,'2026-04-06 21:37:04','Productos','INGRESAR',NULL,NULL,9,'Media','El usuario accedió al módulo de Productos'),(2650,'2026-04-06 21:43:58','Productos','INGRESAR',NULL,NULL,9,'Media','El usuario accedió al módulo de Productos'),(2651,'2026-04-06 21:44:01','Productos','INGRESAR',NULL,NULL,9,'Media','El usuario accedió al módulo de Productos'),(2653,'2026-04-06 21:45:13','Productos','INGRESAR',NULL,NULL,9,'Media','El usuario accedió al módulo de Productos'),(2654,'2026-04-06 21:45:15','Productos','INGRESAR',NULL,NULL,9,'Media','El usuario accedió al módulo de Productos'),(2655,'2026-04-06 21:45:59','Productos','INGRESAR',NULL,NULL,9,'Media','El usuario accedió al módulo de Productos'),(2656,'2026-04-06 21:46:01','Productos','INGRESAR',NULL,NULL,9,'Media','El usuario accedió al módulo de Productos'),(2657,'2026-04-06 21:48:27','Productos','INGRESAR',NULL,NULL,9,'Media','El usuario accedió al módulo de Productos'),(2658,'2026-04-06 21:48:28','Productos','INGRESAR',NULL,NULL,9,'Media','El usuario accedió al módulo de Productos'),(2660,'2026-04-06 21:50:18','Productos','INGRESAR',NULL,NULL,9,'Media','El usuario accedió al módulo de Productos'),(2661,'2026-04-06 21:50:20','Productos','INGRESAR',NULL,NULL,9,'Media','El usuario accedió al módulo de Productos'),(2662,'2026-04-06 21:52:01','Productos','INGRESAR',NULL,NULL,9,'Media','El usuario accedió al módulo de Productos'),(2663,'2026-04-06 21:52:03','Productos','INGRESAR',NULL,NULL,9,'Media','El usuario accedió al módulo de Productos'),(2664,'2026-04-06 21:52:40','Productos','INGRESAR',NULL,NULL,9,'Media','El usuario accedió al módulo de Productos'),(2665,'2026-04-06 21:52:41','Productos','INGRESAR',NULL,NULL,9,'Media','El usuario accedió al módulo de Productos'),(2666,'2026-04-06 21:53:00','Productos','INGRESAR',NULL,NULL,9,'Media','El usuario accedió al módulo de Productos'),(2667,'2026-04-06 21:53:02','Productos','INGRESAR',NULL,NULL,9,'Media','El usuario accedió al módulo de Productos'),(2668,'2026-04-06 21:53:24','Productos','INGRESAR',NULL,NULL,9,'Media','El usuario accedió al módulo de Productos'),(2669,'2026-04-06 21:53:26','Productos','INGRESAR',NULL,NULL,9,'Media','El usuario accedió al módulo de Productos'),(2670,'2026-04-06 21:53:39','Categorias','INGRESAR',NULL,NULL,9,'Media','El usuario accedió al módulo de Categorias'),(2671,'2026-04-06 21:53:49','Categorias','MODIFICAR',NULL,NULL,9,'Media','El usuario modificó la categoría ID: 16'),(2672,'2026-04-06 21:54:19','Categorias','INCLUIR',NULL,NULL,9,'Media','El usuario incluyó la categoría: ejemplo'),(2673,'2026-04-06 21:54:24','Categorias','MODIFICAR',NULL,NULL,9,'Media','El usuario modificó la categoría ID: 20'),(2674,'2026-04-06 21:54:31','Categorias','ELIMINAR',NULL,NULL,9,'Media','El usuario eliminó la categoría ID: 20'),(2675,'2026-04-06 21:54:41','Proveedores','INGRESAR',NULL,NULL,9,'Media','El usuario accedió al módulo de Proveedores'),(2677,'2026-04-06 21:55:30','Proveedores','INCLUIR',NULL,NULL,9,'Media','El usuario incluyó un nuevo proveedor: Thunder Net'),(2678,'2026-04-06 21:55:35','Proveedores','ELIMINAR',NULL,NULL,9,'Alta','El usuario eliminó el proveedor Thunder Net'),(2679,'2026-04-06 21:55:57','9','INGRESAR',NULL,NULL,9,'Media','El usuario accedió al módulo de Clientes'),(2680,'2026-04-06 22:00:28','Clientes','INCLUIR',NULL,NULL,9,'Alta','El usuario incluyó al cliente: Diego'),(2681,'2026-04-06 22:00:42','Clientes','MODIFICAR',NULL,NULL,9,'Media','El usuario modificó el cliente ID: 36'),(2682,'2026-04-06 22:00:47','Clientes','ELIMINAR',NULL,NULL,9,'Media','El usuario eliminó el cliente ID: 36'),(2683,'2026-04-06 22:01:06','9','INGRESAR',NULL,NULL,9,'Media','El usuario accedió al módulo de Clientes'),(2684,'2026-04-06 22:03:01','9','INGRESAR',NULL,NULL,9,'Media','El usuario accedió al módulo de Clientes'),(2685,'2026-04-06 22:03:17','Clientes','MODIFICAR',NULL,NULL,9,'Media','El usuario modificó el cliente ID: 15'),(2686,'2026-04-06 22:03:25','9','INGRESAR',NULL,NULL,9,'Media','El usuario accedió al módulo de Clientes'),(2687,'2026-04-06 22:03:39','Catalogo','INGRESAR',NULL,NULL,9,'Media','El usuario accedió al módulo de Catálogo'),(2688,'2026-04-06 22:03:44','Catalogo','INCLUIR',NULL,NULL,9,'Alta','El usuario agregó producto al carrito: Tarjeta SD Kingston  (Cantidad: 1)'),(2689,'2026-04-06 22:04:02','Pedidos','INGRESAR',NULL,NULL,9,'Media','El usuario accedió al módulo de Pedidos'),(2690,'2026-04-06 22:04:15','Pagos','INGRESAR',NULL,NULL,9,'Baja','El usuario accedió al módulo de pasarela de pagos'),(2691,'2026-04-06 22:04:40','Pagos','INGRESAR',NULL,NULL,9,'Baja','El usuario accedió al módulo de pasarela de pagos'),(2692,'2026-04-06 22:04:42','Pagos','INGRESAR',NULL,NULL,9,'Alta','Ingreso de pago con referencia 8768968'),(2693,'2026-04-06 22:04:44','Pagos','INGRESAR',NULL,NULL,9,'Media','El usuario accedió al módulo de Pagos'),(2694,'2026-04-06 22:04:54','Pagos','MODIFICAR',NULL,NULL,9,'Media','El usuario cambió el estatus del pago de la referencia bancaria: 8768968 a Pago Incompleto'),(2695,'2026-04-06 22:05:00','Pagos','MODIFICAR',NULL,NULL,9,'Media','El usuario cambió el estatus del pago de la referencia bancaria: 8768968 a Pago Procesado'),(2696,'2026-04-06 22:05:28','Pedidos','INGRESAR',NULL,NULL,9,'Media','El usuario accedió al módulo de Pedidos'),(2697,'2026-04-06 22:05:33','Pedidos','CANCELAR',NULL,NULL,9,'Media','El usuario canceló la factura con ID: 37'),(2698,'2026-04-06 22:05:35','Pedidos','INGRESAR',NULL,NULL,9,'Media','El usuario accedió al módulo de Pedidos'),(2699,'2026-04-06 22:05:48','Pedidos','CANCELAR',NULL,NULL,9,'Media','El usuario canceló la factura con ID: 51'),(2700,'2026-04-06 22:05:50','Pedidos','INGRESAR',NULL,NULL,9,'Media','El usuario accedió al módulo de Pedidos'),(2701,'2026-04-06 22:06:04','Ordenes de despacho','INGRESAR',NULL,NULL,9,'Media','El usuario accedió al módulo de Ordenes de Despacho'),(2702,'2026-04-06 22:06:13','Ordenes de despacho','INGRESAR',NULL,NULL,9,'Media','El usuario accedió al módulo de Ordenes de Despacho'),(2703,'2026-04-06 22:06:23','Ordenes de despacho','MODIFICAR',NULL,NULL,9,'Media','El usuario cambió el estado de la orden de despacho con ID: 10 a Entregada'),(2704,'2026-04-06 22:06:38','3','INGRESAR',NULL,NULL,9,'Media','El usuario accedió al módulo de Despachos'),(2705,'2026-04-06 22:06:45','Despacho','MODIFICAR',NULL,NULL,9,'Media','El usuario cambió el estado del despacho con ID: 41 a Despachado'),(2706,'2026-04-06 22:06:45','Despacho','MODIFICAR',NULL,NULL,9,'Media','El usuario cambió el estado del despacho con ID: 41 a Despachado'),(2707,'2026-04-06 22:06:50','Despacho','ANULAR',NULL,NULL,9,'Media','El usuario anuló el despacho con ID: 11'),(2708,'2026-04-06 22:06:59','Despacho','ANULAR',NULL,NULL,9,'Media','El usuario anuló el despacho con ID: 25'),(2709,'2026-04-06 22:07:12','Despacho','INGRESAR',NULL,NULL,9,'Media','El usuario accedió al módulo de Compra Física'),(2710,'2026-04-06 22:07:58','Despacho','INCLUIR',NULL,NULL,9,'Alta','El usuario CasaLai incluyó la compra física: 66'),(2711,'2026-04-06 22:08:13','15','INGRESAR',NULL,NULL,9,'Media','El usuario accedió al módulo de Cuentas Bancarias'),(2712,'2026-04-06 22:08:35','Cuentas bancarias','MODIFICAR',NULL,NULL,9,'Media','El usuario modificó la cuenta bancaria: Mercantil (ID: 29)'),(2713,'2026-04-06 22:08:44','Cuentas bancarias','MODIFICAR',NULL,NULL,9,'Media','El usuario modificó la cuenta bancaria: Mercantil (ID: 29)'),(2714,'2026-04-06 22:08:49','Cuentas bancarias','ELIMINAR',NULL,NULL,9,'Media','El usuario eliminó la cuenta bancaria ID: 29'),(2715,'2026-04-06 22:09:20','Cuentas bancarias','INCLUIR',NULL,NULL,9,'Media','El usuario incluyó una nueva cuenta bancaria: BNC'),(2716,'2026-04-06 22:09:43','Cuentas bancarias','MODIFICAR',NULL,NULL,9,'Media','El usuario modificó la cuenta bancaria: BNC (ID: 37)'),(2717,'2026-04-06 22:10:06','Permisos','INGRESAR',NULL,NULL,9,'Media','El usuario accedió al módulo de Permisos'),(2718,'2026-04-06 22:10:15','Permisos','MODIFICAR',NULL,NULL,9,'Media','El usuario modificó los permisos de los roles del sistema'),(2719,'2026-04-06 22:10:16','Permisos','INGRESAR',NULL,NULL,9,'Media','El usuario accedió al módulo de Permisos'),(2720,'2026-04-06 22:10:29','Roles','INGRESAR',NULL,NULL,9,'Media','El usuario accedió al módulo de Roles'),(2721,'2026-04-06 22:10:39','Roles','INCLUIR',NULL,NULL,9,'Media','El usuario incluyó un nuevo rol: ejemplo'),(2722,'2026-04-06 22:10:48','Roles','MODIFICAR',NULL,NULL,9,'Media','El usuario modificó el rol: ejemploq (Antes: ejemplo)'),(2723,'2026-04-06 22:10:51','Roles','ELIMINAR',NULL,NULL,9,'Media','El usuario eliminó el rol: ejemploq'),(2724,'2026-04-06 22:13:13','Catalogo','INGRESAR',NULL,NULL,11,'Media','El usuario accedió al módulo de Catálogo'),(2725,'2026-04-06 22:13:21','Carrito','INGRESAR',NULL,NULL,11,'Baja','El usuario accedió al módulo de Carrito'),(2726,'2026-04-06 22:13:53','Carrito','INGRESAR',NULL,NULL,11,'Baja','El usuario accedió al módulo de Carrito'),(2727,'2026-04-06 22:14:02','Pedidos','INGRESAR',NULL,NULL,11,'Media','El usuario accedió al módulo de Pedidos'),(2728,'2026-04-22 17:20:01','Recepcion','INGRESAR',NULL,NULL,9,'Media','El usuario accedió al módulo de Recepcion'),(2729,'2026-04-22 17:21:16','Recepcion','INGRESAR',NULL,NULL,9,'Media','El usuario accedió al módulo de Recepcion'),(2730,'2026-04-22 17:21:53','Recepcion','INGRESAR',NULL,NULL,9,'Media','El usuario accedió al módulo de Recepcion'),(2731,'2026-04-22 17:35:10','Recepcion','INGRESAR',NULL,NULL,9,'Media','El usuario accedió al módulo de Recepcion'),(2732,'2026-04-22 17:37:05','Recepcion','INGRESAR',NULL,NULL,9,'Media','El usuario accedió al módulo de Recepcion'),(2734,'2026-04-22 17:40:56','Recepcion','INGRESAR',NULL,NULL,9,'Media','El usuario accedió al módulo de Recepcion'),(2735,'2026-04-22 17:42:12','Recepcion','INGRESAR',NULL,NULL,9,'Media','El usuario accedió al módulo de Recepcion'),(2736,'2026-04-22 17:42:26','Usuario','INGRESAR',NULL,NULL,9,'Media','El usuario accedió al módulo de Usuarios'),(2737,'2026-04-22 17:42:35','Recepcion','INGRESAR',NULL,NULL,9,'Media','El usuario accedió al módulo de Recepcion'),(2738,'2026-04-22 17:43:19','Recepcion','INGRESAR',NULL,NULL,9,'Media','El usuario accedió al módulo de Recepcion'),(2739,'2026-04-22 17:44:58','Recepcion','INGRESAR',NULL,NULL,9,'Media','El usuario accedió al módulo de Recepcion'),(2740,'2026-04-22 17:45:05','Recepcion','INGRESAR',NULL,NULL,9,'Media','El usuario accedió al módulo de Recepcion'),(2741,'2026-04-22 17:46:20','Recepcion','INGRESAR',NULL,NULL,9,'Media','El usuario accedió al módulo de Recepcion'),(2743,'2026-04-22 17:49:57','Recepcion','INGRESAR',NULL,NULL,9,'Media','El usuario accedió al módulo de Recepcion'),(2744,'2026-04-22 17:54:51','Recepcion','INGRESAR',NULL,NULL,9,'Media','El usuario accedió al módulo de Recepcion'),(2745,'2026-04-22 17:54:58','Recepcion','INGRESAR',NULL,NULL,9,'Media','El usuario accedió al módulo de Recepcion'),(2746,'2026-04-22 17:54:59','Recepcion','INGRESAR',NULL,NULL,9,'Media','El usuario accedió al módulo de Recepcion'),(2747,'2026-04-22 17:55:04','Recepcion','INGRESAR',NULL,NULL,9,'Media','El usuario accedió al módulo de Recepcion'),(2748,'2026-04-22 17:55:04','Recepcion','INGRESAR',NULL,NULL,9,'Media','El usuario accedió al módulo de Recepcion'),(2749,'2026-04-22 17:55:14','Recepcion','INGRESAR',NULL,NULL,9,'Media','El usuario accedió al módulo de Recepcion'),(2750,'2026-04-22 17:55:15','Recepcion','INGRESAR',NULL,NULL,9,'Media','El usuario accedió al módulo de Recepcion'),(2751,'2026-04-22 17:55:17','Recepcion','INGRESAR',NULL,NULL,9,'Media','El usuario accedió al módulo de Recepcion'),(2752,'2026-04-22 17:55:20','Recepcion','INGRESAR',NULL,NULL,9,'Media','El usuario accedió al módulo de Recepcion'),(2753,'2026-04-22 17:55:24','Recepcion','INGRESAR',NULL,NULL,9,'Media','El usuario accedió al módulo de Recepcion'),(2754,'2026-04-22 17:55:31','Recepcion','INGRESAR',NULL,NULL,9,'Media','El usuario accedió al módulo de Recepcion'),(2755,'2026-04-22 17:55:34','Recepcion','INGRESAR',NULL,NULL,9,'Media','El usuario accedió al módulo de Recepcion'),(2756,'2026-04-22 17:55:37','Recepcion','INGRESAR',NULL,NULL,9,'Media','El usuario accedió al módulo de Recepcion'),(2757,'2026-04-22 17:55:38','Recepcion','INGRESAR',NULL,NULL,9,'Media','El usuario accedió al módulo de Recepcion'),(2758,'2026-04-22 17:55:41','Recepcion','INGRESAR',NULL,NULL,9,'Media','El usuario accedió al módulo de Recepcion'),(2759,'2026-04-22 17:55:42','Recepcion','INGRESAR',NULL,NULL,9,'Media','El usuario accedió al módulo de Recepcion'),(2760,'2026-04-22 17:55:44','Recepcion','INGRESAR',NULL,NULL,9,'Media','El usuario accedió al módulo de Recepcion'),(2761,'2026-04-22 17:55:47','Recepcion','INGRESAR',NULL,NULL,9,'Media','El usuario accedió al módulo de Recepcion'),(2762,'2026-04-22 17:55:50','Recepcion','INGRESAR',NULL,NULL,9,'Media','El usuario accedió al módulo de Recepcion'),(2763,'2026-04-22 17:55:52','Recepcion','INGRESAR',NULL,NULL,9,'Media','El usuario accedió al módulo de Recepcion'),(2764,'2026-04-22 17:55:54','Recepcion','INGRESAR',NULL,NULL,9,'Media','El usuario accedió al módulo de Recepcion'),(2765,'2026-04-22 17:55:59','Recepcion','INGRESAR',NULL,NULL,9,'Media','El usuario accedió al módulo de Recepcion'),(2766,'2026-04-22 17:56:04','Recepcion','INGRESAR',NULL,NULL,9,'Media','El usuario accedió al módulo de Recepcion'),(2767,'2026-04-22 17:56:05','Recepcion','INGRESAR',NULL,NULL,9,'Media','El usuario accedió al módulo de Recepcion'),(2768,'2026-04-22 17:56:15','Recepcion','INGRESAR',NULL,NULL,9,'Media','El usuario accedió al módulo de Recepcion'),(2769,'2026-04-22 17:56:17','Recepcion','INGRESAR',NULL,NULL,9,'Media','El usuario accedió al módulo de Recepcion'),(2770,'2026-04-22 17:56:18','Recepcion','INGRESAR',NULL,NULL,9,'Media','El usuario accedió al módulo de Recepcion'),(2771,'2026-04-22 17:56:19','Recepcion','INGRESAR',NULL,NULL,9,'Media','El usuario accedió al módulo de Recepcion'),(2772,'2026-04-22 17:56:20','Recepcion','INGRESAR',NULL,NULL,9,'Media','El usuario accedió al módulo de Recepcion'),(2773,'2026-04-22 17:56:24','Recepcion','INGRESAR',NULL,NULL,9,'Media','El usuario accedió al módulo de Recepcion'),(2774,'2026-04-22 17:56:34','Recepcion','INGRESAR',NULL,NULL,9,'Media','El usuario accedió al módulo de Recepcion'),(2775,'2026-04-22 17:56:40','Recepcion','INGRESAR',NULL,NULL,9,'Media','El usuario accedió al módulo de Recepcion'),(2776,'2026-04-22 17:56:45','Recepcion','INGRESAR',NULL,NULL,9,'Media','El usuario accedió al módulo de Recepcion'),(2777,'2026-04-22 17:56:47','Recepcion','INGRESAR',NULL,NULL,9,'Media','El usuario accedió al módulo de Recepcion'),(2778,'2026-04-22 17:56:49','Recepcion','INGRESAR',NULL,NULL,9,'Media','El usuario accedió al módulo de Recepcion'),(2779,'2026-04-22 17:56:50','Recepcion','INGRESAR',NULL,NULL,9,'Media','El usuario accedió al módulo de Recepcion'),(2780,'2026-04-22 17:56:51','Recepcion','INGRESAR',NULL,NULL,9,'Media','El usuario accedió al módulo de Recepcion'),(2781,'2026-04-22 17:56:54','Recepcion','INGRESAR',NULL,NULL,9,'Media','El usuario accedió al módulo de Recepcion'),(2782,'2026-04-22 17:56:59','Recepcion','INGRESAR',NULL,NULL,9,'Media','El usuario accedió al módulo de Recepcion'),(2783,'2026-04-22 17:57:02','Recepcion','INGRESAR',NULL,NULL,9,'Media','El usuario accedió al módulo de Recepcion'),(2784,'2026-04-22 17:57:04','Recepcion','INGRESAR',NULL,NULL,9,'Media','El usuario accedió al módulo de Recepcion'),(2785,'2026-04-22 17:57:15','Recepcion','INGRESAR',NULL,NULL,9,'Media','El usuario accedió al módulo de Recepcion'),(2786,'2026-04-22 17:57:32','Usuario','INGRESAR',NULL,NULL,9,'Media','El usuario accedió al módulo de Usuarios'),(2787,'2026-04-22 17:57:42','Usuario','INGRESAR',NULL,NULL,9,'Media','El usuario accedió al módulo de Usuarios'),(2788,'2026-04-22 17:57:54','Recepcion','INGRESAR',NULL,NULL,9,'Media','El usuario accedió al módulo de Recepcion'),(2789,'2026-04-22 17:59:07','Recepcion','INGRESAR',NULL,NULL,9,'Media','El usuario accedió al módulo de Recepcion'),(2790,'2026-04-22 17:59:19','Recepcion','INGRESAR',NULL,NULL,9,'Media','El usuario accedió al módulo de Recepcion'),(2791,'2026-04-22 18:00:53','Recepcion','INGRESAR',NULL,NULL,9,'Media','El usuario accedió al módulo de Recepcion'),(2792,'2026-04-22 18:01:52','Recepcion','INGRESAR',NULL,NULL,9,'Media','El usuario accedió al módulo de Recepcion'),(2793,'2026-04-22 18:04:02','Recepcion','INGRESAR',NULL,NULL,9,'Media','El usuario accedió al módulo de Recepcion'),(2794,'2026-04-22 18:04:05','Recepcion','INGRESAR',NULL,NULL,9,'Media','El usuario accedió al módulo de Recepcion'),(2795,'2026-04-22 18:05:26','Recepcion','INGRESAR',NULL,NULL,9,'Media','El usuario accedió al módulo de Recepcion'),(2796,'2026-04-22 18:05:28','Recepcion','INGRESAR',NULL,NULL,9,'Media','El usuario accedió al módulo de Recepcion'),(2797,'2026-04-22 18:05:32','Recepcion','INGRESAR',NULL,NULL,9,'Media','El usuario accedió al módulo de Recepcion'),(2798,'2026-04-22 18:06:43','Recepcion','INGRESAR',NULL,NULL,9,'Media','El usuario accedió al módulo de Recepcion'),(2799,'2026-04-22 18:09:14','Recepcion','INGRESAR',NULL,NULL,9,'Media','El usuario accedió al módulo de Recepcion'),(2800,'2026-04-22 18:09:22','Recepcion','INGRESAR',NULL,NULL,9,'Media','El usuario accedió al módulo de Recepcion'),(2801,'2026-04-22 18:10:12','Recepcion','INGRESAR',NULL,NULL,9,'Media','El usuario accedió al módulo de Recepcion'),(2802,'2026-04-22 18:11:11','Recepcion','INGRESAR',NULL,NULL,9,'Media','El usuario accedió al módulo de Recepcion'),(2803,'2026-04-22 18:16:07','Recepcion','INGRESAR',NULL,NULL,9,'Media','El usuario accedió al módulo de Recepcion'),(2804,'2026-04-22 18:18:04','Recepcion','INGRESAR',NULL,NULL,9,'Media','El usuario accedió al módulo de Recepcion'),(2805,'2026-04-22 18:21:48','Recepcion','INGRESAR',NULL,NULL,9,'Media','El usuario accedió al módulo de Recepcion'),(2806,'2026-04-22 18:43:33','Recepcion','INGRESAR',NULL,NULL,9,'Media','El usuario accedió al módulo de Recepcion'),(2807,'2026-04-22 18:43:38','Recepcion','INGRESAR',NULL,NULL,9,'Media','El usuario accedió al módulo de Recepcion'),(2808,'2026-04-22 18:45:06','Recepcion','INGRESAR',NULL,NULL,9,'Media','El usuario accedió al módulo de Recepcion'),(2809,'2026-04-22 18:48:21','Recepcion','INGRESAR',NULL,NULL,9,'Media','El usuario accedió al módulo de Recepcion'),(2810,'2026-04-22 18:49:30','Recepcion','INGRESAR',NULL,NULL,9,'Media','El usuario accedió al módulo de Recepcion'),(2811,'2026-04-22 18:51:00','Recepcion','INGRESAR',NULL,NULL,9,'Media','El usuario accedió al módulo de Recepcion'),(2812,'2026-04-22 18:52:28','Recepcion','INCLUIR',NULL,NULL,9,'Media','El usuario incluyó una nueva recepción: 988709'),(2813,'2026-04-22 18:54:08','Recepcion','INGRESAR',NULL,NULL,9,'Media','El usuario accedió al módulo de Recepcion'),(2814,'2026-04-22 19:18:20','Recepcion','INGRESAR',NULL,NULL,9,'Media','El usuario accedió al módulo de Recepcion'),(2815,'2026-04-22 19:19:15','Recepcion','INCLUIR',NULL,NULL,9,'Media','El usuario incluyó una nueva recepción: 573543'),(2816,'2026-04-22 19:19:24','Recepcion','INGRESAR',NULL,NULL,9,'Media','El usuario accedió al módulo de Recepcion'),(2817,'2026-04-22 19:22:13','Recepcion','INGRESAR',NULL,NULL,9,'Media','El usuario accedió al módulo de Recepcion'),(2818,'2026-04-22 19:40:25','Recepcion','INGRESAR',NULL,NULL,9,'Media','El usuario accedió al módulo de Recepcion'),(2819,'2026-04-22 19:42:43','Recepcion','INCLUIR',NULL,NULL,9,'Media','El usuario incluyó una nueva recepción: 765676'),(2820,'2026-04-22 19:54:26','Recepcion','INGRESAR',NULL,NULL,9,'Media','El usuario accedió al módulo de Recepcion'),(2821,'2026-04-22 20:03:27','Recepcion','INGRESAR',NULL,NULL,9,'Media','El usuario accedió al módulo de Recepcion'),(2822,'2026-04-22 20:05:23','Recepcion','INGRESAR',NULL,NULL,9,'Media','El usuario accedió al módulo de Recepcion'),(2823,'2026-04-22 20:08:08','Recepcion','INGRESAR',NULL,NULL,9,'Media','El usuario accedió al módulo de Recepcion'),(2824,'2026-04-22 20:21:45','Recepcion','INGRESAR',NULL,NULL,9,'Media','El usuario accedió al módulo de Recepcion'),(2825,'2026-11-17 05:37:52','Recepcion','INGRESAR',NULL,NULL,9,'Media','El usuario accedió al módulo de Recepcion'),(2826,'2026-11-17 05:56:18','Recepcion','INGRESAR',NULL,NULL,9,'Media','El usuario accedió al módulo de Recepcion'),(2827,'2026-11-17 05:56:20','Recepcion','INGRESAR',NULL,NULL,9,'Media','El usuario accedió al módulo de Recepcion'),(2828,'2026-11-17 06:00:49','Recepcion','INGRESAR',NULL,NULL,9,'Media','El usuario accedió al módulo de Recepcion'),(2829,'2026-11-17 06:09:39','Recepcion','INGRESAR',NULL,NULL,9,'Media','El usuario accedió al módulo de Recepcion'),(2830,'2026-11-17 06:09:52','Recepcion','INGRESAR',NULL,NULL,9,'Media','El usuario accedió al módulo de Recepcion'),(2831,'2026-11-17 06:09:53','Recepcion','INGRESAR',NULL,NULL,9,'Media','El usuario accedió al módulo de Recepcion'),(2832,'2026-11-17 06:12:12','Recepcion','INGRESAR',NULL,NULL,9,'Media','El usuario accedió al módulo de Recepcion'),(2833,'2026-11-17 06:12:13','Recepcion','INGRESAR',NULL,NULL,9,'Media','El usuario accedió al módulo de Recepcion'),(2834,'2026-11-17 06:15:56','Recepcion','INGRESAR',NULL,NULL,9,'Media','El usuario accedió al módulo de Recepcion'),(2835,'2026-11-17 06:15:58','Recepcion','INGRESAR',NULL,NULL,9,'Media','El usuario accedió al módulo de Recepcion'),(2836,'2026-11-17 06:15:59','Recepcion','INGRESAR',NULL,NULL,9,'Media','El usuario accedió al módulo de Recepcion'),(2837,'2026-11-17 06:25:14','Recepcion','INGRESAR',NULL,NULL,9,'Media','El usuario accedió al módulo de Recepcion'),(2838,'2026-11-17 06:25:15','Recepcion','INGRESAR',NULL,NULL,9,'Media','El usuario accedió al módulo de Recepcion'),(2839,'2026-11-17 06:26:08','Recepcion','INGRESAR',NULL,NULL,9,'Media','El usuario accedió al módulo de Recepcion'),(2840,'2026-11-17 06:26:09','Recepcion','INGRESAR',NULL,NULL,9,'Media','El usuario accedió al módulo de Recepcion'),(2841,'2026-11-17 06:26:32','Recepcion','INGRESAR',NULL,NULL,9,'Media','El usuario accedió al módulo de Recepcion'),(2842,'2026-11-17 06:26:33','Recepcion','INGRESAR',NULL,NULL,9,'Media','El usuario accedió al módulo de Recepcion'),(2843,'2026-11-17 06:27:32','Recepcion','INGRESAR',NULL,NULL,9,'Media','El usuario accedió al módulo de Recepcion'),(2844,'2026-11-17 06:27:33','Recepcion','INGRESAR',NULL,NULL,9,'Media','El usuario accedió al módulo de Recepcion'),(2845,'2026-11-17 06:35:59','Recepcion','INCLUIR','{\"id_recepcion\": \"12\", \"correlativo\": \"852914\", \"subtotal\": \"4611.50\", \"porcentaje_iva\": \"16.00\", \"monto_iva\": \"737.84\", \"total_factura\": \"5349.34\"}',NULL,9,'Media','Se registró la recepción 852914.'),(2846,'2026-11-17 06:44:58','Recepcion','INCLUIR','{\"id_recepcion\": \"13\", \"correlativo\": \"749281\", \"subtotal\": \"4072.50\", \"porcentaje_iva\": \"16.00\", \"monto_iva\": \"651.60\", \"total_factura\": \"4724.10\"}',NULL,9,'Media','Se registró la recepción 749281.'),(2847,'2026-11-17 06:48:18','Recepcion','INCLUIR','{\"id_recepcion\": \"14\", \"correlativo\": \"841030\", \"subtotal\": \"2516.00\", \"porcentaje_iva\": \"16.00\", \"monto_iva\": \"402.56\", \"total_factura\": \"2918.56\"}',NULL,9,'Media','Se registró la recepción 841030.'),(2848,'2026-11-17 06:51:32','Recepcion','INCLUIR','{\"id_recepcion\": \"15\", \"correlativo\": \"841029\", \"subtotal\": \"2461.00\", \"porcentaje_iva\": \"16.00\", \"monto_iva\": \"393.76\", \"total_factura\": \"2854.76\"}',NULL,9,'Media','Se registró la recepción 841029.'),(2849,'2026-11-17 06:54:55','Recepcion','INCLUIR','{\"id_recepcion\": \"16\", \"correlativo\": \"938210\", \"subtotal\": \"1014.50\", \"porcentaje_iva\": \"16.00\", \"monto_iva\": \"162.32\", \"total_factura\": \"1176.82\"}',NULL,9,'Media','Se registró la recepción 938210.'),(2850,'2026-11-17 06:58:46','Productos','INGRESAR',NULL,NULL,9,'Media','El usuario accedió al módulo de Productos'),(2851,'2026-11-17 07:00:01','Recepcion','INGRESAR',NULL,NULL,9,'Media','El usuario accedió al módulo de Recepcion'),(2852,'2026-11-17 07:01:36','Recepcion','INCLUIR','{\"id_recepcion\": \"17\", \"correlativo\": \"216573\", \"subtotal\": \"3750.00\", \"porcentaje_iva\": \"16.00\", \"monto_iva\": \"600.00\", \"total_factura\": \"4350.00\"}',NULL,9,'Media','Se registró la recepción 216573.'),(2853,'2026-11-17 07:13:15','Recepcion','INGRESAR',NULL,NULL,9,'Media','El usuario accedió al módulo de Recepcion'),(2854,'2026-11-17 07:13:17','Recepcion','INGRESAR',NULL,NULL,9,'Media','El usuario accedió al módulo de Recepcion'),(2855,'2026-11-17 07:16:14','Recepcion','INGRESAR',NULL,NULL,9,'Media','El usuario accedió al módulo de Recepcion'),(2856,'2026-11-17 07:16:15','Recepcion','INGRESAR',NULL,NULL,9,'Media','El usuario accedió al módulo de Recepcion'),(2857,'2026-11-17 07:20:15','Recepcion','INGRESAR',NULL,NULL,9,'Media','El usuario accedió al módulo de Recepcion'),(2858,'2026-11-17 07:20:43','Recepcion','INGRESAR',NULL,NULL,9,'Media','El usuario accedió al módulo de Recepcion'),(2859,'2026-11-17 07:21:35','Recepcion','INGRESAR',NULL,NULL,9,'Media','El usuario accedió al módulo de Recepcion');
/*!40000 ALTER TABLE `tbl_bitacora` ENABLE KEYS */;
UNLOCK TABLES;

--
-- Table structure for table `tbl_modulos`
--

DROP TABLE IF EXISTS `tbl_modulos`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!40101 SET character_set_client = utf8 */;
CREATE TABLE `tbl_modulos` (
  `id_modulo` int(11) NOT NULL AUTO_INCREMENT,
  `nombre_modulo` varchar(50) NOT NULL,
  PRIMARY KEY (`id_modulo`)
) ENGINE=InnoDB AUTO_INCREMENT=24 DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_general_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

--
-- Dumping data for table `tbl_modulos`
--

LOCK TABLES `tbl_modulos` WRITE;
/*!40000 ALTER TABLE `tbl_modulos` DISABLE KEYS */;
INSERT INTO `tbl_modulos` VALUES (1,'Usuario'),(2,'Recepcion'),(3,'Despacho'),(4,'Marcas'),(5,'Modelos'),(6,'Productos'),(7,'Categorias'),(8,'Proveedores'),(9,'Clientes'),(10,'Catalogo'),(11,'Carrito'),(12,'Pagos'),(13,'Pedidos'),(14,'Ordenes de despacho'),(15,'Cuentas bancarias'),(16,'Ingresos y Egresos'),(17,'Permisos'),(18,'Roles'),(19,'Bitacora'),(20,'Respaldo'),(21,'Ventas Presenciales'),(22,'Perfil de Usuario'),(23,'Notificaciones');
/*!40000 ALTER TABLE `tbl_modulos` ENABLE KEYS */;
UNLOCK TABLES;

--
-- Table structure for table `tbl_notificaciones`
--

DROP TABLE IF EXISTS `tbl_notificaciones`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!40101 SET character_set_client = utf8 */;
CREATE TABLE `tbl_notificaciones` (
  `id_notificacion` int(11) NOT NULL AUTO_INCREMENT,
  `id_usuario` int(11) NOT NULL,
  `tipo` enum('pago','factura','despacho','sistema') NOT NULL,
  `titulo` varchar(100) NOT NULL,
  `mensaje` varchar(255) NOT NULL,
  `id_referencia` int(11) DEFAULT NULL COMMENT 'ID en la otra base de datos',
  `fecha_hora` datetime NOT NULL DEFAULT current_timestamp(),
  `leido` tinyint(1) NOT NULL DEFAULT 0,
  `prioridad` enum('baja','media','alta') NOT NULL DEFAULT 'media',
  PRIMARY KEY (`id_notificacion`),
  KEY `id_usuario` (`id_usuario`),
  CONSTRAINT `fk_notif_usuario` FOREIGN KEY (`id_usuario`) REFERENCES `tbl_usuarios` (`id_usuario`) ON DELETE CASCADE ON UPDATE CASCADE
) ENGINE=InnoDB AUTO_INCREMENT=148 DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_general_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

--
-- Dumping data for table `tbl_notificaciones`
--

LOCK TABLES `tbl_notificaciones` WRITE;
/*!40000 ALTER TABLE `tbl_notificaciones` DISABLE KEYS */;
INSERT INTO `tbl_notificaciones` VALUES (1,17,'','Recepción modificada','Has modificado la recepción #1235',10,'2025-07-27 19:27:03',0,'media'),(5,17,'despacho','Nueva compra física registrada','Se ha registrado una nueva compra física #62 con 4 unidades por el usuario Darckort',NULL,'2025-10-12 12:38:39',0,'media'),(6,3,'despacho','Nueva compra física registrada','Se ha registrado una nueva compra física #62 con 4 unidades por el usuario Darckort',NULL,'2025-10-12 12:38:39',1,'media'),(7,5,'despacho','Nueva compra física registrada','Se ha registrado una nueva compra física #62 con 4 unidades por el usuario Darckort',NULL,'2025-10-12 12:38:39',0,'media'),(8,9,'despacho','Nueva compra física registrada','Se ha registrado una nueva compra física #62 con 4 unidades por el usuario Darckort',NULL,'2025-10-12 12:38:39',1,'media'),(9,16,'despacho','Nueva compra física registrada','Se ha registrado una nueva compra física #62 con 4 unidades por el usuario Darckort',NULL,'2025-10-12 12:38:39',0,'media'),(10,4,'','Permisos actualizados','Se han actualizado los permisos de los roles del sistema por el usuario Simon',NULL,'2025-10-14 08:14:47',0,'media'),(14,17,'','Permisos actualizados','Se han actualizado los permisos de los roles del sistema por el usuario Simon',NULL,'2025-10-14 08:14:47',0,'media'),(15,3,'','Permisos actualizados','Se han actualizado los permisos de los roles del sistema por el usuario Simon',NULL,'2025-10-14 08:14:47',1,'media'),(16,5,'','Permisos actualizados','Se han actualizado los permisos de los roles del sistema por el usuario Simon',NULL,'2025-10-14 08:14:47',0,'media'),(17,9,'','Permisos actualizados','Se han actualizado los permisos de los roles del sistema por el usuario Simon',NULL,'2025-10-14 08:14:47',1,'media'),(18,16,'','Permisos actualizados','Se han actualizado los permisos de los roles del sistema por el usuario Simon',NULL,'2025-10-14 08:14:47',0,'media'),(28,17,'','Permisos actualizados','Se han actualizado los permisos de los roles del sistema por el usuario Diego',NULL,'2025-10-14 21:11:25',0,'media'),(29,3,'','Permisos actualizados','Se han actualizado los permisos de los roles del sistema por el usuario Diego',NULL,'2025-10-14 21:11:25',1,'media'),(30,5,'','Permisos actualizados','Se han actualizado los permisos de los roles del sistema por el usuario Diego',NULL,'2025-10-14 21:11:25',0,'media'),(31,9,'','Permisos actualizados','Se han actualizado los permisos de los roles del sistema por el usuario Diego',NULL,'2025-10-14 21:11:25',1,'media'),(32,16,'','Permisos actualizados','Se han actualizado los permisos de los roles del sistema por el usuario Diego',NULL,'2025-10-14 21:11:25',0,'media'),(43,17,'','Permisos actualizados','Se han actualizado los permisos de los roles del sistema por el usuario Diego',NULL,'2025-10-14 21:33:29',0,'media'),(44,3,'','Permisos actualizados','Se han actualizado los permisos de los roles del sistema por el usuario Diego',NULL,'2025-10-14 21:33:29',1,'media'),(45,5,'','Permisos actualizados','Se han actualizado los permisos de los roles del sistema por el usuario Diego',NULL,'2025-10-14 21:33:29',0,'media'),(46,9,'','Permisos actualizados','Se han actualizado los permisos de los roles del sistema por el usuario Diego',NULL,'2025-10-14 21:33:29',1,'media'),(47,16,'','Permisos actualizados','Se han actualizado los permisos de los roles del sistema por el usuario Diego',NULL,'2025-10-14 21:33:29',0,'media'),(51,17,'','Permisos actualizados','Se han actualizado los permisos de los roles del sistema por el usuario Ben10',NULL,'2025-10-15 21:46:13',0,'media'),(52,3,'','Permisos actualizados','Se han actualizado los permisos de los roles del sistema por el usuario Ben10',NULL,'2025-10-15 21:46:13',1,'media'),(53,5,'','Permisos actualizados','Se han actualizado los permisos de los roles del sistema por el usuario Ben10',NULL,'2025-10-15 21:46:13',0,'media'),(54,9,'','Permisos actualizados','Se han actualizado los permisos de los roles del sistema por el usuario Ben10',NULL,'2025-10-15 21:46:13',1,'media'),(55,16,'','Permisos actualizados','Se han actualizado los permisos de los roles del sistema por el usuario Ben10',NULL,'2025-10-15 21:46:13',0,'media'),(59,17,'','Recepción anulada','Se ha anulado la recepción #1235 por parte del usuario Diego',10,'2025-11-02 10:35:43',0,'media'),(60,3,'','Recepción anulada','Se ha anulado la recepción #1235 por parte del usuario Diego',10,'2025-11-02 10:35:43',1,'media'),(61,5,'','Recepción anulada','Se ha anulado la recepción #1235 por parte del usuario Diego',10,'2025-11-02 10:35:43',0,'media'),(62,9,'','Recepción anulada','Se ha anulado la recepción #1235 por parte del usuario Diego',10,'2025-11-02 10:35:43',0,'media'),(63,16,'','Recepción anulada','Se ha anulado la recepción #1235 por parte del usuario Diego',10,'2025-11-02 10:35:43',0,'media'),(74,17,'','Nueva recepción registrada','Se ha registrado una nueva recepción #897964 con 35 unidades por el usuario Diego',12,'2025-11-02 10:36:46',0,'media'),(75,3,'','Nueva recepción registrada','Se ha registrado una nueva recepción #897964 con 35 unidades por el usuario Diego',12,'2025-11-02 10:36:46',1,'media'),(76,5,'','Nueva recepción registrada','Se ha registrado una nueva recepción #897964 con 35 unidades por el usuario Diego',12,'2025-11-02 10:36:46',0,'media'),(77,9,'','Nueva recepción registrada','Se ha registrado una nueva recepción #897964 con 35 unidades por el usuario Diego',12,'2025-11-02 10:36:46',1,'media'),(78,16,'','Nueva recepción registrada','Se ha registrado una nueva recepción #897964 con 35 unidades por el usuario Diego',12,'2025-11-02 10:36:46',0,'media'),(89,17,'','Nueva recepción registrada','Se ha registrado una nueva recepción #096843 con 1 unidades por el usuario Diego',13,'2025-11-02 10:43:36',0,'media'),(90,3,'','Nueva recepción registrada','Se ha registrado una nueva recepción #096843 con 1 unidades por el usuario Diego',13,'2025-11-02 10:43:36',1,'media'),(91,5,'','Nueva recepción registrada','Se ha registrado una nueva recepción #096843 con 1 unidades por el usuario Diego',13,'2025-11-02 10:43:36',0,'media'),(92,9,'','Nueva recepción registrada','Se ha registrado una nueva recepción #096843 con 1 unidades por el usuario Diego',13,'2025-11-02 10:43:36',1,'media'),(93,16,'','Nueva recepción registrada','Se ha registrado una nueva recepción #096843 con 1 unidades por el usuario Diego',13,'2025-11-02 10:43:36',0,'media'),(104,17,'','Nueva recepción registrada','Se ha registrado una nueva recepción #976978 con 1 unidades por el usuario Diego',14,'2025-11-02 10:46:20',0,'media'),(105,3,'','Nueva recepción registrada','Se ha registrado una nueva recepción #976978 con 1 unidades por el usuario Diego',14,'2025-11-02 10:46:20',1,'media'),(106,5,'','Nueva recepción registrada','Se ha registrado una nueva recepción #976978 con 1 unidades por el usuario Diego',14,'2025-11-02 10:46:20',0,'media'),(107,9,'','Nueva recepción registrada','Se ha registrado una nueva recepción #976978 con 1 unidades por el usuario Diego',14,'2025-11-02 10:46:20',1,'media'),(108,16,'','Nueva recepción registrada','Se ha registrado una nueva recepción #976978 con 1 unidades por el usuario Diego',14,'2025-11-02 10:46:20',0,'media'),(119,17,'','Nueva recepción registrada','Se ha registrado una nueva recepción #867674 con 1 unidades por el usuario Diego',15,'2025-11-02 10:50:16',0,'media'),(120,3,'','Nueva recepción registrada','Se ha registrado una nueva recepción #867674 con 1 unidades por el usuario Diego',15,'2025-11-02 10:50:16',1,'media'),(121,5,'','Nueva recepción registrada','Se ha registrado una nueva recepción #867674 con 1 unidades por el usuario Diego',15,'2025-11-02 10:50:16',0,'media'),(122,9,'','Nueva recepción registrada','Se ha registrado una nueva recepción #867674 con 1 unidades por el usuario Diego',15,'2025-11-02 10:50:16',1,'media'),(123,16,'','Nueva recepción registrada','Se ha registrado una nueva recepción #867674 con 1 unidades por el usuario Diego',15,'2025-11-02 10:50:16',0,'media'),(124,17,'','Recepción anulada','Se ha anulado la recepción #976978 por parte del usuario Diego',14,'2025-11-06 10:00:49',0,'media'),(128,3,'','Recepción anulada','Se ha anulado la recepción #976978 por parte del usuario Diego',14,'2025-11-06 10:00:49',1,'media'),(129,9,'','Recepción anulada','Se ha anulado la recepción #976978 por parte del usuario Diego',14,'2025-11-06 10:00:49',1,'media'),(130,16,'','Recepción anulada','Se ha anulado la recepción #976978 por parte del usuario Diego',14,'2025-11-06 10:00:49',0,'media'),(131,17,'','Nueva recepción registrada','Se ha registrado una nueva recepción #098978 con 21 unidades por el usuario Diego',16,'2025-11-06 10:01:24',0,'media'),(135,3,'','Nueva recepción registrada','Se ha registrado una nueva recepción #098978 con 21 unidades por el usuario Diego',16,'2025-11-06 10:01:24',1,'media'),(136,9,'','Nueva recepción registrada','Se ha registrado una nueva recepción #098978 con 21 unidades por el usuario Diego',16,'2025-11-06 10:01:24',1,'media'),(137,16,'','Nueva recepción registrada','Se ha registrado una nueva recepción #098978 con 21 unidades por el usuario Diego',16,'2025-11-06 10:01:24',0,'media'),(138,3,'','Orden de despacho anulada','Se ha anulado la orden de despacho con ID 5 por parte del usuario Diego',5,'2025-11-06 12:21:07',1,'media'),(139,9,'','Orden de despacho anulada','Se ha anulado la orden de despacho con ID 5 por parte del usuario Diego',5,'2025-11-06 12:21:07',1,'media'),(140,16,'','Orden de despacho anulada','Se ha anulado la orden de despacho con ID 5 por parte del usuario Diego',5,'2025-11-06 12:21:07',0,'media'),(141,17,'','Recepción anulada','Se ha anulado la recepción #00012 por parte del usuario Diego',11,'2025-11-18 21:54:05',0,'media'),(145,3,'','Recepción anulada','Se ha anulado la recepción #00012 por parte del usuario Diego',11,'2025-11-18 21:54:05',1,'media'),(146,9,'','Recepción anulada','Se ha anulado la recepción #00012 por parte del usuario Diego',11,'2025-11-18 21:54:05',1,'media'),(147,16,'','Recepción anulada','Se ha anulado la recepción #00012 por parte del usuario Diego',11,'2025-11-18 21:54:05',0,'media');
/*!40000 ALTER TABLE `tbl_notificaciones` ENABLE KEYS */;
UNLOCK TABLES;

--
-- Table structure for table `tbl_permisos`
--

DROP TABLE IF EXISTS `tbl_permisos`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!40101 SET character_set_client = utf8 */;
CREATE TABLE `tbl_permisos` (
  `id` int(11) NOT NULL AUTO_INCREMENT,
  `accion` varchar(50) NOT NULL,
  `id_rol` int(11) NOT NULL,
  `id_modulo` int(11) NOT NULL,
  `estatus` enum('Permitido','No Permitido') NOT NULL DEFAULT 'Permitido',
  PRIMARY KEY (`id`),
  KEY `id_rol` (`id_rol`,`id_modulo`),
  KEY `id_modulo` (`id_modulo`),
  CONSTRAINT `tbl_permisos_ibfk_1` FOREIGN KEY (`id_rol`) REFERENCES `tbl_rol` (`id_rol`) ON DELETE CASCADE ON UPDATE CASCADE,
  CONSTRAINT `tbl_permisos_ibfk_2` FOREIGN KEY (`id_modulo`) REFERENCES `tbl_modulos` (`id_modulo`) ON DELETE CASCADE ON UPDATE CASCADE
) ENGINE=InnoDB AUTO_INCREMENT=13642 DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_general_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

--
-- Dumping data for table `tbl_permisos`
--

LOCK TABLES `tbl_permisos` WRITE;
/*!40000 ALTER TABLE `tbl_permisos` DISABLE KEYS */;
INSERT INTO `tbl_permisos` VALUES (5,'ingresar',6,1,'Permitido'),(10,'consultar',6,1,'Permitido'),(15,'modificar',6,1,'Permitido'),(20,'incluir',6,1,'Permitido'),(25,'eliminar',6,1,'Permitido'),(30,'reportar',6,1,'Permitido'),(35,'ingresar',6,2,'Permitido'),(40,'consultar',6,2,'Permitido'),(45,'modificar',6,2,'Permitido'),(50,'incluir',6,2,'Permitido'),(55,'eliminar',6,2,'Permitido'),(60,'reportar',6,2,'Permitido'),(65,'ingresar',6,3,'Permitido'),(70,'consultar',6,3,'Permitido'),(75,'modificar',6,3,'Permitido'),(80,'incluir',6,3,'Permitido'),(85,'eliminar',6,3,'Permitido'),(90,'reportar',6,3,'Permitido'),(95,'ingresar',6,4,'Permitido'),(100,'consultar',6,4,'Permitido'),(105,'modificar',6,4,'Permitido'),(110,'incluir',6,4,'Permitido'),(115,'eliminar',6,4,'Permitido'),(120,'reportar',6,4,'Permitido'),(125,'ingresar',6,5,'Permitido'),(130,'consultar',6,5,'Permitido'),(135,'modificar',6,5,'Permitido'),(140,'incluir',6,5,'Permitido'),(145,'eliminar',6,5,'Permitido'),(150,'reportar',6,5,'Permitido'),(155,'ingresar',6,6,'Permitido'),(160,'consultar',6,6,'Permitido'),(165,'modificar',6,6,'Permitido'),(170,'incluir',6,6,'Permitido'),(175,'eliminar',6,6,'Permitido'),(180,'reportar',6,6,'Permitido'),(185,'ingresar',6,7,'Permitido'),(190,'consultar',6,7,'Permitido'),(195,'modificar',6,7,'Permitido'),(200,'incluir',6,7,'Permitido'),(205,'eliminar',6,7,'Permitido'),(210,'reportar',6,7,'Permitido'),(215,'ingresar',6,8,'Permitido'),(220,'consultar',6,8,'Permitido'),(225,'modificar',6,8,'Permitido'),(230,'incluir',6,8,'Permitido'),(235,'eliminar',6,8,'Permitido'),(240,'reportar',6,8,'Permitido'),(245,'ingresar',6,9,'Permitido'),(250,'consultar',6,9,'Permitido'),(255,'modificar',6,9,'Permitido'),(260,'incluir',6,9,'Permitido'),(265,'eliminar',6,9,'Permitido'),(270,'reportar',6,9,'Permitido'),(275,'ingresar',6,10,'Permitido'),(280,'consultar',6,10,'Permitido'),(285,'modificar',6,10,'Permitido'),(290,'incluir',6,10,'Permitido'),(295,'eliminar',6,10,'Permitido'),(300,'reportar',6,10,'Permitido'),(305,'ingresar',6,11,'Permitido'),(310,'consultar',6,11,'Permitido'),(315,'modificar',6,11,'Permitido'),(320,'incluir',6,11,'Permitido'),(325,'eliminar',6,11,'Permitido'),(330,'reportar',6,11,'Permitido'),(335,'ingresar',6,12,'Permitido'),(340,'consultar',6,12,'Permitido'),(345,'modificar',6,12,'Permitido'),(350,'incluir',6,12,'Permitido'),(355,'eliminar',6,12,'Permitido'),(360,'reportar',6,12,'Permitido'),(365,'ingresar',6,13,'Permitido'),(370,'consultar',6,13,'Permitido'),(375,'modificar',6,13,'Permitido'),(380,'incluir',6,13,'Permitido'),(385,'eliminar',6,13,'Permitido'),(390,'reportar',6,13,'Permitido'),(395,'ingresar',6,14,'Permitido'),(400,'consultar',6,14,'Permitido'),(405,'modificar',6,14,'Permitido'),(410,'incluir',6,14,'Permitido'),(415,'eliminar',6,14,'Permitido'),(420,'reportar',6,14,'Permitido'),(425,'ingresar',6,15,'Permitido'),(430,'consultar',6,15,'Permitido'),(435,'modificar',6,15,'Permitido'),(440,'incluir',6,15,'Permitido'),(445,'eliminar',6,15,'Permitido'),(450,'reportar',6,15,'Permitido'),(455,'ingresar',6,16,'Permitido'),(460,'consultar',6,16,'Permitido'),(465,'modificar',6,16,'Permitido'),(470,'incluir',6,16,'Permitido'),(475,'eliminar',6,16,'Permitido'),(480,'reportar',6,16,'Permitido'),(485,'ingresar',6,17,'Permitido'),(490,'consultar',6,17,'Permitido'),(495,'modificar',6,17,'Permitido'),(500,'incluir',6,17,'Permitido'),(505,'eliminar',6,17,'Permitido'),(510,'reportar',6,17,'Permitido'),(515,'ingresar',6,18,'Permitido'),(520,'consultar',6,18,'Permitido'),(525,'modificar',6,18,'Permitido'),(530,'incluir',6,18,'Permitido'),(535,'eliminar',6,18,'Permitido'),(540,'reportar',6,18,'Permitido'),(545,'ingresar',6,19,'Permitido'),(550,'consultar',6,19,'Permitido'),(555,'modificar',6,19,'Permitido'),(560,'incluir',6,19,'Permitido'),(565,'eliminar',6,19,'Permitido'),(570,'reportar',6,19,'Permitido'),(575,'ingresar',6,20,'Permitido'),(580,'consultar',6,20,'Permitido'),(585,'modificar',6,20,'Permitido'),(590,'incluir',6,20,'Permitido'),(595,'eliminar',6,20,'Permitido'),(600,'reportar',6,20,'Permitido'),(10413,'ingresar',6,21,'Permitido'),(10414,'ingresar',6,22,'Permitido'),(10415,'ingresar',6,23,'Permitido'),(10416,'consultar',6,21,'Permitido'),(10417,'consultar',6,22,'Permitido'),(10418,'consultar',6,23,'Permitido'),(10419,'modificar',6,21,'Permitido'),(10420,'modificar',6,22,'Permitido'),(10421,'modificar',6,23,'Permitido'),(10422,'incluir',6,21,'Permitido'),(10423,'incluir',6,22,'Permitido'),(10424,'incluir',6,23,'Permitido'),(10425,'eliminar',6,21,'Permitido'),(10426,'eliminar',6,22,'Permitido'),(10427,'eliminar',6,23,'Permitido'),(10428,'generar reporte',6,21,'Permitido'),(10429,'generar reporte',6,22,'Permitido'),(10430,'generar reporte',6,23,'Permitido'),(10492,'ingresar',6,1,''),(10493,'consultar',6,1,''),(10494,'modificar',6,1,''),(10495,'incluir',6,1,''),(10496,'eliminar',6,1,''),(10497,'generar reporte',6,1,''),(10528,'ingresar',6,2,''),(10529,'consultar',6,2,''),(10530,'modificar',6,2,''),(10531,'incluir',6,2,''),(10532,'eliminar',6,2,''),(10533,'generar reporte',6,2,''),(10564,'ingresar',6,3,''),(10565,'consultar',6,3,''),(10566,'modificar',6,3,''),(10567,'incluir',6,3,''),(10568,'eliminar',6,3,''),(10569,'generar reporte',6,3,''),(10600,'ingresar',6,4,''),(10601,'consultar',6,4,''),(10602,'modificar',6,4,''),(10603,'incluir',6,4,''),(10604,'eliminar',6,4,''),(10605,'generar reporte',6,4,''),(10636,'ingresar',6,5,''),(10637,'consultar',6,5,''),(10638,'modificar',6,5,''),(10639,'incluir',6,5,''),(10640,'eliminar',6,5,''),(10641,'generar reporte',6,5,''),(10672,'ingresar',6,6,''),(10673,'consultar',6,6,''),(10674,'modificar',6,6,''),(10675,'incluir',6,6,''),(10676,'eliminar',6,6,''),(10677,'generar reporte',6,6,''),(10708,'ingresar',6,7,''),(10709,'consultar',6,7,''),(10710,'modificar',6,7,''),(10711,'incluir',6,7,''),(10712,'eliminar',6,7,''),(10713,'generar reporte',6,7,''),(10744,'ingresar',6,8,''),(10745,'consultar',6,8,''),(10746,'modificar',6,8,''),(10747,'incluir',6,8,''),(10748,'eliminar',6,8,''),(10749,'generar reporte',6,8,''),(10780,'ingresar',6,9,''),(10781,'consultar',6,9,''),(10782,'modificar',6,9,''),(10783,'incluir',6,9,''),(10784,'eliminar',6,9,''),(10785,'generar reporte',6,9,''),(10816,'ingresar',6,10,''),(10817,'consultar',6,10,''),(10818,'modificar',6,10,''),(10819,'incluir',6,10,''),(10820,'eliminar',6,10,''),(10821,'generar reporte',6,10,''),(10852,'ingresar',6,11,''),(10853,'consultar',6,11,''),(10854,'modificar',6,11,''),(10855,'incluir',6,11,''),(10856,'eliminar',6,11,''),(10857,'generar reporte',6,11,''),(10888,'ingresar',6,12,''),(10889,'consultar',6,12,''),(10890,'modificar',6,12,''),(10891,'incluir',6,12,''),(10892,'eliminar',6,12,''),(10893,'generar reporte',6,12,''),(10924,'ingresar',6,13,''),(10925,'consultar',6,13,''),(10926,'modificar',6,13,''),(10927,'incluir',6,13,''),(10928,'eliminar',6,13,''),(10929,'generar reporte',6,13,''),(10960,'ingresar',6,14,''),(10961,'consultar',6,14,''),(10962,'modificar',6,14,''),(10963,'incluir',6,14,''),(10964,'eliminar',6,14,''),(10965,'generar reporte',6,14,''),(10996,'ingresar',6,15,''),(10997,'consultar',6,15,''),(10998,'modificar',6,15,''),(10999,'incluir',6,15,''),(11000,'eliminar',6,15,''),(11001,'generar reporte',6,15,''),(11032,'ingresar',6,16,''),(11033,'consultar',6,16,''),(11034,'modificar',6,16,''),(11035,'incluir',6,16,''),(11036,'eliminar',6,16,''),(11037,'generar reporte',6,16,''),(11068,'ingresar',6,17,''),(11069,'consultar',6,17,''),(11070,'modificar',6,17,''),(11071,'incluir',6,17,''),(11072,'eliminar',6,17,''),(11073,'generar reporte',6,17,''),(11104,'ingresar',6,18,''),(11105,'consultar',6,18,''),(11106,'modificar',6,18,''),(11107,'incluir',6,18,''),(11108,'eliminar',6,18,''),(11109,'generar reporte',6,18,''),(11140,'ingresar',6,19,''),(11141,'consultar',6,19,''),(11142,'modificar',6,19,''),(11143,'incluir',6,19,''),(11144,'eliminar',6,19,''),(11145,'generar reporte',6,19,''),(11176,'ingresar',6,20,''),(11177,'consultar',6,20,''),(11178,'modificar',6,20,''),(11179,'incluir',6,20,''),(11180,'eliminar',6,20,''),(11181,'generar reporte',6,20,''),(11248,'ingresar',6,22,''),(11249,'consultar',6,22,''),(11250,'modificar',6,22,''),(11251,'incluir',6,22,''),(11252,'eliminar',6,22,''),(11253,'generar reporte',6,22,''),(11284,'ingresar',6,23,''),(11285,'consultar',6,23,''),(11286,'modificar',6,23,''),(11287,'incluir',6,23,''),(11288,'eliminar',6,23,''),(11289,'generar reporte',6,23,''),(12814,'ingresar',1,1,'No Permitido'),(12815,'consultar',1,1,'No Permitido'),(12816,'incluir',1,1,'No Permitido'),(12817,'modificar',1,1,'No Permitido'),(12818,'eliminar',1,1,'No Permitido'),(12819,'generar reporte',1,1,'No Permitido'),(12820,'ingresar',1,2,'No Permitido'),(12821,'consultar',1,2,'No Permitido'),(12822,'incluir',1,2,'No Permitido'),(12823,'modificar',1,2,'No Permitido'),(12824,'eliminar',1,2,'No Permitido'),(12825,'generar reporte',1,2,'No Permitido'),(12826,'ingresar',1,3,'No Permitido'),(12827,'consultar',1,3,'No Permitido'),(12828,'incluir',1,3,'No Permitido'),(12829,'modificar',1,3,'No Permitido'),(12830,'eliminar',1,3,'No Permitido'),(12831,'generar reporte',1,3,'No Permitido'),(12832,'ingresar',1,4,'No Permitido'),(12833,'consultar',1,4,'No Permitido'),(12834,'incluir',1,4,'No Permitido'),(12835,'modificar',1,4,'No Permitido'),(12836,'eliminar',1,4,'No Permitido'),(12837,'generar reporte',1,4,'No Permitido'),(12838,'ingresar',1,5,'No Permitido'),(12839,'consultar',1,5,'No Permitido'),(12840,'incluir',1,5,'No Permitido'),(12841,'modificar',1,5,'No Permitido'),(12842,'eliminar',1,5,'No Permitido'),(12843,'generar reporte',1,5,'No Permitido'),(12844,'ingresar',1,6,'No Permitido'),(12845,'consultar',1,6,'No Permitido'),(12846,'incluir',1,6,'No Permitido'),(12847,'modificar',1,6,'No Permitido'),(12848,'eliminar',1,6,'No Permitido'),(12849,'generar reporte',1,6,'No Permitido'),(12850,'ingresar',1,7,'No Permitido'),(12851,'consultar',1,7,'No Permitido'),(12852,'incluir',1,7,'No Permitido'),(12853,'modificar',1,7,'No Permitido'),(12854,'eliminar',1,7,'No Permitido'),(12855,'generar reporte',1,7,'No Permitido'),(12856,'ingresar',1,8,'No Permitido'),(12857,'consultar',1,8,'No Permitido'),(12858,'incluir',1,8,'No Permitido'),(12859,'modificar',1,8,'No Permitido'),(12860,'eliminar',1,8,'No Permitido'),(12861,'generar reporte',1,8,'No Permitido'),(12862,'ingresar',1,9,'No Permitido'),(12863,'consultar',1,9,'No Permitido'),(12864,'incluir',1,9,'No Permitido'),(12865,'modificar',1,9,'No Permitido'),(12866,'eliminar',1,9,'No Permitido'),(12867,'generar reporte',1,9,'No Permitido'),(12868,'ingresar',1,10,'No Permitido'),(12869,'consultar',1,10,'No Permitido'),(12870,'incluir',1,10,'No Permitido'),(12871,'modificar',1,10,'No Permitido'),(12872,'eliminar',1,10,'No Permitido'),(12873,'generar reporte',1,10,'No Permitido'),(12874,'ingresar',1,11,'No Permitido'),(12875,'consultar',1,11,'No Permitido'),(12876,'incluir',1,11,'No Permitido'),(12877,'modificar',1,11,'No Permitido'),(12878,'eliminar',1,11,'No Permitido'),(12879,'generar reporte',1,11,'No Permitido'),(12880,'ingresar',1,12,'No Permitido'),(12881,'consultar',1,12,'No Permitido'),(12882,'incluir',1,12,'No Permitido'),(12883,'modificar',1,12,'No Permitido'),(12884,'eliminar',1,12,'No Permitido'),(12885,'generar reporte',1,12,'No Permitido'),(12886,'ingresar',1,13,'No Permitido'),(12887,'consultar',1,13,'No Permitido'),(12888,'incluir',1,13,'No Permitido'),(12889,'modificar',1,13,'No Permitido'),(12890,'eliminar',1,13,'No Permitido'),(12891,'generar reporte',1,13,'No Permitido'),(12892,'ingresar',1,14,'No Permitido'),(12893,'consultar',1,14,'No Permitido'),(12894,'incluir',1,14,'No Permitido'),(12895,'modificar',1,14,'No Permitido'),(12896,'eliminar',1,14,'No Permitido'),(12897,'generar reporte',1,14,'No Permitido'),(12898,'ingresar',1,15,'No Permitido'),(12899,'consultar',1,15,'No Permitido'),(12900,'incluir',1,15,'No Permitido'),(12901,'modificar',1,15,'No Permitido'),(12902,'eliminar',1,15,'No Permitido'),(12903,'generar reporte',1,15,'No Permitido'),(12904,'ingresar',1,16,'No Permitido'),(12905,'consultar',1,16,'No Permitido'),(12906,'incluir',1,16,'No Permitido'),(12907,'modificar',1,16,'No Permitido'),(12908,'eliminar',1,16,'No Permitido'),(12909,'generar reporte',1,16,'No Permitido'),(12910,'ingresar',1,17,'No Permitido'),(12911,'consultar',1,17,'No Permitido'),(12912,'incluir',1,17,'No Permitido'),(12913,'modificar',1,17,'No Permitido'),(12914,'eliminar',1,17,'No Permitido'),(12915,'generar reporte',1,17,'No Permitido'),(12916,'ingresar',1,18,'No Permitido'),(12917,'consultar',1,18,'No Permitido'),(12918,'incluir',1,18,'No Permitido'),(12919,'modificar',1,18,'No Permitido'),(12920,'eliminar',1,18,'No Permitido'),(12921,'generar reporte',1,18,'No Permitido'),(12922,'ingresar',1,19,'No Permitido'),(12923,'consultar',1,19,'No Permitido'),(12924,'incluir',1,19,'No Permitido'),(12925,'modificar',1,19,'No Permitido'),(12926,'eliminar',1,19,'No Permitido'),(12927,'generar reporte',1,19,'No Permitido'),(12928,'ingresar',1,20,'No Permitido'),(12929,'consultar',1,20,'No Permitido'),(12930,'incluir',1,20,'No Permitido'),(12931,'modificar',1,20,'No Permitido'),(12932,'eliminar',1,20,'No Permitido'),(12933,'generar reporte',1,20,'No Permitido'),(12934,'ingresar',1,21,'Permitido'),(12935,'consultar',1,21,'Permitido'),(12936,'incluir',1,21,'Permitido'),(12937,'modificar',1,21,'Permitido'),(12938,'eliminar',1,21,'Permitido'),(12939,'generar reporte',1,21,'No Permitido'),(12940,'ingresar',1,22,'Permitido'),(12941,'consultar',1,22,'Permitido'),(12942,'incluir',1,22,'Permitido'),(12943,'modificar',1,22,'Permitido'),(12944,'eliminar',1,22,'Permitido'),(12945,'generar reporte',1,22,'No Permitido'),(12946,'ingresar',1,23,'Permitido'),(12947,'consultar',1,23,'Permitido'),(12948,'incluir',1,23,'Permitido'),(12949,'modificar',1,23,'Permitido'),(12950,'eliminar',1,23,'Permitido'),(12951,'generar reporte',1,23,'No Permitido'),(12952,'ingresar',2,1,'Permitido'),(12953,'consultar',2,1,'Permitido'),(12954,'incluir',2,1,'Permitido'),(12955,'modificar',2,1,'Permitido'),(12956,'eliminar',2,1,'Permitido'),(12957,'generar reporte',2,1,'Permitido'),(12958,'ingresar',2,2,'No Permitido'),(12959,'consultar',2,2,'No Permitido'),(12960,'incluir',2,2,'No Permitido'),(12961,'modificar',2,2,'No Permitido'),(12962,'eliminar',2,2,'No Permitido'),(12963,'generar reporte',2,2,'No Permitido'),(12964,'ingresar',2,3,'No Permitido'),(12965,'consultar',2,3,'No Permitido'),(12966,'incluir',2,3,'No Permitido'),(12967,'modificar',2,3,'No Permitido'),(12968,'eliminar',2,3,'No Permitido'),(12969,'generar reporte',2,3,'No Permitido'),(12970,'ingresar',2,4,'No Permitido'),(12971,'consultar',2,4,'No Permitido'),(12972,'incluir',2,4,'No Permitido'),(12973,'modificar',2,4,'No Permitido'),(12974,'eliminar',2,4,'No Permitido'),(12975,'generar reporte',2,4,'No Permitido'),(12976,'ingresar',2,5,'No Permitido'),(12977,'consultar',2,5,'No Permitido'),(12978,'incluir',2,5,'No Permitido'),(12979,'modificar',2,5,'No Permitido'),(12980,'eliminar',2,5,'No Permitido'),(12981,'generar reporte',2,5,'No Permitido'),(12982,'ingresar',2,6,'No Permitido'),(12983,'consultar',2,6,'No Permitido'),(12984,'incluir',2,6,'No Permitido'),(12985,'modificar',2,6,'No Permitido'),(12986,'eliminar',2,6,'No Permitido'),(12987,'generar reporte',2,6,'No Permitido'),(12988,'ingresar',2,7,'No Permitido'),(12989,'consultar',2,7,'No Permitido'),(12990,'incluir',2,7,'No Permitido'),(12991,'modificar',2,7,'No Permitido'),(12992,'eliminar',2,7,'No Permitido'),(12993,'generar reporte',2,7,'No Permitido'),(12994,'ingresar',2,8,'No Permitido'),(12995,'consultar',2,8,'No Permitido'),(12996,'incluir',2,8,'No Permitido'),(12997,'modificar',2,8,'No Permitido'),(12998,'eliminar',2,8,'No Permitido'),(12999,'generar reporte',2,8,'No Permitido'),(13000,'ingresar',2,9,'No Permitido'),(13001,'consultar',2,9,'No Permitido'),(13002,'incluir',2,9,'No Permitido'),(13003,'modificar',2,9,'No Permitido'),(13004,'eliminar',2,9,'No Permitido'),(13005,'generar reporte',2,9,'No Permitido'),(13006,'ingresar',2,10,'No Permitido'),(13007,'consultar',2,10,'No Permitido'),(13008,'incluir',2,10,'No Permitido'),(13009,'modificar',2,10,'No Permitido'),(13010,'eliminar',2,10,'No Permitido'),(13011,'generar reporte',2,10,'No Permitido'),(13012,'ingresar',2,11,'No Permitido'),(13013,'consultar',2,11,'No Permitido'),(13014,'incluir',2,11,'No Permitido'),(13015,'modificar',2,11,'No Permitido'),(13016,'eliminar',2,11,'No Permitido'),(13017,'generar reporte',2,11,'No Permitido'),(13018,'ingresar',2,12,'No Permitido'),(13019,'consultar',2,12,'No Permitido'),(13020,'incluir',2,12,'No Permitido'),(13021,'modificar',2,12,'No Permitido'),(13022,'eliminar',2,12,'No Permitido'),(13023,'generar reporte',2,12,'No Permitido'),(13024,'ingresar',2,13,'No Permitido'),(13025,'consultar',2,13,'No Permitido'),(13026,'incluir',2,13,'No Permitido'),(13027,'modificar',2,13,'No Permitido'),(13028,'eliminar',2,13,'No Permitido'),(13029,'generar reporte',2,13,'No Permitido'),(13030,'ingresar',2,14,'No Permitido'),(13031,'consultar',2,14,'No Permitido'),(13032,'incluir',2,14,'No Permitido'),(13033,'modificar',2,14,'No Permitido'),(13034,'eliminar',2,14,'No Permitido'),(13035,'generar reporte',2,14,'No Permitido'),(13036,'ingresar',2,15,'No Permitido'),(13037,'consultar',2,15,'No Permitido'),(13038,'incluir',2,15,'No Permitido'),(13039,'modificar',2,15,'No Permitido'),(13040,'eliminar',2,15,'No Permitido'),(13041,'generar reporte',2,15,'No Permitido'),(13042,'ingresar',2,16,'No Permitido'),(13043,'consultar',2,16,'No Permitido'),(13044,'incluir',2,16,'No Permitido'),(13045,'modificar',2,16,'No Permitido'),(13046,'eliminar',2,16,'No Permitido'),(13047,'generar reporte',2,16,'No Permitido'),(13048,'ingresar',2,17,'No Permitido'),(13049,'consultar',2,17,'No Permitido'),(13050,'incluir',2,17,'No Permitido'),(13051,'modificar',2,17,'No Permitido'),(13052,'eliminar',2,17,'No Permitido'),(13053,'generar reporte',2,17,'No Permitido'),(13054,'ingresar',2,18,'No Permitido'),(13055,'consultar',2,18,'No Permitido'),(13056,'incluir',2,18,'No Permitido'),(13057,'modificar',2,18,'No Permitido'),(13058,'eliminar',2,18,'No Permitido'),(13059,'generar reporte',2,18,'No Permitido'),(13060,'ingresar',2,19,'No Permitido'),(13061,'consultar',2,19,'No Permitido'),(13062,'incluir',2,19,'No Permitido'),(13063,'modificar',2,19,'No Permitido'),(13064,'eliminar',2,19,'No Permitido'),(13065,'generar reporte',2,19,'No Permitido'),(13066,'ingresar',2,20,'No Permitido'),(13067,'consultar',2,20,'No Permitido'),(13068,'incluir',2,20,'No Permitido'),(13069,'modificar',2,20,'No Permitido'),(13070,'eliminar',2,20,'No Permitido'),(13071,'generar reporte',2,20,'No Permitido'),(13072,'ingresar',2,21,'Permitido'),(13073,'consultar',2,21,'Permitido'),(13074,'incluir',2,21,'Permitido'),(13075,'modificar',2,21,'Permitido'),(13076,'eliminar',2,21,'Permitido'),(13077,'generar reporte',2,21,'No Permitido'),(13078,'ingresar',2,22,'Permitido'),(13079,'consultar',2,22,'Permitido'),(13080,'incluir',2,22,'Permitido'),(13081,'modificar',2,22,'Permitido'),(13082,'eliminar',2,22,'Permitido'),(13083,'generar reporte',2,22,'No Permitido'),(13084,'ingresar',2,23,'Permitido'),(13085,'consultar',2,23,'Permitido'),(13086,'incluir',2,23,'Permitido'),(13087,'modificar',2,23,'Permitido'),(13088,'eliminar',2,23,'Permitido'),(13089,'generar reporte',2,23,'No Permitido'),(13090,'ingresar',3,1,'No Permitido'),(13091,'consultar',3,1,'No Permitido'),(13092,'incluir',3,1,'No Permitido'),(13093,'modificar',3,1,'No Permitido'),(13094,'eliminar',3,1,'No Permitido'),(13095,'generar reporte',3,1,'No Permitido'),(13096,'ingresar',3,2,'No Permitido'),(13097,'consultar',3,2,'No Permitido'),(13098,'incluir',3,2,'No Permitido'),(13099,'modificar',3,2,'No Permitido'),(13100,'eliminar',3,2,'No Permitido'),(13101,'generar reporte',3,2,'No Permitido'),(13102,'ingresar',3,3,'No Permitido'),(13103,'consultar',3,3,'No Permitido'),(13104,'incluir',3,3,'No Permitido'),(13105,'modificar',3,3,'No Permitido'),(13106,'eliminar',3,3,'No Permitido'),(13107,'generar reporte',3,3,'No Permitido'),(13108,'ingresar',3,4,'No Permitido'),(13109,'consultar',3,4,'No Permitido'),(13110,'incluir',3,4,'No Permitido'),(13111,'modificar',3,4,'No Permitido'),(13112,'eliminar',3,4,'No Permitido'),(13113,'generar reporte',3,4,'No Permitido'),(13114,'ingresar',3,5,'No Permitido'),(13115,'consultar',3,5,'No Permitido'),(13116,'incluir',3,5,'No Permitido'),(13117,'modificar',3,5,'No Permitido'),(13118,'eliminar',3,5,'No Permitido'),(13119,'generar reporte',3,5,'No Permitido'),(13120,'ingresar',3,6,'No Permitido'),(13121,'consultar',3,6,'No Permitido'),(13122,'incluir',3,6,'No Permitido'),(13123,'modificar',3,6,'No Permitido'),(13124,'eliminar',3,6,'No Permitido'),(13125,'generar reporte',3,6,'No Permitido'),(13126,'ingresar',3,7,'No Permitido'),(13127,'consultar',3,7,'No Permitido'),(13128,'incluir',3,7,'No Permitido'),(13129,'modificar',3,7,'No Permitido'),(13130,'eliminar',3,7,'No Permitido'),(13131,'generar reporte',3,7,'No Permitido'),(13132,'ingresar',3,8,'No Permitido'),(13133,'consultar',3,8,'No Permitido'),(13134,'incluir',3,8,'No Permitido'),(13135,'modificar',3,8,'No Permitido'),(13136,'eliminar',3,8,'No Permitido'),(13137,'generar reporte',3,8,'No Permitido'),(13138,'ingresar',3,9,'No Permitido'),(13139,'consultar',3,9,'No Permitido'),(13140,'incluir',3,9,'No Permitido'),(13141,'modificar',3,9,'No Permitido'),(13142,'eliminar',3,9,'No Permitido'),(13143,'generar reporte',3,9,'No Permitido'),(13144,'ingresar',3,10,'Permitido'),(13145,'consultar',3,10,'Permitido'),(13146,'incluir',3,10,'No Permitido'),(13147,'modificar',3,10,'No Permitido'),(13148,'eliminar',3,10,'No Permitido'),(13149,'generar reporte',3,10,'No Permitido'),(13150,'ingresar',3,11,'Permitido'),(13151,'consultar',3,11,'Permitido'),(13152,'incluir',3,11,'Permitido'),(13153,'modificar',3,11,'Permitido'),(13154,'eliminar',3,11,'Permitido'),(13155,'generar reporte',3,11,'No Permitido'),(13156,'ingresar',3,12,'Permitido'),(13157,'consultar',3,12,'Permitido'),(13158,'incluir',3,12,'No Permitido'),(13159,'modificar',3,12,'No Permitido'),(13160,'eliminar',3,12,'No Permitido'),(13161,'generar reporte',3,12,'No Permitido'),(13162,'ingresar',3,13,'Permitido'),(13163,'consultar',3,13,'Permitido'),(13164,'incluir',3,13,'No Permitido'),(13165,'modificar',3,13,'No Permitido'),(13166,'eliminar',3,13,'No Permitido'),(13167,'generar reporte',3,13,'No Permitido'),(13168,'ingresar',3,14,'No Permitido'),(13169,'consultar',3,14,'No Permitido'),(13170,'incluir',3,14,'No Permitido'),(13171,'modificar',3,14,'No Permitido'),(13172,'eliminar',3,14,'No Permitido'),(13173,'generar reporte',3,14,'No Permitido'),(13174,'ingresar',3,15,'No Permitido'),(13175,'consultar',3,15,'No Permitido'),(13176,'incluir',3,15,'No Permitido'),(13177,'modificar',3,15,'No Permitido'),(13178,'eliminar',3,15,'No Permitido'),(13179,'generar reporte',3,15,'No Permitido'),(13180,'ingresar',3,16,'No Permitido'),(13181,'consultar',3,16,'No Permitido'),(13182,'incluir',3,16,'No Permitido'),(13183,'modificar',3,16,'No Permitido'),(13184,'eliminar',3,16,'No Permitido'),(13185,'generar reporte',3,16,'No Permitido'),(13186,'ingresar',3,17,'No Permitido'),(13187,'consultar',3,17,'No Permitido'),(13188,'incluir',3,17,'No Permitido'),(13189,'modificar',3,17,'No Permitido'),(13190,'eliminar',3,17,'No Permitido'),(13191,'generar reporte',3,17,'No Permitido'),(13192,'ingresar',3,18,'No Permitido'),(13193,'consultar',3,18,'No Permitido'),(13194,'incluir',3,18,'No Permitido'),(13195,'modificar',3,18,'No Permitido'),(13196,'eliminar',3,18,'No Permitido'),(13197,'generar reporte',3,18,'No Permitido'),(13198,'ingresar',3,19,'No Permitido'),(13199,'consultar',3,19,'No Permitido'),(13200,'incluir',3,19,'No Permitido'),(13201,'modificar',3,19,'No Permitido'),(13202,'eliminar',3,19,'No Permitido'),(13203,'generar reporte',3,19,'No Permitido'),(13204,'ingresar',3,20,'No Permitido'),(13205,'consultar',3,20,'No Permitido'),(13206,'incluir',3,20,'No Permitido'),(13207,'modificar',3,20,'No Permitido'),(13208,'eliminar',3,20,'No Permitido'),(13209,'generar reporte',3,20,'No Permitido'),(13210,'ingresar',3,21,'No Permitido'),(13211,'consultar',3,21,'No Permitido'),(13212,'incluir',3,21,'No Permitido'),(13213,'modificar',3,21,'No Permitido'),(13214,'eliminar',3,21,'No Permitido'),(13215,'generar reporte',3,21,'No Permitido'),(13216,'ingresar',3,22,'Permitido'),(13217,'consultar',3,22,'Permitido'),(13218,'incluir',3,22,'Permitido'),(13219,'modificar',3,22,'Permitido'),(13220,'eliminar',3,22,'Permitido'),(13221,'generar reporte',3,22,'No Permitido'),(13222,'ingresar',3,23,'Permitido'),(13223,'consultar',3,23,'Permitido'),(13224,'incluir',3,23,'Permitido'),(13225,'modificar',3,23,'Permitido'),(13226,'eliminar',3,23,'Permitido'),(13227,'generar reporte',3,23,'No Permitido'),(13228,'ingresar',4,1,'No Permitido'),(13229,'consultar',4,1,'No Permitido'),(13230,'incluir',4,1,'No Permitido'),(13231,'modificar',4,1,'No Permitido'),(13232,'eliminar',4,1,'No Permitido'),(13233,'generar reporte',4,1,'No Permitido'),(13234,'ingresar',4,2,'No Permitido'),(13235,'consultar',4,2,'No Permitido'),(13236,'incluir',4,2,'No Permitido'),(13237,'modificar',4,2,'No Permitido'),(13238,'eliminar',4,2,'No Permitido'),(13239,'generar reporte',4,2,'No Permitido'),(13240,'ingresar',4,3,'No Permitido'),(13241,'consultar',4,3,'No Permitido'),(13242,'incluir',4,3,'No Permitido'),(13243,'modificar',4,3,'No Permitido'),(13244,'eliminar',4,3,'No Permitido'),(13245,'generar reporte',4,3,'No Permitido'),(13246,'ingresar',4,4,'No Permitido'),(13247,'consultar',4,4,'No Permitido'),(13248,'incluir',4,4,'No Permitido'),(13249,'modificar',4,4,'No Permitido'),(13250,'eliminar',4,4,'No Permitido'),(13251,'generar reporte',4,4,'No Permitido'),(13252,'ingresar',4,5,'No Permitido'),(13253,'consultar',4,5,'No Permitido'),(13254,'incluir',4,5,'No Permitido'),(13255,'modificar',4,5,'No Permitido'),(13256,'eliminar',4,5,'No Permitido'),(13257,'generar reporte',4,5,'No Permitido'),(13258,'ingresar',4,6,'No Permitido'),(13259,'consultar',4,6,'No Permitido'),(13260,'incluir',4,6,'No Permitido'),(13261,'modificar',4,6,'No Permitido'),(13262,'eliminar',4,6,'No Permitido'),(13263,'generar reporte',4,6,'No Permitido'),(13264,'ingresar',4,7,'No Permitido'),(13265,'consultar',4,7,'No Permitido'),(13266,'incluir',4,7,'No Permitido'),(13267,'modificar',4,7,'No Permitido'),(13268,'eliminar',4,7,'No Permitido'),(13269,'generar reporte',4,7,'No Permitido'),(13270,'ingresar',4,8,'No Permitido'),(13271,'consultar',4,8,'No Permitido'),(13272,'incluir',4,8,'No Permitido'),(13273,'modificar',4,8,'No Permitido'),(13274,'eliminar',4,8,'No Permitido'),(13275,'generar reporte',4,8,'No Permitido'),(13276,'ingresar',4,9,'No Permitido'),(13277,'consultar',4,9,'No Permitido'),(13278,'incluir',4,9,'No Permitido'),(13279,'modificar',4,9,'No Permitido'),(13280,'eliminar',4,9,'No Permitido'),(13281,'generar reporte',4,9,'No Permitido'),(13282,'ingresar',4,10,'No Permitido'),(13283,'consultar',4,10,'No Permitido'),(13284,'incluir',4,10,'No Permitido'),(13285,'modificar',4,10,'No Permitido'),(13286,'eliminar',4,10,'No Permitido'),(13287,'generar reporte',4,10,'No Permitido'),(13288,'ingresar',4,11,'No Permitido'),(13289,'consultar',4,11,'No Permitido'),(13290,'incluir',4,11,'No Permitido'),(13291,'modificar',4,11,'No Permitido'),(13292,'eliminar',4,11,'No Permitido'),(13293,'generar reporte',4,11,'No Permitido'),(13294,'ingresar',4,12,'No Permitido'),(13295,'consultar',4,12,'No Permitido'),(13296,'incluir',4,12,'No Permitido'),(13297,'modificar',4,12,'No Permitido'),(13298,'eliminar',4,12,'No Permitido'),(13299,'generar reporte',4,12,'No Permitido'),(13300,'ingresar',4,13,'No Permitido'),(13301,'consultar',4,13,'No Permitido'),(13302,'incluir',4,13,'No Permitido'),(13303,'modificar',4,13,'No Permitido'),(13304,'eliminar',4,13,'No Permitido'),(13305,'generar reporte',4,13,'No Permitido'),(13306,'ingresar',4,14,'No Permitido'),(13307,'consultar',4,14,'No Permitido'),(13308,'incluir',4,14,'No Permitido'),(13309,'modificar',4,14,'No Permitido'),(13310,'eliminar',4,14,'No Permitido'),(13311,'generar reporte',4,14,'No Permitido'),(13312,'ingresar',4,15,'No Permitido'),(13313,'consultar',4,15,'No Permitido'),(13314,'incluir',4,15,'No Permitido'),(13315,'modificar',4,15,'No Permitido'),(13316,'eliminar',4,15,'No Permitido'),(13317,'generar reporte',4,15,'No Permitido'),(13318,'ingresar',4,16,'No Permitido'),(13319,'consultar',4,16,'No Permitido'),(13320,'incluir',4,16,'No Permitido'),(13321,'modificar',4,16,'No Permitido'),(13322,'eliminar',4,16,'No Permitido'),(13323,'generar reporte',4,16,'No Permitido'),(13324,'ingresar',4,17,'No Permitido'),(13325,'consultar',4,17,'No Permitido'),(13326,'incluir',4,17,'No Permitido'),(13327,'modificar',4,17,'No Permitido'),(13328,'eliminar',4,17,'No Permitido'),(13329,'generar reporte',4,17,'No Permitido'),(13330,'ingresar',4,18,'No Permitido'),(13331,'consultar',4,18,'No Permitido'),(13332,'incluir',4,18,'No Permitido'),(13333,'modificar',4,18,'No Permitido'),(13334,'eliminar',4,18,'No Permitido'),(13335,'generar reporte',4,18,'No Permitido'),(13336,'ingresar',4,19,'No Permitido'),(13337,'consultar',4,19,'No Permitido'),(13338,'incluir',4,19,'No Permitido'),(13339,'modificar',4,19,'No Permitido'),(13340,'eliminar',4,19,'No Permitido'),(13341,'generar reporte',4,19,'No Permitido'),(13342,'ingresar',4,20,'No Permitido'),(13343,'consultar',4,20,'No Permitido'),(13344,'incluir',4,20,'No Permitido'),(13345,'modificar',4,20,'No Permitido'),(13346,'eliminar',4,20,'No Permitido'),(13347,'generar reporte',4,20,'No Permitido'),(13348,'ingresar',4,21,'Permitido'),(13349,'consultar',4,21,'Permitido'),(13350,'incluir',4,21,'Permitido'),(13351,'modificar',4,21,'Permitido'),(13352,'eliminar',4,21,'Permitido'),(13353,'generar reporte',4,21,'No Permitido'),(13354,'ingresar',4,22,'Permitido'),(13355,'consultar',4,22,'Permitido'),(13356,'incluir',4,22,'Permitido'),(13357,'modificar',4,22,'Permitido'),(13358,'eliminar',4,22,'Permitido'),(13359,'generar reporte',4,22,'No Permitido'),(13360,'ingresar',4,23,'Permitido'),(13361,'consultar',4,23,'Permitido'),(13362,'incluir',4,23,'Permitido'),(13363,'modificar',4,23,'Permitido'),(13364,'eliminar',4,23,'Permitido'),(13365,'generar reporte',4,23,'No Permitido'),(13366,'ingresar',7,1,'No Permitido'),(13367,'consultar',7,1,'No Permitido'),(13368,'incluir',7,1,'No Permitido'),(13369,'modificar',7,1,'No Permitido'),(13370,'eliminar',7,1,'No Permitido'),(13371,'generar reporte',7,1,'No Permitido'),(13372,'ingresar',7,2,'No Permitido'),(13373,'consultar',7,2,'No Permitido'),(13374,'incluir',7,2,'No Permitido'),(13375,'modificar',7,2,'No Permitido'),(13376,'eliminar',7,2,'No Permitido'),(13377,'generar reporte',7,2,'No Permitido'),(13378,'ingresar',7,3,'No Permitido'),(13379,'consultar',7,3,'No Permitido'),(13380,'incluir',7,3,'No Permitido'),(13381,'modificar',7,3,'No Permitido'),(13382,'eliminar',7,3,'No Permitido'),(13383,'generar reporte',7,3,'No Permitido'),(13384,'ingresar',7,4,'No Permitido'),(13385,'consultar',7,4,'No Permitido'),(13386,'incluir',7,4,'No Permitido'),(13387,'modificar',7,4,'No Permitido'),(13388,'eliminar',7,4,'No Permitido'),(13389,'generar reporte',7,4,'No Permitido'),(13390,'ingresar',7,5,'No Permitido'),(13391,'consultar',7,5,'No Permitido'),(13392,'incluir',7,5,'No Permitido'),(13393,'modificar',7,5,'No Permitido'),(13394,'eliminar',7,5,'No Permitido'),(13395,'generar reporte',7,5,'No Permitido'),(13396,'ingresar',7,6,'No Permitido'),(13397,'consultar',7,6,'No Permitido'),(13398,'incluir',7,6,'No Permitido'),(13399,'modificar',7,6,'No Permitido'),(13400,'eliminar',7,6,'No Permitido'),(13401,'generar reporte',7,6,'No Permitido'),(13402,'ingresar',7,7,'No Permitido'),(13403,'consultar',7,7,'No Permitido'),(13404,'incluir',7,7,'No Permitido'),(13405,'modificar',7,7,'No Permitido'),(13406,'eliminar',7,7,'No Permitido'),(13407,'generar reporte',7,7,'No Permitido'),(13408,'ingresar',7,8,'No Permitido'),(13409,'consultar',7,8,'No Permitido'),(13410,'incluir',7,8,'No Permitido'),(13411,'modificar',7,8,'No Permitido'),(13412,'eliminar',7,8,'No Permitido'),(13413,'generar reporte',7,8,'No Permitido'),(13414,'ingresar',7,9,'No Permitido'),(13415,'consultar',7,9,'No Permitido'),(13416,'incluir',7,9,'No Permitido'),(13417,'modificar',7,9,'No Permitido'),(13418,'eliminar',7,9,'No Permitido'),(13419,'generar reporte',7,9,'No Permitido'),(13420,'ingresar',7,10,'No Permitido'),(13421,'consultar',7,10,'No Permitido'),(13422,'incluir',7,10,'No Permitido'),(13423,'modificar',7,10,'No Permitido'),(13424,'eliminar',7,10,'No Permitido'),(13425,'generar reporte',7,10,'No Permitido'),(13426,'ingresar',7,11,'No Permitido'),(13427,'consultar',7,11,'No Permitido'),(13428,'incluir',7,11,'No Permitido'),(13429,'modificar',7,11,'No Permitido'),(13430,'eliminar',7,11,'No Permitido'),(13431,'generar reporte',7,11,'No Permitido'),(13432,'ingresar',7,12,'No Permitido'),(13433,'consultar',7,12,'No Permitido'),(13434,'incluir',7,12,'No Permitido'),(13435,'modificar',7,12,'No Permitido'),(13436,'eliminar',7,12,'No Permitido'),(13437,'generar reporte',7,12,'No Permitido'),(13438,'ingresar',7,13,'No Permitido'),(13439,'consultar',7,13,'No Permitido'),(13440,'incluir',7,13,'No Permitido'),(13441,'modificar',7,13,'No Permitido'),(13442,'eliminar',7,13,'No Permitido'),(13443,'generar reporte',7,13,'No Permitido'),(13444,'ingresar',7,14,'No Permitido'),(13445,'consultar',7,14,'No Permitido'),(13446,'incluir',7,14,'No Permitido'),(13447,'modificar',7,14,'No Permitido'),(13448,'eliminar',7,14,'No Permitido'),(13449,'generar reporte',7,14,'No Permitido'),(13450,'ingresar',7,15,'No Permitido'),(13451,'consultar',7,15,'No Permitido'),(13452,'incluir',7,15,'No Permitido'),(13453,'modificar',7,15,'No Permitido'),(13454,'eliminar',7,15,'No Permitido'),(13455,'generar reporte',7,15,'No Permitido'),(13456,'ingresar',7,16,'No Permitido'),(13457,'consultar',7,16,'No Permitido'),(13458,'incluir',7,16,'No Permitido'),(13459,'modificar',7,16,'No Permitido'),(13460,'eliminar',7,16,'No Permitido'),(13461,'generar reporte',7,16,'No Permitido'),(13462,'ingresar',7,17,'No Permitido'),(13463,'consultar',7,17,'No Permitido'),(13464,'incluir',7,17,'No Permitido'),(13465,'modificar',7,17,'No Permitido'),(13466,'eliminar',7,17,'No Permitido'),(13467,'generar reporte',7,17,'No Permitido'),(13468,'ingresar',7,18,'No Permitido'),(13469,'consultar',7,18,'No Permitido'),(13470,'incluir',7,18,'No Permitido'),(13471,'modificar',7,18,'No Permitido'),(13472,'eliminar',7,18,'No Permitido'),(13473,'generar reporte',7,18,'No Permitido'),(13474,'ingresar',7,19,'No Permitido'),(13475,'consultar',7,19,'No Permitido'),(13476,'incluir',7,19,'No Permitido'),(13477,'modificar',7,19,'No Permitido'),(13478,'eliminar',7,19,'No Permitido'),(13479,'generar reporte',7,19,'No Permitido'),(13480,'ingresar',7,20,'No Permitido'),(13481,'consultar',7,20,'No Permitido'),(13482,'incluir',7,20,'No Permitido'),(13483,'modificar',7,20,'No Permitido'),(13484,'eliminar',7,20,'No Permitido'),(13485,'generar reporte',7,20,'No Permitido'),(13486,'ingresar',7,21,'Permitido'),(13487,'consultar',7,21,'Permitido'),(13488,'incluir',7,21,'Permitido'),(13489,'modificar',7,21,'Permitido'),(13490,'eliminar',7,21,'Permitido'),(13491,'generar reporte',7,21,'No Permitido'),(13492,'ingresar',7,22,'Permitido'),(13493,'consultar',7,22,'Permitido'),(13494,'incluir',7,22,'Permitido'),(13495,'modificar',7,22,'Permitido'),(13496,'eliminar',7,22,'Permitido'),(13497,'generar reporte',7,22,'No Permitido'),(13498,'ingresar',7,23,'Permitido'),(13499,'consultar',7,23,'Permitido'),(13500,'incluir',7,23,'Permitido'),(13501,'modificar',7,23,'Permitido'),(13502,'eliminar',7,23,'Permitido'),(13503,'generar reporte',7,23,'No Permitido');
/*!40000 ALTER TABLE `tbl_permisos` ENABLE KEYS */;
UNLOCK TABLES;

--
-- Table structure for table `tbl_recuperar`
--

DROP TABLE IF EXISTS `tbl_recuperar`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!40101 SET character_set_client = utf8 */;
CREATE TABLE `tbl_recuperar` (
  `id_recuperar` int(11) NOT NULL AUTO_INCREMENT,
  `id_usuario` int(11) NOT NULL,
  `token` varchar(255) NOT NULL,
  `fecha` date NOT NULL,
  `hora` time NOT NULL,
  `expiracion` datetime NOT NULL,
  `utilizado` tinyint(1) NOT NULL DEFAULT 0,
  PRIMARY KEY (`id_recuperar`),
  KEY `id_usuario` (`id_usuario`),
  CONSTRAINT `tbl_recuperar_ibfk_1` FOREIGN KEY (`id_usuario`) REFERENCES `tbl_usuarios` (`id_usuario`) ON DELETE CASCADE ON UPDATE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_general_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

--
-- Dumping data for table `tbl_recuperar`
--

LOCK TABLES `tbl_recuperar` WRITE;
/*!40000 ALTER TABLE `tbl_recuperar` DISABLE KEYS */;
/*!40000 ALTER TABLE `tbl_recuperar` ENABLE KEYS */;
UNLOCK TABLES;

--
-- Table structure for table `tbl_rol`
--

DROP TABLE IF EXISTS `tbl_rol`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!40101 SET character_set_client = utf8 */;
CREATE TABLE `tbl_rol` (
  `id_rol` int(11) NOT NULL AUTO_INCREMENT,
  `nombre_rol` varchar(15) NOT NULL,
  PRIMARY KEY (`id_rol`)
) ENGINE=InnoDB AUTO_INCREMENT=11 DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_general_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

--
-- Dumping data for table `tbl_rol`
--

LOCK TABLES `tbl_rol` WRITE;
/*!40000 ALTER TABLE `tbl_rol` DISABLE KEYS */;
INSERT INTO `tbl_rol` VALUES (1,'Administrador'),(2,'Almacenista'),(3,'Cliente'),(4,'Desarrollador'),(6,'SuperUsuario'),(7,'Vendedor');
/*!40000 ALTER TABLE `tbl_rol` ENABLE KEYS */;
UNLOCK TABLES;

--
-- Table structure for table `tbl_usuarios`
--

DROP TABLE IF EXISTS `tbl_usuarios`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!40101 SET character_set_client = utf8 */;
CREATE TABLE `tbl_usuarios` (
  `id_usuario` int(11) NOT NULL AUTO_INCREMENT,
  `username` varchar(255) DEFAULT NULL,
  `password` varchar(255) DEFAULT NULL,
  `cedula` varchar(10) DEFAULT NULL,
  `id_rol` int(11) NOT NULL,
  `correo` varchar(2048) DEFAULT NULL,
  `nombres` varchar(2048) DEFAULT NULL,
  `apellidos` varchar(2048) DEFAULT NULL,
  `telefono` varchar(2048) DEFAULT NULL,
  `intentos_fallidos` int(11) DEFAULT 0,
  `estatus` enum('habilitado','inhabilitado') NOT NULL DEFAULT 'habilitado',
  `foto_perfil` varchar(300) DEFAULT NULL,
  PRIMARY KEY (`id_usuario`),
  KEY `id_rol` (`id_rol`),
  CONSTRAINT `fk_usuarios_rol` FOREIGN KEY (`id_rol`) REFERENCES `tbl_rol` (`id_rol`) ON DELETE CASCADE ON UPDATE CASCADE
) ENGINE=InnoDB AUTO_INCREMENT=30 DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_general_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

--
-- Dumping data for table `tbl_usuarios`
--

LOCK TABLES `tbl_usuarios` WRITE;
/*!40000 ALTER TABLE `tbl_usuarios` DISABLE KEYS */;
INSERT INTO `tbl_usuarios` VALUES (3,'Diego','$2y$10$KXRg/AUD.9Y7KubEvzy71e5dDR1GvGNy23XegAYwLjYWOBdcxzqx2','30123123',1,'AAABAAa0kMrnxxiD6qHPOEk2fjFM/p5pXj8Cun0ogyEc+ZVqv01hdC9zoOF4Bof5zgTriJ5M+ETqjymd3vK/fkmPCoga57MxnG1YQVxWDk3cPWzK4819Pj93/zURJBsnnnHzjM8AAd03001bjInT8psLvJmN4eGLxHvOeAq+1PSP/DHyICel2OgAVK+8oin4QsWmbu9fI4r/zk+fHwz6v4G1X9aWuphWjcAJ9JRyIEpPhq4tfA2qHvIopjqjPB0LyhWwSxcF/T75l+pwzCgvKM4VR0+vmo+4I9YVEtMGqDLSlTwWLxW8pQMdlgGQAQwkux9S1Roixkdsk+GveGQgTJFLbFReIQ2CB+LWSOBaEDZ+DstuhjTl74PUmIw9hGeGlNX12eAhwr/ZoPwFcchm5hupIzU=','AAABAIxYaWHyeGjTrPa6cospe98WCltwA0zOdP6bfeBYtEeGXWb01zxeLBLejXKnTla1RfkC/oUTPNleFWae7c0+ok8tvnR+CjObArg7llIxKFQRIhZ4AGGfoN/QMCAVmYF9XYjAwa6iyu1YBvtHr9iGmNUhrP7PfewpETQHjR+euyq5YH8YSO/QFnw/cCoirQoNMuSNR2sSxXASHEDxb8ttnCjw27TyFVzAtKC34IucupCCVrvuIFL9DWKfVwVxmsSmmMDIe66UFFtjLHWR8KSLnoqg0T/RCYcH+siFmqVTCcG+vVZe7qu0WVikayfAjLxKkjkYfSWfonr6+eXW0/WFrAJy0by3mU6jT24Xl2DJs9chpB9fLz7jthakzdpNtA0HyQ==','AAABAAc4OlS07toKEZKiD3xIa5ig8eC6+Roc/aagiOcjWYHcWrnLWAoHfTDqLKiVtRubK7+DpCUXEYVN3XZYK15WAYVQmrXpsXB863dew46l5icemXRyjY3W3t+X0kgyzLm6VLy8pJ+3hQtG7OxVTCuE+I94pS+DKXQiEjbXcHTyjw+qKfRxunEZm7TZDy60RNtJEQqQTzQR/JLHsrlYkcsBWNcsU/Xdja7++Rxrt4q2biwKUavM1/J+whIOs7ZvFQJq2h8w1mO+RQojgOK0ZLEqv8Y2PvpX8uGTT/A2kXx24dzfe6G6XZmMTfWNQ3NrJi19mPfQtmYZ/qyECCY0cNBp1Q4qOmHwgWpx8k1d8WjNg+Rd5zE7aqLyNLfZiY3ya6ttvQ==','AAABABuBUt5byrYnVILl1xuvxk0TnN+BRDoqSQVjB1bJCWtlwk8UZads8+kz8/RtOgLCmFeh81xpbqzEbht1o4zApun2Oec/ebn6y42KRHLkHZr6Y1NI7HQvWo8cx3g5fJ3ofglg49dU3AhDSFphu2dVu0AM5RQiBsLAqZFTF4R+pQ8zB0QlL4nz7tKhvHUAQR57hWlrFUBXpejXG9bxQZHSJnCjljkQA2hDwEZ/wcduWBhTBPLrVYm8goMzA7A01AnIIeSS4+krtZtNGBFIkEJDDyuEYb8lj7jj4WZ5PH21hxEtQgB9Ts1poRmNVY7hN4Hi2XmCqaSTlduJ761E2ebszI9afvJMxyqy7EW00JNhLmi8whtFq9tnWGynNHKDbkIoNQ==',1,'habilitado','avatar_691a939b55ec7_Foto_de_Asesor_De_Ventas_De_Thunder_Net.jpg'),(4,'Simon','$2y$10$bJfY45blf5qV66WzNf5.OOTPFjgCEePpBz07GQUc3B0qlKMNzJd8W','29123123',7,'AAABABR5cf7wYVGJt9UgW9IDWBHKHT8+JRCAsucxhs5gDdX8nvqY8oZcdKYxfJApgw7/e1yb019sGkwvw7CVgIqd0bK3a+/BHMTxfcJ6sPa8Z/V6iN3QJkX9mHr10Crg9GsGjr3q28iwRbBj6mMEJRQ+UdaNdNlx2FzDpE9C0BtQXMZ8QzmyjR7SRCF3boFv6+ZLphU+z/1Z8/n0Bw8WemxI09SIszTw5+3wOT59bKAj+XxALGt32SXtdRgFhQRLDDD2rL9+ZQPY9fvRfUFSCVEyDQNQCR4Ou9q9On2nY5vuNRe7mftinTd57QcIxHdDxNTyzi/mlgmPZ3Mckycbi3kp89/hrGUsLCEMIccssRHOyjys22W7by3EfmtVD7Pv/n2dWdKzbq/u4Ab0XHnumgMOGv4=','AAABACwEqDLTSismFC4mJentyaQH6yqxslQLVHrRTS8JlzL2EYv3ynj8J5dXU1KjzJfjQXvkVNDBcfvqdncP0BhBOWkJE67Lm2O3Qnp5V/hVGxkY9EK4cIF6CWp4M2FSBVcaNJtLl7DG14kBAj7T0TcpZMw/YIoLOEMjW6m38j9FNAjf8wHZ6d3byFwqk4DpKYkpmhVKZo58y0bSeue1KfqNYLcP4zB6s52dm9wHeDVEBwK2bOv4+i5hSh7fXrq8LVko4rrZYbQsrktbtrO16G96nHnA60/vGOyFWu1O6xu6Mfu/jsBp1SRsrl/BBF91h49BGhAmTsBmfZKoy7/UliJzXzXTMWQzEcO0jgaetPqLL0gdrpMwTmacFgqe9QaE4qhsMQ==','AAABAEXyZfjN0WYne376/Ve9aL8vNdPzXXT/B1oj244FMbaWEUSneIsIpfdvWGkRFNIYPW5H9npGXMOZli+r04pyncgLIOjJEqmEX7vZazqWTDRl28v71dYx5R4dX+4P6F3AcT6u44nEv/AKKkgTFSJxeVeYX+aUkJc+DDdaZ3wAi9ADTWb1Z8V4kEcyX2HLrwAwi76YSfh0s1XohMYIFQKU7L1sjosq6BVYiuYkaUCBPnq+40oio844wOpAI8WBEts8iIHZw1dxfnmWBF9NJupsYL7MUwyMB6m4e8/8A39TKKTaw1SgS7rXioTcb1lZP3wTJUkV4nEG9uh8yih3ZSvGjIi9b8m1iRIRFwkR9k78LCWXwGLfptyC7Q/OG7xDqJkD/Q==','AAABAB9b05Qym/1bQhfT1YxYPiMcaapTBxH96lgStXPbtf7xfPjEYEOsCB1uCyEQIO8RYuFkXyoexiEys3UISuEEUtK/pllW2nRIuo0X3FSvED1/ZFuhMd9hx74gi2IEnoXLuPgmWDeRDCnJpYImY6hjY6TnmmEpsGUVmNj8vFQCHPvpTw0CboZuMsSlvxmeekC9ECsWhwD9jC1hHYpZKuwIbUqPyQGvSsYouMWEvsRjeDrCMZiLnYen0iEaXYogzwaPe1G2l+OiWVWwwppx1zx7TVG+tJmBa9wU36OusNngdufJ0OJV5b6FVdegNLu3vZX5UcxzRoivUCUsY+Nsv5a9Bx6/1kx9CQcZcB8aNpAW9PAxFaoy9B4jeDLL2gls/O+FMQ==',0,'habilitado',NULL),(5,'edit','$2y$10$w7nQw5p6Qw6nQw5p6Qw6nOQw5p6Qw6nQw5p6Qw6nQw5p6Qw6nQw6n','V-101',3,'AAABACdzb1xPENj2pVkTxDqpBG9/HpL0/dk5BDhuvuNyKOjNDqOcomTd39IP2ctp9Tah+9EV9J54qxD6QPbEmV2jwxUw0GbtR9OW9FfrwxYuT5cmdjnfmQw3qgk1JkVDuVk6KSrmQUtXHLDDA7Qr4HsYmWt+mWzth7i9R267brMwmKzwDxJLoXGQ74FPy2l928abzyZoioDecp59F9GMv9KcXRDivNv4mmpTM1n8tHTIRs8Mxks4fMZjujj+y/uLXxEemnoWjeW9cZp+cHByernDcI2u1KWkTZNuRXhJmOupLDv6FQkJz1hRVNgCHJq4sHUSadVAuSJn+weuhubUU9E3moZgEqfOSPzh5zAk7CyPdZD7x9tq63hPcqQongS5/ERcbA==','AAABACEs9X3SnnmQpm4rm/OvXU2eb5xpylqeFJUmxwct1KwTPsbysgSk8PC3pgPxOMD7ZmjODXRqoxrGqBeOWODz12AAt3uB/AOfGwFRb0i80l5M9ZCPm6HbpfxEl37Q9a7tQ7d3RP77spR2a0edq+fHbjY7gZ1CmoLrEfWcGOxYNH0iuZzr05taKyrdiwxpdzCqxMm1W2AvrA7emPPYz/qkBDzkrfaPXAn3i/TJHJAp7PfpCGo1yq0pxs+w2d1ptdlLaIKBaUwxIbpKaRAwxZr6Sv8TxmtHKspzeD2VNJMZ2JLzyM4ROQyuRTiEGu1fkLY2+yoUlp0VNUC37D+hjwfPjgTgqi7oChDrAE9CJdszCOSGvgF7Yi1P/fF9w9iiXwzMJQ==','AAABAEyHSqIc0tn75pRHufj6M2gedCaWF7Zo+1dTOmO0fI5x7Z8PmT+aDSuTGIRtmbRGveB/sOt/APVea4e6Y3NrWex9fEjupTedWRFrBdE9BIfRexjB2HyuiUzoguIWmYlNG3Hs2uTojVZW6TajV+cNBnDcYdYuJSQ5HevUPaYPa0lxAqLxbY2impraFYa7XXDK62Y+lCtSsEP3/VmCgNB8uRdHNXbXAMfjyiK9hmTfti+BlvCzemk1dDKRql9dhPM60G4RoRrhPwMH054lLhR8yL+NiL69ctaPIvd1AeZevhPo1z5wRKowWgytDqwiTOhC/y0e0sZpiAGSAkNNljnF8MN69oGZ5CF/oCuq2gaVgbMF7zWezNbOtX+2pEU9orNYnQ==','AAABAFv/xf4p1vu1QrhOrQHYVMZ6moqhPEU5t7sc8GdkD1RtBr7dCLMek49O00IEF3bXcX62D2ofIl2odSEDgcP96kALmcQI/PDPN1FyppgV9IVQXI3FC2ZnlCrC1x6HFykc0gFa4M+bzua2njGvKnadPCl3ogryPa85bjoLVgOFVk3xn20lB9eLoe9rarJgUsP2Azif79+ojlzXMyzSLIt8Gkic6Ys7ystlkd/SoruH4pX4WxfLtJsb3rScM2TIK9N1IwiCvUVrO1ZkX8YtKjbER7hiTcE81zQ1f4pUNGoddT9AxzUqV2J1/rcms7tD/Czp606OPJc24qM8uiCabAkKt6MTD8NQ367/tS5QD0ozWTHlkHPU212eQQYTsMgDRIiEKg==',0,'inhabilitado',NULL),(9,'CasaLai','$2y$10$KXRg/AUD.9Y7KubEvzy71e5dDR1GvGNy23XegAYwLjYWOBdcxzqx2','30456789',6,'AAABAGcv/MVWecLvbYlFTRy+468+BH79OHqIVFxs93c64QVHXlH/OGGKztfploaFmXmk2WY5XUyXH4cpVCzlWmFjHtz5RNkYLq+24NOI9H/hRdmfvHcr8vuTIUEWJGbOtSYlcuzgYUofUHY8+jxUTNnBlvWFoiyNA0QpbVoOnOTIfJ20l99q6+oprhKEO7GJScOSD7UmWj2lbjirN0PG3EtnLeAewVPVDnAPmdZYSaqeUhtz1lkTt+u3Wx/tV/KRypQ608bswc/mUFR3fz8sJ56vC2tjTbaCydxk1zJUmAA5Xb5HjDWJU2VVANnY5LqGUfIUOie5MnWpU6Lj5SGYfPH9+TOEIMuQCzovOZyFPSHSr0Ks5FwXCSCVA06abNmqySwxrJtY5PPh2+i23nDWRpZGLyM=','AAABAItvl3yoeXpePj91z1JEHYVANvs5IUSgIyzZSR8dUG2jSWOvLRiLvpyPzexOKOvLMERw6gZbwzZN9y06g2yWEAtDm3APLUHzajeUQRfTtxAevHZM3LM5sIHJYPypAkj1rlHhePN6LRrcDfyNyNbq/kKCKVTvJwv7Thk52bp8MnJBmw0FANoPmGQ0Jk/u2L2ozfEY4qwJCDnBfWYLS1ZDKEO4YCOpB5U4TwBjPSSlSoUumM3dgnJAQ5Izbn6oxr48VRb9/K7XayOf583ziPcekDEYdywWbhppaP5XwOzX/Ibdo75vOYNjF08neEVV9HmG6g8IDfxJbm6uxxOIjmO5xUCYqg6faErzO7aXfhYZBh3FI97fW55L83q4OTycV+optQ==','AAABAIenKIbBFB350L6jb4fzaycBjH+uvpNaorPBdxCAxiSo59bpSelqC/QHfI5Q8WqvrRhJ4Y/ZSwG/k4VzEn0PK8WCBHBKiiJhXaDK5eog93dmkEjWXMqPcusIklfFTQJrIqRNvC1js6afpv6LHdVgWXY+dezpz9od0MEANlaMTW4d4WydjVxeUpPQ4aJlGgCp7HllIRsrDB88RC2Bv9sh1yureLUvir3QsF6gMdfRf3aprdW4eyN48dVP7bhD4q3ES1yCzzqa4EG3R0OCiRggFmGeTsDnheSY8qzY48daF9xaHHBNcAvSWH5nijpZv2/+7ZXO8E2ygtDAAdlYUKhTh+3h76YYwjEPfQtJTCVf9ghIDosM2OPh4PTGTM5dJI+skw==','AAABAGMsMSjttky++/CdnlKElTYveaA13LXT5QQEmhW5hhkwuheVNFdoo6Izmu03mCQqtHtdcz3c1dU0IqLFMwss3IIzdg0JZEIFteetawK6BKbuLc52RKX8ra64OrPCLGagW+R5bwPqYRtLr/RHNR48TxdoqIf06O6Az5AC34m+ClBLDjT0ZvFw8iHQjv4LWs/8MzHTXYx7UzKI2XPhA/t9yhGEnajQv5INipeAmZd7YBMshrOdD7faPqqbSId2hqp+SVSZni4+hPsN7n/GiAj0r+rWqlwrx6mxkhAY6S/zXHgwMXEBFCPYXmswLssiL1VFmkPCCAtrFgR+7PxkbG4zKmaXRYcvgEsuapQAaW5OXhalFrSsF8s9M+JPOjHzqcbonw==',0,'habilitado',NULL),(10,'Gmujica','$2y$10$iZNeKonr6qr.P109rwgEFOCc7Y.0E47sD/88YfB.Jyx6niGpf4CQi','29958676',2,'AAABAFjncnloqM8x9GJdERy9zxMgsKlGDdHzmyZGBcfxuyIh/98UFfIMO2VpA/A4Y67h+2Z8LpUF55xbqEgf0ICJxV+7b6QKpSMNp7BkZ5HkjndbQyltjmHw+SZEZJdu3vjpbvElkYGiZCJobgIZ+6sSjZgLT/jrQRdFdRd4pGnSLY64E0BE5VAI60MhfI/Ft0nOaTYocmDUIJXD2JSunwqz0Llpy0Q4CSUdCFOSbZEz6eDO4ui+51Uy0mz9hIeowrNq1GjbBnUx1cDbVhh9btr47xL1t6LGBOvkP5sPVtUXk6VYeKJyNHyMGlb2wptJ08EfUmCe8q4qPUZ9fxWbAwCIJ5GZn8xVnvW0pHHWm4739WmTeFC01hZ//RJMRGbDDBmJFZO1D1wSvbvEOrVJpT1jfgY=','AAABAAQRH7fqw7H4Kj5kOhemzmIAX7RI5e3MTL23QqLo9RpFG+eZ93Ptxtbd+mqws3wbbuJFIjhdntNaVVTVaqTRqVopyGuYCLi9a3WZgOW+FxaIC+tfvRGBtmZwuDeTRX7erkqpQXL301rmbMZ73AgV7QeHCxz98IV6rdD/FRCVFia/H6XPX9gLgOHdKKMuUa0D+MHylCJkvVjG7am02imdfskKJnB1Olo9lWQOsLg1eEl9i1GR0YacJHyu0Wral2y+5off4a3iJWO4HOcpmhJ7tsxvXfiHzqFSSdkKSw1pgTaJcUH1pe5+5qFZPtevwh+Jt2scnqaDWtKhLYu1HPAeBVlII6RFlq4wFKazd4DDWadmoC9Lt6dJIQ7YB7EVhOJTow==','AAABADSaHrt45NmIcfRUUdPzf3+9LQEfJzJPLRbI9BMUh+Ymwf8LLt4suL4mpQYQyovaL955rnHnvZSizqyxkGreXdTwYE1GJuecqqAsQzzvTRRIcIBgH6rA5gfMjQMu0KEb/TxPRTXyJ7DRIp5uh2Br8iPpGLtxE0HWBdQ8T7+OQSB+qh4YRfMBg9NsrnfuukSbj20O+cwMH08cgx1uP9hbEN3XFVxeE9AOTt3HjoZNMGoeNBNpuDEG/prQ2qGIQ+gtURjYEM877ZVaAQeWnuxbgyYYljXkNM5PomZKHw3cjvN9/acsVkjYFf3zhmy0D+I0I1qcXslxOQvG339KJbEUZKxcCqFCX0iUjCK6ZQbvKmjVL2XiD7dtMd7Z2cWJT4vL0g==','AAABABQwYEiuvHYrciFdLiBersTThabu7kzZhkF8m1Idg3MotdoxLrqCzT7/QNll2CWHxtVORbFXbfgeA3q7VdbFjha2Baz0xInT1rJImnzt6uAVR5og4+x2sYdEsmNCjSA0XvUMm7oh3pMdEyTLdQenkjpaFZAXzHriAsJ9/vatTQt5KrStW/jZAjYQwZNN0vk7x3cuW3Yrul8vrTlECZ9ORG8PNtH93ZGMvyplAb2EKYG4XCuGjhrzgz5Ebk/uH+1VTkN4HqbNkrYoGgOWDnknfTBAt7QrAGXNk65YYEyf7L0kQetkxacYHgr6vsz4ooLn+qCmYTbScTcNhtzItxOdFos8OoQmlM7JvzT3m8KcrqNT2Phh40RiMcigLQZu7ANoTA==',0,'habilitado',NULL),(11,'edithu','$2y$10$YfEtJDHi9CNZR1Xpx7J9Ze8CMx3g99o1dJ3h.RRZPXqlJjxWbT5Fi','10844463',3,'AAABAJqS91Fi4ZCqScZiEAJnOvhOy1hv4fmbgx7ey3BqdSlBf54qW+ExmsEkMSz9tIzksCU0PUGFRLAAtKdiRagAOUKdP4v+MYDaMoG+Ti5eHg33cw++8mF5c99naCaENLqQCwC8mBzelRHbaDBp9GYR5qoR7eyXyLpoyqtleSP1iqARv835xKGZ2eTE4/PZqbV/wT+DIHmgdgNewEY/QEihqAT9S0xAEmJSVNxjMpmADEoRjkynS7+N8IhxFNO0NAyjkQ+cHXImCaabK15porQQ0/fG3XhYMzpWYdqFpE8EjzvnMrZBpTK92NJKN+JFwf8dTOsj892h0p9k5oCvBw6t2Vnt6jxfZBPvyTuPPlydTLmrQ3V0vT0pspQJbGdEWhScyIHaJ5tEbSEmAQguFkAxGdM=','AAABAJPW/tfCrYAmUa2SlaBQRfDLDIOYcIjwfTuUztbc+6BBymDpojgfxK/sW/vtOYBwEnZXSZTpExqZ3Zq67KDj4+FHlT0dAPqkJkbRCI6CqZiUnfVvXZgrMkw/zCQ480MxB5RPiA9bFAfHsLU04GCGBhUJE7LxuXDCd+HpqeYCdp4q9vKZKQuorxhFCZbeVxpb/mwzTp1gpUal3wJB0UEKFMOdGYTtStY27kToypL4uGbiTqGvbO4agtYTihu45BhO1hRFVKMMqiirOwr8e1gal6B4Qf1lpgfebxZ1z27nlx4+WyTi6wf6aNs6u0sacSluD/pavgBVtAW0kstqeKRRKxdDoDz9t72U7iGJ5Ds5ZqqyxC5CJnbNTuP9wEgfRv71Ow==','AAABAGhQZuP0XYO73LMaUcGePcFzfHSsRwB8L4iUPCdna4cJdapry7z9a+YVFkTk7n+onK4AJdLNAEgScuzBclrGj5uLYYSF+Au33stt7KkN1K7lfT678vt1ATq20/4xxepeXuKUkX3pGShPRw5lOSjeInNlAyxEsWzySS0JINPZi9mm8zo2Ta5TiHwQUpoqXjyaT9H33ZgCUw801X+0chWESonBGfNPqp+IAhJ7aITQDljV341v+l8GhdAeErM34u7bzGa4T2QYgM0DFtf2kug/zxVsHkTWgO/OeQTADBUHtgIyp9sN3LVHlJZK8oNeAG4oR7F/M385UgkINZ+yUjyi8jaeJvDnBqDoe4b8r+DN3VbH78SvoSpZl2fpbdtsNMmADg==','AAABACBouEj2qe2x1l691zKjvkwNYg7L5b4cy3/HjJc7iN/RVbfrH2BIRB8FtjZjFmFBrtsP4wP81MlPO8N+GNUUUuRf38XiygfbIYp5F+0QVKm+q4sRHMW6/g3I04j6z0vN/FCXtbIwc6o8rOgDZngZxHgvoCBTj18/o35Og/+U6GHGPf/K62453gfvqPpG5FF8+EoE/ttUWoD9v9LKRLFzQKyi9/IIkJdtL5xzpgXEDyy9Lkpbqyh0oJQ5BDL1OHog6fmtgIcpfzTHrMgCMyWU15bLFXG2APFDpubPOJlHVlUUF1DB2igVwLlnfHc5EPiGPOJUo+1K3QZBFwBNjwfM92bCa/x7QCwY7SPqyo39pwqgc/3Pv8XtUkhJvN1BfHtLIg==',0,'inhabilitado',NULL),(16,'Darckort','$2y$10$1xavkBCftrr0QLclZTk77eduhFhvGa3uWiuCva2qHKMQ/otwoGYaa','28406324',6,'AAABAG0YcfT8six97FYLSW+A6+6qUI9qLIFmSQQVjG2SUwQ24/qm8gBp8FQJ6B835INtmYB3iGD8QEaWPeSse1mbJyNBZN2gaOU/OMhVzLbAAd1VqBhMeJfMlKA69XmMBuP9TNaIBLiBcQbO1UlMSsU9cJg4Ewy+CEXvEoTYAeGUwlXa856z5grb4getc4mMH9cgtNNkuKrvSYmG56TpeD/WiAWLkFiV+m8WkIe8olIemOjpnwNmHqTLAuDk4oCR2gPaFN27fAJZAqeZyxDtyk1Jldq0MRObu78f/L/i8Lms6rYHjNzVVvIzCcCcCjetEq53Uydq2INBastq/RuHC1AKedDIJCR6jAhEER+JjNdTsrAaU94YAXBFlfSiiVX709kWURnVrxgxn6PjN5CCOQVlFvg=','AAABABshf2wxYkNgSfcXZ1+Ablaf95DXzMwJP3oFN+G6RYlx3CV//Lq94vfF2htSYH0xUFLQ5xcPBZ8wnbKZUkMuw9QJCKFmemVy6zDgcSxJweYeRiPJQz7acDwRN0LvU5gmVukyjqjZ2/6aHGFh2Cf8//VURXVTsbHBsZgRipb/H4fq6t9ZmP1YSYLLL5yBhZ3JutVi9oEqZZOtwEiQt4L5Dw7N7n4kAthXgac+HxxbqQcjjhZB7ni+DiL/67JYsfMHqiqedH/ekV2V2Cij4O9xDeN/Z66jsRbx2rCveqeR8NJ5AvqQ0J7lt2xNqmP9pMur78tzzDthsogSJM2Kp29CCujNG0fJk7GakLxghTXoUeq4Cmr15gjKr7qsLdZSo5VEMg==','AAABAD3Tiw/4i+JGuvuatWlHXhoyyX0HGUz+qz2tJ0H948iJRZ9IPnAr+KYDpZAYG9dRCdZDFGCjAhHi3JhqhlB3KkwuJfF0gORKtP0nOQw5Z5c1VYM296GPbsz21ksKSLjgrk2ovZps+F/AlZC86xxP7DdjO50xfhnzrqwrEezVox3QYcaSREZJdbwooAYEdGljkhnr1v24TGwNoALfyufFvK2BLnp/AxxLFUG+2meCEijAYdv4a8FcFZTkZx2bPaon55r1wV1vaXTxAUVykjVFkIy6hzIFzwSSmNZR1D+v5/4MOHXtj5THyYRY4U6yGI/211O+FQ2Dkuv4Ifup2cF/zRhXm4TWAx7gwxH3wtccQMPkPAa7AytdyVe1UP1AeKulMA==','AAABAETxo+vTl8WqTuzjDGi6AYfl/FDe1QHKCXYgtGz5e4FmhkIlhDwB7mW562EdHOHaGXdV7m6huFi3PZrzzsXfee2btmb0n8FwP4ImDREuc8B2FFVEvzD6oFGx12JgpoWheDQ2ii1YSDK/9RKQz8Shvzi9s8axUEzx/Vze1b+Qt/64VtzBblLPmNFvupw4iy2obhcylEa+XHTnARYxV8U6qIFAllzNCwxO2DDJemCBUjXiLdnWOHBVMSOt6COukde3YrVzhWAXR7q4uHeg7p6vhJgf6HN2JTEYHfwNdAVVx7bWh1pAz9nf71blDi7l3sevO+pPjRKL68P/pkhzHQrAIJOpnuomxUnsSuQHNAEm7ETkmxkYfyAtlpTiTtRnH8/Ltw==',0,'habilitado','avatar_68edb74fbaaa4_file_000000005b786246b5a28d3be60c28d6.png'),(17,'Juanlai','$2y$10$NAPB.g70SJM0juLf9jTha.LbRejgTZFWD87GfYgATpp2k./KfciK2','25.874.676',4,'AAABAIPTj7UzhrFoqNPjNaRhsV4vDzJc7vaF71GsvaTwo4xyZ3rCcgqqZuj6SG/dSXai+4S9u8+fZxuHQtQyLTlEu8S4wY1IvM16KFS9PL3AdsoD+MT2XbJ5WnI/FSpOwHILlcy854bmUjKAe/CNUVRnbmS38WQe8pqab46sUitdFaDz5ME8AyrwRDHcnN8ZYCPNFgKcJNbXe2+5ZGxgB4bUHxdx6OVXfVCn3sRJ/jOFqGvTjpI+Arsjpcvq5DfFto1cpZ1Y6VX1TNvymzbzBBUR47un4Xucf11ACDRwq/kryL2ONhYylZ8u/hIDA6zLcZX3RB6cQWMLxiD5YVpPcU5NRKGZRVRs0GPLjTdCBn2dZDhFg1LB3viUOR8I9GxM55s+IZ1seOjJAikRUlu9yhWXW4I=','AAABAD4EScox7kt0KJhXnl6UyDb9NFfdBJkgeQlu3W2LJjWCnd1S9D4djoIl9wXyVWUPy3p5y4NZwQs9/pLcFpIv1cOKIPK8H/zzn2wFy3pOWfivnWYdQIujwlXt3qxyJgFMqXb9XMZXwkOotEU1ifmQIFLnsMywqHF29SF7PRofjhoeR9+me29NSDWy3gjf/a1kcInEd0r/hh0eLmA87Y/ob5WU+wvpN1TBwn4NzruooGVl09GQj8dt+kz0JE9ajL+dIqa42eyI0KBVgTI08aDuz8rM+wyNmnEcaPGmnK3359Z8DKORirOUK8DZhNfrsg01pjU3/WYU+jiV+YtVWdNXd9pmW9ycn5zFa+LfdGD9b1HYKdrakXpLdrFoGMVsMS7J4Q==','AAABAH01i2TZiMPpKXDctpBJd84jrFvzJ9xw0hJO0tgEYG7Z4qhw7DW3WfhNqMIAz/WpSqgdNr/ttJLUU2mrbCxxYWY5Emc/hmCj0DO5cQhrPDiKaJdKWoeuHocuKi56uep9PDoOPapkttJIrhyc/7pgt+pdhWklqfkJT/2P9WB4Zv7U+fPTsKidsv+gLKQVr3f8lAKftsTUCUkhyfGhxM1A3axTZl2YyJJprvanWsaYksgMFQka4KIeQLbS61l5yjCqnOM4+EugXiGKCpgbPQvbaajH5mNS+7kzxNdTjD6nnXNcEE83s5pTCyKMVm1kAiSEmfCgIWgxBww8fkbvE1ZmTiftOjLr13NJ9X9DtL11YgqFpKc9WTJl5yce0KP7kEThrA==','AAABAEgc4yPukKFHYUuUrY7vRvMx3tOCDtHZLFkZRZZjOisiy1f2ZyssMT6lpNhB0qrid2O663fYU3F1zRHzRRKjPS/PT1ukkmHkhjUJJSr13SoL2QYPSDItRmJMn/IrHO5WCrM5qykamA0jtlk0MYJShYEcqquCWPQiKljRWPuehkfaorRg78og1S1SE+y0/tLZNhXnfgiuOFydGa22BhNjs6dZKUqcCYIHEsUxfdllIOaR5TKUq0erdigTPGqD7CxL93lbnVrRB3dIhHR6XC5ZBNsNtlV332PhRN6lCZX88+zPuoSmDM572VxniyjpTfywZyRA/F8yezmHrV9h6tjItR6KeiKNhIcV8mcAnSX8gpk+4OAHhunQ2gNSdgEP2mtrHA==',0,'habilitado',NULL),(24,'Susan','$2y$10$L7kgXy339cVPwrHwr0UPweXkN5VK.LMZ9WqCMR3Nnrw0rAQc4yrHe','12.313.313',3,'AAABAIfDrWbUpe5UgKZtc/La89O77oQCTnqHGw7OEokxOrpZ0nSWAl3ay/xls7IUiSHnjClZ26lJkc0uGWKi+QeMdwW0hBQdljsdGJ6Oh4Uk+5OKSCrdTGO6frcddJ23mCReL/79AsHPQl7UdSiIvARHGdm035iG7kdFjPPZyZOvk9U21pKa8SiYhqv73qRT73bY/oN0tD8SgSS0GwN9j3kSYkNoPFllAclmOuyoqDK4ucSHS7OpXZd2iQXmhNX8ueeqv914Tdpz8iMley9IIo9dgFu7kI6KUKXDXIbDCVrUIx4eyk2ec3EEfpLY/oHmt6wv6QsSXkezYUqEw3V6YlQEC5Js0yYspVCl3goukS9C6hCuFld97sX49aUf/1LCl9NQxfT1Jo6x8Oz1vVufTWaM6q8=','AAABAC3s6mFMnydAZuNy9MF1FoKneQvodgh7q3zuzyDUnzE17QaiH2SB8y+7mWnw4TfxbiBUMtSsfiQYHtMOT11Wy8CS7ypNrSpm3YGFfkmIFRisILE2amSFU8EcWGAJT4eejTK44gqsiSA5V7xd9B1PcbYFKxfus9s+FtlCpuAyoKFmXrLUb+WKnemoEdI27rny0o1BKoPwEioeg8WxjUG2TXmHjeFWkgqaFkB5VdVl3YNEgv1b3idNrGsGabP8hY5Z1QBzQcAfLybD61B54cW+1+01XA+n3KdxerTiI6tEStvbc9PzD5opVbnhbS4AQE7PdGdrwB/k59epyarl38/o+I9q8uXgRVMPYTMtcTPFgnUkWze2glZhiZUUxXzOK5zCGw==','AAABACTMoq2AUIJlW8LBUlLFYppQffgwjZMaU0WqLC2e3Pok+OyfQZVomB0BCJH45J7bTHIapTdxckLUBuX6ZdmB2oARLhS1ig1m1dwzlk26Pf2H373JHn5cUb+y0KGumYU+3xnxG2mXtnCXtEaw81HOlyywvHLOFRPbew8UXkAIzcb5YlFxdr3NBZEFf3uYr73YG0/zwkki2hq3hmc+T7/rvUfdN0uyGVZj9aDVIZ2+MNIbvEi+mTRkQoe7S7WW2lNf3kM3Cl17CGk8Td9Wkf0hFbE5UG70FcEo7WTg6Welv7bIZK5+U/YapAVX628KvWBMMdSdwe2FmZ8vzoM9/zWX29chgof7k6N0F4vILl3ref3Al5Tw6ZN2WywRf4/kxDxqWQ==','AAABADgnMEuo2Am9jPeeQnBFvrtwcKgW+G/7JKk0h2giliHACfibax7a1mytwWeE1MQsP85ILX5xAHDDOlLIxoeEmcei3IAM6vHVfmHG+OpPq0BBH/oT5uFa4gpCoW9g/Gvs99uFVvjSLUJPsRjVgske8qEa4VZWAyapIiylNVcsI47mXAT5+sUN9Dc+08XJFJ6HDnspp2XvMcweFSz0+WrdaUEoSACEM7eMOy+3l9vvQkX2pZaiIMJSOrvd8MqFeKJMfd17PQFIFEbbaweuNF3WPHNPWOzgTRao2fiSawKyrd4dxQzVjwv3BGZgC43pbFtz6L4W+KH62M8CKP4bK5jG9y5IEtuSQvXMgxYgawJvjA5ILaQIq7DJDpZtgX02xMR/Dg==',0,'habilitado',NULL),(25,'DarckAlm','$2y$10$dKPVEabWzH.7L9GAKBp6N.HDpRVNB25/sz0Z5VmGBkZFM0aj2rlfK','10.101.010',2,'AAABABfC8jKHnD2SHTyeaVZ9sxMubHrdK9XFmDWPQ3M104nqZtc/e9n7f4C+8JVVG7Q9Y5iByIsqq52dMeJYpJFhH/Ak+BhdQzaZi4dv6puyFYnKlw0B8ZxANWPDJz0MddQV4oU3J/hTcGpHYnPXt075q0i5ac/7M2j79F2C8+G1Qn5dqePm7sR9Goz6o6CgBODxcoFQjfwDrYKVs2NK3i2XRtJck05IJyQbK8ZaU5wmMkcrZCLG7zTJKAr5vuydwF78pS0nqFka6cG/x6YTXAvQCo++NEyy5whZYqhQCAO3c5JzOC9nMI6hHcdujNo4TOK6hg4qGrfB3zUeFWmhHUduJ4HfvA2aRTYFzPN1wigrtiSQo9xPTQ+llrEhEdWSwgm6ck6VVjXa4LT8bt/5ZaGNeac=','AAABAJldplyJxJaXrarqLVVqBIpRlb+EUD689RIMpuADmtl9xG2hYh9b9WgD4ytLALHmzFUlmQi9kTI+OjVObcs4syMqdL+juVNyOcTuX6MqeYjh+sQFMKwEtCMr/sMssYB3W1Z5wBC3JF3gsssc9NoMf6DMj/4KD1utugwNRqPIPi0A/e8VzpPFYj3a4p20xNlDK1PIRtPDSHCuz7ArL5JRud+y/daVyt987LUdsKkLvLqoNytyUNEKqZ8Anf+wLYpXjUIvCC5JmYW0EfOZGer2f+f1wFXLA3/g0IktbrVJoZtfOS6B8/Fee20MXE5Y86Oz1VjlkaiPqyFZo7gxT34v05/9PPggKbOkonCTVi+AUEZmc9vQTbljLmtGG4275oKnQg==','AAABAEMy8VKQVM54ST2n+/g9jKR6A7NlGvnK7d+pwkr9ANNrXd8hDEcK3zFrp7ZZ/hFSnJTdaikZ2nX6g8kRXg0/iRjkfhdBjYGUnNAnBrj09Yo0D/Ia6IwWRUWyAGAc7qaq5QOViGKKv+YzVOqIXYF7xSro4p9AKBExcGGx/IZU5hFQYy53pQbaXyE8Nthw9jpKFYXKm6AekG/0jxoryJ8YQwzoT9BSWho/WMpPu7JKPGOPbeOCnhWoFOBtnbg6n28rvykwxksEBH6LcrZeqQCRWsSKFY0pZtFoXlkbqzZwrk/e/uJnIWCiL7M6liOh5bIlF4gsEtVJhrClNKq1RpyRv4VgfUaEFj8DOzcZAjRadPzxpcox+92/O2K/tYdO8jqhsQ==','AAABAAsexFv4eGYZkf2S8U78/ykOWiGVVHymS1w3mBhwaEHFjBdGGWuNw7AwI45l9Un1BTeXn16jR5sQ5PbQZ4i02DgsIn8BW1wajxLskzvS9KabUhFRSNBLjPMPk0x1YfD+vYw2c/OK2vo0KemyadaV9ixi3y78of8D9i85JQje2Z+oLowm7Qv/6HAJ/bowAvJ43z15O8kydg6r9TH/3TkIfhjYH4OgxXjBtlsnOljGvcXC1kI05cniWnUfLNsN9w92GngPJKTXmvnv6EgvZTsHAvOItjuBRcOPjTedqvE7EKemTfPXA2/8k+2LyN8f5jIbrh13Ls8t6QuZQUetHKgV48SbeYoBtbdHlh+bho2H4ebiSQqQ9q8HcAcR5bxBdiF/Hw==',0,'habilitado',NULL),(28,'Clarividente','$2y$10$oOTHfSQGG4GzPIkN7BIt0.z6EnUvvGwDB.5WKOyd/oBojqkM7PYNS','30.335.418',1,'AAABAJNjEbdhEvF38FAq6ECeEsHH5Hxv5TeO2oQv8N02oEFCNWrf/WlYMxFajl/Bmy1HaEwWY3ME5gnTuTXYbNmEwzAkfi28r1bv55oJSO0dMvPfgFO0rin/a9rjCc7vnpYdxUEv/dDtUtv8wsyfzF49UEWbfT6kk44/kyl1N9asYz7eUvEWOTKuQWavcsa4ppVOxIA42J2bRjgbx6fh6YpxF+XEx/aPAbDfBe2XIdwFxktDaLPRVJWjszLDGBcLG/7mfA8XGozDOaTOedJgd1++Q2Y2Adkt0M2p8SMjcmvSQ/LQkf+2QWy76JKNjvVHTfa1aBC0/aEI3gXnjrm28U79w7ELl/NoxsAdXfCy2gB1YLDtJt4uUW7I/pPo+xTd6z7ZM6R0UUJ6Z37TT59G85KC4co=','AAABAIsXsAd1RdKEhwJefKRMfFaJW17xm85OlyV77mz1qxtPZglWB5ePUV1tRRlA04fTMEWA/dGdGVU4Jy2P0XZNfgv28IgUdRrwFqt5oC0nOL33Stl2X0jf2bm8FuGa2rjIABlmlh9X+LH9cUGdhI0WxNCh4vAVP8Trqs4xOe62YYk6SrlsorhanYkXDNl8uDgiP6Inzhwb8H8j+e0GahDcaTX4xJQ2Bx/MqySkif46PzSP+PBeidJc17c6HQPw9M834T8J8dSRdVk1kFsMvNrtpEMH9+prM/3SkjT8zi4rAmce1k6thIAXJZI8Ktn0iD3z7rrNk5yK/xaT5przq1HgY1JcRg/KV+G8dvoBqkrick0ctlPlBjDBiOTgfUCk/KhL2Q==','AAABAFSfFfv5ZVuX/JDj8bvBpx1V8eJM0NiKT7y6I18YD2ODUnGalaqxTtaLPZDAPeHvK+VPZCz5GcMBpkBOxwZRTXVv52sbASOBp2I5uAo6uwoyoA6AMKE546CXnb7r7ogbdeWw9YyNm1xsXsobdsnmus55OgSOhv43YfWxGpmmNNwS9AD9GZAvLprRMBMoYHNetHRz9fSSM96k6mx68EcTSkkNqq9KxZe+8hACmJsRMqOGdJRnJ+HiB9KGQdB9/iQpytRtgxc4mbpGWTxUgEv519nft4vEp+2BdyPWKiTu4V02QMp9PYRcBsoNi2LSpgxsd82L+TBEnv/ViIyUdMm3LqxhOEPYKpLJcTiNWEfiBbE6/Sby6iqE5Y3ZYGrliE5Rrw==','AAABABh2L+Os2ILuhg/dtlNqaYDAdJFhQwj72r4xj/clqaC6BlDzQJNwAurjwLT0FBpq+ng8MrJKuCWAfyfNAVSXsb3dUu9yKAq1hHaOIuM/8yVKzHuWM/FSxAAB8bEyPRdM45fXMKBPjZ5i63OKdXp3o97BTMlhnJLFmh2twrHQUwAXyXd1KDJ8TwIgwusGImR5EKsDSCV/S6jn0P+2bt0/mee6YOWBnIVg3nvb56TYs0dTnL4VMj6LdN6q48+PEOBQyh3i0yFv8/hvmPR1NZSlGgZx+9I8weWPtMY9CdfxgMKhGp02ZThNv1mvi63LeHdZhdOy3XpK07CL7eTxsjWkNh6QaYB2KE98SUfIjfj0UIAWsOmF46JQf28ts2Y/oXXAKA==',0,'habilitado',NULL);
/*!40000 ALTER TABLE `tbl_usuarios` ENABLE KEYS */;
UNLOCK TABLES;

--
-- Temporary table structure for view `v_ips_bloqueadas`
--

DROP TABLE IF EXISTS `v_ips_bloqueadas`;
/*!50001 DROP VIEW IF EXISTS `v_ips_bloqueadas`*/;
SET @saved_cs_client     = @@character_set_client;
SET character_set_client = utf8;
/*!50001 CREATE VIEW `v_ips_bloqueadas` AS SELECT
 1 AS `direccion_ip`,
  1 AS `username`,
  1 AS `motivo_bloqueo`,
  1 AS `fecha_bloqueo`,
  1 AS `fecha_desbloqueo`,
  1 AS `nivel_riesgo`,
  1 AS `minutos_bloqueado` */;
SET character_set_client = @saved_cs_client;

--
-- Dumping events for database 'dev_seguridad_analisis'
--

--
-- Dumping routines for database 'dev_seguridad_analisis'
--
/*!50003 SET @saved_sql_mode       = @@sql_mode */ ;
/*!50003 SET sql_mode              = 'NO_AUTO_VALUE_ON_ZERO' */ ;
/*!50003 DROP PROCEDURE IF EXISTS `sp_cambiar_estatus_usuario` */;
/*!50003 SET @saved_cs_client      = @@character_set_client */ ;
/*!50003 SET @saved_cs_results     = @@character_set_results */ ;
/*!50003 SET @saved_col_connection = @@collation_connection */ ;
/*!50003 SET character_set_client  = utf8mb4 */ ;
/*!50003 SET character_set_results = utf8mb4 */ ;
/*!50003 SET collation_connection  = utf8mb4_unicode_ci */ ;
DELIMITER ;;
CREATE DEFINER=`root`@`localhost` PROCEDURE `sp_cambiar_estatus_usuario`(

    IN p_id_usuario INT,

    IN p_nuevo_estatus ENUM('habilitado','inhabilitado'),

    IN p_usuario_auditor INT

)
BEGIN

    DECLARE v_username VARCHAR(255);

    DECLARE v_estatus ENUM('habilitado','inhabilitado');



    DECLARE EXIT HANDLER FOR SQLEXCEPTION

    BEGIN

        ROLLBACK;

        SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'Error interno: No se pudo cambiar el estatus del usuario.';

    END;



    SET TRANSACTION ISOLATION LEVEL REPEATABLE READ;

    START TRANSACTION;



    SELECT `username`, `estatus` INTO v_username, v_estatus

    FROM `tbl_usuarios`

    WHERE `id_usuario` = p_id_usuario

    LIMIT 1 FOR UPDATE;



    UPDATE `tbl_usuarios`

    SET `estatus` = p_nuevo_estatus

    WHERE `id_usuario` = p_id_usuario;



    INSERT INTO `tbl_bitacora` (`fecha_hora`, `nombre_modulo`, `accion`, `datos_nuevos`, `datos_viejos`, `id_usuario`, `prioridad`, `descripcion`)

    VALUES (

        NOW(), 

        'Usuario', 

        'MODIFICAR', 

        JSON_OBJECT('id_usuario', p_id_usuario, 'estatus', p_nuevo_estatus), 

        JSON_OBJECT('id_usuario', p_id_usuario, 'estatus', v_estatus), 

        p_usuario_auditor, 

        'Media',

        CONCAT('Se cambio el estatus del usuario "', IFNULL(v_username, 'Desconocido'), '" de ', IFNULL(v_estatus, 'Desconocido'), ' a ', p_nuevo_estatus, '.')

    );



    COMMIT;

END ;;
DELIMITER ;
/*!50003 SET sql_mode              = @saved_sql_mode */ ;
/*!50003 SET character_set_client  = @saved_cs_client */ ;
/*!50003 SET character_set_results = @saved_cs_results */ ;
/*!50003 SET collation_connection  = @saved_col_connection */ ;
/*!50003 SET @saved_sql_mode       = @@sql_mode */ ;
/*!50003 SET sql_mode              = 'NO_AUTO_VALUE_ON_ZERO' */ ;
/*!50003 DROP PROCEDURE IF EXISTS `sp_consultar_rol` */;
/*!50003 SET @saved_cs_client      = @@character_set_client */ ;
/*!50003 SET @saved_cs_results     = @@character_set_results */ ;
/*!50003 SET @saved_col_connection = @@collation_connection */ ;
/*!50003 SET character_set_client  = utf8mb4 */ ;
/*!50003 SET character_set_results = utf8mb4 */ ;
/*!50003 SET collation_connection  = utf8mb4_unicode_ci */ ;
DELIMITER ;;
CREATE DEFINER=`root`@`localhost` PROCEDURE `sp_consultar_rol`()
BEGIN

    SET TRANSACTION ISOLATION LEVEL REPEATABLE READ;

    START TRANSACTION;



    SELECT `id_rol`, `nombre_rol` 

    FROM `tbl_rol` 

    ORDER BY `id_rol`

    FOR UPDATE;



    COMMIT;

END ;;
DELIMITER ;
/*!50003 SET sql_mode              = @saved_sql_mode */ ;
/*!50003 SET character_set_client  = @saved_cs_client */ ;
/*!50003 SET character_set_results = @saved_cs_results */ ;
/*!50003 SET collation_connection  = @saved_col_connection */ ;
/*!50003 SET @saved_sql_mode       = @@sql_mode */ ;
/*!50003 SET sql_mode              = 'NO_AUTO_VALUE_ON_ZERO' */ ;
/*!50003 DROP PROCEDURE IF EXISTS `sp_consultar_usuario` */;
/*!50003 SET @saved_cs_client      = @@character_set_client */ ;
/*!50003 SET @saved_cs_results     = @@character_set_results */ ;
/*!50003 SET @saved_col_connection = @@collation_connection */ ;
/*!50003 SET character_set_client  = utf8mb4 */ ;
/*!50003 SET character_set_results = utf8mb4 */ ;
/*!50003 SET collation_connection  = utf8mb4_unicode_ci */ ;
DELIMITER ;;
CREATE DEFINER=`root`@`localhost` PROCEDURE `sp_consultar_usuario`(

    IN p_estatus VARCHAR(50)

)
BEGIN

    

    DECLARE EXIT HANDLER FOR SQLEXCEPTION

    BEGIN

        ROLLBACK;

        SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'Error interno: No se pudo realizar la consulta de los usuarios.';

    END;



    SET TRANSACTION ISOLATION LEVEL REPEATABLE READ;

    START TRANSACTION;



    

    SELECT 

        u.`id_usuario`, 

        u.`username`, 

        u.`cedula`, 

        u.`id_rol`, 

        r.`nombre_rol`,

        u.`correo`, 

        u.`nombres`, 

        u.`apellidos`, 

        u.`telefono`, 

        u.`estatus` 

    FROM `tbl_usuarios` AS u

    INNER JOIN `tbl_rol` AS r ON u.`id_rol` = r.`id_rol`

    WHERE (p_estatus = 'todos' OR u.`estatus` = p_estatus)

    ORDER BY u.`id_usuario` DESC

    FOR UPDATE;



    COMMIT;

END ;;
DELIMITER ;
/*!50003 SET sql_mode              = @saved_sql_mode */ ;
/*!50003 SET character_set_client  = @saved_cs_client */ ;
/*!50003 SET character_set_results = @saved_cs_results */ ;
/*!50003 SET collation_connection  = @saved_col_connection */ ;
/*!50003 SET @saved_sql_mode       = @@sql_mode */ ;
/*!50003 SET sql_mode              = 'NO_AUTO_VALUE_ON_ZERO' */ ;
/*!50003 DROP PROCEDURE IF EXISTS `sp_eliminar_rol` */;
/*!50003 SET @saved_cs_client      = @@character_set_client */ ;
/*!50003 SET @saved_cs_results     = @@character_set_results */ ;
/*!50003 SET @saved_col_connection = @@collation_connection */ ;
/*!50003 SET character_set_client  = utf8mb4 */ ;
/*!50003 SET character_set_results = utf8mb4 */ ;
/*!50003 SET collation_connection  = utf8mb4_unicode_ci */ ;
DELIMITER ;;
CREATE DEFINER=`root`@`localhost` PROCEDURE `sp_eliminar_rol`(

    IN p_id_rol INT,

    IN p_id_usuario_auditor INT

)
BEGIN

    

    DECLARE v_nombre_rol_eliminado VARCHAR(15);

    DECLARE v_cantidad_permisos INT;

    DECLARE v_cantidad_usuarios INT;



    

    

    DECLARE EXIT HANDLER FOR 1451

    BEGIN

        ROLLBACK;

        SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'Operación denegada: No se puede eliminar el rol porque tiene usuarios activos asignados.';

    END;



    

    DECLARE EXIT HANDLER FOR SQLEXCEPTION

    BEGIN

        ROLLBACK;

        SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'Error interno: No se pudo procesar la eliminación del rol.';

    END;



    

    SET TRANSACTION ISOLATION LEVEL REPEATABLE READ;

    START TRANSACTION;



    

    SELECT `nombre_rol` INTO v_nombre_rol_eliminado 

    FROM `tbl_rol` 

    WHERE `id_rol` = p_id_rol 

    FOR UPDATE;



    

    SELECT COUNT(*) INTO v_cantidad_permisos 

    FROM `tbl_permisos` 

    WHERE `id_rol` = p_id_rol;



    

    SELECT COUNT(*) INTO v_cantidad_usuarios 

    FROM `tbl_usuarios` 

    WHERE `id_rol` = p_id_rol;



    

    IF v_cantidad_usuarios > 0 THEN

        SIGNAL SQLSTATE '45000' 

        SET MESSAGE_TEXT = 'Error: No se puede eliminar el rol porque tiene usuarios activos asignados.';

    END IF;



    

    DELETE FROM `tbl_rol` 

    WHERE `id_rol` = p_id_rol;



    

    INSERT INTO `tbl_bitacora` (`fecha_hora`, `nombre_modulo`, `accion`, `datos_nuevos`, `datos_viejos`, `id_usuario`, `prioridad`, `descripcion`)

    VALUES (

        NOW(), 

        'Roles', 

        'ELIMINAR', 

        NULL, 

        JSON_OBJECT('id_rol', p_id_rol, 'nombre_rol', v_nombre_rol_eliminado, 'permisos_eliminados_en_cascada', v_cantidad_permisos), 

        p_id_usuario_auditor, 

        'Alta', 

        CONCAT('Se elimino el rol "', v_nombre_rol_eliminado, '" (ID: ', p_id_rol, ').')

    );



    COMMIT;

END ;;
DELIMITER ;
/*!50003 SET sql_mode              = @saved_sql_mode */ ;
/*!50003 SET character_set_client  = @saved_cs_client */ ;
/*!50003 SET character_set_results = @saved_cs_results */ ;
/*!50003 SET collation_connection  = @saved_col_connection */ ;
/*!50003 SET @saved_sql_mode       = @@sql_mode */ ;
/*!50003 SET sql_mode              = 'NO_AUTO_VALUE_ON_ZERO' */ ;
/*!50003 DROP PROCEDURE IF EXISTS `sp_eliminar_usuario` */;
/*!50003 SET @saved_cs_client      = @@character_set_client */ ;
/*!50003 SET @saved_cs_results     = @@character_set_results */ ;
/*!50003 SET @saved_col_connection = @@collation_connection */ ;
/*!50003 SET character_set_client  = utf8mb4 */ ;
/*!50003 SET character_set_results = utf8mb4 */ ;
/*!50003 SET collation_connection  = utf8mb4_unicode_ci */ ;
DELIMITER ;;
CREATE DEFINER=`root`@`localhost` PROCEDURE `sp_eliminar_usuario`(

    IN p_id_usuario INT,

    IN p_usuario_auditor INT

)
BEGIN

    DECLARE v_username VARCHAR(255);

    DECLARE v_cedula VARCHAR(10);

    DECLARE v_cant_notificaciones INT;

    DECLARE v_cant_recuperaciones INT;



    DECLARE EXIT HANDLER FOR SQLEXCEPTION

    BEGIN

        ROLLBACK;

        SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'Error interno: No se pudo eliminar el usuario.';

    END;



    SET TRANSACTION ISOLATION LEVEL REPEATABLE READ;

    START TRANSACTION;



    SELECT `username`, `cedula` INTO v_username, v_cedula

    FROM `tbl_usuarios`

    WHERE `id_usuario` = p_id_usuario

    LIMIT 1 FOR UPDATE;



    SET v_cant_notificaciones = (SELECT COUNT(*) FROM `tbl_notificaciones` WHERE `id_usuario` = p_id_usuario);

    SET v_cant_recuperaciones = (SELECT COUNT(*) FROM `tbl_recuperar` WHERE `id_usuario` = p_id_usuario);



    DELETE FROM `tbl_usuarios`

    WHERE `id_usuario` = p_id_usuario;



    INSERT INTO `tbl_bitacora` (`fecha_hora`, `nombre_modulo`, `accion`, `datos_nuevos`, `datos_viejos`, `id_usuario`, `prioridad`, `descripcion`)

    VALUES (

        NOW(), 

        'Usuario', 

        'ELIMINAR', 

        NULL, 

        JSON_OBJECT('id_usuario', p_id_usuario, 'username', v_username, 'cedula', v_cedula), 

        p_usuario_auditor, 

        'Alta', 

        CONCAT('Se elimino el usuario "', IFNULL(v_username, 'Desconocido'), '" (C.I: ', IFNULL(v_cedula, 'Desconocido'), ').')

    );



    COMMIT;

END ;;
DELIMITER ;
/*!50003 SET sql_mode              = @saved_sql_mode */ ;
/*!50003 SET character_set_client  = @saved_cs_client */ ;
/*!50003 SET character_set_results = @saved_cs_results */ ;
/*!50003 SET collation_connection  = @saved_col_connection */ ;
/*!50003 SET @saved_sql_mode       = @@sql_mode */ ;
/*!50003 SET sql_mode              = 'NO_AUTO_VALUE_ON_ZERO' */ ;
/*!50003 DROP PROCEDURE IF EXISTS `sp_guardar_permisos` */;
/*!50003 SET @saved_cs_client      = @@character_set_client */ ;
/*!50003 SET @saved_cs_results     = @@character_set_results */ ;
/*!50003 SET @saved_col_connection = @@collation_connection */ ;
/*!50003 SET character_set_client  = utf8mb4 */ ;
/*!50003 SET character_set_results = utf8mb4 */ ;
/*!50003 SET collation_connection  = utf8mb4_unicode_ci */ ;
DELIMITER ;;
CREATE DEFINER=`root`@`localhost` PROCEDURE `sp_guardar_permisos`(

    IN p_permisos_json JSON,

    IN p_roles_json JSON,

    IN p_modulos_json JSON,

    IN p_acciones_json JSON

)
BEGIN

    DECLARE v_id_rol INT;

    DECLARE v_id_modulo INT;

    DECLARE v_accion VARCHAR(50);

    DECLARE v_estatus VARCHAR(20);

    DECLARE v_i INT;

    DECLARE v_j INT;

    DECLARE v_k INT;

    DECLARE v_roles_count INT;

    DECLARE v_modulos_count INT;

    DECLARE v_acciones_count INT;

    DECLARE v_permiso_valor TEXT;



    

    DECLARE EXIT HANDLER FOR SQLEXCEPTION

    BEGIN

        

        RESIGNAL;

    END;



    

    

    SELECT * FROM tbl_permisos LOCK IN SHARE MODE;



    

    SET v_roles_count = JSON_LENGTH(p_roles_json);

    SET v_i = 0;

    

    WHILE v_i < v_roles_count DO

        SET v_id_rol = JSON_UNQUOTE(JSON_EXTRACT(p_roles_json, CONCAT('$[', v_i, '].id_rol')));

        

        IF v_id_rol != 6 THEN

            DELETE FROM tbl_permisos WHERE id_rol = v_id_rol;

        END IF;

        

        SET v_i = v_i + 1;

    END WHILE;



    

    SET v_roles_count = JSON_LENGTH(p_roles_json);

    SET v_modulos_count = JSON_LENGTH(p_modulos_json);

    SET v_acciones_count = JSON_LENGTH(p_acciones_json);

    

    SET v_i = 0;

    WHILE v_i < v_roles_count DO

        SET v_id_rol = JSON_UNQUOTE(JSON_EXTRACT(p_roles_json, CONCAT('$[', v_i, '].id_rol')));

        

        IF v_id_rol != 6 THEN

            SET v_j = 0;

            WHILE v_j < v_modulos_count DO

                SET v_id_modulo = JSON_UNQUOTE(JSON_EXTRACT(p_modulos_json, CONCAT('$[', v_j, '].id_modulo')));

                

                SET v_k = 0;

                WHILE v_k < v_acciones_count DO

                    SET v_accion = JSON_UNQUOTE(JSON_EXTRACT(p_acciones_json, CONCAT('$[', v_k, ']')));

                    

                    

                    SET v_permiso_valor = JSON_UNQUOTE(JSON_EXTRACT(p_permisos_json, CONCAT('$."', v_id_rol, '"."', v_id_modulo, '"."', v_accion, '"')));
                    

                    IF v_permiso_valor = 'on' THEN

                        SET v_estatus = 'Permitido';

                    ELSE

                        SET v_estatus = 'No Permitido';

                    END IF;

                    

                    INSERT INTO tbl_permisos (id_rol, id_modulo, accion, estatus)

                    VALUES (v_id_rol, v_id_modulo, v_accion, v_estatus);

                    

                    SET v_k = v_k + 1;

                END WHILE;

                

                SET v_j = v_j + 1;

            END WHILE;

        END IF;

        

        SET v_i = v_i + 1;

    END WHILE;

END ;;
DELIMITER ;
/*!50003 SET sql_mode              = @saved_sql_mode */ ;
/*!50003 SET character_set_client  = @saved_cs_client */ ;
/*!50003 SET character_set_results = @saved_cs_results */ ;
/*!50003 SET collation_connection  = @saved_col_connection */ ;
/*!50003 SET @saved_sql_mode       = @@sql_mode */ ;
/*!50003 SET sql_mode              = 'NO_AUTO_VALUE_ON_ZERO' */ ;
/*!50003 DROP PROCEDURE IF EXISTS `sp_incluir_usuario` */;
/*!50003 SET @saved_cs_client      = @@character_set_client */ ;
/*!50003 SET @saved_cs_results     = @@character_set_results */ ;
/*!50003 SET @saved_col_connection = @@collation_connection */ ;
/*!50003 SET character_set_client  = utf8mb4 */ ;
/*!50003 SET character_set_results = utf8mb4 */ ;
/*!50003 SET collation_connection  = utf8mb4_unicode_ci */ ;
DELIMITER ;;
CREATE DEFINER=`root`@`localhost` PROCEDURE `sp_incluir_usuario`(

    IN p_username VARCHAR(255),

    IN p_password VARCHAR(255),

    IN p_cedula VARCHAR(10),

    IN p_id_rol INT,

    IN p_correo VARCHAR(2048),

    IN p_nombres VARCHAR(2048),

    IN p_apellidos VARCHAR(2048),

    IN p_telefono VARCHAR(2048),

    IN p_usuario_auditor INT

)
BEGIN

    DECLARE v_nuevo_id INT;

    

    DECLARE EXIT HANDLER FOR SQLEXCEPTION

    BEGIN

        ROLLBACK;

        SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'Error interno: No se pudo registrar el usuario.';

    END;



    SET TRANSACTION ISOLATION LEVEL REPEATABLE READ;

    START TRANSACTION;



    

    SELECT `id_rol` FROM `tbl_rol` WHERE `id_rol` = p_id_rol LOCK IN SHARE MODE;



    INSERT INTO `tbl_usuarios` 

    (`username`, `password`, `cedula`, `id_rol`, `correo`, `nombres`, `apellidos`, `telefono`, `intentos_fallidos`, `estatus`, `foto_perfil`)

    VALUES 

    (p_username, p_password, p_cedula, p_id_rol, p_correo, p_nombres, p_apellidos, p_telefono, 0, 'habilitado', NULL);



    SET v_nuevo_id = LAST_INSERT_ID();



    INSERT INTO `tbl_bitacora` (`fecha_hora`, `nombre_modulo`, `accion`, `datos_nuevos`, `datos_viejos`, `id_usuario`, `prioridad`, `descripcion`)

    VALUES (

        NOW(), 

        'Usuario', 

        'INCLUIR', 

        JSON_OBJECT('id_usuario', v_nuevo_id, 'username', p_username, 'cedula', p_cedula, 'id_rol', p_id_rol, 'correo', p_correo, 'estatus', 'habilitado'), 

        NULL, 

        p_usuario_auditor,

        'Media', 

        CONCAT('Se incluyo un nuevo usuario: ', p_username, ' (C.I: ', p_cedula, ')')

    );



    COMMIT;

END ;;
DELIMITER ;
/*!50003 SET sql_mode              = @saved_sql_mode */ ;
/*!50003 SET character_set_client  = @saved_cs_client */ ;
/*!50003 SET character_set_results = @saved_cs_results */ ;
/*!50003 SET collation_connection  = @saved_col_connection */ ;
/*!50003 SET @saved_sql_mode       = @@sql_mode */ ;
/*!50003 SET sql_mode              = 'NO_AUTO_VALUE_ON_ZERO' */ ;
/*!50003 DROP PROCEDURE IF EXISTS `sp_modificar_rol` */;
/*!50003 SET @saved_cs_client      = @@character_set_client */ ;
/*!50003 SET @saved_cs_results     = @@character_set_results */ ;
/*!50003 SET @saved_col_connection = @@collation_connection */ ;
/*!50003 SET character_set_client  = utf8mb4 */ ;
/*!50003 SET character_set_results = utf8mb4 */ ;
/*!50003 SET collation_connection  = utf8mb4_unicode_ci */ ;
DELIMITER ;;
CREATE DEFINER=`root`@`localhost` PROCEDURE `sp_modificar_rol`(

    IN p_id_rol INT,

    IN p_nuevo_nombre VARCHAR(15),

    IN p_id_usuario_auditor INT

)
BEGIN

    DECLARE v_viejo_nombre VARCHAR(15);



    DECLARE EXIT HANDLER FOR SQLEXCEPTION

    BEGIN

        ROLLBACK;

        SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'Error interno: No se pudo modificar el rol de forma atómica.';

    END;



    SET TRANSACTION ISOLATION LEVEL REPEATABLE READ;

    START TRANSACTION;



    

    

    SELECT `nombre_rol` INTO v_viejo_nombre 

    FROM `tbl_rol` 

    WHERE `id_rol` = p_id_rol 

    FOR UPDATE;



    

    UPDATE `tbl_rol` 

    SET `nombre_rol` = p_nuevo_nombre 

    WHERE `id_rol` = p_id_rol;



    

    INSERT INTO `tbl_bitacora` (`fecha_hora`, `nombre_modulo`, `accion`, `datos_nuevos`, `datos_viejos`, `id_usuario`, `prioridad`, `descripcion`)

    VALUES (

        NOW(), 

        'Roles', 

        'MODIFICAR', 

        JSON_OBJECT('id_rol', p_id_rol, 'nombre_rol', p_nuevo_nombre), 

        JSON_OBJECT('id_rol', p_id_rol, 'nombre_rol', v_viejo_nombre), 

        p_id_usuario_auditor, 

        'Media', 

        CONCAT('Se modifico el rol ID ', p_id_rol, ' de "', v_viejo_nombre, '" a "', p_nuevo_nombre, '".')

    );



    COMMIT;

END ;;
DELIMITER ;
/*!50003 SET sql_mode              = @saved_sql_mode */ ;
/*!50003 SET character_set_client  = @saved_cs_client */ ;
/*!50003 SET character_set_results = @saved_cs_results */ ;
/*!50003 SET collation_connection  = @saved_col_connection */ ;
/*!50003 SET @saved_sql_mode       = @@sql_mode */ ;
/*!50003 SET sql_mode              = 'NO_AUTO_VALUE_ON_ZERO' */ ;
/*!50003 DROP PROCEDURE IF EXISTS `sp_modificar_usuario` */;
/*!50003 SET @saved_cs_client      = @@character_set_client */ ;
/*!50003 SET @saved_cs_results     = @@character_set_results */ ;
/*!50003 SET @saved_col_connection = @@collation_connection */ ;
/*!50003 SET character_set_client  = utf8mb4 */ ;
/*!50003 SET character_set_results = utf8mb4 */ ;
/*!50003 SET collation_connection  = utf8mb4_unicode_ci */ ;
DELIMITER ;;
CREATE DEFINER=`root`@`localhost` PROCEDURE `sp_modificar_usuario`(

    IN p_id_usuario INT,

    IN p_username VARCHAR(255),

    IN p_cedula VARCHAR(10),

    IN p_id_rol INT,

    IN p_correo VARCHAR(2048),

    IN p_nombres VARCHAR(2048),

    IN p_apellidos VARCHAR(2048),

    IN p_telefono VARCHAR(2048),

    IN p_id_usuario_auditor INT

)
BEGIN

    

    DECLARE v_username VARCHAR(255);

    DECLARE v_cedula VARCHAR(10);

    DECLARE v_id_rol INT;

    DECLARE v_correo VARCHAR(2048);

    DECLARE v_nombres VARCHAR(2048);

    DECLARE v_apellidos VARCHAR(2048);

    DECLARE v_telefono VARCHAR(2048);



    

    DECLARE EXIT HANDLER FOR SQLEXCEPTION

    BEGIN

        ROLLBACK;

        SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'Error interno: No se pudo modificar el usuario.';

    END;



    SET TRANSACTION ISOLATION LEVEL REPEATABLE READ;

    START TRANSACTION;



    

    SELECT `id_rol` FROM `tbl_rol` WHERE `id_rol` = p_id_rol LOCK IN SHARE MODE;



    

    SELECT `username`, `cedula`, `id_rol`, `correo`, `nombres`, `apellidos`, `telefono` 

    INTO v_username, v_cedula, v_id_rol, v_correo, v_nombres, v_apellidos, v_telefono

    FROM `tbl_usuarios`

    WHERE `id_usuario` = p_id_usuario

    LIMIT 1 FOR UPDATE;



    

    UPDATE `tbl_usuarios` 

    SET `username`  = p_username, 

        `cedula`    = p_cedula, 

        `id_rol`    = p_id_rol, 

        `correo`    = p_correo, 

        `nombres`   = p_nombres, 

        `apellidos` = p_apellidos, 

        `telefono`  = p_telefono 

    WHERE `id_usuario` = p_id_usuario;



    

    INSERT INTO `tbl_bitacora` (`fecha_hora`, `nombre_modulo`, `accion`, `datos_nuevos`, `datos_viejos`, `id_usuario`, `prioridad`, `descripcion`)

    VALUES (

        NOW(),

        'Usuario',

        'MODIFICAR',

        JSON_OBJECT(

            'id_usuario', p_id_usuario, 

            'username', p_username, 

            'cedula', p_cedula, 

            'id_rol', p_id_rol, 

            'correo', p_correo, 

            'nombres', p_nombres,

            'apellidos', p_apellidos,

            'telefono', p_telefono

        ),

        JSON_OBJECT(

            'id_usuario', p_id_usuario, 

            'username', v_username, 

            'cedula', v_cedula, 

            'id_rol', v_id_rol, 

            'correo', v_correo,

            'nombres', v_nombres,

            'apellidos', v_apellidos,

            'telefono', v_telefono

        ),

        p_id_usuario_auditor, 

        'media',

        CONCAT('Se modificaron los datos de identidad y contacto del usuario con ID: ', p_id_usuario, '.')

    );



    COMMIT;

END ;;
DELIMITER ;
/*!50003 SET sql_mode              = @saved_sql_mode */ ;
/*!50003 SET character_set_client  = @saved_cs_client */ ;
/*!50003 SET character_set_results = @saved_cs_results */ ;
/*!50003 SET collation_connection  = @saved_col_connection */ ;
/*!50003 SET @saved_sql_mode       = @@sql_mode */ ;
/*!50003 SET sql_mode              = 'NO_AUTO_VALUE_ON_ZERO' */ ;
/*!50003 DROP PROCEDURE IF EXISTS `sp_obtener_rol_por_id` */;
/*!50003 SET @saved_cs_client      = @@character_set_client */ ;
/*!50003 SET @saved_cs_results     = @@character_set_results */ ;
/*!50003 SET @saved_col_connection = @@collation_connection */ ;
/*!50003 SET character_set_client  = utf8mb4 */ ;
/*!50003 SET character_set_results = utf8mb4 */ ;
/*!50003 SET collation_connection  = utf8mb4_unicode_ci */ ;
DELIMITER ;;
CREATE DEFINER=`root`@`localhost` PROCEDURE `sp_obtener_rol_por_id`(

    IN p_id_rol INT

)
BEGIN

    

    DECLARE EXIT HANDLER FOR SQLEXCEPTION

    BEGIN

        SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'Error interno: No se pudo obtener la información del rol.';

    END;



    SELECT * FROM `tbl_rol` 

    WHERE `id_rol` = p_id_rol

    LIMIT 1

    FOR UPDATE;

END ;;
DELIMITER ;
/*!50003 SET sql_mode              = @saved_sql_mode */ ;
/*!50003 SET character_set_client  = @saved_cs_client */ ;
/*!50003 SET character_set_results = @saved_cs_results */ ;
/*!50003 SET collation_connection  = @saved_col_connection */ ;
/*!50003 SET @saved_sql_mode       = @@sql_mode */ ;
/*!50003 SET sql_mode              = 'NO_AUTO_VALUE_ON_ZERO' */ ;
/*!50003 DROP PROCEDURE IF EXISTS `sp_obtener_usuario_por_id` */;
/*!50003 SET @saved_cs_client      = @@character_set_client */ ;
/*!50003 SET @saved_cs_results     = @@character_set_results */ ;
/*!50003 SET @saved_col_connection = @@collation_connection */ ;
/*!50003 SET character_set_client  = utf8mb4 */ ;
/*!50003 SET character_set_results = utf8mb4 */ ;
/*!50003 SET collation_connection  = utf8mb4_unicode_ci */ ;
DELIMITER ;;
CREATE DEFINER=`root`@`localhost` PROCEDURE `sp_obtener_usuario_por_id`(

    IN p_id_usuario INT

)
BEGIN

    

    DECLARE EXIT HANDLER FOR SQLEXCEPTION

    BEGIN

        SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'Error interno: No se pudo obtener la información del usuario.';

    END;



    SELECT

        u.`id_usuario`,

        u.`username`,

        u.`cedula`,

        u.`id_rol`,

        r.`nombre_rol`,

        u.`correo`,

        u.`nombres`,

        u.`apellidos`,

        u.`telefono`,

        u.`estatus`,

        u.`foto_perfil`

    FROM `tbl_usuarios` AS u

    INNER JOIN `tbl_rol` AS r ON u.`id_rol` = r.`id_rol`

    WHERE u.`id_usuario` = p_id_usuario

    LIMIT 1

    FOR UPDATE;

END ;;
DELIMITER ;
/*!50003 SET sql_mode              = @saved_sql_mode */ ;
/*!50003 SET character_set_client  = @saved_cs_client */ ;
/*!50003 SET character_set_results = @saved_cs_results */ ;
/*!50003 SET collation_connection  = @saved_col_connection */ ;
/*!50003 SET @saved_sql_mode       = @@sql_mode */ ;
/*!50003 SET sql_mode              = 'NO_AUTO_VALUE_ON_ZERO' */ ;
/*!50003 DROP PROCEDURE IF EXISTS `sp_registrar_rol` */;
/*!50003 SET @saved_cs_client      = @@character_set_client */ ;
/*!50003 SET @saved_cs_results     = @@character_set_results */ ;
/*!50003 SET @saved_col_connection = @@collation_connection */ ;
/*!50003 SET character_set_client  = utf8mb4 */ ;
/*!50003 SET character_set_results = utf8mb4 */ ;
/*!50003 SET collation_connection  = utf8mb4_unicode_ci */ ;
DELIMITER ;;
CREATE DEFINER=`root`@`localhost` PROCEDURE `sp_registrar_rol`(

    IN p_nombre_rol VARCHAR(15),

    IN p_id_usuario_auditor INT

)
BEGIN

    DECLARE v_nuevo_id INT;



    

    DECLARE EXIT HANDLER FOR SQLEXCEPTION

    BEGIN

        ROLLBACK;

        SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'Error interno: No se pudo registrar el rol y sus permisos de forma atómica.';

    END;



    

    SET TRANSACTION ISOLATION LEVEL REPEATABLE READ;

    START TRANSACTION;



    

    INSERT INTO `tbl_rol` (`nombre_rol`) 

    VALUES (p_nombre_rol);



    

    SET v_nuevo_id = LAST_INSERT_ID();



    

    

    INSERT INTO `tbl_permisos` (`accion`, `id_rol`, `id_modulo`, `estatus`)

    SELECT a.accion, v_nuevo_id, m.id_modulo, 'No Permitido'

    FROM `tbl_modulos` m

    CROSS JOIN (

        SELECT 'Ingresar' AS accion UNION ALL

        SELECT 'Incluir'   UNION ALL

        SELECT 'Consultar' UNION ALL

        SELECT 'Modificar' UNION ALL

        SELECT 'Eliminar'  UNION ALL

        SELECT 'Reportar'

    ) a;



    

    INSERT INTO `tbl_bitacora` (`fecha_hora`, `nombre_modulo`, `accion`, `datos_nuevos`, `datos_viejos`, `id_usuario`, `prioridad`, `descripcion`)

    VALUES (

        NOW(), 

        'Roles', 

        'INCLUIR', 

        JSON_OBJECT('id_rol', v_nuevo_id, 'nombre_rol', p_nombre_rol), 

        NULL, 

        p_id_usuario_auditor, 

        'Alta', 

        CONCAT('Se incluyo un nuevo rol: ', p_nombre_rol)

    );



    COMMIT;

END ;;
DELIMITER ;
/*!50003 SET sql_mode              = @saved_sql_mode */ ;
/*!50003 SET character_set_client  = @saved_cs_client */ ;
/*!50003 SET character_set_results = @saved_cs_results */ ;
/*!50003 SET collation_connection  = @saved_col_connection */ ;

--
-- Final view structure for view `v_ips_bloqueadas`
--

/*!50001 DROP VIEW IF EXISTS `v_ips_bloqueadas`*/;
/*!50001 SET @saved_cs_client          = @@character_set_client */;
/*!50001 SET @saved_cs_results         = @@character_set_results */;
/*!50001 SET @saved_col_connection     = @@collation_connection */;
/*!50001 SET character_set_client      = utf8mb4 */;
/*!50001 SET character_set_results     = utf8mb4 */;
/*!50001 SET collation_connection      = utf8mb4_general_ci */;
/*!50001 CREATE ALGORITHM=UNDEFINED */
/*!50013 DEFINER=`root`@`localhost` SQL SECURITY DEFINER */
/*!50001 VIEW `v_ips_bloqueadas` AS select `si`.`direccion_ip` AS `direccion_ip`,`si`.`username` AS `username`,`si`.`motivo_bloqueo` AS `motivo_bloqueo`,`si`.`fecha_bloqueo` AS `fecha_bloqueo`,`si`.`fecha_desbloqueo` AS `fecha_desbloqueo`,`si`.`nivel_riesgo` AS `nivel_riesgo`,timestampdiff(MINUTE,`si`.`fecha_bloqueo`,current_timestamp()) AS `minutos_bloqueado` from `seguridad_ip` `si` where `si`.`esta_bloqueado` = 1 and (`si`.`fecha_desbloqueo` is null or `si`.`fecha_desbloqueo` > current_timestamp()) */;
/*!50001 SET character_set_client      = @saved_cs_client */;
/*!50001 SET character_set_results     = @saved_cs_results */;
/*!50001 SET collation_connection      = @saved_col_connection */;
/*!40103 SET TIME_ZONE=@OLD_TIME_ZONE */;

/*!40101 SET SQL_MODE=@OLD_SQL_MODE */;
/*!40014 SET FOREIGN_KEY_CHECKS=@OLD_FOREIGN_KEY_CHECKS */;
/*!40014 SET UNIQUE_CHECKS=@OLD_UNIQUE_CHECKS */;
/*!40101 SET CHARACTER_SET_CLIENT=@OLD_CHARACTER_SET_CLIENT */;
/*!40101 SET CHARACTER_SET_RESULTS=@OLD_CHARACTER_SET_RESULTS */;
/*!40101 SET COLLATION_CONNECTION=@OLD_COLLATION_CONNECTION */;
/*!40111 SET SQL_NOTES=@OLD_SQL_NOTES */;

-- Dump completed on 2026-12-03 13:38:44
