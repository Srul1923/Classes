// Import runner — Phase 1 will fill this in.
// For now this file exists to validate the folder structure compiles.

const args = process.argv.slice(2)
const isDryRun = args.includes('--dry-run')

console.log(`Ice Peaks import runner`)
console.log(`Mode: ${isDryRun ? 'dry-run' : 'live'}`)
console.log(`Phase 1 not yet implemented.`)
