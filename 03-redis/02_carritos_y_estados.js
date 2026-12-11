const { withRedis } = require("./redis_client");

withRedis(async (redis) => {
  const cartKey = "cart:usr_9901";

  await redis.hSet(cartKey, {
    "BM-001": "2",
    "BM-002": "1"
  });
  await redis.expire(cartKey, 1800);
  await redis.hIncrBy(cartKey, "BM-001", 1);
  console.log("Carrito:", await redis.hGetAll(cartKey));
  console.log("Productos distintos:", await redis.hLen(cartKey));
  console.log("TTL del carrito:", await redis.ttl(cartKey), "segundos");
  await redis.hDel(cartKey, "BM-002");
  console.log("Carrito actualizado:", await redis.hGetAll(cartKey));

  const orderStateKey = "pedido:ORD-2026-0001:estado";
  await redis.set(orderStateKey, "en_camino", { EX: 86400 });
  console.log("Estado temporal del pedido:", await redis.get(orderStateKey));
});
