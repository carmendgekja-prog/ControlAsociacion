require('dotenv').config({ quiet: true })
const { Pool, types } = require('pg')
types.setTypeParser(1082, (s) => s)
const e = process.env
const pool = new Pool({
  host: e.DB_HOST,
  port: +e.DB_PORT,
  user: e.DB_USER,
  password: e.DB_PASSWORD,
  database: e.DB_NAME,
  options:
    '-c timezone=America/Mazatlan' +
    (e.TEST_SCHEMA?.match(/^prueba_[a-f0-9]+$/)
      ? ' -c search_path=' + e.TEST_SCHEMA
      : ''),
})
const query = async (sql, args) => (await pool.query(sql, args)).rows
async function transaction(work, read = false) {
  const client = await pool.connect()
  try {
    await client.query(
      read ? 'BEGIN ISOLATION LEVEL REPEATABLE READ READ ONLY' : 'BEGIN',
    )
    const result = await work(
      async (sql, args) => (await client.query(sql, args)).rows,
    )
    await client.query('COMMIT')
    return result
  } catch (err) {
    await client.query('ROLLBACK')
    throw err
  } finally {
    client.release()
  }
}
module.exports = { pool, query, transaction }
