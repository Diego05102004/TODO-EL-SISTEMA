(function () {
    'use strict';

    const table = document.getElementById('tablaOrdenesDespacho');
    const detailModal = document.getElementById('detalleOrdenModal');
    const detailProducts = document.getElementById('detalleOrdenProductos');

    if (!table || !detailModal || !detailProducts) {
        return;
    }

    function showMessage(icon, title, text) {
        if (window.Swal && typeof window.Swal.fire === 'function') {
            return window.Swal.fire({ icon: icon, title: title, text: text });
        }
        window.alert(title + '\n' + text);
        return Promise.resolve();
    }

    async function displayDetails(button) {
        document.getElementById('detalleOrdenId').textContent = button.dataset.orderId || '';
        document.getElementById('detalleFacturaId').textContent = button.dataset.invoiceId || '';
        document.getElementById('detalleOrdenFecha').textContent = button.dataset.date || '';
        document.getElementById('detalleOrdenCliente').textContent = button.dataset.client || '';
        document.getElementById('detalleOrdenCedula').textContent = button.dataset.cedula || '';
        detailProducts.replaceChildren();

        let products = [];
        try {
            const formData = new FormData();
            formData.append('accion', 'obtenerProductosFactura');
            formData.append('id_factura', button.dataset.invoiceId);
            const response = await fetch(requestUrl(), {
                method: 'POST',
                body: formData,
                credentials: 'same-origin'
            });
            const result = await response.json();
            if (!response.ok || result.status !== 'success') {
                throw new Error(result.message || 'No se pudieron cargar los productos.');
            }
            products = Array.isArray(result.productos) ? result.productos : [];
        } catch (error) {
            showMessage('error', 'No se pudieron cargar los detalles', error.message);
            return;
        }

        products.forEach(function (product) {
            const quantity = Number(product.cantidad) || 0;
            const price = Number(product.precio_unitario) || 0;
            const subtotal = Number(product.subtotal);
            const values = [
                product.codigo,
                product.producto,
                product.modelo,
                product.marca,
                product.serial,
                quantity,
                formatAmount(price),
                formatAmount(Number.isFinite(subtotal) ? subtotal : quantity * price)
            ];
            const row = document.createElement('tr');

            values.forEach(function (value) {
                const cell = document.createElement('td');
                cell.textContent = value == null ? '' : String(value);
                row.appendChild(cell);
            });
            detailProducts.appendChild(row);
        });

        if (products.length === 0) {
            const row = document.createElement('tr');
            const cell = document.createElement('td');
            cell.colSpan = 8;
            cell.textContent = 'La orden no tiene productos asociados.';
            row.appendChild(cell);
            detailProducts.appendChild(row);
        }

        detailModal.style.display = 'block';
        detailModal.setAttribute('aria-hidden', 'false');
        document.body.style.overflow = 'hidden';
    }

    function formatAmount(value) {
        return new Intl.NumberFormat('es-VE', {
            minimumFractionDigits: 2,
            maximumFractionDigits: 2
        }).format(value) + ' Bs.';
    }

    function closeDetails() {
        detailModal.style.display = 'none';
        detailModal.setAttribute('aria-hidden', 'true');
        document.body.style.overflow = '';
    }

    function requestUrl() {
        const url = new URL(window.location.href);
        url.hash = '';
        return url.toString();
    }

    function setButtonBusy(button, busy, originalText) {
        button.disabled = busy;
        button.setAttribute('aria-busy', busy ? 'true' : 'false');
        if (busy) {
            button.dataset.originalHtml = button.innerHTML;
            button.textContent = originalText;
        } else if (button.dataset.originalHtml !== undefined) {
            button.innerHTML = button.dataset.originalHtml;
            delete button.dataset.originalHtml;
        }
    }

    async function downloadOrder(button) {
        const orderId = button.dataset.orderId;
        const formData = new FormData();
        formData.append('accion', 'descargarOrden');
        formData.append('descargarOrden', orderId);
        setButtonBusy(button, true, '...');

        try {
            const response = await fetch(requestUrl(), {
                method: 'POST',
                body: formData,
                credentials: 'same-origin'
            });
            const blob = await response.blob();
            const contentType = (response.headers.get('Content-Type') || '').toLowerCase();

            if (!response.ok || !contentType.includes('application/pdf') || blob.size === 0) {
                const message = (await blob.text()).trim();
                throw new Error(message || 'El servidor no pudo generar el PDF.');
            }

            const url = URL.createObjectURL(blob);
            const link = document.createElement('a');
            link.href = url;
            link.download = 'orden_despacho_' + orderId + '.pdf';
            document.body.appendChild(link);
            link.click();
            link.remove();
            window.setTimeout(function () {
                URL.revokeObjectURL(url);
            }, 1000);
        } catch (error) {
            showMessage('error', 'Error al descargar la orden', error.message);
        } finally {
            setButtonBusy(button, false);
        }
    }

    async function cancelOrder(button) {
        const orderId = button.dataset.orderId;
        if (!window.Swal || typeof window.Swal.fire !== 'function') {
            showMessage('error', 'No se pudo confirmar la anulación', 'El componente de confirmación no está disponible.');
            return;
        }

        const confirmation = await window.Swal.fire({
            title: '¿Anular esta orden?',
            text: 'La orden dejará de aparecer en el listado y esta acción no se puede revertir.',
            icon: 'warning',
            showCancelButton: true,
            confirmButtonText: 'Sí, anular',
            cancelButtonText: 'Cancelar',
            confirmButtonColor: '#dc3545'
        });

        if (!confirmation.isConfirmed) {
            return;
        }

        const formData = new FormData();
        formData.append('accion', 'anularOrden');
        formData.append('id_orden_despachos', orderId);
        setButtonBusy(button, true, '...');

        try {
            const response = await fetch(requestUrl(), {
                method: 'POST',
                body: formData,
                credentials: 'same-origin'
            });
            const result = await response.json();

            if (!response.ok || result.status !== 'success') {
                throw new Error(result.message || 'No se pudo anular la orden.');
            }

            const row = button.closest('tr');
            const dataTable = window.jQuery &&
                window.jQuery.fn &&
                window.jQuery.fn.DataTable &&
                window.jQuery.fn.DataTable.isDataTable(table)
                ? window.jQuery(table).DataTable()
                : null;

            if (dataTable) {
                dataTable.row(row).remove().draw(false);
            } else if (row) {
                row.remove();
            }
            showMessage('success', 'Orden anulada', 'La orden de despacho fue anulada correctamente.');
        } catch (error) {
            setButtonBusy(button, false);
            showMessage('error', 'Error al anular la orden', error.message);
        } finally {
            if (button.isConnected) {
                setButtonBusy(button, false);
            }
        }
    }

    async function confirmOrder(button) {
            const orderId = button.dataset.orderId;
            const currentStatus = button.dataset.orderStatus || '';

            if (!window.Swal || typeof window.Swal.fire !== 'function') {
                showMessage('error', 'No se pudo confirmar el despacho', 'El componente de confirmación no está disponible.');
                return;
            }

            const confirmation = await window.Swal.fire({
                title: '¿Confirmar despacho?',
                text: 'La orden quedará marcada como Entregada.',
                icon: 'question',
                showCancelButton: true,
                confirmButtonText: 'Sí, confirmar',
                cancelButtonText: 'Cancelar',
                confirmButtonColor: '#198754'
            });

            if (!confirmation.isConfirmed) {
                return;
            }

            const formData = new FormData();
            formData.append('accion', 'cambiar_estado_orden');
            formData.append('id', orderId);
            formData.append('estado_actual', currentStatus);
            setButtonBusy(button, true, '...');

            try {
                const response = await fetch(requestUrl(), {
                    method: 'POST',
                    body: formData,
                    credentials: 'same-origin'
                });
                const result = await response.json();

                if (!response.ok || result.status !== 'success') {
                    throw new Error(result.message || 'No se pudo confirmar el despacho.');
                }

                const row = button.closest('tr');
                if (row) {
                    const statusCell = row.querySelector('.role-badge');
                    if (statusCell) {
                        statusCell.textContent = result.nuevo_estado;
                    }

                    const confirmButton = row.querySelector('[data-order-action="confirm"]');
                    if (confirmButton) {
                        confirmButton.remove();
                    }

                    const cancelButton = row.querySelector('[data-order-action="cancel"]');
                    if (cancelButton) {
                        cancelButton.remove();
                    }
                }

                showMessage('success', 'Despacho confirmado', 'La orden quedó marcada como Entregada.');
            } catch (error) {
                showMessage('error', 'Error al confirmar el despacho', error.message);
            } finally {
                if (button.isConnected) {
                    setButtonBusy(button, false);
                }
            }
    }

    table.addEventListener('click', function (event) {
        const button = event.target.closest('[data-order-action]');
        if (!button) {
            return;
        }

        if (button.dataset.orderAction === 'detail') {
            displayDetails(button);
        } else if (button.dataset.orderAction === 'download') {
            downloadOrder(button);
        } else if (button.dataset.orderAction === 'cancel') {
            cancelOrder(button);
        } else if (button.dataset.orderAction === 'confirm') {
            confirmOrder(button);
        }
    });

    detailModal.addEventListener('click', function (event) {
        if (event.target === detailModal || event.target.closest('[data-close-details]')) {
            closeDetails();
        }
    });

    document.addEventListener('keydown', function (event) {
        if (event.key === 'Escape' && detailModal.getAttribute('aria-hidden') === 'false') {
            closeDetails();
        }
    });
})();
