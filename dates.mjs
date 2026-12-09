/** Pure, dependency-free date helpers; local browser timezone should be Europe/Berlin. */
export const pad = n => String(n).padStart(2, '0');
export const dayKey = d => `${d.getFullYear()}-${pad(d.getMonth()+1)}-${pad(d.getDate())}`;
export const toDate = v => v instanceof Date ? v : new Date(v);
export const localDay = value => dayKey(toDate(value));
export const startOfDay = d => { const x = new Date(d); x.setHours(0,0,0,0); return x; };
export const addDays = (d, n) => { const x = new Date(d); x.setDate(x.getDate()+n); return x; };
export const weekStart = d => addDays(startOfDay(d), -(d.getDay()+6)%7);
export function isoWeek(date) {
  const d = new Date(Date.UTC(date.getFullYear(),date.getMonth(),date.getDate()));
  d.setUTCDate(d.getUTCDate()+4-(d.getUTCDay()||7));
  const jan1 = new Date(Date.UTC(d.getUTCFullYear(),0,1));
  return {year:d.getUTCFullYear(), week:Math.ceil((((d-jan1)/86400000)+1)/7)};
}
export const localDateTime = (d,t='12:00') => new Date(`${d}T${t || '12:00'}:00`);
export const timeLabel = iso => new Date(iso).toLocaleTimeString('de-DE',{hour:'2-digit',minute:'2-digit'});
export const dateLabel = iso => new Date(iso).toLocaleDateString('de-DE',{weekday:'short',day:'2-digit',month:'2-digit'});
export const dateTimeLabel = iso => new Date(iso).toLocaleString('de-DE',{dateStyle:'medium',timeStyle:'short'});
export const hoursBetween = (start,end) => Math.max(0,(new Date(end)-new Date(start))/3600000);
export const hoursLabel = value => {const mins=Math.round(value*60);return `${Math.floor(mins/60)}:${pad(mins%60)} Std.`;};
export const weekPeriod = monday => `${dayKey(monday)} bis ${dayKey(addDays(monday,6))}`;
export function dateForm(iso) {const d=new Date(iso);return {date:dayKey(d),time:`${pad(d.getHours())}:${pad(d.getMinutes())}`};}
