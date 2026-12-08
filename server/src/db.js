import "dotenv/config";
import mysql from "mysql2/promise";

const common = {
  waitForConnections: true,
  connectionLimit: 10,
  charset: "utf8mb4",
  timezone: "Z",
};

if (!process.env.MYSQL_URL) {
  throw new Error(
    "MYSQL_URL tidak ditemukan! Periksa Variables Railway."
  );
}

export const pool = mysql.createPool({
  uri: process.env.MYSQL_URL,
  ...common,
});
