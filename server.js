"use strict";
const http = require("node:http");
const fs = require("node:fs");
const path = require("node:path");
const Review = require("./review.js");
const types = {".html":"text/html", ".txt":"text/plain", ".css":"text/css", ".js":"text/javascript", ".svg":"image/svg+xml", ".woff2":"font/woff2", ".png":"image/png"};
const assets = new Set(["index.html","styles.css","workbench.css","theme.css","login.css","shell.css","dashboard.css","reviewer.css","reviewer.js","material-editor.css","material-editor.js","density.css","login-fold.svg","tuojing-logo.png","cases.js","cases.css","element-ui.css","review.js","api-settings.js","credits.js","letters.js","users.js","app.js","login-ui.js","element-ui.js"]);
for (const entry of fs.readdirSync(path.join(__dirname,"预设材料"), {withFileTypes:true})) {
  if (entry.isFile() && /\.(txt|html)$/i.test(entry.name)) assets.add("预设材料/" + entry.name);
}
function json(res, status, data) {
  res.writeHead(status, {"Content-Type":"application/json; charset=utf-8","Cache-Control":"no-store"});
  res.end(JSON.stringify(data));
}
async function reviewMaterial(req, res) {
  const chunks = [];
  let length = 0;
  for await (const chunk of req) {
    length += chunk.length;
    if (length > 256000) return json(res,413,{error:"请求过大"});
    chunks.push(chunk);
  }
  try {
    const request = JSON.parse(Buffer.concat(chunks).toString("utf8"));
    const material = JSON.parse(request.messages.filter(m => m.role === "user").at(-1).content);
    if (typeof material.text !== "string" || !material.text.trim() || material.text.length > 20000) throw Error();
    const findings = Review.screen(material.text).map(f => ({
      category:f.category,level:f.level,quote:f.start === null ? "" : material.text.slice(f.start,f.end),basis:f.basis,suggestion:f.suggestion
    }));
    json(res,200,{model:"bank-local-rules",choices:[{message:{role:"assistant",content:JSON.stringify({findings})}}]});
  } catch { json(res,400,{error:"请提交有效的材料文本。"}); }
}
const server = http.createServer(async (req,res) => {
  try {
    const url = new URL(req.url,"http://localhost");
    if (url.pathname === "/api/chat/completions" && req.method === "POST") return await reviewMaterial(req,res);
    if (!["GET","HEAD"].includes(req.method)) return json(res,405,{error:"不支持此请求方法"});
    const file = url.pathname === "/" ? "index.html" : decodeURIComponent(url.pathname.slice(1));
    if (!assets.has(file) && !/^vendor\/[A-Za-z0-9._/-]+$/.test(file)) return json(res,404,{error:"未找到页面"});
    const target = path.resolve(__dirname,file);
    if (!target.startsWith(__dirname+path.sep) || !fs.existsSync(target) || !fs.statSync(target).isFile()) return json(res,404,{error:"未找到文件"});
    res.writeHead(200,{"Content-Type":(types[path.extname(target)] || "application/octet-stream")+"; charset=utf-8","X-Content-Type-Options":"nosniff"});
    if (req.method === "HEAD") return res.end();
    fs.createReadStream(target).on("error",() => res.destroy()).pipe(res);
  } catch { if (!res.headersSent) json(res,400,{error:"请求格式无效"}); else res.end(); }
});
const port = Number(process.env.PORT || 8080);
server.on("error",err=>{console.error("启动失败：",err.message);process.exitCode=1;});
server.listen(port,"127.0.0.1",()=>console.log("拓镜工作台 http://127.0.0.1:"+server.address().port));
