import 'dotenv/config';
import express from 'express';
import mongoose from 'mongoose';
import helmet from 'helmet';
import cors from 'cors';
import cookieParser from 'cookie-parser';
import {rateLimit} from 'express-rate-limit';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import {existsSync} from 'node:fs';
import auth from './routes/auth.js';
import adminRoutes from './routes/admin.js';
import requests from './routes/requests.js';
import {authenticate} from './middleware/auth.js';
import {Setting} from './models/index.js';
import {publicBranding} from './services/branding.js';
const root=path.dirname(fileURLToPath(import.meta.url));
export function createApp(){const app=express();app.disable('x-powered-by');app.set('trust proxy',Number(process.env.TRUST_PROXY||0));app.use(helmet());app.use(cors({origin:process.env.APP_ORIGIN,credentials:true}));app.use(express.json({limit:'128kb'}));app.use(cookieParser());app.use('/api',(req,res,next)=>{res.set('Cache-Control','no-store');if(!['GET','HEAD','OPTIONS'].includes(req.method)&&req.get('origin')!==process.env.APP_ORIGIN)return res.status(403).json({message:'Invalid request origin'});next();});app.use('/api',rateLimit({windowMs:60*1000,limit:240,standardHeaders:'draft-7',legacyHeaders:false}));app.get('/api/health',(req,res)=>res.json({ok:mongoose.connection.readyState===1}));app.use('/api/auth',auth);const branding=async(req,res)=>res.json(publicBranding(await Setting.findOne({key:'portal'}).select('portalName logoData').lean()));app.get('/api/branding',branding);app.get('/api/settings',authenticate,branding);app.use('/api',authenticate,adminRoutesWrapper());app.use('/api',authenticate,requests);app.use('/api',(req,res)=>res.status(404).json({message:'API not found'}));const dist=path.join(root,'../frontend/dist');if(existsSync(dist)){app.use(express.static(dist,{index:false,maxAge:0}));app.get('/{*splat}',(req,res)=>res.sendFile(path.join(dist,'index.html'),{headers:{'Cache-Control':'no-store'}}));}app.use((err,req,res,next)=>{if(res.headersSent)return next(err);const status=err.status|| (err.code===11000?409:err.name==='ValidationError'||err.name==='CastError'?400:500);if(status>=500)console.error('API error',err.name);res.status(status).json({message:status>=500?'Server error':err.code===11000?'Duplicate value':err.message});});return app;}
function adminRoutesWrapper(){const router=express.Router();router.use((req,res,next)=>{if(/^\/(companies|users|activity|settings)(\/|$)/.test(req.path))return adminRoutes(req,res,next);next();});return router;}
export async function connect(){if(!process.env.MONGODB_URI||!process.env.JWT_SECRET||process.env.JWT_SECRET.length<64||process.env.JWT_SECRET.startsWith('replace_')||!process.env.APP_ORIGIN)throw new Error('Configure MONGODB_URI, JWT_SECRET (64+ chars), APP_ORIGIN');if(process.env.NODE_ENV==='production'&&!process.env.APP_ORIGIN.startsWith('https://'))throw new Error('Production requires HTTPS origin');await mongoose.connect(process.env.MONGODB_URI,{serverSelectionTimeoutMS:10000});await Promise.all(Object.values(mongoose.models).map(m=>m.init()));}
if(process.argv[1]&&path.resolve(process.argv[1])===fileURLToPath(import.meta.url)){await connect();const server=createApp().listen(Number(process.env.PORT||4000),process.env.HOST||'127.0.0.1',()=>console.log('SR Consultancy API ready'));for(const s of ['SIGTERM','SIGINT'])process.on(s,()=>server.close(async()=>{await mongoose.disconnect();process.exit(0);}));}
