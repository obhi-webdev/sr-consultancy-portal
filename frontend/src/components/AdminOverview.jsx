import React from 'react';
import {Link} from 'react-router-dom';
import {useQuery} from '@tanstack/react-query';
import {get} from '../api';
import {DataState,date} from './common';

function CountCard({label,endpoint,params={},to}){
    const query=useQuery({queryKey:['admin-overview',endpoint,params],queryFn:()=>get(endpoint,{...params,page:1,limit:1}),refetchInterval:15000});
    return <div className="panel min-w-0">
        <div className="label">{label}</div>
        <DataState query={query}>{d=><div className="text-3xl font-semibold tabular-nums" aria-label={label}>{d.total}</div>}</DataState>
        <Link className="inline-block text-sm mt-3 underline" to={to}>Manage</Link>
    </div>;
}
export default function AdminOverview(){
    const companies=useQuery({queryKey:['admin-overview','/companies',{}],queryFn:()=>get('/companies',{page:1,limit:1}),refetchInterval:15000});
    const activity=useQuery({queryKey:['admin-overview','recent-activity'],queryFn:()=>get('/activity',{page:1,limit:5}),refetchInterval:15000});
    return <section className="space-y-5 mb-7" aria-label="Administrator overview">
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <CountCard label="Total companies" endpoint="/companies" to="/companies"/>
            <CountCard label="Total user accounts" endpoint="/users" to="/users"/>
            <CountCard label="Archived requests" endpoint="/requests" params={{archived:'true'}} to="/requests"/>
        </div>
        {companies.isSuccess&&companies.data.total===0&&<div className="border border-amber-300 bg-amber-50 rounded p-4 text-sm text-slate-800"><strong>No companies configured.</strong><p className="mt-1">Create a company and keep it active before creating its requests.</p><Link className="inline-block mt-3 primary" to="/companies">Manage companies</Link></div>}
        <div className="panel"><h2 className="font-semibold mb-3">Quick actions</h2><div className="flex flex-wrap gap-2">{[['/companies','Manage companies'],['/users','Manage users'],['/requests/new','New request'],['/requests','Search requests'],['/settings','System settings']].map(([to,label])=><Link key={to} className="secondary" to={to}>{label}</Link>)}</div></div>
        <div className="panel"><div className="flex flex-wrap items-center justify-between gap-3 mb-3"><h2 className="font-semibold">Recent activity</h2><Link className="text-sm underline" to="/activity">View activity logs</Link></div>
        <DataState query={activity}>{d=>d.items.length?<div className="divide-y divide-slate-200">{d.items.map(l=><div key={l._id} className="py-3 flex flex-wrap justify-between gap-2 text-sm"><div><strong className="font-medium">{l.action}</strong><div className="text-xs text-slate-500 break-all">{l.targetType} · {l.targetId}</div></div><time dateTime={l.timestamp} className="text-xs text-slate-600">{date(l.timestamp)}</time></div>)}</div>:<p className="text-sm text-slate-500">No activity recorded yet.</p>}</DataState>
        <p className="text-xs text-slate-500 mt-3">Updates every 15 seconds while connected. Request statistics below cover non-archived requests.</p></div>
    </section>;
}
