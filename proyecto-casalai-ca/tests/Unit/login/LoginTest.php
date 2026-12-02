<?php
use PHPUnit\Framework\TestCase;
use Usuario\ProyectoCasalaiCa\Config\Encryption;
use Usuario\ProyectoCasalaiCa\Modelo\Clases\Login;

/*
 * Pruebas unitarias del módulo Login.
 *
 * Secciones:
 * - Dobles: `StatementDoubleLogin`, `PDODoubleLogin` (co) y `PDODoubleLoginP` (cop) simulando consultas, inserts, updates y transacciones.
 * - Escenarios: login ok/fallo, solicitar recuperación, validar token, actualizar contraseña,
 *   registrar usuario+cliente (ok y username duplicado).
 */

// ======================================
// Dobles de prueba (PDOStatement/Login)
// ======================================
class StatementDoubleLogin
{
    public static array $inserts = [];

    private string $sql;
    private array $rows;
    private ?array $row;
    private mixed $scalar;
    private array $bound = [];

    public function __construct(string $sql, array $data = [])
    {
        $this->sql = $sql;
        $this->rows = $data['rows'] ?? [];
        $this->row = $data['row'] ?? null;
        $this->scalar = $data['scalar'] ?? null;
    }

    public function bindParam($name, &$value, $type = null)
    {
        $this->bound[$name] = $value;
    }

    public function execute(array $params = [])
    {
        if (stripos($this->sql, 'INSERT INTO tbl_') === 0) {
            self::$inserts[] = ['sql' => $this->sql, 'params' => $params];
        }
        return true;
    }

    public function fetch($mode = null)
    {
        if ($this->row !== null) return $this->row;
        if ($this->scalar !== null) return $this->scalar;
        return null;
    }

    public function fetchAll($mode = null)
    {
        return $this->rows;
    }

    public function rowCount(): int
    {
        return 1;
    }

    public function fetchColumn($columnNumber = 0)
    {
        return $this->scalar;
    }
}

// ======================
// Doble de prueba (PDO - co)
// ======================
class PDODoubleLogin extends PDO
{
    public bool $inTx = false;
    public static bool $usernameExists = false; // controla SELECT COUNT(*)
    public static array $recoveryRows = [];

    public function __construct() {}
    public function setAttribute($attribute, $value) { return true; }
    public function beginTransaction(): bool { $this->inTx = true; return true; }
    public function commit(): bool { $this->inTx = false; return true; }
    public function rollBack(): bool { $this->inTx = false; return true; }
    public function inTransaction(): bool { return $this->inTx; }

    public function prepare($statement, array $options = [])
    {
        $sql = trim($statement);
        // SELECT COUNT(*) FROM tbl_usuarios WHERE username = ? (colocado antes del SELECT general por username)
        if (stripos($sql, 'SELECT COUNT(*) FROM tbl_usuarios WHERE username') !== false) {
            return new StatementDoubleLogin($sql, [ 'scalar' => (int)self::$usernameExists ]);
        }
        if (stripos($sql, 'SELECT id_usuario, correo FROM tbl_usuarios') !== false) {
            return new StatementDoubleLogin($sql, ['rows' => self::$recoveryRows]);
        }
        // SELECT join usuario/rol por username
        if (stripos($sql, 'FROM') !== false && stripos($sql, 'tbl_usuarios') !== false && stripos($sql, 'WHERE u.username =') !== false) {
            $hash = password_hash('secret123', PASSWORD_DEFAULT);
            return new StatementDoubleLogin($sql, [
                'row' => [
                    'id_usuario' => 10,
                    'id_rol' => 2,
                    'nombre_rol' => 'Supervisor',
                    'username' => 'admin',
                    'password' => $hash,
                    'cedula' => 'V-10',
                    'foto_perfil' => null, // Asegurarse de que esta clave existe
                    'intentos_fallidos' => 0,
                ],
            ]);
        }
        // SELECT id_usuario FROM tbl_usuarios WHERE correo = ?
        if (stripos($sql, 'SELECT id_usuario FROM tbl_usuarios WHERE correo') !== false) {
            return new StatementDoubleLogin($sql, [ 'row' => ['id_usuario' => 10] ]);
        }
        // DELETE FROM tbl_recuperar WHERE id_usuario = ?
        if (stripos($sql, 'DELETE FROM tbl_recuperar WHERE id_usuario') !== false) {
            return new StatementDoubleLogin($sql);
        }
        // INSERT INTO tbl_recuperar (...)
        if (stripos($sql, 'INSERT INTO tbl_recuperar') !== false) {
            return new StatementDoubleLogin($sql);
        }
        // SELECT * FROM tbl_recuperar WHERE id_usuario = ? AND token = ? AND utilizado = 0 AND expiracion > NOW()
        if (stripos($sql, 'SELECT * FROM tbl_recuperar') !== false && stripos($sql, 'utilizado = 0') !== false) {
            return new StatementDoubleLogin($sql, [
                'row' => [
                    'id_usuario' => 10,
                    'token' => 'tok',
                    'utilizado' => 0,
                ],
            ]);
        }
        // UPDATE tbl_usuarios SET password = ? WHERE id_usuario = ?
        if (stripos($sql, 'UPDATE tbl_usuarios SET password') !== false) {
            return new StatementDoubleLogin($sql);
        }
        // UPDATE tbl_recuperar SET utilizado = 1 WHERE id_usuario = ?
        if (stripos($sql, 'UPDATE tbl_recuperar SET utilizado = 1 WHERE id_usuario') !== false) {
            return new StatementDoubleLogin($sql);
        }
        // INSERT INTO tbl_usuarios (...)
        if (stripos($sql, 'INSERT INTO tbl_usuarios') !== false) {
            return new StatementDoubleLogin($sql);
        }

        return new StatementDoubleLogin($sql);
    }
}

// ======================
// Doble de prueba (PDO - cop)
// ======================
class PDODoubleLoginP extends PDO
{
    public bool $inTx = false;

    public function __construct() {}
    public function setAttribute($attribute, $value) { return true; }
    public function beginTransaction(): bool { $this->inTx = true; return true; }
    public function commit(): bool { $this->inTx = false; return true; }
    public function rollBack(): bool { $this->inTx = false; return true; }
    public function inTransaction(): bool { return $this->inTx; }

    public function prepare($statement, array $options = [])
    {
        $sql = trim($statement);
        // INSERT INTO tbl_clientes (...)
        if (stripos($sql, 'INSERT INTO tbl_clientes') !== false) {
            return new StatementDoubleLogin($sql);
        }
        return new StatementDoubleLogin($sql);
    }
}

class LoginWithPDOStubs extends Login
{
    private PDODoubleLogin $securityPdo;
    private PDODoubleLoginP $principalPdo;

    public function __construct(PDODoubleLogin $securityPdo, PDODoubleLoginP $principalPdo)
    {
        $this->securityPdo = $securityPdo;
        $this->principalPdo = $principalPdo;
    }

    protected function ejecutarConConexionSegura($operation, $tipo = 'S')
    {
        $pdo = $tipo === 'S' ? $this->securityPdo : $this->principalPdo;
        $pdo->beginTransaction();

        try {
            $resultado = $operation($pdo);
            $pdo->commit();
            return $resultado;
        } catch (Throwable $e) {
            if ($pdo->inTransaction()) {
                $pdo->rollBack();
            }
            throw $e;
        }
    }
}

// ================================
// Casos de prueba (Unit scenarios)
// ================================
final class LoginTest extends TestCase
{
    // Helper: crea `Login` con dos conexiones stub (co y cop)
    private function nuevoLoginConPDOStub(
        ?PDODoubleLogin $securityPdo = null,
        ?PDODoubleLoginP $principalPdo = null
    ): Login
    {
        return new LoginWithPDOStubs(
            $securityPdo ?? new PDODoubleLogin(),
            $principalPdo ?? new PDODoubleLoginP()
        );
    }

    // LGN-UNIT-001: Login correcto (password_verify true)
    public function testExisteLoginOk(): void
    {
        $l = $this->nuevoLoginConPDOStub();
        $l->setUsername('admin');
        $l->setPassword('secret123');
        $r = $l->existe();
        
        $this->assertSame('existe', $r['resultado']);
        $this->assertSame('admin', $r['mensaje']);
        $this->assertSame('Supervisor', $r['nombre_rol']);
    }

    // LGN-UNIT-002: Login falla por password incorrecto
    public function testExisteLoginFailPassword(): void
    {
        $l = $this->nuevoLoginConPDOStub();
        $l->setUsername('admin');
        $l->setPassword('wrong');
        $r = $l->existe();
        $this->assertSame('noexiste', $r['resultado']);
    }

    // LGN-UNIT-003: Solicitar recuperación OK
    public function testSolicitarRecuperacionOk(): void
    {
        $encryption = new Encryption();
        PDODoubleLogin::$recoveryRows = [
            ['id_usuario' => 9, 'correo' => 'legacy@example.com'],
            ['id_usuario' => 10, 'correo' => $encryption->encrypt('a@b.com')],
        ];
        $l = $this->nuevoLoginConPDOStub();
        $res = $l->solicitarRecuperacion('a@b.com');
        $this->assertSame('success', $res['status']);
        $this->assertArrayHasKey('token', $res);
        $this->assertSame(10, $res['id_usuario']);
    }

    // LGN-UNIT-004: Solicitar recuperación email no registrado
    public function testSolicitarRecuperacionEmailNoExiste(): void
    {
        PDODoubleLogin::$recoveryRows = [];
        $l = $this->nuevoLoginConPDOStub();

        $res = $l->solicitarRecuperacion('no@existe.com');
        $this->assertSame('error', $res['status']);
    }

    // LGN-UNIT-005: Validar token OK
    public function testValidarTokenOk(): void
    {
        $l = $this->nuevoLoginConPDOStub();
        $row = $l->validarToken(10, 'tok');
        $this->assertIsArray($row);
        $this->assertSame(10, $row['id_usuario']);
    }

    // LGN-UNIT-006: Actualizar password OK (transacción)
    public function testActualizarPasswordOk(): void
    {
        $l = $this->nuevoLoginConPDOStub();
        $ok = $l->actualizarPassword(10, 'newpass');
        $this->assertTrue($ok);
    }

    // LGN-UNIT-007: Registrar usuario + cliente OK
    public function testRegistrarUsuarioYClienteOk(): void
    {
        PDODoubleLogin::$usernameExists = false;
        StatementDoubleLogin::$inserts = [];
        $l = $this->nuevoLoginConPDOStub();
        $res = $l->registrarUsuarioYCliente([
            'nombre_usuario' => 'nuevo',
            'clave' => 'clave',
            'cedula' => 'V-12',
            'nombre' => 'Ana',
            'apellido' => 'Gomez',
            'correo' => 'ana@test.com',
            'telefono' => '0414',
            'direccion' => 'Dir 1',
        ]);
        $this->assertSame('success', $res['status']);

        $usuarioInsert = null;
        $clienteInsert = null;
        foreach (StatementDoubleLogin::$inserts as $insert) {
            if (stripos($insert['sql'], 'INSERT INTO tbl_usuarios') === 0) {
                $usuarioInsert = $insert;
            } elseif (stripos($insert['sql'], 'INSERT INTO tbl_clientes') === 0) {
                $clienteInsert = $insert;
            }
        }

        $this->assertIsArray($usuarioInsert);
        $this->assertIsArray($clienteInsert);
        $encryption = new Encryption();
        $usuarioParams = $usuarioInsert['params'];
        $clienteParams = $clienteInsert['params'];

        $this->assertSame('nuevo', $usuarioParams[0]);
        $this->assertSame('V-12', $usuarioParams[2]);
        $this->assertNotSame('Ana', $usuarioParams[3]);
        $this->assertNotSame('Gomez', $usuarioParams[4]);
        $this->assertNotSame('ana@test.com', $usuarioParams[5]);
        $this->assertNotSame('0414', $usuarioParams[6]);
        $this->assertSame('Ana', $encryption->decrypt($usuarioParams[3]));
        $this->assertSame('Gomez', $encryption->decrypt($usuarioParams[4]));
        $this->assertSame('ana@test.com', $encryption->decrypt($usuarioParams[5]));
        $this->assertSame('0414', $encryption->decrypt($usuarioParams[6]));
        $this->assertTrue(password_verify('clave', $usuarioParams[1]));

        $this->assertNotSame('Ana Gomez', $clienteParams[0]);
        $this->assertSame('V-12', $clienteParams[1]);
        $this->assertNotSame('0414', $clienteParams[2]);
        $this->assertNotSame('Dir 1', $clienteParams[3]);
        $this->assertNotSame('ana@test.com', $clienteParams[4]);
        $this->assertSame('Ana Gomez', $encryption->decrypt($clienteParams[0]));
        $this->assertSame('0414', $encryption->decrypt($clienteParams[2]));
        $this->assertSame('Dir 1', $encryption->decrypt($clienteParams[3]));
        $this->assertSame('ana@test.com', $encryption->decrypt($clienteParams[4]));
    }

    // LGN-UNIT-008: Registrar usuario falla por username duplicado
    public function testRegistrarUsuarioYClienteUsernameDuplicado(): void
    {
        PDODoubleLogin::$usernameExists = true;
        $l = $this->nuevoLoginConPDOStub();
        $res = $l->registrarUsuarioYCliente([
            'nombre_usuario' => 'existente',
            'clave' => 'clave',
            'cedula' => 'V-12',
            'nombre' => 'Ana',
            'apellido' => 'Gomez',
            'correo' => 'ana@test.com',
            'telefono' => '0414',
            'direccion' => 'Dir 1',
        ]);
        $this->assertSame('error', $res['status']);
        $this->assertNotEmpty($res['mensaje']);
    }
}
