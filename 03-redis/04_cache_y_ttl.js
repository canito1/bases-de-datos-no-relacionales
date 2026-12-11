const { withRedis } = require("./redis_client");

withRedis(async (redis) => {
  const cacheKey = "cache:comercios:miraflores";
  const cachedShops = [
    { nombre: "Burger Master Gourmet", categoria: "Restaurante" },
    { nombre: "Polleria Criolla Real", categoria: "Restaurante" }
  ];

  await redis.set(cacheKey, JSON.stringify(cachedShops), { EX: 300 });
  await redis.get(cacheKey);
  await redis.ttl(cacheKey);

  await redis.expire(cacheKey, 600);
  await redis.ttl(cacheKey);
  await redis.persist(cacheKey);
  await redis.ttl(cacheKey);
  await redis.expire(cacheKey, 300);
  await redis.ttl(cacheKey);
});
