import { betterAuth } from 'better-auth';
import { drizzleAdapter } from '@better-auth/drizzle-adapter';
export function createAuth(database: ReturnType<typeof drizzleAdapter>, options:{secret:string; baseURL:string; provisioning?:boolean}) {
  if (options.secret.length < 32) throw new Error('Secret Better Auth insuffisant');
  return betterAuth({
    database, secret:options.secret, baseURL:options.baseURL, basePath:'/api/auth',
    trustedOrigins:[options.baseURL],
    emailAndPassword:{enabled:true,disableSignUp:!options.provisioning, minPasswordLength:12},
    user:{additionalFields:{role:{type:'string',required:false,defaultValue:'reception',input:false}}},
    session:{expiresIn:60*60*12,updateAge:60*60},
    rateLimit:{enabled:true,window:60,max:30},
  });
}
export type HotelAuth = ReturnType<typeof createAuth>;
