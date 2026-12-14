import type { z } from 'zod';
export class HotelError extends Error {
  readonly status:400|403|404|409|422;
  readonly code:string;
  constructor(status:400|403|404|409|422,code:string){super(code);this.status=status;this.code=code;}
}
export function parse<T>(schema:z.ZodType<T>,value:unknown):T{
  const result=schema.safeParse(value);
  if(!result.success)throw new HotelError(422,'VALIDATION');
  return result.data;
}
export async function body(request:Request):Promise<unknown>{
  if(!request.headers.get('content-type')?.toLowerCase().startsWith('application/json'))throw new HotelError(400,'JSON_REQUIRED');
  try{return await request.json();}catch{throw new HotelError(400,'INVALID_JSON');}
}
export function constraint(error:unknown):boolean{
  return /constraint failed|SQLITE_CONSTRAINT|ROOM_UNAVAILABLE_OR_RATE_CHANGED|RESERVATION_IMMUTABLE|RESERVATION_STATUS/i.test(error instanceof Error?error.message:String(error));
}
export function sameFields<T extends object>(actual:T,expected:Partial<T>,fields:(keyof T)[]){
  return fields.every(k=>actual[k]===expected[k]);
}
export const stamp=()=>new Date().toISOString();
