# Ejecución de MongoDB y Redis

## Iniciar servicios

Desde la raíz del proyecto:

```powershell
docker compose up -d mongo-megashop redis-megashop
```

## MongoDB Shell

Ejecuta cada comando desde PowerShell. Inicializa el esquema solo en una base nueva. El seed borra los documentos existentes en las cuatro colecciones antes de cargar los datos.

```powershell
Get-Content -Raw .\02-mongodb\01_init_schema_validation.js | docker exec -i mongo-megashop mongosh -u admin -p zegel2026 --authenticationDatabase admin --quiet
Get-Content -Raw .\02-mongodb\02_seed_catalogo_pedidos.js | docker exec -i mongo-megashop mongosh -u admin -p zegel2026 --authenticationDatabase admin --quiet
Get-Content -Raw .\02-mongodb\03_consultas_crud_avanzadas.js | docker exec -i mongo-megashop mongosh -u admin -p zegel2026 --authenticationDatabase admin --quiet
Get-Content -Raw .\02-mongodb\08_laboratorio_aggregation_pipelines.js | docker exec -i mongo-megashop mongosh -u admin -p zegel2026 --authenticationDatabase admin --quiet
```

Estos comandos envían los archivos de esta carpeta al shell, así que no dependen de que el contenedor tenga montada una copia actualizada del repositorio.

## Redis CLI

Abre el cliente interactivo:

```powershell
docker exec -it redis-megashop redis-cli -a redis2026 --no-auth-warning
```

Pega estos comandos en `redis-cli`:

```redis
SET session:usr_9901 "{\"user_id\":\"CLI-9901\",\"nombre\":\"Cliente MegaShop\",\"rol\":\"CLIENTE\",\"distrito\":\"Miraflores\"}" EX 3600
GET session:usr_9901
TTL session:usr_9901
SET token:pwd_reset:usr_9901 "token-demo-no-valido" EX 900
GET token:pwd_reset:usr_9901
TTL token:pwd_reset:usr_9901
INCR views:prod:BM-001
INCRBY views:prod:BM-001 5
GET views:prod:BM-001

HSET cart:usr_9901 BM-001 2 BM-002 1
EXPIRE cart:usr_9901 1800
HINCRBY cart:usr_9901 BM-001 1
HGETALL cart:usr_9901
HLEN cart:usr_9901
TTL cart:usr_9901
HDEL cart:usr_9901 BM-002
SET pedido:ORD-2026-0001:estado "en_camino" EX 86400
GET pedido:ORD-2026-0001:estado

ZADD ranking:repartidores 4.95 rep_pedro_gomez 4.88 rep_maria_quispe 4.92 rep_luis_rodriguez 4.75 rep_ana_torres
ZREVRANGE ranking:repartidores 0 2 WITHSCORES
ZREVRANK ranking:repartidores rep_luis_rodriguez
ZINCRBY ranking:repartidores 0.05 rep_maria_quispe
ZREVRANGE ranking:repartidores 0 2 WITHSCORES
LPUSH notificaciones:usr_9901 "Pedido recibido"
LPUSH notificaciones:usr_9901 "El repartidor esta en camino"
LRANGE notificaciones:usr_9901 0 -1
RPOP notificaciones:usr_9901

SET cache:comercios:miraflores "[{\"nombre\":\"Burger Master Gourmet\",\"categoria\":\"Restaurante\"},{\"nombre\":\"Polleria Criolla Real\",\"categoria\":\"Restaurante\"}]" EX 300
GET cache:comercios:miraflores
TTL cache:comercios:miraflores
EXPIRE cache:comercios:miraflores 600
PERSIST cache:comercios:miraflores
TTL cache:comercios:miraflores
EXPIRE cache:comercios:miraflores 300
TTL cache:comercios:miraflores
```

Los archivos `.js` de Redis se ejecutan con Node.js; no se pasan directamente a `redis-cli`. Los comandos anteriores realizan las mismas operaciones desde el cliente interactivo.
