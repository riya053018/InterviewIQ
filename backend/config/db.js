import mysql from 'mysql2/promise';

/**
 * Validates that required database environment variables are present.
 * Returns an array of missing variable names (empty if all are present).
 */
export function getMissingDbEnvVars() {
  const required = ['DB_HOST', 'DB_USER', 'DB_NAME'];
  return required.filter((key) => !process.env[key] || !String(process.env[key]).trim());
}

/**
 * Classifies MySQL / network errors into safe, actionable diagnostic messages
 * without ever exposing credentials or connection strings.
 */
export function classifyDbError(error) {
  const code = error?.code || 'UNKNOWN_DB_ERROR';

  switch (code) {
    case 'ECONNREFUSED':
      return {
        code,
        statusCode: 503,
        message: 'MySQL server connection refused. Ensure MySQL is running on the configured host and port.',
      };
    case 'ER_ACCESS_DENIED_ERROR':
      return {
        code,
        statusCode: 503,
        message: 'MySQL authentication failed. Verify DB_USER and DB_PASSWORD in backend/.env.',
      };
    case 'ER_BAD_DB_ERROR':
      return {
        code,
        statusCode: 503,
        message: `MySQL database "${process.env.DB_NAME || 'interviewiq'}" does not exist. Run database/schema.sql first.`,
      };
    case 'ETIMEDOUT':
      return {
        code,
        statusCode: 503,
        message: 'MySQL connection timed out. Check DB_HOST, DB_PORT, and network/firewall settings.',
      };
    case 'ER_NO_SUCH_TABLE':
      return {
        code,
        statusCode: 503,
        message: 'Required database tables are missing. Run database/schema.sql to create them.',
      };
    case 'PUBLIC_KEY_RETRIEVAL_NOT_ALLOWED':
      return {
        code,
        statusCode: 503,
        message: 'MySQL 8 public key retrieval was disallowed. Enable allowPublicKeyRetrieval in db.js.',
      };
    default:
      return {
        code,
        statusCode: 500,
        message: 'Database operation failed. Check backend server logs for details.',
      };
  }
}

/**
 * MySQL connection pool configured from environment variables.
 * Using a pool ensures connections are reused efficiently across requests.
 */
const pool = mysql.createPool({
  host: process.env.DB_HOST || 'localhost',
  port: Number(process.env.DB_PORT) || 3306,
  user: process.env.DB_USER || 'root',
  password: process.env.DB_PASSWORD || '',
  database: process.env.DB_NAME || 'interviewiq',
  allowPublicKeyRetrieval: true,
  waitForConnections: true,
  connectionLimit: 10,
  queueLimit: 0,
});

/**
 * Verifies that the backend can reach the MySQL database.
 * Throws an error if the database is unreachable or misconfigured.
 */
export async function testDatabaseConnection() {
  const missing = getMissingDbEnvVars();
  if (missing.length > 0) {
    const err = new Error(`Missing required database environment variables: ${missing.join(', ')}`);
    err.code = 'MISSING_ENV_VARS';
    throw err;
  }

  await pool.query('SELECT 1');
}

export default pool;
