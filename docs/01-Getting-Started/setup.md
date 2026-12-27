# Getting Started — Setup Checklist

1. Install dependencies: `npm install`.
2. Copy `.env.example` to `.env.local` and supply your Supabase project URL, anon/publishable key, and server-only service-role key.
3. Apply `supabase/migrations/00001_initial_schema.sql` followed by `supabase/migrations/00002_rls_and_security.sql`.
4. For local/staging demos, run `supabase/seed.sql` to create the sample tenant `Atelier Aura Salon & Spa`.
5. Create an Owner account inside **Supabase Auth → Users**, then insert a matching row in `public.salon_members` with `role = 'owner'`.
6. Start the server with `npm run dev` and visit `http://localhost:3000`.
7. Visit `http://localhost:3000/api/health` to confirm `database.configured` is `true`.
