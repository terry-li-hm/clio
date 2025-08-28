import { readdir, readFile, writeFile, unlink } from 'fs/promises'
import { join, basename } from 'path'
import matter from 'gray-matter'
import { ClioConfig, Essay, SyncResult } from './types.js'
import { exec } from 'child_process'
import { promisify } from 'util'

const execAsync = promisify(exec)

export class SyncEngine {
  constructor(private config: ClioConfig) {}

  async syncEssays(dryRun = false): Promise<SyncResult> {
    const result: SyncResult = {
      added: [],
      modified: [],
      deleted: [],
      errors: []
    }

    try {
      const publishedPath = join(
        this.config.vault.path,
        this.config.vault.essaysFolder,
        this.config.vault.subfolders.published
      )
      
      const blogPath = join(
        this.config.blog.path,
        this.config.blog.contentDir
      )

      // Get essays from vault
      const vaultEssays = await this.getEssaysFromDirectory(publishedPath)
      
      // Get existing blog posts
      const blogPosts = await this.getBlogPosts(blogPath)
      
      // Sync essays to blog
      for (const essay of vaultEssays) {
        const blogFilePath = join(blogPath, essay.filename)
        const processedContent = await this.processEssayContent(essay)
        
        if (!dryRun) {
          await writeFile(blogFilePath, processedContent)
        }
        
        if (blogPosts.has(essay.filename)) {
          result.modified.push(essay.filename)
        } else {
          result.added.push(essay.filename)
        }
      }
      
      // Remove deleted essays
      const vaultFilenames = new Set(vaultEssays.map(e => e.filename))
      for (const blogFile of blogPosts) {
        if (!vaultFilenames.has(blogFile)) {
          if (!dryRun) {
            await unlink(join(blogPath, blogFile))
          }
          result.deleted.push(blogFile)
        }
      }
      
    } catch (error) {
      result.errors.push(String(error))
    }
    
    return result
  }

  private async getEssaysFromDirectory(path: string): Promise<Essay[]> {
    const essays: Essay[] = []
    
    try {
      const files = await readdir(path)
      
      for (const file of files) {
        if (!file.endsWith('.md')) continue
        
        const filePath = join(path, file)
        const content = await readFile(filePath, 'utf-8')
        const { data, content: body } = matter(content)
        
        essays.push({
          filename: file,
          path: filePath,
          content: body,
          frontmatter: data,
          status: 'published',
          lastModified: new Date()
        })
      }
    } catch (error) {
      console.error(`Error reading essays: ${error}`)
    }
    
    return essays
  }

  private async getBlogPosts(path: string): Promise<Set<string>> {
    const posts = new Set<string>()
    
    try {
      const files = await readdir(path)
      for (const file of files) {
        if (file.endsWith('.md')) {
          posts.add(file)
        }
      }
    } catch (error) {
      console.error(`Error reading blog posts: ${error}`)
    }
    
    return posts
  }

  private async processEssayContent(essay: Essay): Promise<string> {
    let content = essay.content
    
    // Convert wiki links to standard markdown links
    if (this.config.sync.convertWikiLinks) {
      content = this.convertWikiLinks(content)
    }
    
    // Map frontmatter if needed
    const frontmatter = this.mapFrontmatter(essay.frontmatter)
    
    // Rebuild the document
    return matter.stringify(content, frontmatter)
  }

  private convertWikiLinks(content: string): string {
    // Convert [[wiki links]] to [wiki links](wiki-links)
    content = content.replace(/\[\[([^|\]]+)\]\]/g, '[$1]($1)')
    
    // Handle aliased links [[link|alias]] -> [alias](link)
    content = content.replace(/\[\[([^|\]]+)\|([^\]]+)\]\]/g, '[$2]($1)')
    
    return content
  }

  private mapFrontmatter(frontmatter: Record<string, any>): Record<string, any> {
    if (!this.config.sync.frontmatterMapping) {
      return frontmatter
    }
    
    const mapped = { ...frontmatter }
    
    for (const [from, to] of Object.entries(this.config.sync.frontmatterMapping)) {
      if (from in mapped) {
        mapped[to] = mapped[from]
        if (from !== to) {
          delete mapped[from]
        }
      }
    }
    
    return mapped
  }

  async gitCommit(message: string): Promise<void> {
    const blogPath = this.config.blog.path
    
    await execAsync(`cd ${blogPath} && git add .`)
    await execAsync(`cd ${blogPath} && git commit -m "${message}"`)
  }

  async gitPush(): Promise<void> {
    const blogPath = this.config.blog.path
    await execAsync(`cd ${blogPath} && git push origin main`)
  }
}