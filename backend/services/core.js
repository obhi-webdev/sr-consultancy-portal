import mongoose from 'mongoose';
import {z} from 'zod';
import {ActivityLog} from '../models/index.js';
export class HttpError extends Error{constructor(status,message){super(message);this.status=status;}}
export const fail=(status,message)=>{throw new HttpError(status,message)};
export const parse=(schema,value)=>{const x=schema.safeParse(value);if(!x.success)fail(400,x.error.issues.map(i=>`${i.path.join('.')}: ${i.message}`).join('; '));return x.data};
export const oid=value=>{if(typeof value!=='string'||!/^[a-f\d]{24}$/i.test(value))fail(404,'Record not found');return new mongoose.Types.ObjectId(value)};
export const scope=user=>user.role==='admin'?{}:{companyId:user.companyId};
export const must=(value)=>{if(!value)fail(404,'Record not found');return value};
export const escapeRegex=value=>String(value).replace(/[.*+?^${}()|[\]\\]/g,'\\$&');
export const string=(n=200)=>z.string().trim().min(1).max(n);
export const optional=(n=200)=>z.string().trim().max(n).optional().default('');
export const password=z.string().min(12).max(72).refine(s=>Buffer.byteLength(s)<=72,'Maximum 72 bytes');
export const username=z.string().trim().toLowerCase().regex(/^[a-z0-9_.-]{3,64}$/);
export const email=z.string().trim().toLowerCase().email().max(254);
export const listSchema=z.object({q:z.string().max(100).optional(),page:z.coerce.number().int().min(1).max(10000).default(1),limit:z.coerce.number().int().min(1).max(100).default(20),sort:z.enum(['newest','oldest']).default('newest'),status:z.enum(['draft','submitted','approved']).optional(),companyId:z.string().optional(),from:z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional(),to:z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional(),archived:z.enum(['true','false']).optional()}).strict();
export async function paged(model,filter,q,populate=[]){let query=model.find(filter).sort({createdAt:q.sort==='oldest'?1:-1,_id:q.sort==='oldest'?1:-1}).skip((q.page-1)*q.limit).limit(q.limit);for(const p of populate)query=query.populate(p);const [items,total]=await Promise.all([query.lean(),model.countDocuments(filter)]);return{items,total,page:q.page,limit:q.limit};}
export async function audit(user,action,targetType,targetId,companyId,session){await ActivityLog.create([{userId:user._id,companyId:companyId||undefined,action,targetType,targetId:String(targetId),description:action}],{session});}
export async function atomic(work){const session=await mongoose.startSession();try{return await session.withTransaction(()=>work(session));}finally{await session.endSession();}}
