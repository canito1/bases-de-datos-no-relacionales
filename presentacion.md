# Presentación MegaShop

## 1. Contexto y problema

MegaShop necesita gestionar clientes, comercios, productos y pedidos sin duplicaciones ni pérdidas de información crítica. La solución combina documentos para operaciones transaccionales y memoria para respuestas inmediatas.

## 2. Arquitectura multimodelo

- MongoDB: catálogo, clientes y pedidos.
- Redis: sesiones, carritos, ranking y caché.
- Docker Compose: despliegue reproducible.

## 3. Modelo de datos MongoDB

- Comercios referencian su ubicación y categoría.
- Productos referencian al comercio y admiten especificaciones variables.
- Pedidos embeben items, ubicación y estado operativo.
- Clientes contienen identidad y distrito.

## 4. Dataset

- 4 comercios.
- 9 productos base.
- 40 clientes.
- 210 pedidos distribuidos.
- Hasta 1 millón de pedidos disponibles para benchmark.

## 5. Consultas y CRUD

Se demuestran búsqueda por rango, filtros compuestos, $elemMatch, $set, $inc, $push, $deleteMany, proyección y agregaciones por distrito y producto.

## 6. Redis en operación

Strings mantienen sesiones y contadores; hashes representan carritos; sorted sets calculan ranking; listas implementan notificaciones FIFO. TTL controla sesiones y caché.

## 7. Rendimiento

MongoDB usa índices B-Tree para búsquedas puntuales y compuestos con la regla ESR para igualdad, ordenamiento y rango. El benchmark separa COLLSCAN de IXSCAN.

## 8. Persistencia y recuperación

MongoDB permite respaldos físicos con mongodump/scripts existentes. Redis combina AOF y snapshots RDB. Las claves temporales expiran sin intervención manual.

## 9. Comparación con alternativa relacional

SQL ofrece integridad fuerte y normalización. MongoDB simplifica lectura de pedidos completos y evita joins frecuentes. Redis supera a ambas para datos temporales y contadores. La combinación reduce carga sobre el sistema principal.

## 10. Resultados y decisiones

Se completaron el dataset, CRUD, agregaciones, Redis y la estructura técnica. MongoDB quedó validado con 210 pedidos y Redis respondió en sesiones, TTL, hashes, ranking, caché y persistencia.
