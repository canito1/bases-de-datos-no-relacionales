# Documentación técnica - MegaShop

## 1. Alcance

MegaShop utiliza MongoDB para catálogo y pedidos, Redis para datos temporales de alta velocidad y Cassandra como base prevista para historial columnar. El proyecto cubre la carga, consulta y recuperación de datos según las indicaciones académicas.

## 2. Modelo documental en MongoDB

Colecciones:

- comercios: comercio, categoría, RUC y dirección. Se usa comercio_id referenciado desde productos y pedidos.
- clientes: identidad del cliente, contacto, distrito y estado activo.
- productos: catálogo polimórfico de restaurantes, supermercados y farmacias. Incluye especificaciones variables y etiquetas.
- pedidos: documento principal embebido con ubicación e items. Embebe los items porque se consultan y representan una operación que debe verse completa para cada pedido.

Los comercios y clientes se mantienen como documentos referenciados. Los items se embeben dentro del pedido para evitar múltiples consultas al momento de presentar el detalle.

## 3. Validación e índices

Se usa $jsonSchema para exigir campos obligatorios y dominios válidos. Los índices principales son:

- pedidos: { numero_orden: 1 } único y { cliente_id: 1, fecha_creacion: -1 }.
- pedidos: { estado: 1, fecha_creacion: -1 } y { ubicacion.distrito: 1 }.
- productos: { sku: 1 } único y { comercio_id: 1, precio: 1 }.
- clientes: { cliente_id: 1 } único y { distrito: 1, activo: 1 }.

## 4. Consultas implementadas

El script 03_consultas_crud_avanzadas.js demuestra filtros por rango, arrays con $elemMatch, notación punto, $set, $inc, $push y eliminación. El script 08_laboratorio_aggregation_pipelines.js demuestra $match, $project, $group, $unwind, $lookup, $sort y $limit.

## 5. Redis

- Strings: sesiones, tokens temporales y contadores.
- Hashes: carritos por cliente.
- Sorted Sets: ranking de repartidores.
- Lists: cola FIFO de notificaciones.
- TTL y persistencia AOF/RDB: expiración temporal y recuperación.

## 6. Prueba y recuperación

MongoDB se inicializa y carga con mongosh:

```powershell
docker compose up -d mongo-megashop redis-megashop
Get-Content -Raw .\02-mongodb\01_init_schema_validation.js | docker exec -i mongo-megashop mongosh -u admin -p zegel2026 --authenticationDatabase admin --quiet
Get-Content -Raw .\02-mongodb\02_seed_catalogo_pedidos.js | docker exec -i mongo-megashop mongosh -u admin -p zegel2026 --authenticationDatabase admin --quiet
Get-Content -Raw .\02-mongodb\03_consultas_crud_avanzadas.js | docker exec -i mongo-megashop mongosh -u admin -p zegel2026 --authenticationDatabase admin --quiet
Get-Content -Raw .\02-mongodb\08_laboratorio_aggregation_pipelines.js | docker exec -i mongo-megashop mongosh -u admin -p zegel2026 --authenticationDatabase admin --quiet
```

Los scripts Redis son JavaScript para Node.js:

```powershell
npm install
$env:REDIS_URL = "redis://:redis2026@localhost:6379"
npm run redis:sessions
npm run redis:cart
npm run redis:ranking
npm run redis:cache
```

El dataset contiene 210 pedidos, 40 clientes, 4 comercios y 9 productos, además del benchmark masivo opcional.

## 7. Alternativa relacional

Una solución SQL normalizaría clientes, comercios, productos, pedidos y detalles de pedido en cinco o más tablas. Esto facilita integridad referencial y reportes, pero requiere joins para reconstruir el pedido. MongoDB ofrece mejor naturalidad para leer el pedido completo y Redis responde mejor a sesiones, carritos y rankings con latencia en memoria.

Ventajas de NoSQL elegidas:

- MongoDB: esquema flexible, subdocumentos y pipelines.
- Redis: operaciones en memoria, TTL y estructuras específicas.
- Limitaciones: validación distributiva más compleja, duplicación posible y consistencia eventual si no se coordinan escrituras.
