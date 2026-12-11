const { withRedis } = require("./redis_client");

withRedis(async (redis) => {
  const rankingKey = "ranking:repartidores";
  await redis.zAdd(rankingKey, [
    { score: 4.95, value: "rep_pedro_gomez" },
    { score: 4.88, value: "rep_maria_quispe" },
    { score: 4.92, value: "rep_luis_rodriguez" },
    { score: 4.75, value: "rep_ana_torres" }
  ]);
  await redis.zRangeWithScores(rankingKey, 0, 2, { REV: true });
  await redis.zRevRank(rankingKey, "rep_luis_rodriguez");
  await redis.zIncrBy(rankingKey, 0.05, "rep_maria_quispe");
  await redis.zRangeWithScores(rankingKey, 0, 2, { REV: true });

  const notificationsKey = "notificaciones:usr_9901";
  await redis.lPush(notificationsKey, "Pedido recibido");
  await redis.lPush(notificationsKey, "El repartidor esta en camino");
  await redis.lRange(notificationsKey, 0, -1);
  await redis.rPop(notificationsKey);
});
