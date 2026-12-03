<?php
use PHPUnit\Framework\TestCase;
use Usuario\ProyectoCasalaiCa\Modelo\Clases\Permisos;

class PermisosReadTest extends TestCase {
    private Permisos $perm;

    protected function setUp(): void {
        $this->perm = new Permisos();
    }

    public function test_listar_roles_y_modulos(): void {
        $roles = $this->perm->getRoles();
        $modulos = $this->perm->getModulos();
        $this->assertIsArray($roles);
        $this->assertIsArray($modulos);
    }

    public function test_obtener_matriz_de_permisos(): void {
        $perms = $this->perm->getPermisosPorRolModulo();
        $this->assertIsArray($perms);
    }

    public function test_obtener_permisos_usuario_modulo(): void {
        // Usamos el primer rol y primer modulo si existen, sino se omite
        $roles = $this->perm->getRoles();
        $modulos = $this->perm->getModulos();
        if (empty($roles) || empty($modulos)) {
            $this->markTestSkipped('No hay roles o módulos para validar permisos.');
        }
        $idRol = (int)$roles[0]['id_rol'];
        $nombreModulo = $modulos[0]['nombre_modulo'];
        $res = $this->perm->getPermisosUsuarioModulo($idRol, $nombreModulo);
        $this->assertIsArray($res);
        $this->assertArrayHasKey('consultar', $res);
        $this->assertArrayHasKey('incluir', $res);
        $this->assertArrayHasKey('modificar', $res);
        $this->assertArrayHasKey('eliminar', $res);
    }

    public function test_acciones_no_aplicables_no_forman_parte_del_modulo(): void {
        $accionesPerfil = $this->perm->getAccionesSoportadasPorModulo('Perfil de Usuario');
        $accionesPedido = $this->perm->getAccionesSoportadasPorModulo('Pedidos');
        $accionesNotificaciones = $this->perm->getAccionesSoportadasPorModulo('Notificaciones');

        $this->assertContains('modificar', $accionesPerfil);
        $this->assertNotContains('eliminar', $accionesPerfil);
        $this->assertNotContains('generar reporte', $accionesPerfil);
        $this->assertNotContains('eliminar', $accionesPedido);
        $this->assertNotContains('generar reporte', $accionesPedido);
        $this->assertContains('incluir', $accionesNotificaciones);
    }

    public function test_falla_si_un_modulo_no_tiene_catalogo_de_acciones(): void {
        $this->expectException(\RuntimeException::class);
        $this->perm->getAccionesSoportadasPorModulo('Modulo inexistente');
    }
}
