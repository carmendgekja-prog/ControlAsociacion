const { pool } = require('../src/db')
const fs = require('node:fs')
async function install() {
  for (const file of ['schema', 'seed']) {
    await pool.query(fs.readFileSync(__dirname + '/' + file + '.sql', 'utf8'))
    console.log(file + ' aplicado')
  }
}
if (require.main === module)
  install()
    .catch((e) => {
      console.error(e.message)
      process.exitCode = 1
    })
    .finally(() => pool.end())
module.exports = install
