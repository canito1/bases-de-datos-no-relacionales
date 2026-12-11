# Proyecto parcial: bases de datos no relacionales

## 1. Contexto

MegaShop es una plataforma de e-commerce del rubro de delivery que necesita gestionar pedidos en tiempo real. Actualmente utiliza hojas de cálculo, lo que genera duplicación de datos, inconsistencias y consultas lentas.

El equipo técnico debe diseñar e implementar una solución con MongoDB y Redis que permita:

- Organizar y consultar pedidos.
- Mantener disponibles datos críticos de clientes y estados.
- Gestionar información temporal con baja latencia.
- Documentar y justificar las decisiones técnicas.

## 2. Objetivos técnicos

1. Identificar las entidades clave: clientes, comercios, productos, pedidos e ítems.
2. Diseñar al menos tres colecciones en MongoDB y las estructuras necesarias en Redis.
3. Crear esquemas BSON con validación y índices apropiados.
4. Cargar un conjunto de prueba distribuido con al menos 200 registros.
5. Ejecutar consultas CRUD, filtros, agregaciones y operaciones Redis.
6. Evidenciar el funcionamiento con scripts y una grabación.
7. Comparar la propuesta con una alternativa relacional.

## 3. Arquitectura propuesta

```text
Aplicación
   |-- MongoDB: datos persistentes y estructurados
   |-- Redis: sesiones, tokens, carritos, caché y rankings
   `-- Usuarios: consulta de productos y pedidos
```

MongoDB será la fuente principal de verdad para catálogos, clientes y pedidos. Redis actuará como almacenamiento temporal o de acceso rápido, sin reemplazar la persistencia de MongoDB.

## 4. Modelo de datos MongoDB

### 4.1. Colección `clientes`

```json
{
  "cliente_id": "CLI-0001",
  "nombre": "Ana Torres",
  "email": "ana@example.com",
  "telefono": "+51 900 000 001",
  "distrito": "Miraflores",
  "activo": true,
  "fecha_registro": "2026-12-10T10:30:00Z"
}
```

Índices:

- Único: `{ "cliente_id": 1 }`
- Compuesto: `{ "distrito": 1, "activo": 1 }`

### 4.2. Colección `comercios`

```json
{
  "comercio_id": "COM-001",
  "nombre": "Sabores de Lima",
  "categoria": "Restaurante",
  "ruc": "20100000001",
  "distrito": "Miraflores",
  "activo": true
}
```

### 4.3. Colección `productos`

```json
{
  "producto_id": "PROD-0001",
  "comercio_id": "COM-001",
  "sku": "SKU-0001",
  "nombre": "Combo familiar",
  "precio": 59.90,
  "stock": 25,
  "activo": true,
  "categorias": ["pizza", "promoción"]
}
```

Índices:

- Único: `{ "sku": 1 }`
- Compuesto: `{ "comercio_id": 1, "precio": 1 }`

### 4.4. Colección `pedidos`

Los ítems se embeben dentro del pedido porque normalmente se consultan y presentan juntos.

```json
{
  "pedido_id": "PED-000001",
  "numero_orden": "ORD-000001",
  "cliente_id": "CLI-0001",
  "comercio_id": "COM-001",
  "estado": "entregado",
  "fecha_creacion": "2026-12-10T11:15:00Z",
  "ubicacion": {
    "direccion": "Av. Larco 100",
    "distrito": "Miraflores",
    "lat": -12.1214,
    "lng": -77.0299
  },
  "items": [
    {
      "producto_id": "PROD-0001",
      "nombre": "Combo familiar",
      "cantidad": 2,
      "precio_unitario": 59.90,
      "subtotal": 119.80
    }
  ],
  "total": 119.80,
  "metodo_pago": "tarjeta"
}
```

Índices:

- Único: `{ "numero_orden": 1 }`
- Compuesto: `{ "cliente_id": 1, "fecha_creacion": -1 }`
- Compuesto: `{ "estado": 1, "fecha_creacion": -1 }`
- Compuesto: `{ "ubicacion.distrito": 1, "estado": 1 }`

Las operaciones deben usar `$jsonSchema` para exigir campos obligatorios y tipos válidos. Estados controlados:

```text
pendiente, confirmado, preparando, en_camino, entregado, cancelado
```

## 5. Modelo Redis

| Uso | Tipo Redis | Ejemplo de clave |
|---|---|---|
| Sesión o token | String | `session:CLI-0001` |
| Carrito | Hash | `cart:CLI-0001` |
| Estado visible de pedido | String o Hash | `pedido:PED-000001:estado` |
| Ranking de repartidores | Sorted Set | `ranking:repartidores` |
| Caché de consulta | String JSON | `cache:cliente:CLI-0001` |

```redis
SET session:CLI-0001 "token-demo" EX 3600
GET session:CLI-0001

HSET cart:CLI-0001 PROD-0001 2
HGETALL cart:CLI-0001

SET pedido:PED-000001:estado "en_camino" EX 86400
TTL pedido:PED-000001:estado

ZADD ranking:repartidores 95 REP-001
ZRANGE ranking:repartidores 0 -1 WITHSCORES
```

Redis mejora el acceso a datos temporales mediante TTL y estructuras específicas. MongoDB conserva la historia persistente y no debe reemplazarse por Redis como única fuente de verdad.

## 6. Dataset de pruebas

El dataset debe contener como mínimo:

- 40 o más clientes.
- 4 o más comercios.
- 9 o más productos.
- 200 pedidos o más.
- Estados y distritos distribuidos.
- Ítems asociados a productos existentes.
- Fechas dentro de un rango representativo.

La implementación adjunta tiene como referencia 210 pedidos, 40 clientes, 4 comercios y 9 productos.

## 7. Consultas MongoDB requeridas

### Buscar pedidos por cliente

```javascript
db.pedidos.find(
  { cliente_id: "CLI-0001" },
  { numero_orden: 1, estado: 1, total: 1, fecha_creacion: 1 }
).sort({ fecha_creacion: -1 });
```

### Buscar por rango de fechas

```javascript
db.pedidos.find({
  fecha_creacion: {
    $gte: ISODate("2026-12-01T00:00:00Z"),
    $lte: ISODate("2026-12-31T23:59:59Z")
  }
});
```

### Agregación simple

```javascript
db.pedidos.aggregate([
  { $match: { estado: "entregado" } },
  { $group: {
      _id: "$cliente_id",
      total_pedidos: { $sum: 1 },
      monto_total: { $sum: "$total" }
  } },
  { $sort: { monto_total: -1 } }
]);
```

### Actualizar estado

```javascript
db.pedidos.updateOne(
  { pedido_id: "PED-000001" },
  { $set: { estado: "en_camino" } }
);
```

### Eliminar pedido cancelado

```javascript
db.pedidos.deleteOne({
  pedido_id: "PED-000001",
  estado: "cancelado"
});
```

## 8. Ejecución local

```bash
docker compose up -d mongo-megashop redis-megashop
```

Inicializar MongoDB y cargar el dataset:

```powershell
Get-Content -Raw .\02-mongodb\01_init_schema_validation.js | docker exec -i mongo-megashop mongosh -u admin -p zegel2026 --authenticationDatabase admin --quiet
Get-Content -Raw .\02-mongodb\02_seed_catalogo_pedidos.js | docker exec -i mongo-megashop mongosh -u admin -p zegel2026 --authenticationDatabase admin --quiet
Get-Content -Raw .\02-mongodb\03_consultas_crud_avanzadas.js | docker exec -i mongo-megashop mongosh -u admin -p zegel2026 --authenticationDatabase admin --quiet
Get-Content -Raw .\02-mongodb\08_laboratorio_aggregation_pipelines.js | docker exec -i mongo-megashop mongosh -u admin -p zegel2026 --authenticationDatabase admin --quiet
```

Ejecutar los ejemplos Redis desde PowerShell:

```powershell
npm install
$env:REDIS_URL = "redis://:redis2026@localhost:6379"
npm run redis:sessions
npm run redis:cart
npm run redis:ranking
npm run redis:cache
```

## 9. Comparación con PostgreSQL/MySQL

| Criterio | MongoDB + Redis | Modelo relacional |
|---|---|---|
| Pedido completo | Documento con ítems embebidos | Varias tablas y joins |
| Esquema | Flexible y evolutivo | Estricto y normalizado |
| Integridad | Validación por colección | Claves foráneas y restricciones |
| Reportería compleja | Pipelines de agregación | SQL consolidado |
| Consistencia | Coordinación entre documentos y caché | Transacciones ACID integradas |
| Datos temporales | Redis con TTL y estructuras en memoria | Tablas y procesos adicionales |

MongoDB es conveniente por representar pedidos con ítems variables de forma natural. Redis aporta sesiones, caché y estados temporales. Una base relacional sería preferible si predominan transacciones financieras estrictas, integridad referencial obligatoria y reportes altamente normalizados.

## 10. Entregables

### Carpeta comprimida

Incluir scripts de MongoDB y Redis, dataset de pruebas, Docker Compose, configuración, respaldos y evidencias de ejecución.

### Documento PDF

Máximo 5 páginas, Arial 11 e interlineado 1.5. Debe incluir esquemas BSON y Redis, consultas con resultados, justificación técnica y comparación con una alternativa relacional.

### Presentación

Máximo 10 diapositivas: problema, objetivos, arquitectura, modelo MongoDB, modelo Redis, dataset, consultas, resultados, comparación SQL y conclusiones.

## 11. Evidencia requerida

El vídeo debe mostrar:

- Inicio de MongoDB y Redis.
- Ejecución del dataset.
- Cinco consultas MongoDB: cliente, rango de fechas, agregación, actualización y eliminación.
- Operaciones Redis: `SET/GET`, TTL y hashes.
- Explicación de la estructura y las decisiones técnicas.

## 12. Checklist antes de entregar

- [ ] Existen al menos tres colecciones MongoDB.
- [ ] Se cargaron al menos 200 registros distribuidos.
- [ ] Se usan esquemas, validación e índices.
- [ ] Se ejecutaron cinco consultas MongoDB distintas.
- [ ] Se ejecutaron `SET/GET`, expiración y hashes en Redis.
- [ ] Se documentaron los resultados con ejemplos.
- [ ] Se justificó la elección de MongoDB y Redis.
- [ ] Se explicó una alternativa relacional y sus límites.
- [ ] El PDF cumple 5 páginas como máximo.
- [ ] El vídeo muestra scripts, resultados y estructura.
- [ ] El paquete comprimido contiene todos los archivos necesarios.

