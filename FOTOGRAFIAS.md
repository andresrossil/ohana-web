# Fotografías comerciales

El maestro del ERP conserva las referencias en `public.products.photo_path`. Para los productos revisados, las referencias existentes corresponden a objetos PNG en el bucket privado `catalog-images` de Supabase Storage. La ruta de cada objeto empieza con el identificador de su empresa y coincide con el valor de `photo_path` en el maestro.

| Espacio en OHANA WEB | Registro localizado | Estado |
| --- | --- | --- |
| Portada | TALLOW PIEL MADURA Y SECA | Objeto PNG registrado. Candidato para revisión comercial. |
| Jabones | JABON CUERPO TALLOW | Objeto PNG registrado. |
| Cuidado facial y corporal | TALLOW PIEL SENSIBLE | Objeto PNG registrado. Confirmar que la etiqueta y presentación corresponden a la ficha antes de usarlo. |
| Cuidado capilar | SHAMPOO BAR SOLIDO y sus presentaciones | Sin fotografía vinculada en el maestro revisado. |
| Desodorantes | DESODORANTE | Objeto PNG registrado. Confirmar la presentación antes de usarlo. |

La política pública de Storage permite leer únicamente objetos reconocidos como publicados por el ERP. Los registros de la tabla anterior figuran como no publicados y la tienda de su empresa tampoco está habilitada públicamente. El acceso administrativo a la biblioteca de imágenes está sujeto a la membresía de la empresa. Se verificaron metadatos y existencia de objetos sin descargar archivos privados.

Para integrar una foto, usar una copia comercial autorizada y comprobar su correspondencia con el producto. Guardarla como un recurso local de este repositorio. Conservar el encuadre, las proporciones, los colores y la etiqueta. Para optimizar, redimensionar solo si el original excede el tamaño de entrega y mantener una copia WebP con la etiqueta legible. Las fotos del catálogo podrán cargar de forma diferida. La foto de portada tendrá prioridad.

