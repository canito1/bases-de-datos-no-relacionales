const { withRedis } = require("./redis_client");

withRedis(async (redis) => {
  const cartKey = "cart:usr_9901";

  await redis.hSet(cartKey, {
    "BM-001": "2",
    "BM-002": "1"
  });
  await redis.expire(cartKey, 1800);
  await redis.hIncrBy(cartKey, "BM-001", 1);
  await redis.hGetAll(cartKey);
  await redis.hLen(cartKey);
  await redis.ttl(cartKey);
  await redis.hDel(cartKey, "BM-002");
  await redis.hGetAll(cartKey);

  const orderStateKey = "pedido:ORD-2026-0001:estado";
  await redis.set(orderStateKey, "en_camino", { EX: 86400 });
  await redis.get(orderStateKey);
});
