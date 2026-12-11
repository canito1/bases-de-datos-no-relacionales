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
  console.log("Sesion:", await redis.get(sessionKey));
  console.log("TTL de sesion:", await redis.ttl(sessionKey), "segundos");

  const tokenKey = "token:pwd_reset:usr_9901";
  await redis.set(tokenKey, "token-demo-no-valido", { EX: 900 });
  console.log("Token temporal:", await redis.get(tokenKey));
  console.log("TTL de token:", await redis.ttl(tokenKey), "segundos");

  const viewsKey = "views:prod:BM-001";
  await redis.incr(viewsKey);
  await redis.incrBy(viewsKey, 5);
  console.log("Visitas acumuladas:", await redis.get(viewsKey));
});
