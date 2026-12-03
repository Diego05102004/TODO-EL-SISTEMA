(function () {
    const rootSelector = '#storeContent';
    const allowedPages = new Set(['catalogo', 'detalle_producto']);
    const cachedRoots = new Map();
    const rootAnchor = document.createComment('storefront-root');
    let activeUrl = window.location.href;

    function currentRoot() {
        return document.querySelector(rootSelector);
    }

    function cacheCurrentPage() {
        const root = currentRoot();
        if (root) cachedRoots.set(window.location.href, { root: root, title: document.title });
    }

    function showPage(url, root, title) {
        const oldRoot = currentRoot();
        if (!root || !oldRoot || !rootAnchor.parentNode) return false;

        cachedRoots.set(activeUrl, { root: oldRoot, title: document.title });
        oldRoot.remove();
        rootAnchor.parentNode.insertBefore(root, rootAnchor.nextSibling);
        document.title = title || document.title;
        activeUrl = url;
        window.scrollTo(0, 0);
        return true;
    }

    async function loadPage(url) {
        const cached = cachedRoots.get(url.href);
        if (cached) {
            showPage(url.href, cached.root, cached.title);
            return;
        }

        try {
            const response = await fetch(url.href, {
                credentials: 'same-origin',
                headers: { 'X-Requested-With': 'XMLHttpRequest' }
            });
            if (!response.ok) {
                throw new Error(`No se pudo cargar la página (${response.status}).`);
            }

            const html = await response.text();
            const parsed = new DOMParser().parseFromString(html, 'text/html');
            const nextRoot = parsed.querySelector(rootSelector);
            if (!nextRoot) {
                window.location.assign(url.href);
                return;
            }

            showPage(url.href, nextRoot, parsed.title);
        } catch (error) {
            console.error('Error al navegar por el catálogo:', error);
            mostrarErrorTienda(error.message || 'No se pudo cargar el producto.');
        }
    }

    function navigate(url, addHistory) {
        cacheCurrentPage();
        if (addHistory) {
            history.pushState({ storefront: true }, '', url.href);
        }
        loadPage(url);
    }

    function parseCartResponse(response) {
        return response.json().then(function (data) {
            if (!response.ok || data.status !== 'success') {
                throw new Error(data.message || 'No se pudo actualizar el carrito.');
            }
            return data;
        });
    }

    function postCatalogAction(values) {
        return fetch('?pagina=catalogo', {
            method: 'POST',
            credentials: 'same-origin',
            headers: {
                'Content-Type': 'application/x-www-form-urlencoded; charset=UTF-8',
                'X-Requested-With': 'XMLHttpRequest'
            },
            body: new URLSearchParams(values).toString()
        }).then(parseCartResponse);
    }

    function syncCartBadge() {
        fetch('?pagina=long_poll_notificaciones&action=cart_count', { credentials: 'same-origin' })
            .then(function (response) {
                if (!response.ok) throw new Error(`HTTP ${response.status}`);
                return response.json();
            })
            .then(function (data) {
                if (!data.success) return;
                let badge = document.querySelector('#cart-btn .cart-count-badge');
                const cartButton = document.getElementById('cart-btn');
                if (data.count > 0 && cartButton) {
                    if (!badge) {
                        badge = document.createElement('span');
                        badge.className = 'cart-count-badge';
                        cartButton.appendChild(badge);
                    }
                    badge.textContent = String(data.count);
                    badge.style.display = 'flex';
                } else if (badge) {
                    badge.remove();
                }
            })
            .catch(function (error) {
                console.error('No se pudo actualizar el contador del carrito:', error);
            });
    }

    function mostrarErrorTienda(message) {
        if (window.Swal) {
            window.Swal.fire({ icon: 'error', title: 'No se pudo completar la acción', text: message });
            return;
        }
        window.alert(message);
    }

    function solicitarInicioSesion() {
        if (typeof window.MensajeInicio === 'function') {
            window.MensajeInicio();
            return;
        }
        window.Swal.fire({
            icon: 'info',
            title: 'Inicia sesión',
            text: 'Para agregar productos al carrito, inicia sesión.',
            showCancelButton: true,
            confirmButtonText: 'Iniciar sesión',
            cancelButtonText: 'Cancelar'
        }).then(function (result) {
            if (result.isConfirmed) window.location.href = '?pagina=login';
        });
    }

    function crearControlCantidad(detalleId, cantidad, stock, tipo, cantidadComponente) {
        const control = document.createElement('div');
        control.className = 'cart-stepper';
        control.dataset.cartDetailId = String(detalleId);
        control.dataset.cartKind = tipo;
        control.dataset.quantity = String(cantidad);
        control.dataset.stock = String(stock);
        if (tipo === 'combo') {
            control.dataset.componentQuantity = String(cantidadComponente);
        }

        const decrease = document.createElement('button');
        decrease.type = 'button';
        decrease.className = 'cart-stepper-button';
        decrease.dataset.cartDecrease = '';
        decrease.setAttribute('aria-label', 'Disminuir cantidad');
        decrease.textContent = '−';

        const value = document.createElement('span');
        value.className = 'cart-stepper-value';
        value.innerHTML = '<i class="bi bi-cart-fill" aria-hidden="true"></i>';
        const amount = document.createElement('span');
        amount.textContent = String(cantidad);
        value.appendChild(amount);

        const increase = document.createElement('button');
        increase.type = 'button';
        increase.className = 'cart-stepper-button';
        increase.dataset.cartIncrease = '';
        increase.setAttribute('aria-label', 'Aumentar cantidad');
        increase.textContent = '+';
        increase.disabled = cantidad >= stock;

        control.append(decrease, value, increase);
        return control;
    }

    function aplicarEstadoCarrito(button, item, tipo) {
        if (!item || !item.valido || !item.id_carrito_detalle) {
            throw new Error('No se pudo obtener el estado actualizado del carrito.');
        }

        const stock = Number(button.dataset.stock || 0);
        const cantidadComponente = Number(item.cantidad_componente || 1);
        const control = crearControlCantidad(
            item.id_carrito_detalle,
            Number(item.cantidad),
            stock,
            tipo,
            cantidadComponente
        );
        button.replaceWith(control);
        syncCartBadge();
        document.dispatchEvent(new Event('storefront:cart-updated'));
    }

    function actualizarCantidad(control, cantidad) {
        const detailId = Number(control.dataset.cartDetailId);
        const tipo = control.dataset.cartKind;
        const cantidadBackend = tipo === 'combo'
            ? cantidad * Number(control.dataset.componentQuantity)
            : cantidad;

        control.querySelectorAll('button').forEach(function (button) {
            button.disabled = true;
        });

        postCatalogAction({
            accion: 'actualizar_carrito_catalogo',
            id_carrito_detalle: detailId,
            cantidad: cantidadBackend
        }).then(function () {
            control.dataset.quantity = String(cantidad);
            control.querySelector('.cart-stepper-value span').textContent = String(cantidad);
            control.querySelector('[data-cart-increase]').disabled = cantidad >= Number(control.dataset.stock);
            control.querySelector('[data-cart-decrease]').disabled = false;
            syncCartBadge();
            document.dispatchEvent(new Event('storefront:cart-updated'));
        }).catch(function (error) {
            control.querySelectorAll('button').forEach(function (button) {
                button.disabled = false;
            });
            control.querySelector('[data-cart-increase]').disabled =
                Number(control.dataset.quantity) >= Number(control.dataset.stock);
            mostrarErrorTienda(error.message);
        });
    }

    function eliminarDelCarrito(control) {
        control.querySelectorAll('button').forEach(function (button) {
            button.disabled = true;
        });

        postCatalogAction({
            accion: 'eliminar_carrito_catalogo',
            id_carrito_detalle: Number(control.dataset.cartDetailId)
        }).then(function () {
            const card = control.closest('.producto-card, .combo-card, .product-hero');
            const tipo = control.dataset.cartKind;
            const stock = Number(control.dataset.stock);
            if (!card) {
                mostrarErrorTienda('No se pudo identificar el producto en la vista actual.');
                return;
            }
            const button = document.createElement('button');
            button.type = 'button';
            button.dataset.stock = String(stock);
            button.className = tipo === 'combo'
                ? 'btn-agregar-carrito btn-agregar-combo btn btn-primary w-100'
                : 'store-add-product btn btn-primary';

            if (tipo === 'combo') {
                button.dataset.idCombo = card.dataset.idCombo;
                button.innerHTML = '<i class="bi bi-cart-plus"></i> Agregar Combo';
            } else {
                button.dataset.idProducto = card.dataset.id || card.dataset.productId;
                button.className = 'store-add-product btn btn-primary';
                button.innerHTML = '<i class="bi bi-cart-plus"></i> Agregar';
            }

            control.replaceWith(button);
            syncCartBadge();
            document.dispatchEvent(new Event('storefront:cart-updated'));
        }).catch(function (error) {
            control.querySelectorAll('button').forEach(function (button) {
                button.disabled = false;
            });
            mostrarErrorTienda(error.message);
        });
    }

    document.addEventListener('click', function (event) {
        const link = event.target.closest('a[data-store-link]');
        if (link && !event.defaultPrevented && event.button === 0 &&
            !event.metaKey && !event.ctrlKey && !event.shiftKey && !event.altKey) {
            const url = new URL(link.href, window.location.href);
            const page = url.searchParams.get('pagina');
            if (url.origin === window.location.origin && allowedPages.has(page)) {
                event.preventDefault();
            navigate(url, true);
            }
            return;
        }

        const addButton = event.target.closest('.store-add-product');
        if (addButton) {
            if (window.usuarioNoLogueado) {
                solicitarInicioSesion();
                return;
            }
            addButton.disabled = true;
            postCatalogAction({
                accion: 'agregar_al_carrito',
                id_producto: Number(addButton.dataset.idProducto),
                cantidad: 1
            }).then(function (data) {
                aplicarEstadoCarrito(addButton, data.item, 'producto');
            }).catch(function (error) {
                addButton.disabled = false;
                mostrarErrorTienda(error.message);
            });
            return;
        }

        const increase = event.target.closest('[data-cart-increase]');
        const decrease = event.target.closest('[data-cart-decrease]');
        const stepper = event.target.closest('.cart-stepper');
        if (!stepper || (!increase && !decrease)) return;

        const current = Number(stepper.dataset.quantity);
        if (increase) {
            const next = current + 1;
            if (next > Number(stepper.dataset.stock)) {
                mostrarErrorTienda('La cantidad supera el stock disponible.');
                return;
            }
            actualizarCantidad(stepper, next);
        } else if (current <= 1) {
            eliminarDelCarrito(stepper);
        } else {
            actualizarCantidad(stepper, current - 1);
        }
    });

    window.storefrontAddComboToStepper = function (button, item) {
        aplicarEstadoCarrito(button, item, 'combo');
    };

    window.addEventListener('popstate', function (event) {
        const url = new URL(window.location.href);
        if (allowedPages.has(url.searchParams.get('pagina'))) {
            loadPage(url);
        }
    });

    const root = currentRoot();
    if (root) {
        root.parentNode.insertBefore(rootAnchor, root);
        cachedRoots.set(window.location.href, { root: root, title: document.title });
        activeUrl = window.location.href;
        history.replaceState({ ...(history.state || {}), storefront: true }, '', window.location.href);
    }
})();
