import 'dotenv/config';
import app from './app.js';
import pool, {
  testDatabaseConnection,
  classifyDbError,
} from './config/db.js';
import { ensureDatabaseTables } from './config/initDb.js';

const PORT = process.env.PORT || 5000;

async function startServer() {
  try {
    await testDatabaseConnection();
    const [dbRows] = await pool.query('SELECT DATABASE() AS db');
    const activeDb = dbRows[0]?.db || process.env.DB_NAME || 'interviewiq';
    console.log(`MySQL connected successfully (database: ${activeDb}).`);

    await ensureDatabaseTables();
    console.log('MySQL database tables verified/ready.');

    app.listen(PORT, () => {
      console.log(`InterviewIQ backend server running on http://localhost:${PORT}`);
    });
  } catch (error) {
    if (error.code === 'MISSING_ENV_VARS') {
      console.error('Startup aborted:', error.message);
    } else {
      const diagnostic = classifyDbError(error);
      console.error(`Startup aborted [${diagnostic.code}]:`, diagnostic.message);
    }
    process.exit(1);
  }
}

startServer();
