import jwt from 'jsonwebtoken';
import {User,Company,Session} from '../models/index.js';
import {fail} from '../services/core.js';
export const cookie='sr_session';
export const cookieOptions=()=>({httpOnly:true,secure:process.env.NODE_ENV==='production',sameSite:'strict',path:'/'});
export async function authenticate(req,res,next){let claims;try{claims=jwt.verify(req.cookies[cookie]||'',process.env.JWT_SECRET,{algorithms:['HS256'],issuer:'sr-consultancy',audience:'sr-web'});}catch{fail(401,'Sign in required');}const user=await User.findOne({_id:claims.sub,isActive:true,tokenVersion:claims.ver});if(!user||!await Session.exists({jti:claims.jti,userId:user._id,expiresAt:{$gt:new Date()}}))fail(401,'Session expired');if(user.role==='company'&&!await Company.exists({_id:user.companyId,status:'active'}))fail(403,'Company access disabled');req.user=user;req.auth=claims;next();}
export const admin=(req,res,next)=>{if(req.user.role!=='admin')fail(403,'Administrator access required');next();};
