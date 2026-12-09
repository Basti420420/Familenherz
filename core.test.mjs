import test from 'node:test';import assert from 'node:assert/strict';
import {parseIcs,toIcs,wallTimeToUtc} from '../lib/ics.mjs';
import {weekStart,isoWeek,hoursBetween} from '../lib/dates.mjs';
import {makePdf} from '../lib/pdf.mjs';
test('ICS dienstplan timezone, overnight and duplicate UID',()=>{const t='BEGIN:VCALENDAR\r\nBEGIN:VEVENT\r\nUID:one\r\nSUMMARY:Dienst - Lager\r\nDTSTART:20261123T220000\r\nDTEND:20261124T060000\r\nEND:VEVENT\r\nBEGIN:VEVENT\r\nUID:one\r\nSUMMARY:Dienst - Lager\r\nDTSTART:20261123T220000\r\nDTEND:20261124T060000\r\nEND:VEVENT\r\nEND:VCALENDAR';const r=parseIcs(t);assert.equal(r.events.length,1);assert.equal(r.errors.length,0);assert.equal(r.events[0].start_at,'2026-11-23T21:00:00.000Z');assert.equal(r.events[0].end_at,'2026-11-24T05:00:00.000Z');});
test('UTC times and folded lines and all-day',()=>{const r=parseIcs('BEGIN:VEVENT\nUID:2\nSUMMARY:Pflicht\n termin\nDTSTART;VALUE=DATE:20261224\nDTEND;VALUE=DATE:20261225\nEND:VEVENT');assert.equal(r.events[0].title,'Pflichttermin');assert.equal(r.events[0].all_day,true);const u=parseIcs('BEGIN:VEVENT\nUID:abc\nSUMMARY:Test\nDTSTART:20261122T090000Z\nDTEND:20261122T100000Z\nEND:VEVENT');assert.equal(u.events[0].start_at,'2026-11-22T09:00:00.000Z');});
test('ICS roundtrip',()=>{const r=parseIcs('BEGIN:VEVENT\nUID:x\nSUMMARY:Schicht\nDTSTART:20261122T090000Z\nDTEND:20261122T110000Z\nEND:VEVENT');const t=toIcs(r.events);assert.match(t,/BEGIN:VCALENDAR/);assert.equal(parseIcs(t).events.length,1);});
test('timezone DST november UTC offset',()=>assert.equal(wallTimeToUtc(2026,11,22,10,30).toISOString(),'2026-11-22T09:30:00.000Z'));
test('week starts Monday, year rollover',()=>{const d=new Date('2026-11-22T12:00:00');assert.equal(weekStart(d).getDay(),1);assert.deepEqual(isoWeek(new Date('2026-12-31T10:00:00')),{year:2026,week:53});});
test('hours',()=>assert.equal(hoursBetween('2026-11-22T22:00:00Z','2026-11-23T06:00:00Z'),8));
test('PDF output has valid header and xref',async()=>{const b=makePdf('Wochenbericht','Montag\nDienst 08:00 bis 16:00');const buff=await b.arrayBuffer();const s=Buffer.from(buff).toString('latin1');assert.ok(s.startsWith('%PDF-1.4'));assert.ok(s.includes('xref\n'));assert.ok(s.includes('%%EOF'));});

test("all-day ICS export uses Berlin day, not UTC previous day",()=>{const events=[{uid:"d",title:"Feiertag",start_at:"2026-12-23T23:00:00.000Z",end_at:"2026-12-24T23:00:00.000Z",all_day:true}];const t=toIcs(events);assert.match(t,/DTSTART;VALUE=DATE:20261224/);assert.match(t,/DTEND;VALUE=DATE:20261225/);});
