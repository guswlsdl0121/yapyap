const fs = require('node:fs');
const path = require('node:path');
const crypto = require('node:crypto');
const file = path.join(__dirname, '.env');
try {
  fs.writeFileSync(file, 'LOCAL_DB_PASSWORD=' + crypto.randomBytes(24).toString('hex') + '\n',
    { flag: 'wx', mode: 0o600 });
  console.log('Created infra/.env');
} catch (error) {
  if (error.code !== 'EEXIST') throw error;
  console.log('Keeping existing infra/.env');
}
