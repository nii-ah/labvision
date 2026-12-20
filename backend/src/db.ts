import mysql, { PoolOptions } from 'mysql2/promise';

const options: PoolOptions = {
  host: process.env.DB_HOST!,
  port: Number(process.env.DB_PORT) || 3306,
  user: process.env.DB_USER!,
  password: process.env.DB_PASSWORD ?? '',
  database: process.env.DB_NAME!,
  waitForConnections: true,
  connectionLimit: 5,
  maxIdle: 5,
  idleTimeout: 60000,
  enableKeepAlive: true,
  keepAliveInitialDelay: 10000,
};

if (process.env.DB_SSL === 'true') {
  options.ssl = { minVersion: 'TLSv1.2', rejectUnauthorized: true };
}

export const pool = mysql.createPool(options);  
