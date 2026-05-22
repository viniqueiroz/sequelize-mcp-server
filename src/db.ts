import { Sequelize, type Options } from "sequelize";

let instance: Sequelize | null = null;

function envBool(name: string, fallback = false): boolean {
  const v = process.env[name];
  if (v === undefined) return fallback;
  return v === "1" || v.toLowerCase() === "true";
}

export function getSequelizeOptions(): Options {
  const dialect = (process.env.SEQUELIZE_DIALECT ?? "postgres") as Options["dialect"];
  const database = process.env.SEQUELIZE_DATABASE;
  if (!database && dialect !== "sqlite") {
    throw new Error("SEQUELIZE_DATABASE is required (except for sqlite)");
  }

  const base: Options = {
    dialect,
    database: database ?? "database.sqlite",
    host: process.env.SEQUELIZE_HOST,
    port: process.env.SEQUELIZE_PORT ? Number(process.env.SEQUELIZE_PORT) : undefined,
    username: process.env.SEQUELIZE_USERNAME,
    password: process.env.SEQUELIZE_PASSWORD,
    storage: process.env.SEQUELIZE_STORAGE,
    logging: envBool("SEQUELIZE_LOGGING") ? console.log : false,
    dialectOptions: envBool("SEQUELIZE_SSL")
      ? { ssl: { require: true, rejectUnauthorized: false } }
      : undefined,
  };

  return base;
}

export function getSequelize(): Sequelize {
  if (!instance) {
    instance = new Sequelize(getSequelizeOptions());
  }
  return instance;
}

export async function ensureConnection(): Promise<Sequelize> {
  const sequelize = getSequelize();
  await sequelize.authenticate();
  return sequelize;
}

export function tableModel(sequelize: Sequelize, tableName: string) {
  return sequelize.define(
    `Mcp_${tableName}`,
    {},
    {
      tableName,
      timestamps: false,
      freezeTableName: true,
    }
  );
}
