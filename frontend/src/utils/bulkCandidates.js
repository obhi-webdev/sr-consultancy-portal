// Accept names only. External IDs remain separate, administrator-recorded references.
export function parseBulkCandidates(text, capacity=100){
    if(typeof text!=='string'||text.length>30000)throw new Error('Paste at most 30,000 characters.');
    const lines=text.split(/\r\n|\n|\r/).map((line,i)=>({line,number:i+1})).filter(x=>x.line.trim());
    if(!lines.length)throw new Error('Paste at least one candidate.');
    if(lines.length>capacity)throw new Error(`Only ${capacity} more candidates can be added to this batch.`);
    return lines.map(({line,number})=>{
        const fields=line.split('\t').map(v=>v.trim());
        if(fields.length!==2||fields.some(v=>!v||v.length>100||/[\x00-\x1f\x7f]/.test(v)))throw new Error(`Line ${number}: enter first name and last name in two tab-separated columns (1–100 characters each).`);
        return {firstName:fields[0],lastName:fields[1],submittedRequestId:'',visaRequestId:''};
    });
}
