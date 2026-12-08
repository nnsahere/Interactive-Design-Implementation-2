import mysql from "mysql2/promise";

const common = { waitForConnections: true, connectionLimit: 10, charset: "utf8mb4", timezone: "Z" };

export const pool = process.env.MYSQL_URL
  ? mysql.createPool(process.env.MYSQL_URL)
  : mysql.createPool({
      host: process.env.DB_HOST ?? "127.0.0.1",
      port: Number(process.env.DB_PORT ?? 3306),
      user: process.env.DB_USER ?? "root",
      password: process.env.DB_PASSWORD ?? "",
      database: process.env.DB_NAME ?? "wikiwave",
      socketPath: process.env.DB_SOCKET || undefined,
      ...common,
    });