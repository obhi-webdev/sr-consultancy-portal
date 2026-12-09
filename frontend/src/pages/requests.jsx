import AdminOverview from '../components/AdminOverview';
import React,{useState} from 'react';import {Link,useNavigate,useParams} from 'react-router-dom';import {useQuery} from '@tanstack/react-query';import {get} from '../api';import {Badge,Field,Input,Select,DataState,Pager,Feedback,useAction,useCompanies,CompanySelect,date} from '../components/common';
import {parseBulkCandidates} from '../utils/bulkCandidates';
const blank=()=>({firstName:'',lastName:'',submittedRequestId:'',visaRequestId:''});
// SR CANDIDATES V5
function BulkCandidates({rows,setRows,limit=100}){
    const [text,setText]=useState(''),[error,setError]=useState(''),[message,setMessage]=useState('');
    const existing=rows.filter(row=>Object.values(row).some(v=>String(v??'').trim()));
    const capacity=Math.max(0,limit-existing.length);
    function append(){
        setError('');setMessage('');
        try{
            const incoming=parseBulkCandidates(text,capacity);
            setRows([...existing,...incoming]);setText('');
            setMessage(`${incoming.length} candidates added to the form. Review before saving.`);
        }catch(e){setError(e.message);}
    }
    return <details className="border border-slate-300 rounded p-3 my-3">
        <summary className="cursor-pointer font-semibold">Bulk candidate entry</summary>
        <div className="space-y-3 mt-3">
            <p className="text-sm text-slate-600">Copy two columns (first name and last name, without headers) from a spreadsheet. One person per row, separated by a tab. Existing filled rows are retained. {capacity} slots available.</p>
            <label className="block text-sm font-medium">Paste names<textarea className="control mt-1" rows={5} maxLength={30000} value={text} onChange={e=>{setText(e.target.value);setError('');setMessage('')}} placeholder={'First name\tLast name'} /></label>
            <button type="button" className="secondary" disabled={!text.trim()||capacity===0} onClick={append}>Add pasted candidates</button>
            {error&&<p role="alert" className="text-red-700 text-sm">{error}</p>}
            {message&&<p role="status" className="text-emerald-800 text-sm">{message}</p>}
        </div>
    </details>;
}

function CandidateFields({value,onChange,admin}){return <div className="grid sm:grid-cols-2 gap-3"><Input label="First name" required maxLength={100} value={value.firstName} onChange={e=>onChange({...value,firstName:e.target.value})}/><Input label="Last name" required maxLength={100} value={value.lastName} onChange={e=>onChange({...value,lastName:e.target.value})}/>{admin&&<><Input label="Submitted request ID (verified external reference)" maxLength={100} value={value.submittedRequestId} onChange={e=>onChange({...value,submittedRequestId:e.target.value})}/><Input label="Visa request ID (verified external reference)" maxLength={100} value={value.visaRequestId} onChange={e=>onChange({...value,visaRequestId:e.target.value})}/></>}</div>}
function StatusSelect({value,onChange}){return <Select label="Status" value={value} onChange={e=>onChange(e.target.value)}><option value="">All statuses</option><option value="draft">Draft</option><option value="submitted">Submitted internally</option><option value="approved">Approved internally</option></Select>}
export function Requests({user,dashboard=false}){const admin=user.role==='admin',companies=useCompanies(admin);const [filters,setFilters]=useState({q:'',status:'',companyId:'',from:'',to:'',sort:'newest',archived:'false'}),[page,setPage]=useState(1);function change(k,v){setFilters(f=>({...f,[k]:v}));setPage(1)}const query=useQuery({queryKey:['requests',filters,page],queryFn:()=>get('/requests',{...filters,page})});const stats=useQuery({queryKey:['stats'],queryFn:()=>get('/stats')});return <><div className="sr-list-title flex flex-wrap items-center justify-between gap-4 mb-6"><h1 className="heading">{dashboard?'Request overview':'List of requests'}</h1><Link className="primary" to="/requests/new">+ New request</Link></div>{/* SR ADMIN DASHBOARD V6 */}{dashboard&&admin&&<AdminOverview/>}{dashboard&&<DataState query={stats}>{s=><div className="grid grid-cols-2 lg:grid-cols-4 gap-3 mb-8">{[['Total requests',s.total],['Draft',s.draft],['Submitted internally',s.submitted],['Approved internally',s.approved]].map(([label,n])=><div className="panel" key={label}><div className="label">{label}</div><div className="text-3xl font-semibold tabular-nums">{n}</div></div>)}</div>}</DataState>}<details className="panel mb-6 sr-list-filters" open={admin||dashboard}><summary className="cursor-pointer font-medium">Search &amp; filters</summary><div className="grid sm:grid-cols-2 xl:grid-cols-3 gap-3 mt-3"><Input label="Search requests or candidates" value={filters.q} onChange={e=>change('q',e.target.value)}/><StatusSelect value={filters.status} onChange={v=>change('status',v)}/>{admin&&<CompanySelect companies={companies.data} value={filters.companyId} onChange={v=>change('companyId',v)}/>}<Input label="Created from (UTC)" type="date" value={filters.from} onChange={e=>change('from',e.target.value)}/><Input label="Created to (UTC)" type="date" value={filters.to} onChange={e=>change('to',e.target.value)}/><Select label="Sort" value={filters.sort} onChange={e=>change('sort',e.target.value)}><option value="newest">Newest first</option><option value="oldest">Oldest first</option></Select><Select label="Archive" value={filters.archived} onChange={e=>change('archived',e.target.value)}><option value="false">Current</option><option value="true">Archived</option></Select></div></details><h2 className="text-lg font-semibold mb-4">{dashboard?'Recent requests':'Results'}</h2><DataState query={query}>{data=><>{!data.items.length&&<div className="panel text-slate-500">No matching requests.</div>}{data.items.map((p,i)=><RequestCard key={p._id} p={p} preview companyView={!admin} initiallyExpanded={!admin&&!dashboard&&i===0}/>)}<Pager data={data} page={page} setPage={setPage}/></>}</DataState></>}

function RequestCard({p, preview=false, companyView=false, initiallyExpanded=false}) {
    const c=p.companyId||{};
    const [expanded,setExpanded]=useState(initiallyExpanded);
    const [page,setPage]=useState(1);
    const candidates=useQuery({
        queryKey:['candidates',p._id,'preview',page],
        queryFn:()=>get('/requests/'+p._id+'/candidates',{page}),
        enabled:preview&&expanded
    });
    return <article className="request-card sr-request-card mb-6">
        <div className="companygrid">
            <Field label="Company Name" value={c.companyName} boxed/>
            <Field label="Registration number" value={c.registrationNumber} boxed/>
            <Field label="TIN" value={c.tin} boxed/>
            {preview&&companyView&&!p.archivedAt ? <div><div className="label">New application</div><Link className="primary" to="/requests/new">Start</Link></div> : <Field label="Request reference" value={p.requestId}/>}
        </div>
        <div className="summarygrid">
            <div><Field label="Submitted ID" value={p.submittedId||'Not recorded'}/>{preview&&companyView&&!p.archivedAt&&<div className="mt-2"><Field label="Request reference" value={p.requestId}/></div>}</div>
            <Field label="Closure request basis" value={p.closureRequestBasis}/>
            <Field label="Total number of individuals" value={String(p.totalIndividuals??0)}/>
            <Field label="Submission date and time" value={date(p.submittedAt)}/>
            <Field label="Submitted by" value={p.submittedBy?.username}/>
            {preview?<button type="button" className="primary sr-insight" aria-expanded={expanded} onClick={()=>setExpanded(v=>!v)}>Insight into the Request</button>:<Badge status={p.status}/>}
        </div>
        <div className="sr-request-actions"><Badge status={p.status}/>{p.archivedAt&&<span>Archived</span>}{preview&&<Link className="secondary" to={'/requests/'+p._id}>Open request details</Link>}</div>
        {preview&&expanded&&<DataState query={candidates}>{data=><div className="sr-candidate-list">
            {!data.items.length&&<p className="p-4 text-slate-500">No candidates found.</p>}
            {data.items.map(item=><div className="candidategrid sr-candidate-row" key={item._id}>
                <Field label="Submitted request ID" value={item.submittedRequestId||'Not recorded'}/>
                <Field label="Visa request ID" value={item.visaRequestId||'Not recorded'}/>
                <Field label="First and last name" value={item.firstName+' '+item.lastName}/>
                <div><div className="label">Status</div><Badge status={item.status}/></div>
            </div>)}
            <Pager data={data} page={page} setPage={setPage}/>
        </div>}</DataState>}
    </article>;
}
export function CreateRequest({user}){const admin=user.role==='admin',companies=useCompanies(admin),nav=useNavigate(),action=useAction();const [companyId,setCompany]=useState(''),[basis,setBasis]=useState(''),[submittedId,setId]=useState(''),[rows,setRows]=useState([blank()]);return <><h1 className="heading mb-6">Create request</h1><form className="panel space-y-5" onSubmit={async e=>{e.preventDefault();const d=await action.run('post','/requests',{...(admin?{companyId,submittedId}:{}),closureRequestBasis:basis,candidates:rows});if(d)nav('/requests/'+d._id)}}>{admin&&<CompanySelect required activeOnly companies={companies.data} value={companyId} onChange={setCompany}/>}<label className="block text-sm font-medium">Closure request basis<textarea className="control mt-1" rows={3} required maxLength={1500} value={basis} onChange={e=>setBasis(e.target.value)}/></label>{admin&&<Input label="Submitted ID (verified external reference; optional)" value={submittedId} onChange={e=>setId(e.target.value)}/>}<h2 className="font-semibold">Candidates</h2><BulkCandidates rows={rows} setRows={setRows}/>{rows.map((row,i)=><div className="border rounded p-4" key={i}><div className="flex justify-between mb-3"><strong>Candidate {i+1}</strong><button type="button" className="secondary" onClick={()=>setRows(rows.filter((_,j)=>j!==i))}>Remove</button></div><CandidateFields admin={admin} value={row} onChange={v=>setRows(rows.map((x,j)=>i===j?v:x))}/></div>)}<button type="button" className="secondary" disabled={rows.length>=100} onClick={()=>setRows([...rows,blank()])}>+ Add candidate</button><div><button className="primary" disabled={action.busy}>Save draft</button></div><Feedback action={action}/></form></>}
export function RequestDetails({user}){const {id}=useParams();const query=useQuery({queryKey:['request',id],queryFn:()=>get('/requests/'+id)});return <DataState query={query}>{p=><Detail key={p._id} p={p} user={user}/>}</DataState>}
// SR WORKFLOW V7
function WorkflowProgress({p,admin}) {
    const steps=[['draft','Draft'],['submitted','Submitted internally'],['approved','Approved internally']];
    const current=steps.findIndex(([key])=>key===p.status);
    const empty=p.status==='draft'&&p.totalIndividuals===0;
    return <section className="panel mb-5" aria-label="Internal request workflow">
        <div className="flex flex-wrap items-center justify-between gap-2 mb-4">
            <h2 className="font-semibold">Request workflow</h2>
            <Badge status={p.status}/>
            {p.archivedAt&&<span className="text-sm font-medium">Archived · Read only</span>}
        </div>
        <ol className="grid sm:grid-cols-3 gap-3">
            {steps.map(([key,label],i)=><li key={key} aria-current={current===i?'step':undefined} className="border rounded p-3 flex items-center gap-3">
                <span aria-hidden="true" className={'w-8 h-8 rounded-full grid place-items-center shrink-0 font-semibold '+(i<=current?(i===0?'bg-yellow-200 text-yellow-900':i===1?'bg-sky-200 text-sky-900':'bg-green-700 text-white'):'bg-slate-100 text-slate-500')}>{i<current?'✓':i+1}</span>
                <div><div className="font-medium text-sm">{label}</div><div className="text-xs text-slate-500">{i<current?'Completed':i===current?'Current stage':'Pending'}</div></div>
            </li>)}
        </ol>
        <p className="text-sm text-slate-600 mt-4" role="status">{p.archivedAt?'Archived requests cannot be edited.':empty?'Add at least one candidate before submitting.':p.status==='draft'?'Review candidate information before internal submission.':p.status==='submitted'?(admin?'Review this request before internal approval.':'Awaiting administrator review.'):p.status==='approved'?'Internal workflow completed.':'Unknown workflow status.'}</p>
        <p className="text-xs text-slate-500 mt-2">These stages track consultancy processing, not government submission or visa approval.</p>
    </section>;
}

function Detail({p,user}){const admin=user.role==='admin',action=useAction(),nav=useNavigate(),id=p._id;const editable=!p.archivedAt&&(p.status==='draft'||admin&&p.status==='submitted');const draft=!p.archivedAt&&p.status==='draft';const [editing,setEditing]=useState(false),[basis,setBasis]=useState(''),[submittedId,setId]=useState(''),[rows,setRows]=useState(null),[q,setQ]=useState(''),[status,setStatus]=useState(''),[page,setPage]=useState(1),[limit,setLimit]=useState(20),[sort,setSort]=useState('newest');const candidates=useQuery({queryKey:['candidates',id,q,status,page,limit,sort],queryFn:()=>get('/requests/'+id+'/candidates',{q,status,page,limit,sort})});async function transition(to){if(!confirm(`Confirm ${to} for this internal request?`))return;await action.run('patch',`/requests/${id}/${to}`,{})}return <><Link to="/requests" className="text-sm">← All requests</Link><h1 className="heading my-5">Request details</h1><RequestCard p={p}/><WorkflowProgress p={p} admin={admin}/><section className="panel mb-6"><div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-4"><Field label="Created" value={date(p.createdAt)}/><Field label="Last updated" value={date(p.updatedAt)}/><Field label="Internal approved by" value={p.approvedBy?.username}/><Field label="Internal approval date" value={date(p.approvedAt)}/></div><div className="flex flex-wrap gap-2 mt-5">{editable&&<button className="secondary" onClick={()=>{setBasis(p.closureRequestBasis);setId(p.submittedId||'');setEditing(!editing)}}>Edit request</button>}{draft&&<button className="primary" disabled={action.busy||p.totalIndividuals===0} onClick={()=>transition('submit')}>Submit internally</button>}{admin&&!p.archivedAt&&p.status==='submitted'&&<button className="primary" disabled={action.busy} onClick={()=>transition('approve')}>Approve internally</button>}{admin&&!p.archivedAt&&<button className="secondary" disabled={action.busy} onClick={()=>transition('archive')}>Archive</button>}{admin&&p.archivedAt&&<button className="danger" disabled={action.busy} onClick={async()=>{if(confirm('Permanently delete archived request and candidates?')&&await action.run('delete','/requests/'+id))nav('/requests')}}>Delete permanently</button>}</div>{editing&&editable&&<form className="mt-4 space-y-3" onSubmit={async e=>{e.preventDefault();if(await action.run('put','/requests/'+id,{closureRequestBasis:basis,...(admin?{submittedId}: {})}))setEditing(false)}}><Input label="Closure request basis" required value={basis} onChange={e=>setBasis(e.target.value)}/>{admin&&<Input label="Verified external submitted ID" value={submittedId} onChange={e=>setId(e.target.value)}/>}<button className="primary" disabled={action.busy}>Save changes</button></form>}<Feedback action={action}/></section><div className="flex flex-wrap justify-between gap-3 items-center mb-4"><h2 className="text-xl font-semibold">Candidates · {p.totalIndividuals}</h2>{draft&&<button className="primary" onClick={()=>setRows(rows?null:[blank()])}>{rows?'Cancel':'+ Add candidates'}</button>}</div>{rows&&draft&&<form className="panel space-y-3 mb-5" onSubmit={async e=>{e.preventDefault();if(await action.run('post','/requests/'+id+'/candidates',rows)){setRows(null);setPage(1)}}}><BulkCandidates rows={rows} setRows={setRows} limit={Math.min(100,Math.max(0,1000-p.totalIndividuals))}/>{rows.map((row,i)=><div className="border p-3 rounded" key={i}><CandidateFields admin={admin} value={row} onChange={v=>setRows(rows.map((x,j)=>j===i?v:x))}/><button type="button" className="secondary mt-2" disabled={rows.length===1} onClick={()=>setRows(rows.filter((_,j)=>j!==i))}>Remove</button></div>)}<div className="flex gap-2"><button type="button" className="secondary" disabled={rows.length>=Math.min(100,Math.max(0,1000-p.totalIndividuals))} onClick={()=>setRows([...rows,blank()])}>+ Another</button><button className="primary" disabled={action.busy}>Save candidates</button></div></form>}<div className="grid sm:grid-cols-2 gap-3 mb-4"><Input label="Search candidates" maxLength={100} value={q} onChange={e=>{setQ(e.target.value);setPage(1)}}/><StatusSelect value={status} onChange={v=>{setStatus(v);setPage(1)}}/><Select label="Rows per page" value={limit} onChange={e=>{setLimit(Number(e.target.value));setPage(1)}}>{[20,50,100].map(n=><option key={n} value={n}>{n}</option>)}</Select><Select label="Sort candidates" value={sort} onChange={e=>{setSort(e.target.value);setPage(1)}}><option value="newest">Newest first</option><option value="oldest">Oldest first</option></Select></div><DataState query={candidates}>{data=><>{!data.items.length&&<p className="panel">No candidates found.</p>}{data.items.map(c=><CandidateRow key={c._id} c={c} admin={admin} editable={editable} draft={draft}/>)}<Pager data={data} page={page} setPage={setPage}/></>}</DataState></>}
function CandidateRow({c,admin,editable,draft}){const action=useAction(),[edit,setEdit]=useState(null),[show,setShow]=useState(false);return <article className="border-b border-slate-200 bg-white py-4 px-3"><div className="candidategrid"><Field label="Submitted request ID" value={c.submittedRequestId||'Not recorded'}/><Field label="Visa request ID" value={c.visaRequestId||'Not recorded'}/><Field label="First and last name" value={c.firstName+' '+c.lastName}/><div><div className="label">Internal status</div><Badge status={c.status}/></div></div><div className="flex gap-2 justify-end mt-3"><button className="secondary" onClick={()=>setShow(!show)}>{show?'Hide details':'Details'}</button>{editable&&<button className="secondary" onClick={()=>setEdit(edit?null:{firstName:c.firstName,lastName:c.lastName,submittedRequestId:admin?c.submittedRequestId||'':'',visaRequestId:admin?c.visaRequestId||'':''})}>Edit</button>}{draft&&<button className="danger" disabled={action.busy} onClick={()=>{if(confirm('Delete candidate?'))action.run('delete','/candidates/'+c._id)}}>Delete</button>}</div>{show&&<div className="grid sm:grid-cols-3 gap-3 mt-4"><Field label="Internal candidate reference" value={c.candidateId}/><Field label="Created" value={date(c.createdAt)}/><Field label="Updated" value={date(c.updatedAt)}/></div>}{edit&&editable&&<form className="mt-3" onSubmit={async e=>{e.preventDefault();if(await action.run('put','/candidates/'+c._id,edit))setEdit(null)}}><CandidateFields admin={admin} value={edit} onChange={setEdit}/><button className="primary mt-3" disabled={action.busy}>Save candidate</button></form>}<Feedback action={action}/></article>}
