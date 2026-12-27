import crypto from "node:crypto";
import fs from "node:fs/promises";
import path from "node:path";
import pg from "pg";

const { Pool } = pg;

function hashPassword(password) {
  const salt = crypto.randomBytes(16).toString("hex");
  const derived = crypto.scryptSync(password, salt, 64).toString("hex");
  return `scrypt:${salt}:${derived}`;
}

async function main() {
  const databaseUrl = process.env.DATABASE_URL;
  if (!databaseUrl) {
    throw new Error("DATABASE_URL must be set to run migrations.");
  }

  const pool = new Pool({ connectionString: databaseUrl });

  try {
    // Brief retry loop in case Postgres is still starting
    let connected = false;
    for (let attempt = 1; attempt <= 15; attempt++) {
      try {
        await pool.query("SELECT 1");
        connected = true;
        break;
      } catch (err) {
        if (attempt === 15) throw err;
        console.log(`[migrate] Waiting for PostgreSQL (${attempt}/15)...`);
        await new Promise((r) => setTimeout(r, 1500));
      }
    }
    if (!connected) throw new Error("Unable to reach PostgreSQL.");

    await pool.query(`
      CREATE TABLE IF NOT EXISTS public.schema_migrations (
        filename text PRIMARY KEY,
        applied_at timestamptz NOT NULL DEFAULT now()
      )
    `);

    const migrationsDir = path.join(process.cwd(), "database", "migrations");
    const files = (await fs.readdir(migrationsDir))
      .filter((f) => f.endsWith(".sql"))
      .sort();

    for (const filename of files) {
      const { rowCount } = await pool.query(
        "SELECT 1 FROM public.schema_migrations WHERE filename = $1",
        [filename],
      );
      if (rowCount && rowCount > 0) {
        console.log(`[migrate] Skipping already applied: ${filename}`);
        continue;
      }

      const sql = await fs.readFile(path.join(migrationsDir, filename), "utf8");
      const client = await pool.connect();
      try {
        await client.query("BEGIN");
        await client.query(sql);
        await client.query(
          "INSERT INTO public.schema_migrations (filename) VALUES ($1)",
          [filename],
        );
        await client.query("COMMIT");
        console.log(`[migrate] Applied: ${filename}`);
      } catch (err) {
        await client.query("ROLLBACK");
        throw err;
      } finally {
        client.release();
      }
    }

    if (process.env.SEED_SAMPLE_DATA === "true") {
      const seedPath = path.join(process.cwd(), "database", "seed.sql");
      const seedSql = await fs.readFile(seedPath, "utf8");
      await pool.query(seedSql);
      console.log("[migrate] Applied seed.sql (idempotent).");
    }

    const ownerEmail = process.env.SEED_OWNER_EMAIL?.trim().toLowerCase();
    const ownerPassword = process.env.SEED_OWNER_PASSWORD;
    const ownerName = process.env.SEED_OWNER_NAME?.trim() || "Salon Owner";

    if (ownerEmail && ownerPassword) {
      const existing = await pool.query(
        "SELECT id FROM public.users WHERE lower(email) = $1 LIMIT 1",
        [ownerEmail],
      );

      let userId;
      if (existing.rowCount && existing.rowCount > 0) {
        userId = existing.rows[0].id;
        console.log(`[migrate] Owner user already exists: ${ownerEmail}`);
      } else {
        const created = await pool.query(
          `INSERT INTO public.users (email, password_hash, full_name)
           VALUES ($1, $2, $3)
           RETURNING id`,
          [ownerEmail, hashPassword(ownerPassword), ownerName],
        );
        userId = created.rows[0].id;
        console.log(`[migrate] Created owner user: ${ownerEmail}`);
      }

      // Ensure owner is linked to the primary salon tenant
      const salonRes = await pool.query(
        "SELECT id FROM public.salons ORDER BY created_at ASC LIMIT 1",
      );
      if (salonRes.rowCount && salonRes.rowCount > 0) {
        const salonId = salonRes.rows[0].id;
        const branchRes = await pool.query(
          "SELECT id FROM public.branches WHERE salon_id = $1 ORDER BY is_primary DESC, created_at ASC LIMIT 1",
          [salonId],
        );
        const branchId = branchRes.rows[0]?.id ?? null;

        await pool.query(
          `INSERT INTO public.salon_members (salon_id, user_id, default_branch_id, role, accepted_at)
           VALUES ($1, $2, $3, 'owner', now())
           ON CONFLICT (salon_id, user_id) DO NOTHING`,
          [salonId, userId, branchId],
        );
        console.log(`[migrate] Verified owner membership on salon ${salonId}`);
      }
    }
  } finally {
    await pool.end();
  }
}

main().catch((err) => {
  console.error("[migrate] Fatal error:", err);
  process.exit(1);
});
