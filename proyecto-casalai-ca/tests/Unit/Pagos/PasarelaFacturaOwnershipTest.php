<?php
use PHPUnit\Framework\TestCase;
use Usuario\ProyectoCasalaiCa\Modelo\Clases\PasareladePago;

final class PasarelaFacturaOwnershipTest extends TestCase
{
    private function createPasarelaWithOwnerResult(bool $belongsToClient): PasareladePago
    {
        $statement = $this->createMock(PDOStatement::class);
        $statement->expects($this->once())
            ->method('execute')
            ->with([42, '12345678'])
            ->willReturn(true);
        $statement->expects($this->once())
            ->method('fetchColumn')
            ->willReturn($belongsToClient ? 1 : false);

        $pdo = $this->createMock(PDO::class);
        $pdo->expects($this->once())
            ->method('prepare')
            ->with($this->stringContains('c.cedula = ?'))
            ->willReturn($statement);

        return new class($pdo) extends PasareladePago {
            private PDO $testPdo;

            public function __construct(PDO $pdo)
            {
                $this->testPdo = $pdo;
            }

            protected function ejecutarConConexionSegura($operation)
            {
                return $operation($this->testPdo);
            }
        };
    }

    public function testAllowsInvoiceOwnedByClient(): void
    {
        $pasarela = $this->createPasarelaWithOwnerResult(true);

        $this->assertTrue($pasarela->facturaPerteneceACliente(42, '12345678'));
    }

    public function testRejectsInvoiceOwnedByAnotherClient(): void
    {
        $pasarela = $this->createPasarelaWithOwnerResult(false);

        $this->assertFalse($pasarela->facturaPerteneceACliente(42, '12345678'));
    }

    public function testRejectsInvalidInvoiceOrMissingIdentityWithoutQueryingDatabase(): void
    {
        $pasarela = new class extends PasareladePago {
            public function __construct()
            {
            }

            protected function ejecutarConConexionSegura($operation)
            {
                throw new LogicException('La consulta no debe ejecutarse para entradas inválidas.');
            }
        };

        $this->assertFalse($pasarela->facturaPerteneceACliente('invalid', '12345678'));
        $this->assertFalse($pasarela->facturaPerteneceACliente(42, ''));
    }
}
