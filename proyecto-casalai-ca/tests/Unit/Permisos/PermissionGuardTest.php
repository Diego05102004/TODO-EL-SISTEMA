<?php
use PHPUnit\Framework\TestCase;
use Usuario\ProyectoCasalaiCa\Modelo\Clases\PermissionGuard;

final class PermissionGuardTest extends TestCase
{
    public function testPaymentFormPostWithoutActionRequiresModuleEntryPermission(): void
    {
        $permission = PermissionGuard::getRequiredPermission(
            '',
            true,
            'PasareladePago',
            ['id_factura' => '42']
        );

        $this->assertSame('ingresar', $permission);
    }

    public function testActionlessPostOnOtherRoutesRemainsUnauthorized(): void
    {
        $permission = PermissionGuard::getRequiredPermission(
            '',
            true,
            'gestionarfactura',
            ['id_factura' => '42']
        );

        $this->assertNull($permission);
    }

    public function testPaymentSubmissionStillRequiresInclusionPermission(): void
    {
        $permission = PermissionGuard::getRequiredPermission(
            'ingresar',
            true,
            'PasareladePago',
            ['id_factura' => '42']
        );

        $this->assertSame('incluir', $permission);
    }

    public function testInvoiceDownloadUsesReadPermission(): void
    {
        $permission = PermissionGuard::getRequiredPermission(
            'descargarFactura',
            true,
            'gestionarfactura',
            ['descargarFactura' => '42']
        );

        $this->assertSame('consultar', $permission);
    }
}
