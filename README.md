# README — MegaShop: Documentación técnica y guion de evaluación

**Curso:** Bases de Datos no Relacionales — Zegel (Ciclo 2026-II)
**Proyecto:** MegaShop — marketplace de delivery con persistencia políglota
**Stack:** MongoDB 7.0 (documental) + Redis 7.2 Stack (clave-valor en memoria)
**Grupo 4:** Vargas Rocha Juan, Sotomayor Alejandro, Huarote Imanol, Valdez Luis

### Mapa de cumplimiento de la consigna

| # | Requisito | Dónde se cumple |
|---|---|---|
| 1 | Analizar el caso y las entidades | Sección 1 |
| 2 | Definir al menos 3 colecciones y qué va en Redis | Sección 2 |
| 3 | Esquema BSON por colección y justificación de Redis | Sección 3 |
| 4 | Dataset mínimo de 200 registros distribuidos | Sección 4 + 09_seed_200_registros.js |
| 5a | 5 consultas en MongoDB | Sección 5a + 10_consultas_evaluacion.js |
| 5b | Set/Get, expiración y hashes en Redis | Sección 5b + scripts 03-redis/01 y 02 |
| 6 | Documentación y comparación relacional | Sección 6a y 6b |

---

## 0. Cómo reproducir todo (PowerShell)

Requisitos: Docker Desktop activo y el repositorio clonado.

# 1. Levantar los contenedores
docker compose up -d

# 2. Verificar que estén arriba
docker ps --format "{{.Names}}t{{.Status}}"

# 3. Inicializar esquemas e índices
docker exec -i mongo-megashop mongosh -u admin -p zegel2026 --authenticationDatabase admin --quiet
  --file /scripts/mongodb/01_init_schema_validation.js

# 4. Cargar el dataset de prueba (>= 200 registros)
docker exec -i mongo-megashop mongosh -u admin -p zegel2026 --authenticationDatabase admin --quiet
  --file /scripts/mongodb/09_seed_200_registros.js

# 5. Ejecutar las 5 consultas de evaluación
docker exec -i mongo-megashop mongosh -u admin -p zegel2026 --authenticationDatabase admin --quiet
  --file /scripts/mongodb/10_consultas_evaluacion.js

# 6. Ejecutar los scripts de Redis (texto plano)
Get-Content -Raw .\03-redis\01_sesiones_y_tokens.redis |
  docker exec -i redis-megashop redis-cli -a redis2026 --no-auth-warning
Get-Content -Raw .\03-redis\02_carritos_compra_hashes.redis |
  docker exec -i redis-megashop redis-cli -a redis2026 --no-auth-warning
Get-Content -Raw .\03-redis\03_ranking_repartidores_sorted_sets.redis |
  docker exec -i redis-megashop redis-cli -a redis2026 --no-auth-warning
Get-Content -Raw .\03-redis\04_cache_aside_y_persistencia.redis |
  docker exec -i redis-megashop redis-cli -a redis2026 --no-auth-warning

**Credenciales y puertos**

| Servicio | Contenedor | Puerto | Usuario / Password |
|---|---|---|---|
| MongoDB 7.0 | mongo-megashop | 27017 | admin / zegel2026 |
| Redis 7.2 | redis-megashop | 6379 / 8001 (RedisInsight) | password redis2026 |

> Los scripts de Mongo están montados en /scripts/mongodb y los de Redis en /scripts/redis, por eso se pueden ejecutar por ruta sin copiarlos.

> **Si la base ya tiene datos**, omite el paso 3 (01_init_schema_validation.js crea las colecciones y fallaría si ya existen). Para partir de cero: docker compose down -v y luego docker compose up -d.
>
> El seed 09_...js sí es idempotente y se puede volver a ejecutar para restaurar el dataset después de las consultas de actualización/eliminación.

---

## 1. Análisis del caso

MegaShop es un marketplace de delivery donde un **cliente** compra productos de distintos **comercios** (restaurantes, supermercados, farmacias, tecnología). Cada compra genera un **pedido** con uno o más **ítems** y atraviesa un **flujo de estados** hasta su entrega.

### 1.1 Entidades clave

| Entidad | Descripción | Datos principales |
|---|---|---|
| **Cliente** | Persona que compra | cliente_id, nombre, email, teléfono, distrito, segmento, fecha de registro |
| **Comercio** | Negocio que vende | _id, nombre, categoría, RUC, dirección, coordenadas, activo |
| **Producto** | Ítem del catálogo de un comercio | _id, comercio_id, SKU, nombre, precio, stock, especificaciones, tags |
| **Pedido** | Orden de compra | numero_orden, cliente_id, comercio_id, ubicación, ítems, total, estado, fechas |
| **Ítem** | Línea del pedido | producto_id, nombre (snapshot), cantidad, precio unitario, subtotal |
| **Estado** | Ciclo de vida del pedido | PENDIENTE → CONFIRMADO → EN_PREPARACION → EN_CAMINO → ENTREGADO (o CANCELADO) |
| **Repartidor** | Quien entrega (ranking en Redis) | id, score de calificación |

### 1.2 Relaciones

Cliente 1 ──── N Pedido N ──── 1 Comercio
                   │
                   └── N Ítem N ──── 1 Producto

Pedido.estado  →  máquina de estados
Repartidor     →  ranking en tiempo real (Redis ZSET)

### 1.3 Patrones de acceso identificados

| Necesidad | Frecuencia | Latencia esperada | Motor |
|---|---|---|---|
| Ver catálogo por comercio/categoría/tags | Muy alta (lectura) | Baja | MongoDB |
| Buscar pedidos de un cliente | Alta | Baja | MongoDB |
| Pedidos por rango de fechas | Media | Media | MongoDB |
| Analítica de ventas por distrito/producto | Baja | Media-alta | MongoDB (aggregation) |
| Sesión y token de usuario | Muy alta | Sub-milisegundo | Redis |
| Carrito de compras | Muy alta | Sub-milisegundo | Redis |
| Ranking de repartidores | Alta | Sub-milisegundo | Redis |
| Caché de consultas frecuentes | Alta | Sub-milisegundo | Redis |
| Contadores de visitas/stock en vivo | Muy alta | Sub-milisegundo | Redis |

### 1.4 Decisiones de diseño

- **MongoDB** para datos persistentes con estructura variable y consultas ricas (catálogo, pedidos, analítica).
- **Redis** para datos efímeros, de altísima lectura/escritura y con expiración natural (sesiones, carritos, ranking, caché).
- **Ítems embebidos** en el pedido: se leen siempre juntos y son un snapshot histórico (si el producto cambia de precio, el pedido no debe cambiar).
- **Referencias** para comercio/producto/cliente: son entidades compartidas que cambian de forma independiente.

---

## 2. Esquemas iniciales

### 2.1 Colecciones en MongoDB (4 colecciones)

| Colección | Documentos de prueba | Propósito | Modelo |
|---|---:|---|---|
| clientes | 30 | Maestro de clientes | Documento plano con datos de contacto |
| comercios | 8 | Negocios y su ubicación | Documento con direccion embebida |
| productos | 25 | Catálogo polimórfico | Documento con especificaciones variable + tags |
| pedidos | 206 | Cabecera + ítems + estado | **Ítems embebidos** (1–3 por pedido) |

> Se cumple el mínimo de **3 colecciones**; en total el dataset tiene **269 documentos**.

### 2.2 Qué se guarda en Redis

| Clave | Tipo Redis | TTL | Uso |
|---|---|---:|---|
| session:usr:{id} | String (JSON) | 3600 s | Sesión activa del usuario |
| token:pwd_reset:usr:{id} | String | 900 s | Token temporal de recuperación |
| cart:usr:{id} | Hash | 1800 s | Carrito: sku → cantidad |
| ranking:repartidores | Sorted Set | — | Ranking por calificación |
| notificaciones:usr:{id} | List | — | Cola FIFO de notificaciones |
| cache:comercios:{distrito} | String (JSON) | 300 s | Cache-Aside de consultas Mongo |
| views:prod:{sku} | String (contador) | — | Visitas con INCR atómico |

### 2.3 ¿Por qué no todo en MongoDB?

| Dato | Motor elegido | Motivo |
|---|---|---|
| Pedidos, catálogo, clientes | MongoDB | Persistencia, consultas por rango, agregaciones, esquema flexible |
| Sesiones y tokens | Redis | Expiración automática con TTL; no ensucian la BD principal |
| Carrito | Redis | Cambios por campo con HINCRBY/HDEL, TTL y latencia sub-ms |
| Ranking | Redis | ZSET mantiene el orden con O(log n) y ZREVRANGE directo |
| Caché | Redis | Evita repetir agregaciones costosas en Mongo |
| Contadores | Redis | INCR/INCRBY atómicos y en memoria |

---

## 3. Estructuras de datos

### 3.1 clientes (BSON)

{
  "_id": ObjectId("..."),
  "cliente_id": "CLI-10007",
  "nombre": "Pedro Vargas",
  "email": "pedro.vargas6@megashop.pe",
  "telefono": "910000822",
  "distrito": "Jesus Maria",
  "segmento": "FRECUENTE",          // NUEVO | FRECUENTE | VIP
  "fecha_registro": ISODate("2026-01-31T00:00:00Z"),
  "activo": true
}

Validador $jsonSchema: campos obligatorios, email con patrón, segmento enumerado.
Índices: cliente_id (único), {distrito, segmento}.

### 3.2 comercios (BSON)

{
  "_id": ObjectId("..."),
  "nombre": "Burger Master Gourmet",
  "categoria": "Restaurante",        // Restaurante | Supermercado | Farmacia | Tecnologia
  "ruc": "20123456789",              // 11 dígitos
  "direccion": {
    "distrito": "Miraflores",
    "ciudad": "Lima",
    "coordenadas": [-12.1215, -77.0305]   // [lat, lng] como double
  },
  "activo": true
}

Índices: {categoria, activo} y ruc (único).

### 3.3 productos (BSON)

{
  "_id": ObjectId("..."),
  "comercio_id": ObjectId("..."),     // referencia al comercio
  "sku": "BM-001",
  "nombre": "Hamburguesa Doble Angus",
  "precio": 34.50,
  "stock": NumberInt(50),
  "especificaciones": {               // objeto polimórfico según categoría
    "calorias": 850,
    "tipo_carne": "Angus"
  },
  "tags": ["hamburguesa", "gourmet", "angus"]
}

Índices: sku (único), {comercio_id, precio}.

### 3.4 pedidos (BSON) — ítems embebidos

{
  "_id": ObjectId("..."),
  "numero_orden": "ORD-2026-1179",
  "cliente_id": "CLI-10007",          // referencia lógica al cliente
  "comercio_id": ObjectId("..."),     // referencia al comercio
  "ubicacion": {                      // snapshot de entrega
    "distrito": "Jesus Maria",
    "ciudad": "Lima",
    "direccion": "Av. Principal 1346"
  },
  "items": [
    {
      "producto_id": ObjectId("..."),
      "nombre": "Aceite de Oliva Extra Virgen 500ml",  // snapshot del nombre
      "cantidad": NumberInt(2),
      "precio_unitario": 32.00,                       // snapshot del precio
      "subtotal": 64.00
    },
    {
      "producto_id": ObjectId("..."),
      "nombre": "Pack Leche Entera 1L x6",
      "cantidad": NumberInt(2),
      "precio_unitario": 28.90,
      "subtotal": 57.80
    }
  ],
  "total": 121.80,
  "estado": "EN_CAMINO",              // PENDIENTE | CONFIRMADO | EN_PREPARACION | EN_CAMINO | ENTREGADO | CANCELADO
  "metodo_pago": "TARJETA",           // TARJETA | YAPE_PLIN | EFECTIVO
  "fecha_creacion": ISODate("2026-10-29T00:00:00Z")
}

> Los pedidos ENTREGADO agregan fecha_entrega y calificacion_cliente; los demás estados no los tienen.

Índices: numero_orden (único), {cliente_id, fecha_creacion: -1}, {estado, fecha_creacion: -1}, {"ubicacion.distrito": 1}.

**Por qué los ítems van embebidos**

- Se consultan siempre con el pedido (una sola lectura).
- El pedido es un documento autocontenido y **auditable**: conserva nombre y precio del momento de la compra.
- El número de ítems es acotado (1–3 en el dataset, 1–20 en producción), así que no se acerca al límite de 16 MB.
- Evita $lookup en las consultas más frecuentes.

**Por qué comercio_id/producto_id son referencias**

- Un comercio tiene muchos productos y muchos pedidos; duplicarlo generaría inconsistencia al actualizar precios o stock.
- Los ítems guardan un *snapshot* solo de lo que no debe cambiar (nombre y precio pagado).

### 3.5 Estructuras en Redis y su justificación

| Estructura | Ejemplo | Operaciones | ¿Por qué Redis? |
|---|---|---|---|
| **String + TTL** | SET session:usr_9901 '{...}' EX 3600 | GET, TTL | Expira sola; no requiere job de limpieza. |
| **String + TTL** | SET token:pwd_reset:usr_9901 "xyz..." EX 900 | GET, TTL | Token de un solo uso con caducidad exacta. |
| **Hash** | HSET cart:usr_9901 prod_bm_001 2 prod_bm_002 1 | HINCRBY, HGETALL, HDEL | Actualiza solo un producto del carrito sin reescribir todo el JSON. |
| **Sorted Set** | ZADD ranking:repartidores 4.95 rep_pedro_gomez | ZREVRANGE, ZREVRANK, ZINCRBY | Mantiene el orden por score en O(log n); el top N es directo. |
| **List** | LPUSH notificaciones:usr_9901 "..." | LPUSH, RPOP, LRANGE | Cola FIFO de notificaciones de despacho. |
| **String (contador)** | INCR views:prod:BM-001 | INCR, INCRBY | Incremento atómico y en memoria; ideal para métricas en vivo. |
| **String (caché)** | SET cache:comercios:miraflores '[{...}]' EX 300 | GET, EXPIRE, PERSIST | Patrón Cache-Aside: si no está, se consulta Mongo y se guarda. |

**Criterio general:** todo dato con **TTL natural**, **alta frecuencia de escritura** o **necesidad de orden/atomicidad** se delega a Redis. Todo dato que debe **persistir y consultarse por múltiples criterios** vive en MongoDB.

---

## 4. Carga de datos de prueba (≥ 200 registros)

### 4.1 Script

02-mongodb/09_seed_200_registros.js

- Genera datos **deterministas** (LCG con semilla 2026), por lo que los resultados son reproducibles.
- Es **idempotente**: usa replaceOne + upsert por clave natural (cliente_id, ruc, sku, numero_orden); se puede ejecutar varias veces sin duplicar.
- No borra los datos originales de 02_seed_catalogo_pedidos.js.

docker exec -i mongo-megashop mongosh -u admin -p zegel2026 --authenticationDatabase admin --quiet
  --file /scripts/mongodb/09_seed_200_registros.js

### 4.2 Volumen generado

| Colección | Documentos | Detalle |
|---|---:|---|
| clientes | 30 | 30 nuevos |
| comercios | 8 | 4 originales + 4 nuevos |
| productos | 25 | 9 originales + 16 nuevos |
| pedidos | 206 | 6 originales + 200 nuevos |
| **Total** | **269** | **≥ 200 ✔** |

### 4.3 Distribución de los 200 pedidos nuevos

| Estado | Cantidad |
|---|---:|
| ENTREGADO | 80 |
| PENDIENTE | 25 |
| CONFIRMADO | 25 |
| EN_PREPARACION | 25 |
| EN_CAMINO | 25 |
| CANCELADO | 20 |
| **Total** | **200** |

| Distrito | Pedidos (incluye originales) |
|---|---:|
| Miraflores | 32 |
| La Molina | 29 |
| Surco | 28 |
| San Isidro | 26 |
| Barranco | 24 |
| Jesus Maria | 24 |
| Lince | 22 |
| San Borja | 21 |

- **Fechas:** 2026-08-01 a 2026-11-08, un pedido cada 12 horas.
- **Ítems por pedido:** 1 a 3, con producto, cantidad, precio unitario y subtotal coherentes.
- **Pagos:** TARJETA, YAPE_PLIN, EFECTIVO.
- **Pedidos entregados:** incluyen fecha_entrega y calificacion_cliente (4 o 5).

### 4.4 Verificación rápida

docker exec mongo-megashop mongosh -u admin -p zegel2026 --authenticationDatabase admin --quiet
  --eval 'const d=db.getSiblingDB("megashop_db"); ["clientes","comercios","productos","pedidos"].forEach(c=>print(c+": "+d.getCollection(c).countDocuments()))'

Salida esperada:

clientes: 30
comercios: 8
productos: 25
pedidos: 206

---

## 5. Consultas y operaciones

### 5a. Cinco consultas en MongoDB

Script completo: 02-mongodb/10_consultas_evaluacion.js.

#### 1) Búsqueda de pedidos por cliente

const clienteId = "CLI-10007";

db.pedidos.find(
  { cliente_id: clienteId },
  { _id: 0, numero_orden: 1, estado: 1, total: 1, fecha_creacion: 1, "ubicacion.distrito": 1 }
).sort({ fecha_creacion: -1 }).limit(5);

Resultado (12 pedidos en total, top 5 por fecha):

ORD-2026-1179  EN_CAMINO      S/ 121.80  2026-10-29  Jesus Maria
ORD-2026-1178  EN_CAMINO      S/  60.90  2026-10-28  Jesus Maria
ORD-2026-1170  EN_CAMINO      S/ 115.40  2026-10-24  Jesus Maria
ORD-2026-1158  EN_CAMINO      S/ 179.70  2026-10-18  Jesus Maria
ORD-2026-1151  EN_PREPARACION S/  16.80  2026-10-15  Jesus Maria

Usa el índice {cliente_id: 1, fecha_creacion: -1}.

#### 2) Pedidos por rango de fechas (septiembre 2026)

const desde = new Date("2026-09-01T00:00:00Z");
const hasta = new Date("2026-10-01T00:00:00Z");

db.pedidos.find(
  { fecha_creacion: { $gte: desde, $lt: hasta } },
  { _id: 0, numero_orden: 1, cliente_id: 1, total: 1, estado: 1, fecha_creacion: 1 }
).sort({ fecha_creacion: 1 }).limit(5);

Resultado: **60 pedidos** en el mes. Muestra:

ORD-2026-1063  CLI-10025  S/ 153.00  ENTREGADO  2026-09-01T00:00:00Z
ORD-2026-1064  CLI-10027  S/ 189.00  ENTREGADO  2026-09-01T12:00:00Z
ORD-2026-1065  CLI-10030  S/  49.90  ENTREGADO  2026-09-02T00:00:00Z
ORD-2026-1066  CLI-10008  S/  60.50  ENTREGADO  2026-09-02T12:00:00Z
ORD-2026-1067  CLI-10002  S/  24.50  ENTREGADO  2026-09-03T00:00:00Z

> Las fechas se guardan en UTC; para mostrarlas en hora de Lima se usa $dateToString con timezone: "America/Lima".

#### 3) Agregación simple: facturación por distrito

db.pedidos.aggregate([
  { $match: { estado: { $ne: "CANCELADO" } } },
  {
    $group: {
      _id: "$ubicacion.distrito",
      pedidos: { $sum: 1 },
      facturado: { $sum: "$total" },
      ticket_promedio: { $avg: "$total" }
    }
  },
  { $sort: { facturado: -1 } }
]);

Resultado:

| Distrito | Pedidos | Facturado | Ticket promedio |
|---|---:|---:|---:|
| Barranco | 21 | S/ 4,042.40 | S/ 192.50 |
| Lince | 21 | S/ 3,248.70 | S/ 154.70 |
| La Molina | 26 | S/ 3,175.50 | S/ 122.13 |
| San Isidro | 25 | S/ 3,105.90 | S/ 124.24 |
| Miraflores | 31 | S/ 2,899.00 | S/ 93.52 |
| Surco | 25 | S/ 2,451.50 | S/ 98.06 |
| Jesus Maria | 22 | S/ 2,312.80 | S/ 105.13 |
| San Borja | 15 | S/ 1,342.70 | S/ 89.51 |

#### 4) Actualización: cambiar estado de un pedido

const res = db.pedidos.findOneAndUpdate(
  { estado: "PENDIENTE" },
  { $set: { estado: "CONFIRMADO", fecha_actualizacion: new Date() } },
  { sort: { fecha_creacion: 1 }, returnDocument: "after" }
);

Resultado en una carga limpia:

Pedido ORD-2026-0003 -> estado=CONFIRMADO

La operación es atómica a nivel de documento y actualiza solo los campos indicados con $set. Cada ejecución cambia el siguiente pedido PENDIENTE; si quieres volver al estado inicial, vuelve a ejecutar 09_seed_200_registros.js.

#### 5) Eliminación segura

Para no destruir el dataset, se inserta un pedido temporal y se elimina por su clave natural:

const base = db.pedidos.findOne({ estado: "CANCELADO" });
delete base._id;
base.numero_orden = "ORD-TEST-DELETE";
db.pedidos.replaceOne({ numero_orden: "ORD-TEST-DELETE" }, base, { upsert: true });

const resDelete = db.pedidos.deleteOne({ numero_orden: "ORD-TEST-DELETE" });
// resDelete.deletedCount === 1

Resultado:

Documentos eliminados: 1

### 5b. Operaciones funcionales en Redis

#### Set / Get + expiración (script 01)

SET session:usr_9901 '{"user_id":"CLI-9901","nombre":"Carlos Sanchez","rol":"CLIENTE","distrito":"Miraflores"}' EX 3600
GET session:usr_9901      → {"user_id":"CLI-9901",...}
TTL session:usr_9901      → 3600
SET token:pwd_reset:usr_9901 "xyz_secure_token_9918" EX 900
TTL token:pwd_reset:usr_9901 → 900

Contadores atómicos:

SET views:prod:BM-001 100
INCR views:prod:BM-001      → 101
INCRBY views:prod:BM-001 5  → 106

#### Hashes: carrito de compras (script 02)

HSET cart:usr_9901 prod_bm_001 2 prod_bm_002 1
EXPIRE cart:usr_9901 1800    → 1
TTL cart:usr_9901            → 1800
HINCRBY cart:usr_9901 prod_bm_001 1  → 3
HGETALL cart:usr_9901        → prod_bm_001=3, prod_bm_002=1
HLEN cart:usr_9901           → 2
HDEL cart:usr_9901 prod_bm_002 → 1
HGETALL cart:usr_9901        → prod_bm_001=3

#### Ranking y cola (script 03)

ZADD ranking:repartidores 4.95 rep_pedro_gomez
ZADD ranking:repartidores 4.92 rep_luis_rodriguez
ZADD ranking:repartidores 4.88 rep_maria_quispe
ZREVRANGE ranking:repartidores 0 2 WITHSCORES
  → rep_pedro_gomez 4.95, rep_luis_rodriguez 4.92, rep_maria_quispe 4.88
ZREVRANK ranking:repartidores rep_luis_rodriguez → 1
ZINCRBY ranking:repartidores 0.05 rep_maria_quispe → 4.93
ZREVRANGE ranking:repartidores 0 2
  → rep_pedro_gomez 4.95, rep_maria_quispe 4.93, rep_luis_rodriguez 4.92

Cola FIFO de notificaciones:

LPUSH notificaciones:usr_9901 "Tu pedido ORD-2026-0001 fue recibido"
LPUSH notificaciones:usr_9901 "Tu repartidor Pedro Gomez esta en camino"
LRANGE notificaciones:usr_9901 0 -1
RPOP notificaciones:usr_9901   → "Tu pedido ORD-2026-0001 fue recibido"

#### Cache-Aside y persistencia (script 04)

SET cache:comercios:miraflores '[{...}]' EX 300
TTL cache:comercios:miraflores → 300
EXPIRE cache:comercios:miraflores 600 → 1
PERSIST cache:comercios:miraflores → 1
TTL cache:comercios:miraflores → -1   (sin expiración)
EXPIRE cache:comercios:miraflores 300 → 1
BGSAVE → Background saving started
INFO persistence → rdb_last_bgsave_status:ok, aof_enabled:1

---

## 6. Evidencia en video

### 6.1 Preparación previa (antes de grabar)

docker compose up -d
docker ps --format "{{.Names}}t{{.Status}}"

docker exec -i mongo-megashop mongosh -u admin -p zegel2026 --authenticationDatabase admin --quiet
  --file /scripts/mongodb/01_init_schema_validation.js
docker exec -i mongo-megashop mongosh -u admin -p zegel2026 --authenticationDatabase admin --quiet
  --file /scripts/mongodb/09_seed_200_registros.js

Ten abiertas dos terminales: una para MongoDB y otra para Redis.

---

## 6. Documentación de la solución técnica

### 6a. Esquemas, consultas y justificación

| Elemento | Archivo | Contenido |
|---|---|---|
| Validación e índices | 02-mongodb/01_init_schema_validation.js | $jsonSchema de comercios, productos, pedidos + índices |
| Dataset base | 02-mongodb/02_seed_catalogo_pedidos.js | 4 comercios, 9 productos, 6 pedidos |
| CRUD y consultas | 02-mongodb/03_consultas_crud_avanzadas.js | Filtros, $elemMatch, $set, $inc, $push, delete seguro |
| Agregaciones | 02-mongodb/08_laboratorio_aggregation_pipelines.js | $match, $group, $unwind, $lookup, $sort |
| Dataset de evaluación | 02-mongodb/09_seed_200_registros.js | 269 documentos, determinista e idempotente |
| Consultas de evaluación | 02-mongodb/10_consultas_evaluacion.js | Las 5 consultas requeridas |
| Redis: sesiones | 03-redis/01_sesiones_y_tokens.redis | Strings, TTL, contadores |
| Redis: carrito | 03-redis/02_carritos_compra_hashes.redis | Hashes, HINCRBY, HDEL, TTL |
| Redis: ranking | 03-redis/03_ranking_repartidores_sorted_sets.redis | ZSET y Lists |
| Redis: caché | 03-redis/04_cache_aside_y_persistencia.redis | Cache-Aside, RDB/AOF |

**Justificación del modelo documental**

1. **Esquema flexible:** cada categoría de producto tiene atributos distintos (calorias, presentacion, laboratorio, origen); un modelo documental evita columnas nulas o tablas de atributos.
2. **Lectura agregada:** un pedido se recupera en una sola consulta con todos sus ítems, sin JOIN.
3. **Escalabilidad horizontal:** sharding por cliente_id o comercio_id es directo.
4. **Analítica integrada:** el Aggregation Framework resuelve reportes por distrito, producto y estado sin un motor adicional.
5. **Evolución sin migraciones:** agregar campos opcionales no requiere ALTER TABLE.

**Justificación de Redis**

1. **TTL nativo:** sesiones, tokens y carritos expiran sin procesos de limpieza.
2. **Operaciones atómicas:** INCR, HINCRBY, ZINCRBY evitan condiciones de carrera.
3. **Latencia sub-milisegundo:** imprescindible para carrito, sesión y ranking.
4. **Estructuras especializadas:** Hash para el carrito, ZSET para el ranking, List para la cola.
5. **Persistencia configurable:** AOF (appendonly yes) + RDB cubren reinicios sin perder el estado crítico.

### 6b. Comparación con una alternativa relacional

Modelo relacional equivalente:

clientes(id PK, nombre, email, distrito, segmento)
comercios(id PK, nombre, categoria, ruc, distrito)
productos(id PK, comercio_id FK, sku, nombre, precio, stock)
pedidos(id PK, numero_orden, cliente_id FK, comercio_id FK, total, estado, fecha_creacion)
pedido_items(id PK, pedido_id FK, producto_id FK, cantidad, precio_unitario, subtotal)

| Criterio | MongoDB + Redis (propuesta) | Modelo relacional (PostgreSQL/MySQL) |
|---|---|---|
| **Esquema** | Flexible, por documento | Rígido, definido por DDL |
| **Lectura de un pedido con ítems** | 1 consulta al documento | JOIN de 3 tablas (pedidos, pedido_items, productos) |
| **Atributos variables por producto** | Objeto especificaciones libre | Columnas nulas o tabla EAV |
| **Integridad referencial** | Aplicativa (o $lookup manual) | FOREIGN KEY nativa |
| **Transacciones multi-documento** | Soportadas, pero con más costo | Nativas y maduras (ACID) |
| **Agregaciones** | Aggregation Framework integrado | GROUP BY + SQL, muy potente |
| **Escalabilidad horizontal** | Sharding nativo | Réplicas + sharding más complejo |
| **Datos efímeros (TTL)** | Redis: EXPIRE nativo | Requiere job/cron o tabla con expires_at |
| **Contadores y ranking en vivo** | Redis atómico y en memoria | UPDATE/ORDER BY con contención e I/O |
| **Consistencia** | Eventual entre Mongo y Redis (cache) | Fuerte dentro de una sola BD |
| **Reportes ad-hoc** | Flexibles con $group/$lookup | SQL declarativo, más familiar |
| **Madurez de herramientas** | Buena y en crecimiento | Muy alta (ORM, BI, migraciones) |

**Ventajas de la propuesta**

- Consultas de pedido **sin JOIN** y con latencia baja.
- **Catálogo heterogéneo** sin migraciones por cada categoría nueva.
- **Redis** absorbe la carga en tiempo real (sesión, carrito, ranking) y protege a MongoDB.
- **Escalado independiente** de cada motor según su carga.
- **TTL y atomicidad** resueltos por el motor, sin lógica adicional.

**Limitaciones**

- **Consistencia entre motores:** la caché puede quedar desactualizada; se mitiga con TTL corto (300 s) y invalidación al escribir.
- **Integridad referencial:** no hay FOREIGN KEY; se valida en la aplicación o con $jsonSchema.
- **Duplicación controlada:** los ítems guardan un snapshot de nombre/precio; es intencional, pero exige disciplina.
- **Transacciones:** existen, pero no son tan naturales como en SQL para operaciones que cruzan varias colecciones.
- **Curva de aprendizaje:** dos motores, dos modelos mentales y dos estrategias de respaldo.

**Conclusión**

Para MegaShop, el modelo **políglota** es la mejor opción: MongoDB cubre el núcleo transaccional y analítico con un esquema que se adapta al catálogo, mientras Redis resuelve los datos efímeros y de altísima concurrencia con TTL y estructuras especializadas. Un modelo relacional seguiría siendo válido —y preferible si se prioriza integridad referencial estricta y reportes SQL—, pero pagaría el costo de JOIN, migraciones y jobs de limpieza para los mismos casos de uso.

---

## Anexo. Estructura del repositorio

proyecto-megashop/
├── docker-compose.yml
├── readme.md          ← este documento
├── 02-mongodb/
│   ├── 01_init_schema_validation.js
│   ├── 02_seed_catalogo_pedidos.js
│   ├── 03_consultas_crud_avanzadas.js
│   ├── 04_benchmark_1m_pedidos.js
│   ├── 05_test_benchmark_collscan_vs_ixscan.js
│   ├── 06_backup_automatico_megashop.ps1
│   ├── 07_restaurar_backup_megashop.ps1
│   ├── 08_laboratorio_aggregation_pipelines.js
│   ├── 09_seed_200_registros.js
│   └── 10_consultas_evaluacion.js
├── 03-redis/
│   ├── 01_sesiones_y_tokens.redis
│   ├── 02_carritos_compra_hashes.redis
│   ├── 03_ranking_repartidores_sorted_sets.redis
│   └── 04_cache_aside_y_persistencia.redis
