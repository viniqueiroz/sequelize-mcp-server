# MCP Sequelize

Servidor [MCP](https://modelcontextprotocol.io) que expõe operações do [Sequelize](https://sequelize.org) para agentes no Cursor.

## Ferramentas

| Tool | Descrição |
|------|-----------|
| `sequelize_connection_info` | Opções de conexão (sem senha) |
| `sequelize_ping` | Testa autenticação no banco |
| `sequelize_list_tables` | Lista tabelas |
| `sequelize_describe_table` | Metadados das colunas |
| `sequelize_query` | SQL bruto com `replacements` |
| `sequelize_find` | `findAll` em tabela dinâmica |
| `sequelize_count` | Contagem com `where` |
| `sequelize_insert` | `create` |
| `sequelize_update` | `update` |
| `sequelize_delete` | `destroy` |
| `sequelize_sync` | `sync` (cuidado com `force`) |

## Instalação

```bash
cd mcp-sequelize
npm install
npm run build
```

Instale o driver do seu banco:

```bash
# PostgreSQL
npm install pg pg-hstore

# MySQL / MariaDB
npm install mysql2

# SQLite
npm install sqlite3
```

Copie `.env.example` para `.env` e ajuste as variáveis.

## Configuração no Cursor

Em **Cursor Settings → MCP** (ou `~/.cursor/mcp.json`), adicione. Use `cwd` + caminho relativo — o Cursor resolve `${workspaceFolder}` para a raiz do workspace aberto (sem caminho absoluto da máquina):

```json
{
  "mcpServers": {
    "sequelize": {
      "command": "node",
      "args": ["dist/index.js"],
      "cwd": "${workspaceFolder}/mcp-sequelize",
      "env": {
        "SEQUELIZE_DIALECT": "postgres",
        "SEQUELIZE_HOST": "localhost",
        "SEQUELIZE_PORT": "5432",
        "SEQUELIZE_DATABASE": "myapp",
        "SEQUELIZE_USERNAME": "postgres",
        "SEQUELIZE_PASSWORD": "secret"
      }
    }
  }
}
```

Se você abrir **só** a pasta `mcp-sequelize` como workspace, use `"cwd": "${workspaceFolder}"` (mesmos `args`).

Config de projeto (recomendado): copie `cursor-mcp.example.json` para `.cursor/mcp.json` na raiz do workspace.

Para desenvolvimento sem build:

```json
{
  "mcpServers": {
    "sequelize": {
      "command": "npx",
      "args": ["tsx", "src/index.ts"],
      "cwd": "${workspaceFolder}/mcp-sequelize",
      "env": { "...": "..." }
    }
  }
}
```

Reinicie o Cursor ou recarregue os servidores MCP após salvar.

## Variáveis de ambiente

| Variável | Obrigatório | Descrição |
|----------|-------------|-----------|
| `SEQUELIZE_DIALECT` | Não (default `postgres`) | Dialeto Sequelize |
| `SEQUELIZE_DATABASE` | Sim* | Nome do banco |
| `SEQUELIZE_HOST` | Depende do dialeto | Host |
| `SEQUELIZE_PORT` | Não | Porta |
| `SEQUELIZE_USERNAME` | Depende do dialeto | Usuário |
| `SEQUELIZE_PASSWORD` | Não | Senha |
| `SEQUELIZE_STORAGE` | SQLite | Caminho do arquivo |
| `SEQUELIZE_SSL` | Não | `true` para SSL no Postgres |
| `SEQUELIZE_LOGGING` | Não | `true` loga SQL no stderr |

\* Exceto SQLite, que usa `SEQUELIZE_STORAGE` ou default `database.sqlite`.

## Segurança

- O MCP usa a mesma credencial do `.env` / `mcp.json` — restrinja permissões no banco (preferir usuário só leitura em produção).
- `sequelize_sync` com `force: true` apaga tabelas.
- `sequelize_query` executa SQL arbitrário; use com cuidado.

## Licença

MIT
