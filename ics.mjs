/** Calendar import. The independent Dienstplan app exports .ics with stable UID per shift. */
const prop = s => {
  const pos=s.indexOf(':');if(pos<0)return {name:'',params:{},value:''};
  const [name,...extra]=s.slice(0,pos).split(';');const params={};
  for(const e of extra){const i=e.indexOf('=');if(i>0)params[e.slice(0,i).toUpperCase()]=e.slice(i+1).replace(/^"|"$/g,'');}
  return {name:name.toUpperCase(),params,value:s.slice(pos+1)};
};
const unescapeIcs = x => String(x||'').replace(/\\[nN]/g,'\n').replace(/\\([\\,;])/g,'$1').trim();
const zparts=(instant,zone)=>{
  const parts = new Intl.DateTimeFormat('en-GB',{timeZone:zone,year:'numeric',month:'2-digit',day:'2-digit',hour:'2-digit',minute:'2-digit',second:'2-digit',hourCycle:'h23'}).formatToParts(instant);
  const n=x=>Number(parts.find(p=>p.type===x)?.value??0);
  return [n('year'),n('month'),n('day'),n('hour'),n('minute'),n('second')];
};
export function wallTimeToUtc(y,m,d,h=0,mi=0,zone='Europe/Berlin'){
  const want=Date.UTC(y,m-1,d,h,mi,0);let t=want;
  try{for(let i=0;i<4;i++){const v=zparts(new Date(t),zone);const diff=want-Date.UTC(v[0],v[1]-1,v[2],v[3],v[4],v[5]);t+=diff;if(diff===0)break;}}catch {return null;}
  return new Date(t);
}
function parseDate(value,params){
  const s=value.trim();const m=/^(\d{4})(\d{2})(\d{2})(?:T(\d{2})(\d{2})(\d{2})?(Z)?)?$/.exec(s);
  if(!m)return null;
  const [,yy,mm,dd,hh='00',minute='00',second='00',z]=m;
  const [y,mo,d,h,mi,se]=[yy,mm,dd,hh,minute,second].map(Number);
  const allDay=params.VALUE==='DATE' || !m[4];
  if(mo<1||mo>12||d<1||d>31||h>23||mi>59||se>59)return null;
  const check=new Date(Date.UTC(y,mo-1,d));if(check.getUTCDate()!==d||check.getUTCMonth()!==mo-1)return null;
  const date=z?new Date(Date.UTC(y,mo-1,d,h,mi,se)):wallTimeToUtc(y,mo,d,h,mi,params.TZID||'Europe/Berlin');
  if(!date||!Number.isFinite(date.getTime()))return null;
  return {date,allDay};
}
export function parseIcs(text){
  const source=String(text||'').replace(/\r\n/g,'\n').replace(/\r/g,'\n').replace(/\n[ \t]/g,'');
  const lines=source.split('\n'),events=[],errors=[];
  let current=null;
  for(const line of lines){
    const cmd=line.trim().toUpperCase();
    if(cmd==='BEGIN:VEVENT'){current=[];continue;}
    if(cmd==='END:VEVENT'){
      if(!current)continue;
      const p=current.map(prop);current=null;
      const find=name=>p.find(x=>x.name===name);
      const title=unescapeIcs(find('SUMMARY')?.value)||'Dienst';
      const startProp=find('DTSTART'),endProp=find('DTEND');
      const start=startProp?parseDate(startProp.value,startProp.params):null;
      const end=endProp?parseDate(endProp.value,endProp.params):null;
      let uid=unescapeIcs(find('UID')?.value);
      if(!uid&&start)uid=`import-${start.date.toISOString()}-${title.toLowerCase().replace(/\W+/g,'-').slice(0,40)}`;
      if(!start){errors.push(`Ungültiger Beginn: ${title}`);continue;}
      const endDate=end?.date || new Date(start.date.getTime()+(start.allDay?86400000:3600000));
      if(endDate<=start.date){errors.push(`Ungültiges Ende: ${title}`);continue;}
      events.push({uid,title,start_at:start.date.toISOString(),end_at:endDate.toISOString(),all_day:start.allDay});
      continue;
    }
    if(current&&line)current.push(line);
  }
  if(!events.length&&!errors.length)errors.push('Keine Termine in der Datei gefunden.');
  const unique=[...new Map(events.map(e=>[e.uid,e])).values()];
  return {events:unique,errors};
}
const esc=s=>String(s||'').replace(/\\/g,'\\\\').replace(/\r?\n/g,'\\n').replace(/;/g,'\\;').replace(/,/g,'\\,');
const utc=s=>new Date(s).toISOString().replace(/[-:]/g,'').replace(/\.\d{3}/,'');
const day=s=>{const parts=new Intl.DateTimeFormat('en-GB',{timeZone:'Europe/Berlin',year:'numeric',month:'2-digit',day:'2-digit'}).formatToParts(new Date(s));const get=t=>parts.find(p=>p.type===t)?.value||'';return get('year')+get('month')+get('day');};
export function toIcs(events){
  let out=['BEGIN:VCALENDAR','VERSION:2.0','CALSCALE:GREGORIAN','PRODID:-//Familienherz//DE'];
  for(const e of events){out.push('BEGIN:VEVENT',`UID:${esc(e.uid||e.id+'@familienherz')}`,`DTSTAMP:${utc(new Date().toISOString())}`,`SUMMARY:${esc(e.title)}`);
    if(e.all_day)out.push(`DTSTART;VALUE=DATE:${day(e.start_at)}`,`DTEND;VALUE=DATE:${day(e.end_at||new Date(new Date(e.start_at).getTime()+86400000).toISOString())}`);
    else out.push(`DTSTART:${utc(e.start_at)}`,`DTEND:${utc(e.end_at||new Date(new Date(e.start_at).getTime()+3600000).toISOString())}`);
    out.push('END:VEVENT');
  }out.push('END:VCALENDAR');return out.join('\r\n')+'\r\n';
}
