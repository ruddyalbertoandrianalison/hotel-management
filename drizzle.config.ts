import { defineConfig } from 'drizzle-kit';
export default defineConfig({dialect:'sqlite',schema:'./packages/database/schema.ts',out:'./.local/drizzle-review',dbCredentials:{url:'./.local/hotel-demo.sqlite'}});
