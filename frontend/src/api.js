import axios from 'axios';
export const api=axios.create({baseURL:import.meta.env.VITE_API_BASE||'/api',withCredentials:true,timeout:15000});
export const errorText=e=>e?.response?.data?.message||e?.message||'Request failed';
export const get=async(url,params)=> (await api.get(url,{params:Object.fromEntries(Object.entries(params||{}).filter(([,v])=>v!==''&&v!=null))})).data;
