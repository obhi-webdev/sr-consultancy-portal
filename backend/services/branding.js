// Branding accepts bounded PNG data only, never SVG, HTML or remote URLs.
export const MAX_LOGO_BYTES=64*1024;
export function validLogo(value){
    if(value==='')return true;
    const prefix='data:image/png;base64,';
    if(typeof value!=='string'||!value.startsWith(prefix)||value.length>prefix.length+4*Math.ceil(MAX_LOGO_BYTES/3))return false;
    const encoded=value.slice(prefix.length);
    if(!/^[A-Za-z0-9+/]+={0,2}$/.test(encoded))return false;
    const bytes=Buffer.from(encoded,'base64');
    if(bytes.length<33||bytes.length>MAX_LOGO_BYTES||bytes.toString('base64')!==encoded)return false;
    if(!bytes.subarray(0,8).equals(Buffer.from([137,80,78,71,13,10,26,10]))||bytes.readUInt32BE(8)!==13||bytes.toString('ascii',12,16)!=='IHDR')return false;
    const w=bytes.readUInt32BE(16),h=bytes.readUInt32BE(20);
    return w>0&&h>0&&w<=512&&h<=512;
}
export function publicBranding(setting){return {portalName:setting?.portalName||'SR Consultancy',logoData:setting?.logoData||''};}
