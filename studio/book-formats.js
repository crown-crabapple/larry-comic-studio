// Larry Comic Studio, 2027-01-01. Stream encoded page blobs into a local book.
(() => {
  "use strict";
  const bytes = s => new TextEncoder().encode(s);
  const crcTable = Uint32Array.from({length:256}, (_,n) => {
    for (let k=0;k<8;k++) n=(n>>>1)^((n&1)?0xedb88320:0);
    return n>>>0;
  });
  function crc32(data) {
    let crc = 0xffffffff;
    for (const b of data) crc = (crc>>>8)^crcTable[(crc^b)&255];
    return (crc^0xffffffff)>>>0;
  }
  function le(...fields) {
    const out=[];
    for (const [width,n] of fields) for (let i=0;i<width;i++) out.push((n>>>(8*i))&255);
    return new Uint8Array(out);
  }
  // PNG already uses DEFLATE. Store it directly, with zero-padded reading order.
  function cbz() {
    let offset=0;
    const parts=[], directory=[];
    return {
      async add(blob) {
        const name=bytes(String(directory.length+1).padStart(5,"0")+".png");
        const crc=crc32(new Uint8Array(await blob.arrayBuffer()));
        const info=le([2,20],[2,0],[2,0],[2,0],[2,33],[4,crc],[4,blob.size],[4,blob.size],[2,name.length],[2,0]);
        const header=new Blob([le([4,0x04034b50]),info,name]);
        if (offset+header.size+blob.size+(directory.length+1)*64+22>=2**32 || directory.length>=65534)
          throw Error("This CBZ exceeds classic ZIP limits. Export individual chapters.");
        parts.push(header,blob);
        directory.push(new Blob([le([4,0x02014b50],[2,20]),info,
          le([2,0],[2,0],[2,0],[4,0],[4,offset]),name]));
        offset+=header.size+blob.size;
      },
      finish() {
        const index=new Blob(directory), n=directory.length;
        return new Blob([...parts,index,le([4,0x06054b50],[2,0],[2,0],[2,n],[2,n],[4,index.size],[4,offset],[2,0])],
          {type:"application/vnd.comicbook+zip"});
      }
    };
  }

  // A page is one JPEG XObject. Physical size is derived separately for every page.
  function pdf() {
    const parts=[], offsets=[0], kids=[];
    let length=0;
    function write(data) {
      const part=typeof data==="string"?bytes(data):data;
      length+=part.size??part.length;
      parts.push(part);
    }
    function object(id, body, stream) {
      offsets[id]=length;
      write(id+" 0 obj\n<<"+body+(stream?" /Length "+stream.size:"")+">>\n");
      if (stream) { write("stream\n"); write(stream); write("\nendstream\n"); }
      write("endobj\n");
    }
    write("%PDF-1.4\n%âãÏÓ\n");
    object(1,"/Type /Catalog /Pages 2 0 R");
    return {
      add(blob,w,h,dpi) {
        if (!Number.isFinite(+dpi) || dpi<=0) throw Error("Invalid page DPI.");
        const id=3+kids.length*3, W=(w*72/dpi).toFixed(4), H=(h*72/dpi).toFixed(4);
        kids.push(id+" 0 R");
        object(id,"/Type /Page /Parent 2 0 R /MediaBox [0 0 "+W+" "+H+"] /Resources << /XObject << /Art "+(id+1)+" 0 R >> >> /Contents "+(id+2)+" 0 R");
        object(id+1,"/Type /XObject /Subtype /Image /Width "+w+" /Height "+h+" /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode",blob);
        object(id+2,"",new Blob(["q "+W+" 0 0 "+H+" 0 0 cm /Art Do Q"]));
      },
      finish() {
        object(2,"/Type /Pages /Count "+kids.length+" /Kids ["+kids.join(" ")+"]");
        const start=length;
        write("xref\n0 "+offsets.length+"\n0000000000 65535 f \n");
        for (const pos of offsets.slice(1)) write(String(pos).padStart(10,"0")+" 00000 n \n");
        write("trailer\n<< /Size "+offsets.length+" /Root 1 0 R >>\nstartxref\n"+start+"\n%%EOF\n");
        return new Blob(parts,{type:"application/pdf"});
      }
    };
  }
  async function build(pages, format, render, progress, stop) {
    if (!pages.length) throw Error("Select at least one page.");
    const writer=format==="pdf"?pdf():cbz();
    const type=format==="pdf"?"image/jpeg":"image/png";
    for (const [i,p] of pages.entries()) {
      if (stop()) return null;
      progress(i+1,pages.length);
      const c=await render(p);
      try {
        const blob=await new Promise(resolve=>c.toBlob(resolve,type,.96));
        if (!blob || blob.type!==type) throw Error("Unable to encode page "+(i+1)+". Check its resolution.");
        await writer.add(blob,c.width,c.height,p.dpi);
      } finally { c.width=c.height=1; }
    }
    return stop()?null:writer.finish();
  }
  window.CSBook={build};
})();
