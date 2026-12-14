function surface(height) {
  const canvas = document.createElement("canvas");
  canvas.width = 1280;
  canvas.height = height;
  const ctx = canvas.getContext("2d", { alpha: false });
  ctx.fillStyle = "#edf3ef";
  ctx.fillRect(0,0,1280,height);
  return ctx;
}

export async function driveMovie(scene, model, result, signal, progress) {
  const ctx = surface(720);
  const types = ["video/mp4;codecs=avc1.42001f","video/mp4","video/webm;codecs=vp8","video/webm"];
  if (!window.MediaRecorder || !ctx.canvas.captureStream) throw Error("Video unavailable");
  const stream = ctx.canvas.captureStream(24);
  let recorder, capture, frame, timer;
  const chunks = [];
  try {
    for (const mimeType of types) {
      if (!MediaRecorder.isTypeSupported(mimeType)) continue;
      try {
        recorder = new MediaRecorder(stream,{ mimeType, videoBitsPerSecond: 3800000 });
        recorder.start();
        break;
      } catch { recorder = null; }
    }
    if (!recorder) throw Error("No video encoder");
    capture = scene.capture();
    const type = recorder.mimeType.split(";")[0];
    const ext = type === "video/mp4" ? "mp4" : "webm";
    const name = model.tractor ? "Tractor drive" : "Ice cream mixer drive";
    const start = performance.now();
    let last = start;
    ctx.fillStyle = "#19332f";
    ctx.fillRect(0,0,1280,100);
    ctx.fillStyle = "#fffaf0";
    ctx.font = "bold 44px Georgia, serif";
    ctx.fillText("Crankin' Cramer's",44,65);
    ctx.fillStyle = "#edc287";
    ctx.font = "bold 30px system-ui";
    ctx.textAlign = "right";
    ctx.fillText(name,1236,62);
    ctx.fillStyle = "#fff";
    ctx.fillRect(0,628,1280,92);
    ctx.fillStyle = "#0c5f58";
    ctx.font = "bold 32px system-ui";
    ctx.textAlign = "left";
    ctx.fillText(model.engineSpeed + " rpm   →   " + result,44,684,840);
    ctx.textAlign = "right";
    ctx.font = "24px system-ui";
    ctx.fillText("crankincramers.com",1236,682);

    return await new Promise((resolve,reject) => {
      signal.onabort = () => reject(Error("Canceled"));
      recorder.ondataavailable = e => { if (e.data.size) chunks.push(e.data); };
      recorder.onerror = () => reject(Error("Recording failed"));
      recorder.onstop = () => {
        if (!chunks.length) reject(Error("Empty recording"));
        else resolve({blob:new Blob(chunks,{type}),ext});
      };
      timer = setTimeout(() => reject(Error("Encoder timed out")), 18000);
      function paint() {
        try {
          const now = performance.now();
          ctx.fillStyle = "#edf3ef";
          ctx.fillRect(0,100,1280,528);
          capture.paint(ctx,(now-last)/1000,100);
          last = now;
          progress(Math.min(1,(now-start)/6000));
          if (now-start >= 6000) recorder.stop();
          else frame = requestAnimationFrame(paint);
        } catch (error) { reject(error); }
      }
      paint();
    });
  } finally {
    signal.onabort = null;
    clearTimeout(timer);
    cancelAnimationFrame(frame);
    if (recorder?.state === "recording") recorder.stop();
    stream.getTracks().forEach(t=>t.stop());
    capture?.finish();
  }
}

export async function layoutSheet(scene, model, plan, result) {
  const ctx = surface(528);
  const capture = scene.capture();
  try { capture.paint(ctx,0,0); } finally { capture.finish(); }
  const {PDFDocument,StandardFonts,rgb} = await import("pdf-lib");
  const pdf = await PDFDocument.create();
  const preview = await pdf.embedPng(ctx.canvas.toDataURL());
  const regular = await pdf.embedFont(StandardFonts.Helvetica);
  const bold = await pdf.embedFont(StandardFonts.HelveticaBold);
  const dark = rgb(.09,.21,.19), mint = rgb(.91,.95,.93), white = rgb(1,1,1);
  pdf.setTitle("Crankin' Cramer's | Mixer drive layout");
  const columns = [42,119,176,237,300,350,403,457,519];
  const number = n => n == null ? "-" : String(Number(n.toFixed(3)));
  for (let start=0;start<plan.length;start+=10) {
    const page = pdf.addPage([612,792]);
    function text(value,x,y,size=10,font=regular,color=dark,max=525) {
      const fit = Math.min(size,max/font.widthOfTextAtSize(value,1));
      page.drawText(value,{x,y,size:fit,font,color});
    }
    page.drawRectangle({x:0,y:705,width:612,height:87,color:dark});
    text("Crankin' Cramer's    /    ENGINE WORKSHOP",38,762,10,bold,white);
    text("Mixer drive layout",38,725,23,bold,white);
    text("Sheet " + (1+start/10) + " of " + Math.ceil(plan.length/10),496,729,10,regular,white);
    text(model.engineSpeed + " rpm input     /     " + result + " output     /     Dimensions in inches",38,677,12,bold);
    page.drawImage(preview,{x:38,y:442,width:536,height:221});
    page.drawRectangle({x:38,y:405,width:536,height:24,color:dark});
    ["Stage","Driver","Driven","Centers","X","Offset","Span","Belt est.","RPM"].forEach((v,i)=>text(v,columns[i],413,9,bold,white));
    plan.slice(start,start+10).forEach((row,i)=>{
      const y=388-22*i;
      const s=model.stages[start+i];
      if (!(i%2)) page.drawRectangle({x:38,y:y-6,width:536,height:22,color:mint});
      const title=(row.gear?"Gear ":"Belt ")+s.labelIndex+(s.twisted?" crossed":"");
      [title,...[s.driver,s.driven,row.centers,row.x,row.offset,start+i ? row.span : null,row.length,s.outRpm].map(number)]
        .forEach((v,j)=>text(v,columns[j],y,9,regular,dark,(columns[j+1]??574)-columns[j]-4));
    });
    text("Reading the layout",38,157,12,bold);
    [
      "X is the driven shaft location measured from the engine shaft. Centers is the distance between shafts.",
      "Offset is the belt plane measured forward from the engine pulley datum at zero.",
      "Span is the gap between pulley center planes on a shared shaft. Allow extra length for hubs and bearings.",
      "Belt estimates use running diameters and equal shaft heights. Gear sizes are pitch diameters.",
      "Planning sketch only. Check dimensions, clearances and tension adjustment on your hardware before cutting."
    ].forEach((v,i)=>text(v,38,137-i*15,10));
    text("crankincramers.com",38,32,10,bold);
  }
  return {blob:new Blob([await pdf.save()],{type:"application/pdf"}),ext:"pdf"};
}
