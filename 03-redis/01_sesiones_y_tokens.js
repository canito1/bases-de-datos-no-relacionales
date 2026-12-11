const { withRedis } = require("./redis_client");

withRedis(async (redis) => {
  const sessionKey = "session:usr_9901";
  const session = {
    user_id: "CLI-9901",
    nombre: "Cliente MegaShop",
    rol: "CLIENTE",
    distrito: "Miraflores"
  };

  await redis.set(sessionKey, JSON.stringify(session), { EX: 3600 });
  await redis.get(sessionKey);
  await redis.ttl(sessionKey);

  const tokenKey = "token:pwd_reset:usr_9901";
  await redis.set(tokenKey, "token-demo-no-valido", { EX: 900 });
  await redis.get(tokenKey);
  await redis.ttl(tokenKey);

  const viewsKey = "views:prod:BM-001";
  await redis.incr(viewsKey);
  await redis.incrBy(viewsKey, 5);
  await redis.get(viewsKey);
});
