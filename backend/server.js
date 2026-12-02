import {awards} from './awards.js';
import {dashboard} from './dashboard.js';
import {events} from './events.js';
import express from 'express';
import {DatabaseSync} from 'node:sqlite';
import {randomBytes,scryptSync,timingSafeEqual,createHash} from 'node:crypto';
import {mkdirSync} from 'node:fs';
import {fileURLToPath} from 'node:url';
export const roles=['superadmin','organizador','inscripciones','recepcion','cajero','juez','premiacion','participante','observador'];
export function createApp(path=':memory:') {
const db=new DatabaseSync(path); db.exec(`PRAGMA foreign_keys=ON; CREATE TABLE IF NOT EXISTS users(id INTEGER PRIMARY KEY,name TEXT NOT NULL,email TEXT UNIQUE NOT NULL,hash TEXT NOT NULL,salt TEXT NOT NULL,role TEXT NOT NULL,status TEXT NOT NULL DEFAULT 'activo'); CREATE TABLE IF NOT EXISTS sessions(token TEXT PRIMARY KEY,uid INTEGER REFERENCES users(id),expires INTEGER); CREATE TABLE IF NOT EXISTS audit(id INTEGER PRIMARY KEY,actor INTEGER,action TEXT,created TEXT DEFAULT CURRENT_TIMESTAMP);`);
const app=express(); app.use(express.json({limit:'1mb'}));
const publicUser=u=>({id:u.id,name:u.name,email:u.email,role:u.role,status:u.status});
const digest=t=>createHash('sha256').update(t).digest('hex');
const log=(id,action)=>db.prepare('INSERT INTO audit(actor,action) VALUES (?,?)').run(id,action);
const token=req=>req.headers.cookie?.match(/(?:^|;\s*)race_session=([a-f0-9]{64})(?:;|$)/)?.[1];
app.use((req,res,next)=>{if(!['GET','HEAD'].includes(req.method)&&req.headers.origin){const allowed=process.env.FRONTEND_ORIGIN||'http://localhost:5173';if(req.headers.origin!==allowed)return res.status(403).json({error:'Origen no permitido'});}next();});
function auth(req,res,next){const t=token(req);const u=t&&db.prepare('SELECT u.* FROM users u JOIN sessions s ON s.uid=u.id WHERE s.token=? AND s.expires>? AND u.status=\'activo\'').get(digest(t),Date.now());if(!u)return res.status(401).json({error:'Inicia sesión'});req.user=u;next();}
function admin(req,res,next){if(req.user.role!=='superadmin')return res.status(403).json({error:'Acceso denegado'});next();}
function create(body,role){const name=String(body.name||'').trim(),email=String(body.email||'').trim().toLowerCase(),password=String(body.password||'');if(!name||name.length>120||!/^\S+@\S+\.\S+$/.test(email)||email.length>254||password.length<10||password.length>128)throw Error('Nombre, correo válido y contraseña de 10 a 128 caracteres requeridos');const salt=randomBytes(16).toString('hex');const hash=scryptSync(password,salt,64).toString('hex');return Number(db.prepare('INSERT INTO users(name,email,hash,salt,role) VALUES (?,?,?,?,?)').run(name,email,hash,salt,role).lastInsertRowid);}
const count=()=>db.prepare('SELECT count(*) n FROM users').get().n;
app.get('/api/setup',(_,res)=>res.json({required:count()===0}));
app.post('/api/setup',(req,res)=>{if(count())return res.status(409).json({error:'Ya configurado'});const id=create(req.body,'superadmin');log(id,'Configuración inicial');res.status(201).json({ok:true});});
app.post('/api/register',(req,res)=>{if(!count())return res.status(409).json({error:'Configura primero el administrador'});const id=create(req.body,'participante');log(id,'Registro público');res.status(201).json({ok:true});});
const attempts=new Map();
app.post('/api/login',(req,res)=>{const key=req.ip;const now=Date.now();let a=attempts.get(key);if(!a||a.until<now)a={n:0,until:now+600000};if(a.n>=10)return res.status(429).json({error:'Demasiados intentos'});a.n++;attempts.set(key,a);const u=db.prepare('SELECT * FROM users WHERE email=?').get(String(req.body.email||'').trim().toLowerCase());const p=String(req.body.password||'');if(!u||p.length>128||u.status!=='activo'||!timingSafeEqual(Buffer.from(u.hash,'hex'),scryptSync(p,u.salt,64)))return res.status(401).json({error:'Credenciales incorrectas o cuenta no disponible'});attempts.delete(key);const t=randomBytes(32).toString('hex');db.prepare('INSERT INTO sessions VALUES (?,?,?)').run(digest(t),u.id,now+28800000);res.cookie('race_session',t,{httpOnly:true,sameSite:'strict',secure:process.env.COOKIE_SECURE==='true',maxAge:28800000,path:'/'});log(u.id,'Inicio de sesión');res.json(publicUser(u));});
app.get('/api/me',auth,(req,res)=>res.json(publicUser(req.user)));
app.post('/api/logout',auth,(req,res)=>{db.prepare('DELETE FROM sessions WHERE token=?').run(digest(token(req)));res.clearCookie('race_session',{path:'/'});res.json({ok:true});});
app.patch('/api/me',auth,(req,res)=>{const name=String(req.body.name||'').trim();if(!name||name.length>120)throw Error('Nombre inválido');db.prepare('UPDATE users SET name=? WHERE id=?').run(name,req.user.id);log(req.user.id,'Perfil actualizado');res.json(publicUser({...req.user,name}));});
app.get('/api/users',auth,admin,(_,res)=>res.json(db.prepare('SELECT id,name,email,role,status FROM users ORDER BY id').all()));
app.post('/api/users',auth,admin,(req,res)=>{if(!roles.includes(req.body.role))throw Error('Rol inválido');const id=create(req.body,req.body.role);log(req.user.id,`Cuenta creada #${id}`);res.status(201).json({id});});
app.patch('/api/users/:id',auth,admin,(req,res)=>{const id=Number(req.params.id),{role,status}=req.body;if(id===req.user.id)throw Error('No puedes cambiar tu propio acceso');if(!roles.includes(role)||!['activo','inactivo','bloqueado'].includes(status))throw Error('Rol o estado inválido');if(!db.prepare('SELECT id FROM users WHERE id=?').get(id))return res.status(404).json({error:'Usuario no encontrado'});db.prepare('UPDATE users SET role=?,status=? WHERE id=?').run(role,status,id);db.prepare('DELETE FROM sessions WHERE uid=?').run(id);log(req.user.id,`Acceso actualizado #${id}`);res.json({ok:true});});
app.get('/api/audit',auth,admin,(_,res)=>res.json(db.prepare('SELECT a.*,u.name FROM audit a LEFT JOIN users u ON u.id=a.actor ORDER BY a.id DESC LIMIT 100').all()));
events(app,db,auth,log);
dashboard(app,db,auth);
awards(app,db,auth,log);
app.use('/api',(_,res)=>res.status(404).json({error:'Ruta no encontrada'}));
app.use((err,req,res,next)=>res.status(400).json({error:err.code?.includes('SQLITE')?'No se pudo guardar; comprueba si el correo ya existe':err.message}));return {app,db};}
if(process.argv[1]&&fileURLToPath(import.meta.url)===process.argv[1]){const dir=fileURLToPath(new URL('./data/',import.meta.url));mkdirSync(dir,{recursive:true});createApp(process.env.DB_PATH||dir+'race.sqlite').app.listen(Number(process.env.PORT||3001),'127.0.0.1',()=>console.log('Backend listo: http://localhost:3001'));}
