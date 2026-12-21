import { DatabaseSync } from 'node:sqlite'
import { resolve } from 'node:path'

const db = new DatabaseSync(resolve(process.env.DATA_DIR || 'data', 'moderation.sqlite'), {
  readOnly: true,
})
try {
  const entries = db.prepare('SELECT entry FROM reports ORDER BY created DESC LIMIT 50').all()
  if (!entries.length) console.log('No reports yet.')
  for (const row of entries) console.log(JSON.stringify(JSON.parse(String(row.entry)), null, 2))
} finally {
  db.close()
}
