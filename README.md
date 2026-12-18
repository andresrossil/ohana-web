# OHANA WEB

Vista previa del catálogo con productos y precios ficticios. La página es independiente del despliegue del ERP.

## Vista previa en el navegador

Con Node.js instalado, ejecuta `node scripts/preview.mjs` desde la carpeta `ohana-web` y abre [http://127.0.0.1:4177/](http://127.0.0.1:4177/). Mantén la terminal abierta durante la revisión. La dirección solo funciona en la computadora donde se ejecuta el comando.

Después de actualizar la copia local del repositorio, recarga la misma URL. Si cambiaste la estructura de `index.html`, reinicia el servidor. Si cerraste la terminal, vuelve a ejecutar el comando. Usa Ctrl+C para detener el servidor.

## Rutas y publicación

El servidor local permite abrir directamente rutas como `/productos/jabones` y `/producto/tallow` y devuelve el título y la descripción de cada página. La navegación dentro de una pestaña conserva el carrito, la sesión de prueba y el borrador del pedido. El HTML independiente de Biblioteca utiliza las mismas rutas después de `#`.

El entorno de demostración incluye `noindex` en el HTML y en la respuesta HTTP. Para publicar, el alojamiento debe servir el HTML de la ruta solicitada, usar su título y descripción y permitir el rastreo únicamente de las páginas públicas. Las rutas de cuenta, checkout y confirmación deben conservar `noindex`. Las URLs canónicas y el sitemap se pueden configurar con el dominio definitivo.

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


## Demostración en GitHub Pages

El workflow **Desplegar demostración en GitHub Pages** publica únicamente los archivos que `node scripts/build-pages.mjs` selecciona para la tienda. La URL prevista es `https://andresrossil.github.io/ohana-web/`. Para habilitar el primer despliegue, selecciona **GitHub Actions** en **Settings → Pages** y ejecuta el workflow desde `main`. Después, los cambios de `main` se despliegan automáticamente con Pages habilitado.

El sitio de demostración conserva `noindex` y usa exclusivamente cuentas ficticias. Las pruebas de desarrollo, los documentos fuente y los secretos de Actions quedan fuera del artefacto.

## Campos para la futura sincronización del catálogo

La configuración comercial de cada producto deberá proveer estos campos a OHANA WEB durante la integración.

| Campo comercial | Dato que consume la web | Uso |
| --- | --- | --- |
| Orden de exhibición web | Número entero opcional, editable desde el ERP. En la maqueta se representa con `data-web-display-order`. | En «Recomendados», los números menores van primero. Conviene asignar 10, 20, 30 y así sucesivamente para insertar productos entre posiciones. Los empates y los productos sin prioridad se ordenan por nombre, con estos últimos al final. |
| Fecha de publicación comercial | Fecha opcional en formato ISO `AAAA-MM-DD`. En la maqueta se representa con `data-published-on`. | En «Más recientes», las fechas más nuevas van primero. Los empates se ordenan por nombre y los productos sin fecha van al final. |

Estos criterios también se aplican con categorías y búsqueda activas. Los valores actuales son de demostración y se sustituirán por los campos comerciales sincronizados.
