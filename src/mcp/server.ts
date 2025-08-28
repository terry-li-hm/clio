import { Server } from '@modelcontextprotocol/sdk/server/index.js'
import { StdioServerTransport } from '@modelcontextprotocol/sdk/server/stdio.js'
import {
  ListToolsRequestSchema,
  CallToolRequestSchema,
  Tool,
} from '@modelcontextprotocol/sdk/types.js'
import { z } from 'zod'
import { loadConfig } from '../core/config.js'
import { SyncEngine } from '../core/sync.js'
import { readdir, readFile } from 'fs/promises'
import { join } from 'path'
import matter from 'gray-matter'

const server = new Server(
  {
    name: 'clio',
    version: '0.1.0',
  },
  {
    capabilities: {
      tools: {},
    },
  }
)

// Tool schemas
const PublishEssaySchema = z.object({
  filename: z.string().describe('Name of the essay file to publish'),
  commit: z.boolean().default(true).describe('Whether to commit changes'),
  push: z.boolean().default(false).describe('Whether to push to deploy')
})

const MoveEssaySchema = z.object({
  filename: z.string().describe('Name of the essay file'),
  from: z.enum(['ideas', 'drafts', 'published']).describe('Source folder'),
  to: z.enum(['ideas', 'drafts', 'published']).describe('Destination folder')
})

const ListEssaysSchema = z.object({
  folder: z.enum(['ideas', 'drafts', 'published', 'all']).default('all').describe('Which folder to list')
})

const SyncEssaysSchema = z.object({
  dryRun: z.boolean().default(false).describe('Show what would change without making changes'),
  commit: z.boolean().default(true).describe('Commit changes to git'),
  push: z.boolean().default(false).describe('Push to deploy after sync')
})

// Tools
const tools: Tool[] = [
  {
    name: 'sync_essays',
    description: 'Sync all published essays from vault to blog',
    inputSchema: SyncEssaysSchema
  },
  {
    name: 'publish_essay',
    description: 'Publish a specific essay (sync, commit, and optionally deploy)',
    inputSchema: PublishEssaySchema
  },
  {
    name: 'list_essays',
    description: 'List essays in vault folders',
    inputSchema: ListEssaysSchema
  },
  {
    name: 'move_essay',
    description: 'Move an essay between folders (ideas/drafts/published)',
    inputSchema: MoveEssaySchema
  },
  {
    name: 'get_sync_status',
    description: 'Check what would be synced without making changes',
    inputSchema: z.object({})
  }
]

// Handle list tools request
server.setRequestHandler(ListToolsRequestSchema, async () => {
  return { tools }
})

// Handle tool calls
server.setRequestHandler(CallToolRequestSchema, async (request) => {
  const { name, arguments: args } = request.params
  const config = await loadConfig()
  const engine = new SyncEngine(config)

  switch (name) {
    case 'sync_essays': {
      const { dryRun, commit, push } = SyncEssaysSchema.parse(args)
      
      const result = await engine.syncEssays(dryRun)
      
      if (!dryRun && commit && result.added.length + result.modified.length + result.deleted.length > 0) {
        await engine.gitCommit(`Sync essays from vault via Clio MCP - ${new Date().toISOString()}`)
        
        if (push) {
          await engine.gitPush()
        }
      }
      
      return {
        content: [
          {
            type: 'text',
            text: JSON.stringify(result, null, 2)
          }
        ]
      }
    }
    
    case 'publish_essay': {
      const { filename, commit, push } = PublishEssaySchema.parse(args)
      
      // For now, just sync everything
      // TODO: Implement single-file sync
      const result = await engine.syncEssays()
      
      if (commit && result.added.length + result.modified.length + result.deleted.length > 0) {
        await engine.gitCommit(`Publish essay: ${filename}`)
        
        if (push) {
          await engine.gitPush()
        }
      }
      
      return {
        content: [
          {
            type: 'text',
            text: `Published ${filename}. Changes: ${JSON.stringify(result, null, 2)}`
          }
        ]
      }
    }
    
    case 'list_essays': {
      const { folder } = ListEssaysSchema.parse(args)
      
      const essays: Record<string, string[]> = {
        ideas: [],
        drafts: [],
        published: []
      }
      
      const folders = folder === 'all' ? ['ideas', 'drafts', 'published'] : [folder]
      
      for (const f of folders) {
        const path = join(
          config.vault.path,
          config.vault.essaysFolder,
          config.vault.subfolders[f as keyof typeof config.vault.subfolders]
        )
        
        try {
          const files = await readdir(path)
          essays[f] = files.filter(file => file.endsWith('.md'))
        } catch {
          // Folder might not exist
        }
      }
      
      return {
        content: [
          {
            type: 'text',
            text: JSON.stringify(essays, null, 2)
          }
        ]
      }
    }
    
    case 'move_essay': {
      const { filename, from, to } = MoveEssaySchema.parse(args)
      
      // TODO: Implement file moving
      
      return {
        content: [
          {
            type: 'text',
            text: `Would move ${filename} from ${from} to ${to}`
          }
        ]
      }
    }
    
    case 'get_sync_status': {
      const result = await engine.syncEssays(true)
      
      return {
        content: [
          {
            type: 'text',
            text: JSON.stringify({
              toAdd: result.added,
              toModify: result.modified,
              toDelete: result.deleted
            }, null, 2)
          }
        ]
      }
    }
    
    default:
      throw new Error(`Unknown tool: ${name}`)
  }
})

// Start server
async function main() {
  const transport = new StdioServerTransport()
  await server.connect(transport)
  console.error('Clio MCP server running')
}

main().catch(console.error)