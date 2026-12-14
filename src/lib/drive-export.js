function surface(height) {
  const canvas = document.createElement("canvas");
  canvas.width = 1280;
  canvas.height = height;
  const ctx = canvas.getContext("2d", { alpha: false });
  ctx.fillStyle = "#edf3ef";
  ctx.fillRect(0,0,1280,height);
  return ctx;
}

function stageName(stage) {
  if (stage.id === "axle") return "Axle gears";
  return (stage.type === "gear" ? "Gear " : "Belt ") + stage.labelIndex + (stage.twisted ? " crossed" : "");
}

function ratioText(value) {
  if (!(value > 0) || !Number.isFinite(value)) return "—";
  const factor = Math.max(value, 1/value);
  if (!Number.isFinite(factor)) return "—";
  const n = factor >= 1e6 ? factor.toExponential(3) : Number(factor.toFixed(3));
  return value < 1 ? "1:" + n : n + ":1";
}

export function driveSummary(stages) {
  let total = 1;
  const rows = stages.map(stage => {
    // Use unrounded input/output ratios. Reversing the axle changes direction only.
    const reduction = stage.driven / stage.driver;
    total *= reduction;
    return {
      name: stageName(stage) + (stage.type === "gear" ? " (pitch)" : ""),
      driver: stage.driver, driven: stage.driven,
      ratio: ratioText(reduction), cumulative: ratioText(total),
    };
  });
  const pages = Math.max(1, Math.ceil(rows.length / 4));
  return { rows, pages, pageSize: Math.ceil(rows.length / pages), duration: Math.max(6000, pages * 3000),
    total: ratioText(total), label: total < 1 - 1e-12 ? "Total step-up" : "Total reduction" };
}

function drawStageTable(ctx, summary, page, top) {
  const { rows, pages } = summary;
  // Balance the pages so the last stage never sits alone on a nearly empty table.
  const start = Math.round(page*rows.length/pages);
  const end = Math.round((page+1)*rows.length/pages);
  const visible = rows.slice(start,end);
  const label = pages > 1 ? "Stages " + (start+1) + "–" + end + " of " + rows.length : "Stage";
  const columns = [42,425,635,875,1120];
  function line(values, y, height, bg, fg, header) {
    ctx.fillStyle = bg;
    ctx.fillRect(0,y,1280,height);
    ctx.fillStyle = fg;
    ctx.font = header ? "600 23px system-ui" : "bold 26px system-ui";
    values.forEach((value,i) => {
      ctx.textAlign = i ? "center" : "left";
      ctx.fillText(value,columns[i],y+height/2+9,i ? 196 : 265);
    });
  }
  line([label,"Driver Ø (in)","Driven Ø (in)","Stage ratio","Cumulative"],top,38,"#21554e","#ffffff",true);
  const y = i => top + 38 + Math.round((660-top-38)*i/visible.length);
  visible.forEach((row,i) => {
    line([row.name,row.driver,row.driven,row.ratio,row.cumulative],y(i),y(i+1)-y(i),
      i%2 ? "#e4f0ec" : "#ffffff", "#173a34",false);
  });
  ctx.fillStyle = "#19332f";
  ctx.fillRect(0,660,1280,60);
}

export async function driveMovie(scene, model, result, signal, progress) {
  const ctx = surface(720);
  const summary = driveSummary(model.stages);
  const tableTop = 660 - (1 + summary.pageSize)*38;
  const sceneHeight = tableTop - 74;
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
    capture = scene.capture(sceneHeight);
    const type = recorder.mimeType.split(";")[0];
    const ext = type === "video/mp4" ? "mp4" : "webm";
    const name = model.tractor ? "Tractor drive" : "Ice cream mixer drive";
    const start = performance.now();
    let last = start, currentPage = -1;
    ctx.fillStyle = "#19332f";
    ctx.fillRect(0,0,1280,74);
    ctx.fillStyle = "#fffaf0";
    ctx.font = "bold 38px Georgia, serif";
    ctx.fillText("Crankin' Cramer's",42,50);
    ctx.font = "23px system-ui";
    ctx.textAlign = "center";
    ctx.fillText("crankincramers.com",640,47);
    ctx.fillStyle = "#edc287";
    ctx.font = "bold 30px system-ui";
    ctx.textAlign = "right";
    ctx.fillText(name,1238,49);

    return await new Promise((resolve,reject) => {
      signal.onabort = () => reject(Error("Canceled"));
      recorder.ondataavailable = e => { if (e.data.size) chunks.push(e.data); };
      recorder.onerror = () => reject(Error("Recording failed"));
      recorder.onstop = () => {
        if (!chunks.length) reject(Error("Empty recording"));
        else resolve({blob:new Blob(chunks,{type}),ext});
      };
      timer = setTimeout(() => reject(Error("Encoder timed out")), summary.duration + 12000);
      function paint() {
        try {
          const now = performance.now();
          ctx.fillStyle = "#edf3ef";
          ctx.fillRect(0,74,1280,sceneHeight);
          capture.paint(ctx,(now-last)/1000,74);
          const fraction = Math.min(1,(now-start)/summary.duration);
          const page = Math.min(summary.pages-1, Math.floor(fraction*summary.pages));
          if (page !== currentPage) {
            currentPage = page;
            drawStageTable(ctx,summary,page,tableTop);
            ctx.font = "bold 30px system-ui";
            ctx.fillStyle = "#fffaf0";
            ctx.textAlign = "left";
            ctx.fillText(model.engineSpeed + " rpm   →   " + result,42,701,640);
            ctx.fillStyle = "#edc287";
            ctx.textAlign = "right";
            ctx.fillText(summary.label + "   " + summary.total,1238,701,530);
          }
          last = now;
          progress(fraction);
          if (fraction >= 1) recorder.stop();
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
  const title = model.tractor ? "Tractor drive layout" : "Mixer drive layout";
  pdf.setTitle("Crankin' Cramer's | " + title);
  const summary = driveSummary(model.stages);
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
    text(title,38,725,23,bold,white);
    text("Sheet " + (1+start/10) + " of " + Math.ceil(plan.length/10),496,729,10,regular,white);
    text(model.engineSpeed + " rpm input     /     " + result + " output     /     Dimensions in inches",38,677,12,bold);
    page.drawImage(preview,{x:38,y:442,width:536,height:221});
    page.drawRectangle({x:38,y:405,width:536,height:24,color:dark});
    ["Stage","Driver","Driven","Centers","X","Offset","Span","Belt est.","RPM"].forEach((v,i)=>text(v,columns[i],413,9,bold,white));
    plan.slice(start,start+10).forEach((row,i)=>{
      const y=388-22*i;
      const s=model.stages[start+i];
      if (!(i%2)) page.drawRectangle({x:38,y:y-6,width:536,height:22,color:mint});
      [stageName(s),...[s.driver,s.driven,row.centers,row.x,row.offset,start+i ? row.span : null,row.length,s.outRpm].map(number)]
        .forEach((v,j)=>text(v,columns[j],y,9,regular,dark,(columns[j+1]??574)-columns[j]-4));
    });
    const wheels = model.tractor ? "     /     Drive wheel " + number(model.wheelDiaIn) + " in" : "";
    text(summary.label + "   " + summary.total + wheels,38,168,11,bold);
    text("Reading the layout",38,150,12,bold);
    [
      "X is the driven shaft location measured from the engine shaft. Centers is the distance between shafts.",
      "Offset is the belt plane measured forward from the engine pulley datum at zero.",
      "Span is the gap between pulley center planes on a shared shaft. Allow extra length for hubs and bearings.",
      model.tractor
        ? "First belt uses a modeled height drop of " + number(plan.find(row=>!row.gear)?.drop ?? 0) + " in. Gear sizes are pitch diameters."
        : "Belt estimates use running diameters and equal shaft heights. Gear sizes are pitch diameters.",
      "Planning sketch only. Check dimensions, clearances and tension adjustment on your hardware before cutting."
    ].forEach((v,i)=>text(v,38,130-i*15,10));
    text("crankincramers.com",38,32,10,bold);
  }
  return {blob:new Blob([await pdf.save()],{type:"application/pdf"}),ext:"pdf"};
}
