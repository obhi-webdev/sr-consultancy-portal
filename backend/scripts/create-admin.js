import 'dotenv/config';
import bcrypt from 'bcryptjs';
import mongoose from 'mongoose';
import {User} from '../models/index.js';
import {connect} from '../server.js';
import {parse,username,email,password} from '../services/core.js';
import {z} from 'zod';
try{let input='';for await(const c of process.stdin)input+=c;const d=parse(z.object({username,email,password}).strict(),JSON.parse(input));await connect();await User.create({username:d.username,email:d.email,passwordHash:await bcrypt.hash(d.password,12),role:'admin'});console.log('Administrator created.');}catch(e){console.error(e.code===11000?'Account already exists':e.message);process.exitCode=1;}finally{await mongoose.disconnect();}
