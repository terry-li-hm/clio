export interface ClioConfig {
  vault: {
    path: string
    essaysFolder: string
    subfolders: {
      published: string
      drafts: string
      ideas: string
    }
  }
  blog: {
    path: string
    contentDir: string
  }
  sync: {
    convertWikiLinks: boolean
    frontmatterMapping?: Record<string, string>
  }
}

export interface Essay {
  filename: string
  path: string
  content: string
  frontmatter: Record<string, any>
  status: 'published' | 'draft' | 'idea'
  lastModified: Date
}

export interface SyncResult {
  added: string[]
  modified: string[]
  deleted: string[]
  errors: string[]
}