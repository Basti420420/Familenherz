/** Self-contained small A4 text-PDF writer; avoids third-party runtime dependencies. */
const charMap={'€':128,'„':132,'…':133,'†':134,'‡':135,'ˆ':136,'‰':137,'Š':138,'‹':139,'Œ':140,'Ž':142,'‘':145,'’':146,'“':147,'”':148,'•':149,'–':150,'—':151,'˜':152,'™':153,'š':154,'›':155,'œ':156,'ž':158,'Ÿ':159};
function ansi(s){return [...s].map(c=>{let n=c.charCodeAt(0);return n<=255?n:(charMap[c]??63)});}
function pdfEsc(s){return s.replace(/\\/g,'\\\\').replace(/\(/g,'\\(').replace(/\)/g,'\\)');}
function streamBytes(s){return Uint8Array.from(ansi(s));}
function wordWrap(s,max=92){const words=s.split(/\s+/),lines=[],buf=[];let size=0;for(const w of words){if(size+w.length+1>max&&buf.length){lines.push(buf.join(' '));buf.length=0;size=0;}buf.push(w);size+=w.length+1;}if(buf.length)lines.push(buf.join(' '));return lines.length?lines:[''];}
export function makePdf(title,text){
 const lines=[title,'',...text.split('\n').flatMap(line=>wordWrap(line,94))];
 const chunks=[];while(lines.length)chunks.push(lines.splice(0,53));
 if(!chunks.length)chunks.push(['']);const objects=[null],push=(s)=>{objects.push(s);return objects.length-1;};
 const catalog=push(''),pages=push(''),font=push('<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica /Encoding /WinAnsiEncoding >>');
 const pageIds=[];
 for(const pageLines of chunks){let content='BT /F1 10 Tf 40 803 Td 13 TL\n';
  for(const line of pageLines){content+=`(${pdfEsc(line.replace(/[^\x00-\xFF€„…†‡ˆ‰Š‹ŒŽ‘’“”•–—˜™š›œžŸ]/gu,'?'))}) Tj T*\n`;}content+='ET\n';
  const bytes=streamBytes(content);const stream=push(`<< /Length ${bytes.length} >>\nstream\n${content}endstream`);
  const page=push(`<< /Type /Page /Parent ${pages} 0 R /MediaBox [0 0 595 842] /Resources << /Font << /F1 ${font} 0 R >> >> /Contents ${stream} 0 R >>`);pageIds.push(page);
 }
 objects[catalog]=`<< /Type /Catalog /Pages ${pages} 0 R >>`;
 objects[pages]=`<< /Type /Pages /Kids [${pageIds.map(id=>id+' 0 R').join(' ')}] /Count ${pageIds.length} >>`;
 let result='%PDF-1.4\n%âãÏÓ\n';const offsets=[0];
 for(let i=1;i<objects.length;i++){offsets.push(streamBytes(result).length);result+=`${i} 0 obj\n${objects[i]}\nendobj\n`;}
 const xref=streamBytes(result).length;result+=`xref\n0 ${objects.length}\n0000000000 65535 f \n`;
 for(const o of offsets.slice(1))result+=`${String(o).padStart(10,'0')} 00000 n \n`;
 result+=`trailer\n<< /Size ${objects.length} /Root ${catalog} 0 R >>\nstartxref\n${xref}\n%%EOF`;
 return new Blob([streamBytes(result)],{type:'application/pdf'});
}
