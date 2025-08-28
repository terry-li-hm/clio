import { readFile } from 'fs/promises'
import { homedir } from 'os'
import { join } from 'path'
import { ClioConfig } from './types.js'

const DEFAULT_CONFIG: ClioConfig = {
  vault: {
    path: join(homedir(), 'ideaverse-zero-2'),
    essaysFolder: 'Efforts/Essays',
    subfolders: {
      published: 'Published',
      drafts: 'Drafts',
      ideas: 'Ideas'
    }
  },
  blog: {
    path: join(homedir(), 'conductor/blog'),
    contentDir: 'src/content/blog'
  },
  sync: {
    convertWikiLinks: true,
    frontmatterMapping: {}
  }
}

export async function loadConfig(configPath?: string): Promise<ClioConfig> {
  // Try to load config from file
  const paths = [
    configPath,
    join(process.cwd(), '.clio.json'),
    join(homedir(), '.clio.json')
  ].filter(Boolean)

  for (const path of paths) {
    try {
      const content = await readFile(path!, 'utf-8')
      const userConfig = JSON.parse(content)
      
      // Merge with defaults
      return {
        ...DEFAULT_CONFIG,
        ...userConfig,
        vault: { ...DEFAULT_CONFIG.vault, ...userConfig.vault },
        blog: { ...DEFAULT_CONFIG.blog, ...userConfig.blog },
        sync: { ...DEFAULT_CONFIG.sync, ...userConfig.sync }
      }
    } catch {
      // Continue to next path
    }
  }
  
  return DEFAULT_CONFIG
}