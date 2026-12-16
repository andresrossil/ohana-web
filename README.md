# OHANA WEB

Vista previa del catálogo con productos y precios ficticios. La página es independiente del despliegue del ERP.

## Vista previa en el navegador

Con Node.js instalado, ejecuta `node scripts/preview.mjs` desde la carpeta `ohana-web` y abre [http://127.0.0.1:4177/](http://127.0.0.1:4177/). Mantén la terminal abierta durante la revisión. La dirección solo funciona en la computadora donde se ejecuta el comando.

Después de actualizar la copia local del repositorio, recarga la misma URL. El servidor vuelve a leer los archivos en cada solicitud. Si cerraste la terminal, vuelve a ejecutar el comando. Usa Ctrl+C para detener el servidor.

## Validación en ohana-dev

El workflow manual requiere dos secretos del repositorio:

- `OHANA_DEV_PUBLISHABLE_KEY`, la clave publicable del proyecto de desarrollo.
- `OHANA_DEV_ACCESS_FIXTURES`, JSON con `company`, `materialId`, `materialCost`, `inventoryItemId`, `inventoryQuantity` y `privateObject` (bucket y ruta de un objeto ficticio). Incluye cuatro objetos `buyer`, `secondBuyer`, `limitedAdmin` y `admin` con `id`, `email` y `password`. Los clientes incluyen `addressId`. Las cuentas usan correos de ejemplo y sus permisos se asignan solo en la empresa ficticia.

Antes de ejecutar, comprueba que quedan minutos gratuitos disponibles en la cuenta del repositorio privado. El workflow no despliega Pages. Las comprobaciones HTTP aún no se han ejecutado con sesiones reales.

## Regresión del ERP

Último estado comprobado en desarrollo: 12 suites SQL aprobadas y 11 pendientes. Las correcciones ya guardadas en la copia de trabajo del ERP se conservan allí.

| Suites pendientes | Seguimiento |
| --- | --- |
| `operations`, `orders` | Adaptar al flujo de recepción vigente y conservar las aserciones de inventario y pedidos. |
| `catalog_rls`, `material_sheet` | Separar los casos de administrador autorizado y usuario sin permiso para crear proveedores. |
| `corporations`, `optional_catalog_fields` | Actualizar configuración de fondos y clasificación de materiales. |
| `formulas` | Preparar las unidades estimadas requeridas. |
| `catalog_identity`, `company_icons`, `partners`, `traceability` | Confirmar si el comportamiento esperado sigue vigente antes de cambiar las aserciones. |

Prioridad antes de publicar: acceso entre clientes, catálogo, costos, inventario, RPC administrativas, archivos privados y bloqueo del checkout heredado.

