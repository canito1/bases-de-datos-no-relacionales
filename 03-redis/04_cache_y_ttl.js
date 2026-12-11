const { withRedis } = require("./redis_client");

withRedis(async (redis) => {
  const cacheKey = "cache:comercios:miraflores";
  const cachedShops = [
    { nombre: "Burger Master Gourmet", categoria: "Restaurante" },
    { nombre: "Polleria Criolla Real", categoria: "Restaurante" }
  ];

  await redis.set(cacheKey, JSON.stringify(cachedShops), { EX: 300 });
  console.log("Cache:", await redis.get(cacheKey));
  console.log("TTL inicial:", await redis.ttl(cacheKey), "segundos");

  await redis.expire(cacheKey, 600);
  console.log("TTL extendido:", await redis.ttl(cacheKey), "segundos");
  await redis.persist(cacheKey);
  console.log("TTL despues de persist:", await redis.ttl(cacheKey));
  await redis.expire(cacheKey, 300);
  console.log("TTL restaurado:", await redis.ttl(cacheKey), "segundos");

  console.log("Estado de persistencia Redis:");
  console.log((await redis.info("persistence")).split("\r\n")
    .filter((line) => line.startsWith("aof_enabled:") || line.startsWith("rdb_last_bgsave_status:"))
    .join("\n"));
});
