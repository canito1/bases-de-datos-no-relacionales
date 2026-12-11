const { createClient } = require("redis");

async function withRedis(run) {
  const url = process.env.REDIS_URL;
  if (!url) {
    throw new Error("Define REDIS_URL, por ejemplo redis://:redis2026@localhost:6379");
  }

  const client = createClient({ url });
  await client.connect();
  try {
    await run(client);
  } finally {
    await client.quit();
  }
}

module.exports = { withRedis };
