(function () {
    'use strict';

    const tables = Array.from(document.querySelectorAll('table[data-datatable]'));
    if (tables.length === 0) {
        return;
    }

    function loadScript(src, isReady) {
        if (isReady()) {
            return Promise.resolve();
        }

        let script = Array.from(document.scripts).find(function (element) {
            return element.src.endsWith(src);
        });

        if (!script) {
            script = document.createElement('script');
            script.src = src;
            document.body.appendChild(script);
        }

        return new Promise(function (resolve, reject) {
            if (isReady()) {
                resolve();
                return;
            }
            script.addEventListener('load', resolve, { once: true });
            script.addEventListener('error', function () {
                reject(new Error('No se pudo cargar ' + src));
            }, { once: true });
        });
    }

    function parseIndexes(table, attribute) {
        const value = table.getAttribute(attribute);
        if (!value) {
            return [];
        }

        return value.split(',')
            .map(function (index) {
                return Number(index.trim());
            })
            .filter(function (index) {
                return Number.isInteger(index) && index >= 0;
            });
    }

    function parseOrder(table) {
        const value = table.getAttribute('data-datatable-order');
        if (!value) {
            return [];
        }

        try {
            const order = JSON.parse(value);
            if (!Array.isArray(order)) {
                throw new TypeError('El orden debe ser un array.');
            }
            return order;
        } catch (error) {
            console.error('Configuración data-datatable-order no válida:', error);
            return [];
        }
    }

    function trackNewRows(table, isInitialized) {
        if (!table.classList.contains('table-info')) {
            return;
        }

        const $ = window.jQuery;
        const $table = $(table);
        const knownIds = new Set();
        const knownNodes = new WeakSet();
        const rowsToRefresh = new Set();
        let baselineEstablished = isInitialized;
        let resetScheduled = false;

        function rememberRows(api) {
            api.rows({ search: 'none' }).nodes().toArray().forEach(function (row) {
                const id = row.getAttribute('data-id');
                if (id !== null && id !== '') {
                    knownIds.add(id);
                } else {
                    knownNodes.add(row);
                }
            });
        }

        if (isInitialized) {
            rememberRows($table.DataTable());
        }

        $table.off('draw.dt.tableInfoNewest').on('draw.dt.tableInfoNewest', function (event, settings) {
            const api = new $.fn.dataTable.Api(settings);
            const newRows = [];

            api.rows({ search: 'none' }).nodes().toArray().forEach(function (row) {
                const id = row.getAttribute('data-id');
                if (id !== null && id !== '') {
                    if (!knownIds.has(id)) {
                        knownIds.add(id);
                        if (!knownNodes.has(row)) {
                            newRows.push(row);
                        }
                    }
                } else if (!knownNodes.has(row)) {
                    knownNodes.add(row);
                    newRows.push(row);
                }
            });

            if (!baselineEstablished) {
                baselineEstablished = true;
                return;
            }
            if (newRows.length === 0) {
                return;
            }

            newRows.forEach(function (row) {
                rowsToRefresh.add(row);
            });
            if (resetScheduled) {
                return;
            }

            resetScheduled = true;
            window.setTimeout(function () {
                resetScheduled = false;
                if (!document.documentElement.contains(table)) {
                    rowsToRefresh.clear();
                    return;
                }

                const currentApi = $table.DataTable();
                rowsToRefresh.forEach(function (row) {
                    const rowApi = currentApi.row(row);
                    if (rowApi.length) {
                        rowApi.invalidate('dom');
                    }
                });
                rowsToRefresh.clear();
                currentApi.order([[0, 'desc']]);
                currentApi.page(0).draw(false);
            }, 0);
        });
    }

    function initializeTables() {
        const $ = window.jQuery;

        tables.forEach(function (table) {
            if ($.fn.DataTable.isDataTable(table)) {
                trackNewRows(table, true);
                return;
            }

            const configuredLength = Number(table.getAttribute('data-page-length'));
            const pageLength = Number.isInteger(configuredLength) &&
                (configuredLength === -1 || configuredLength > 0)
                ? configuredLength
                : 10;
            const columnDefs = [];
            const noOrder = parseIndexes(table, 'data-datatable-no-order');
            const noSearch = parseIndexes(table, 'data-datatable-no-search');

            if (noOrder.length > 0) {
                columnDefs.push({ targets: noOrder, orderable: false });
            }
            if (noSearch.length > 0) {
                columnDefs.push({ targets: noSearch, searchable: false });
            }

            const newestFirst = table.classList.contains('table-info');
            if (newestFirst) {
                columnDefs.push({
                    targets: 0,
                    render: function (data, type, row, meta) {
                        if (type !== 'sort' && type !== 'type') {
                            return data;
                        }

                        const tableRow = meta.settings.aoData[meta.row].nTr;
                        const id = tableRow && tableRow.getAttribute('data-id');
                        if (id !== null && id !== '' && Number.isFinite(Number(id))) {
                            return Number(id);
                        }
                        return data;
                    }
                });
                trackNewRows(table, false);
            }

            $(table).DataTable({
                pageLength: pageLength,
                lengthMenu: [[10, 25, 50, 100, -1], [10, 25, 50, 100, 'Todos']],
                order: newestFirst ? [[0, 'desc']] : parseOrder(table),
                columnDefs: columnDefs,
                language: {
                    url: 'assets/public/js/es-ES.json'
                }
            });
        });
    }

    loadScript('assets/public/js/jquery-3.7.1.min.js', function () {
        return Boolean(window.jQuery);
    })
        .then(function () {
            return loadScript('assets/public/js/jquery.dataTables.min.js', function () {
                return Boolean(window.jQuery && window.jQuery.fn && window.jQuery.fn.DataTable);
            });
        })
        .then(function () {
            return loadScript('assets/public/js/dataTables.bootstrap5.min.js', function () {
                return Boolean(
                    window.jQuery &&
                    window.jQuery.fn &&
                    window.jQuery.fn.dataTable &&
                    window.jQuery.fn.dataTable.ext.renderer.pageButton.bootstrap
                );
            });
        })
        .then(initializeTables)
        .catch(function (error) {
            console.error('No se pudieron inicializar las tablas DataTables:', error);
        });
})();
