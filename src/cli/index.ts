#!/usr/bin/env node

import { Command } from 'commander'
import chalk from 'chalk'
import { loadConfig } from '../core/config.js'
import { SyncEngine } from '../core/sync.js'
import { readFile, writeFile } from 'fs/promises'
import { join } from 'path'

const program = new Command()

// Read package.json for version
const packageJson = JSON.parse(
  await readFile(join(import.meta.url.replace('file://', ''), '../../..', 'package.json'), 'utf-8')
)

program
  .name('clio')
  .description('📜 Muse of documentation - Publish essays from Obsidian to Astro')
  .version(packageJson.version)

program
  .command('sync')
  .description('Sync essays from vault to blog')
  .option('--dry-run', 'Show what would be synced without making changes')
  .option('--config <path>', 'Path to config file')
  .action(async (options) => {
    try {
      const config = await loadConfig(options.config)
      const engine = new SyncEngine(config)
      
      console.log(chalk.cyan('🔄 Syncing essays from vault...'))
      
      const result = await engine.syncEssays(options.dryRun)
      
      if (options.dryRun) {
        console.log(chalk.yellow('🧪 Dry run mode - no changes made'))
      }
      
      if (result.added.length > 0) {
        console.log(chalk.green(`✨ Added: ${result.added.join(', ')}`))
      }
      
      if (result.modified.length > 0) {
        console.log(chalk.blue(`📝 Modified: ${result.modified.join(', ')}`))
      }
      
      if (result.deleted.length > 0) {
        console.log(chalk.red(`🗑️  Deleted: ${result.deleted.join(', ')}`))
      }
      
      if (result.errors.length > 0) {
        console.log(chalk.red(`❌ Errors: ${result.errors.join(', ')}`))
      }
      
      if (!options.dryRun && (result.added.length + result.modified.length + result.deleted.length) > 0) {
        console.log(chalk.cyan('📦 Committing changes...'))
        await engine.gitCommit(`Sync essays from vault - ${new Date().toISOString()}`)
        console.log(chalk.green('✅ Changes committed'))
      }
      
    } catch (error) {
      console.error(chalk.red(`Error: ${error}`))
      process.exit(1)
    }
  })

program
  .command('publish')
  .description('Sync and push to deploy')
  .option('--config <path>', 'Path to config file')
  .action(async (options) => {
    try {
      const config = await loadConfig(options.config)
      const engine = new SyncEngine(config)
      
      console.log(chalk.cyan('🔄 Syncing essays from vault...'))
      const result = await engine.syncEssays()
      
      const totalChanges = result.added.length + result.modified.length + result.deleted.length
      
      if (totalChanges === 0) {
        console.log(chalk.yellow('✨ No changes to publish'))
        return
      }
      
      console.log(chalk.green(`📝 ${totalChanges} changes synced`))
      
      console.log(chalk.cyan('📦 Committing changes...'))
      await engine.gitCommit(`Sync essays from vault - ${new Date().toISOString()}`)
      
      console.log(chalk.cyan('🚀 Pushing to deploy...'))
      await engine.gitPush()
      
      console.log(chalk.green('✅ Essays published successfully!'))
      
    } catch (error) {
      console.error(chalk.red(`Error: ${error}`))
      process.exit(1)
    }
  })

program
  .command('status')
  .description('Show sync status')
  .option('--config <path>', 'Path to config file')
  .action(async (options) => {
    try {
      const config = await loadConfig(options.config)
      
      console.log(chalk.cyan('📚 Clio Configuration'))
      console.log(chalk.gray('─'.repeat(40)))
      console.log(`Vault: ${config.vault.path}`)
      console.log(`Essays: ${config.vault.essaysFolder}`)
      console.log(`Blog: ${config.blog.path}`)
      console.log(`Content: ${config.blog.contentDir}`)
      console.log(`Wiki links: ${config.sync.convertWikiLinks ? 'convert' : 'preserve'}`)
      
      const engine = new SyncEngine(config)
      const result = await engine.syncEssays(true)
      
      console.log(chalk.gray('─'.repeat(40)))
      console.log(chalk.cyan('📊 Sync Preview'))
      console.log(`To add: ${result.added.length}`)
      console.log(`To modify: ${result.modified.length}`)
      console.log(`To delete: ${result.deleted.length}`)
      
    } catch (error) {
      console.error(chalk.red(`Error: ${error}`))
      process.exit(1)
    }
  })

program
  .command('init')
  .description('Create a config file')
  .action(async () => {
    const config = {
      vault: {
        path: "~/ideaverse-zero-2",
        essaysFolder: "Efforts/Essays",
        subfolders: {
          published: "Published",
          drafts: "Drafts",
          ideas: "Ideas"
        }
      },
      blog: {
        path: "~/conductor/blog",
        contentDir: "src/content/blog"
      },
      sync: {
        convertWikiLinks: true,
        frontmatterMapping: {}
      }
    }
    
    await writeFile('.clio.json', JSON.stringify(config, null, 2))
    console.log(chalk.green('✅ Created .clio.json config file'))
  })

program.parse()