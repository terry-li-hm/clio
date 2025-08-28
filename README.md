# 📜 Clio

Muse of documentation - Publish essays from Obsidian vaults to Astro blogs.

Clio provides both a CLI for humans and an MCP server for AI agents, enabling seamless publishing from your private Obsidian vault to your public blog.

## Features

- 🔄 Sync essays from Obsidian vault to Astro blog
- 🔗 Automatic wiki-link to markdown link conversion  
- 📝 Frontmatter mapping and transformation
- 🤖 MCP server for AI agent integration
- ⚡ CLI for quick manual publishing
- 📦 Git integration for automatic commits

## Installation

```bash
npm install -g clio
```

## CLI Usage

### Initialize config
```bash
clio init
```

Creates a `.clio.json` config file with default settings.

### Sync essays
```bash
clio sync           # Sync essays from vault to blog
clio sync --dry-run # Preview what would be synced
```

### Publish (sync + deploy)
```bash
clio publish        # Sync, commit, and push to deploy
```

### Check status
```bash
clio status         # Show configuration and sync preview
```

## MCP Server Usage

Add to your Claude Desktop config:

```json
{
  "mcpServers": {
    "clio": {
      "command": "npx",
      "args": ["clio", "mcp:start"]
    }
  }
}
```

### Available MCP Tools

- `sync_essays` - Sync all published essays
- `publish_essay` - Publish a specific essay  
- `list_essays` - List essays in vault folders
- `move_essay` - Move essay between folders
- `get_sync_status` - Preview sync changes

## Configuration

Create `.clio.json` in your project root:

```json
{
  "vault": {
    "path": "~/ideaverse-zero-2",
    "essaysFolder": "Efforts/Essays",
    "subfolders": {
      "published": "Published",
      "drafts": "Drafts", 
      "ideas": "Ideas"
    }
  },
  "blog": {
    "path": "~/conductor/blog",
    "contentDir": "src/content/blog"
  },
  "sync": {
    "convertWikiLinks": true,
    "frontmatterMapping": {}
  }
}
```

## Workflow

1. Write essays in Obsidian (in Drafts or Ideas folder)
2. Move to Published folder when ready
3. Run `clio publish` or use AI agent to sync
4. Changes are committed and pushed to deploy

## Development

```bash
# Install dependencies
pnpm install

# Run CLI in dev mode
pnpm dev

# Run MCP server in dev mode
pnpm mcp:dev

# Build for production
pnpm build
```

## License

MIT