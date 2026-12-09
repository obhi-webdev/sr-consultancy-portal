import test from 'node:test';
import assert from 'node:assert/strict';
import mongoose from 'mongoose';
import bcrypt from 'bcryptjs';
import {randomUUID,randomBytes} from 'node:crypto';
import {User,Company,Request,Candidate,ActivityLog} from '../models/index.js';
import {createApp,connect} from '../server.js';
// Only a dedicated disposable replica-set test cluster should be used.
test('tenant isolation, request transitions, revocation and audit', {skip:!process.env.TEST_MONGODB_URI}, async()=>{
  process.env.NODE_ENV='test';process.env.APP_ORIGIN='http://localhost:5173';process.env.JWT_SECRET=randomBytes(48).toString('hex');
  const uri=new URL(process.env.TEST_MONGODB_URI);uri.pathname='/sr_test_'+randomUUID().replaceAll('-','').slice(0,24);process.env.MONGODB_URI=uri.toString();
  let server;try{await connect();const password='Testing-only-123!';const hash=await bcrypt.hash(password,12);const [a,b]=await Company.create([{companyName:'Test A',registrationNumber:'A',tin:'A'},{companyName:'Test B',registrationNumber:'B',tin:'B'}]);await User.create([{username:'admin',email:'admin@example.invalid',passwordHash:hash,role:'admin'},{username:'alice',email:'alice@example.invalid',passwordHash:hash,role:'company',companyId:a.id},{username:'bob',email:'bob@example.invalid',passwordHash:hash,role:'company',companyId:b.id}]);server=createApp().listen(0);await new Promise(r=>server.once('listening',r));const base=`http://127.0.0.1:${server.address().port}/api`;async function call(method,path,cookie,data,expected=200,origin=process.env.APP_ORIGIN){const response=await fetch(base+path,{method,headers:{'Content-Type':'application/json',Origin:origin,...(cookie?{Cookie:cookie}:{})},body:data===undefined?undefined:JSON.stringify(data)});const body=await response.json().catch(()=>null);assert.equal(response.status,expected,JSON.stringify(body));return {body,cookie:response.headers.get('set-cookie')?.split(';')[0]};}const login=async username=>(await call('POST','/auth/login',null,{username,password})).cookie;const admin=await login('admin'),alice=await login('alice'),bob=await login('bob');const logo='data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+jR1sAAAAASUVORK5CYII=';await call('GET','/settings',null,undefined,401);await call('PUT','/settings',alice,{portalName:'Forbidden'},403);await call('PUT','/settings',admin,{portalName:'Test branding',logoData:'data:image/svg+xml;base64,PHN2Zz4='},400);await call('PUT','/settings',admin,{portalName:'Test branding',logoData:logo});assert.deepEqual((await call('GET','/branding',null)).body,{portalName:'Test branding',logoData:logo});assert.equal((await call('GET','/settings',bob)).body.logoData,logo);await call('PUT','/settings',admin,{portalName:'Renamed'});assert.equal((await call('GET','/branding',null)).body.logoData,logo);await call('PUT','/settings',admin,{portalName:'Renamed',logoData:''});assert.equal((await call('GET','/branding',null)).body.logoData,'');await call('GET','/requests',null,undefined,401);await call('GET','/companies',alice,undefined,403);await call('POST','/requests',alice,{closureRequestBasis:'test'},403,'https://wrong.invalid');const p=(await call('POST','/requests',alice,{companyId:b.id,closureRequestBasis:'test A',candidates:[{firstName:'Alice',lastName:'Sample'}]},201)).body;assert.equal(p.companyId,a.id);const other=(await call('POST','/requests',bob,{closureRequestBasis:'test B',candidates:[{firstName:'Bob',lastName:'Sample'}]},201)).body;const foreign=(await call('GET',`/requests/${other._id}/candidates`,bob)).body.items[0];assert.equal((await call('GET','/requests?companyId='+b.id,alice)).body.total,1);assert.equal((await call('GET','/requests?q=Bob',alice)).body.total,0);assert.equal((await call('GET','/stats',alice)).body.total,1);await call('GET','/requests/'+other._id,alice,undefined,404);await call('PUT','/requests/'+other._id,alice,{closureRequestBasis:'bad'},404);await call('GET',`/requests/${other._id}/candidates`,alice,undefined,404);await call('POST',`/requests/${other._id}/candidates`,alice,{firstName:'bad',lastName:'bad'},404);await call('GET','/candidates/'+foreign._id,alice,undefined,404);await call('PUT','/candidates/'+foreign._id,alice,{firstName:'bad',lastName:'bad'},404);await call('DELETE','/candidates/'+foreign._id,alice,undefined,404);await call('PATCH','/requests/'+p._id+'/approve',alice,{},403);await call('PATCH','/requests/'+p._id+'/approve',admin,{},409);/* SR WORKFLOW V7 */
    // Validate negative cases on the disposable test cluster only.
    const empty=(await call('POST','/requests',admin,{companyId:a.id,closureRequestBasis:'Empty request test',candidates:[]},201)).body;
    await call('PATCH','/requests/'+empty._id+'/submit',admin,{},409);
    await call('POST',`/requests/${p._id}/candidates`,alice,{firstName:'Sample',lastName:'Reference',visaRequestId:'UNVERIFIED'},403);
    await call('POST',`/requests/${p._id}/candidates`,alice,{firstName:'Sample',lastName:'Status',status:'approved'},400);
    await call('POST',`/requests/${p._id}/candidates`,alice,Array.from({length:101},()=>({firstName:'Sample',lastName:'Limit'})),400);
    const added=(await call('POST',`/requests/${p._id}/candidates`,alice,[{firstName:'Bulk',lastName:'One'},{firstName:'Bulk',lastName:'Two'}],201)).body;
    assert.equal(added.length,2);
    assert.equal((await call('GET','/requests/'+p._id,alice)).body.totalIndividuals,3);
    const page=(await call('GET',`/requests/${p._id}/candidates?limit=1&page=2`,alice)).body;
    assert.equal(page.total,3);assert.equal(page.items.length,1);assert.equal(page.page,2);
    assert.equal((await call('GET',`/requests/${p._id}/candidates?q=Bulk`,alice)).body.total,2);
    assert.equal((await call('GET',`/requests/${p._id}/candidates?status=approved`,alice)).body.total,0);
    assert.equal((await call('GET',`/requests/${p._id}/candidates?status=draft`,alice)).body.total,3);
    await call('PATCH','/requests/'+p._id+'/submit',alice,{});
    await call('PATCH','/requests/'+p._id+'/submit',alice,{},409);
    await call('PATCH','/requests/'+p._id+'/approve',alice,{},403);
    await call('POST',`/requests/${p._id}/candidates`,alice,{firstName:'Late',lastName:'Entry'},409);
    assert.equal((await call('GET',`/requests/${p._id}/candidates?status=submitted`,alice)).body.total,3);
    await call('PUT','/requests/'+p._id,alice,{closureRequestBasis:'late edit'},409);await call('PATCH','/requests/'+p._id+'/approve',admin,{});
    await call('PATCH','/requests/'+p._id+'/approve',admin,{},409);
    await call('PUT','/requests/'+p._id,admin,{closureRequestBasis:'Late edit'},409);
    assert.equal((await call('GET',`/requests/${p._id}/candidates?status=approved`,admin)).body.total,3);
    assert.equal((await Request.findById(p._id)).status,'approved');assert.equal((await Candidate.findOne({requestId:p._id})).status,'approved');assert.ok(await ActivityLog.countDocuments({companyId:a._id})>=3);await call('PATCH','/companies/'+a.id+'/status',admin,{status:'inactive'});await call('GET','/requests',alice,undefined,401);await call('POST','/auth/logout',bob,{});await call('GET','/requests',bob,undefined,401);await call('PATCH','/requests/'+p._id+'/archive',admin,{});
    assert.equal((await call('GET','/requests?q='+p.requestId,admin)).body.total,0);
    assert.equal((await call('GET','/requests?archived=true&q='+p.requestId,admin)).body.total,1);
    await call('PUT','/requests/'+p._id,admin,{closureRequestBasis:'Archived edit'},409);
    await call('DELETE','/requests/'+p._id,admin);assert.equal(await Candidate.countDocuments({requestId:p._id}),0);assert.ok(!JSON.stringify((await call('GET','/users',admin)).body).includes('passwordHash'));
  }finally{if(server)await new Promise(r=>server.close(r));try {
    if (
        mongoose.connection.readyState === 1 &&
        /^sr_test_[a-f0-9]{24}$/.test(mongoose.connection.name)
    ) {
        await mongoose.connection.dropDatabase();
    }
} finally {
    await mongoose.disconnect();
}}
});
