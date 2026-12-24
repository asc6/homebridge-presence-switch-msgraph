const fs = require('fs');
const path = require('path');
const packageJson = require('../package.json');
const [runId, runAttempt] = process.argv.slice(2);

if (!runId || !runAttempt || !/^\d+$/.test(runId) || !/^\d+$/.test(runAttempt)) {
  throw new Error('Expected numeric GitHub Actions run ID and run attempt');
}

packageJson.version += `-beta.${runId}.${runAttempt}`;
console.log(packageJson.version);
fs.writeFileSync(path.join(path.resolve('.'), 'package.json'), JSON.stringify(packageJson, null, 2));
