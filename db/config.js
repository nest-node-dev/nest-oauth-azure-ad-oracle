// Connection settings for sequelize-cli. Reads the same variables as the app.
require('dotenv').config();

const dialectOptions = {};
if (process.env.ORACLE_CONNECT_STRING) dialectOptions.connectString = process.env.ORACLE_CONNECT_STRING;
if (process.env.ORACLE_CONFIG_DIR) dialectOptions.configDir = process.env.ORACLE_CONFIG_DIR;
if (process.env.ORACLE_WALLET_LOCATION) dialectOptions.walletLocation = process.env.ORACLE_WALLET_LOCATION;
if (process.env.ORACLE_WALLET_PASSWORD) dialectOptions.walletPassword = process.env.ORACLE_WALLET_PASSWORD;

const connection = {
  dialect: 'oracle',
  host: process.env.ORACLE_HOST,
  port: Number(process.env.ORACLE_PORT || 1521),
  database: process.env.ORACLE_SERVICE,
  username: process.env.ORACLE_USER,
  password: process.env.ORACLE_PASSWORD,
  dialectOptions,
  define: { underscored: true },
};

module.exports = {
  development: connection,
  test: connection,
  production: connection,
};
