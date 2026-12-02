import dotenv from "dotenv";
import { Pool } from "pg";

if (process.env.NODE_ENV !== "production"){
	dotenv.config({ path: "../../.env" });
}

export const pool = new Pool({
    host: "database",
    port: 5432,
    database: "devops",
    user: "devops",
    password: process.env.DB_PASSWORD,
});
