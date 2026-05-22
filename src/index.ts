#!/usr/bin/env node
import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { StdioServerTransport } from "@modelcontextprotocol/sdk/server/stdio.js";
import { z } from "zod";
import { QueryTypes } from "sequelize";
import { ensureConnection, getSequelizeOptions, tableModel } from "./db.js";
import { toolError, toolOk } from "./format.js";

const server = new McpServer({
  name: "sequelize",
  version: "1.0.0",
});

server.tool(
  "sequelize_connection_info",
  "Returns the Sequelize connection options (password is masked). Does not open a connection.",
  {},
  async () => {
    const opts = getSequelizeOptions();
    return toolOk({
      dialect: opts.dialect,
      host: opts.host,
      port: opts.port,
      database: opts.database,
      username: opts.username,
      storage: opts.storage,
      ssl: Boolean(opts.dialectOptions),
    });
  }
);

server.tool(
  "sequelize_ping",
  "Authenticates against the database configured via environment variables.",
  {},
  async () => {
    try {
      const sequelize = await ensureConnection();
      return toolOk({
        ok: true,
        dialect: sequelize.getDialect(),
        database: sequelize.getDatabaseName(),
      });
    } catch (err) {
      return toolError("Connection failed", err instanceof Error ? err.message : err);
    }
  }
);

server.tool(
  "sequelize_list_tables",
  "Lists all tables in the connected database.",
  {},
  async () => {
    try {
      const sequelize = await ensureConnection();
      const qi = sequelize.getQueryInterface();
      const tables = await qi.showAllTables();
      return toolOk({ tables });
    } catch (err) {
      return toolError("Failed to list tables", err instanceof Error ? err.message : err);
    }
  }
);

server.tool(
  "sequelize_describe_table",
  "Returns column metadata for a table (Sequelize QueryInterface.describeTable).",
  { table: z.string().describe("Table name") },
  async ({ table }) => {
    try {
      const sequelize = await ensureConnection();
      const qi = sequelize.getQueryInterface();
      const description = await qi.describeTable(table);
      return toolOk({ table, columns: description });
    } catch (err) {
      return toolError(`Failed to describe table "${table}"`, err instanceof Error ? err.message : err);
    }
  }
);

server.tool(
  "sequelize_query",
  "Runs a raw SQL query. Use queryType select|insert|update|delete|bulkUpdate|show|describe|raw. Bind parameters with replacements.",
  {
    sql: z.string().describe("SQL statement"),
    replacements: z
      .record(z.union([z.string(), z.number(), z.boolean(), z.null()]))
      .optional()
      .describe("Named replacements, e.g. { id: 1 }"),
    queryType: z
      .enum(["select", "insert", "update", "delete", "bulkUpdate", "show", "describe", "raw"])
      .optional()
      .describe("Sequelize QueryTypes value; inferred from SQL prefix when omitted"),
  },
  async ({ sql, replacements, queryType }) => {
    try {
      const sequelize = await ensureConnection();
      const inferred = sql.trim().split(/\s+/)[0]?.toUpperCase();
      const typeMap: Record<string, QueryTypes> = {
        SELECT: QueryTypes.SELECT,
        INSERT: QueryTypes.INSERT,
        UPDATE: QueryTypes.UPDATE,
        DELETE: QueryTypes.DELETE,
        SHOW: QueryTypes.SHOWTABLES,
        DESCRIBE: QueryTypes.DESCRIBE,
      };
      const queryTypeMap: Record<string, QueryTypes> = {
        select: QueryTypes.SELECT,
        insert: QueryTypes.INSERT,
        update: QueryTypes.UPDATE,
        delete: QueryTypes.DELETE,
        bulkUpdate: QueryTypes.BULKUPDATE,
        show: QueryTypes.SHOWTABLES,
        describe: QueryTypes.DESCRIBE,
        raw: QueryTypes.RAW,
      };
      const type =
        queryType !== undefined
          ? (queryTypeMap[queryType] ?? QueryTypes.RAW)
          : (typeMap[inferred ?? ""] ?? QueryTypes.RAW);

      const [results, metadata] = await sequelize.query(sql, {
        replacements,
        type,
      });
      return toolOk({ results, metadata });
    } catch (err) {
      return toolError("Query failed", err instanceof Error ? err.message : err);
    }
  }
);

server.tool(
  "sequelize_find",
  "Finds rows in a table using a dynamic Sequelize model (no model files required).",
  {
    table: z.string(),
    where: z.record(z.unknown()).optional().describe("Sequelize where clause as JSON"),
    attributes: z.array(z.string()).optional(),
    limit: z.number().int().positive().optional(),
    offset: z.number().int().nonnegative().optional(),
    order: z
      .array(z.tuple([z.string(), z.enum(["ASC", "DESC"])]))
      .optional()
      .describe('e.g. [["createdAt", "DESC"]]'),
  },
  async ({ table, where, attributes, limit, offset, order }) => {
    try {
      const sequelize = await ensureConnection();
      const Model = tableModel(sequelize, table);
      const rows = await Model.findAll({
        where: where as Record<string, unknown>,
        attributes,
        limit,
        offset,
        order: order as [string, string][] | undefined,
        raw: true,
      });
      return toolOk({ table, count: rows.length, rows });
    } catch (err) {
      return toolError(`Find failed on "${table}"`, err instanceof Error ? err.message : err);
    }
  }
);

server.tool(
  "sequelize_count",
  "Counts rows in a table with an optional where clause.",
  {
    table: z.string(),
    where: z.record(z.unknown()).optional(),
  },
  async ({ table, where }) => {
    try {
      const sequelize = await ensureConnection();
      const Model = tableModel(sequelize, table);
      const count = await Model.count({
        where: where as Record<string, unknown>,
      });
      return toolOk({ table, count });
    } catch (err) {
      return toolError(`Count failed on "${table}"`, err instanceof Error ? err.message : err);
    }
  }
);

server.tool(
  "sequelize_insert",
  "Inserts one row into a table.",
  {
    table: z.string(),
    values: z.record(z.unknown()).describe("Column name to value map"),
  },
  async ({ table, values }) => {
    try {
      const sequelize = await ensureConnection();
      const Model = tableModel(sequelize, table);
      const row = await Model.create(values as Record<string, unknown>);
      return toolOk({ table, row: row.get({ plain: true }) });
    } catch (err) {
      return toolError(`Insert failed on "${table}"`, err instanceof Error ? err.message : err);
    }
  }
);

server.tool(
  "sequelize_update",
  "Updates rows matching where; returns affected count.",
  {
    table: z.string(),
    values: z.record(z.unknown()),
    where: z.record(z.unknown()),
  },
  async ({ table, values, where }) => {
    try {
      const sequelize = await ensureConnection();
      const Model = tableModel(sequelize, table);
      const [affected] = await Model.update(values as Record<string, unknown>, {
        where: where as Record<string, unknown>,
      });
      return toolOk({ table, affected });
    } catch (err) {
      return toolError(`Update failed on "${table}"`, err instanceof Error ? err.message : err);
    }
  }
);

server.tool(
  "sequelize_delete",
  "Deletes rows matching where; returns deleted count.",
  {
    table: z.string(),
    where: z.record(z.unknown()),
  },
  async ({ table, where }) => {
    try {
      const sequelize = await ensureConnection();
      const Model = tableModel(sequelize, table);
      const deleted = await Model.destroy({
        where: where as Record<string, unknown>,
      });
      return toolOk({ table, deleted });
    } catch (err) {
      return toolError(`Delete failed on "${table}"`, err instanceof Error ? err.message : err);
    }
  }
);

server.tool(
  "sequelize_sync",
  "Runs sequelize.sync() for optional model table names, or all dynamic models in memory (usually none). Pass tables to sync specific dynamic models.",
  {
    tables: z.array(z.string()).optional(),
    force: z.boolean().optional().describe("DROP tables before sync — destructive"),
    alter: z.boolean().optional().describe("Attempt to alter tables to match models"),
  },
  async ({ tables, force, alter }) => {
    try {
      const sequelize = await ensureConnection();
      if (tables?.length) {
        const results: string[] = [];
        for (const table of tables) {
          const Model = tableModel(sequelize, table);
          await Model.sync({ force, alter });
          results.push(table);
        }
        return toolOk({ synced: results, force: !!force, alter: !!alter });
      }
      await sequelize.sync({ force, alter });
      return toolOk({ synced: "all registered models", force: !!force, alter: !!alter });
    } catch (err) {
      return toolError("Sync failed", err instanceof Error ? err.message : err);
    }
  }
);

async function main() {
  const transport = new StdioServerTransport();
  await server.connect(transport);
}

main().catch((err) => {
  console.error("[mcp-sequelize] fatal:", err);
  process.exit(1);
});
