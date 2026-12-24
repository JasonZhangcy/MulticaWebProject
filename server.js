'use strict';

const { createServer } = require('./src/app');

const PORT = Number(process.env.PORT) || 3000;
const server = createServer();

server.listen(PORT, () => {
  // eslint-disable-next-line no-console
  console.log(`🛒 E-commerce server running at http://localhost:${PORT}`);
});

module.exports = server;
