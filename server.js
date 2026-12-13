// JSCPP-PC 本地静态服务器（零依赖，Node 自带 http 模块）
// 作用：WebWorker 必须在 http:// 下才能运行，直接双击 html 会被浏览器拦截
// 用法: node server.js  或双击 启动.bat
const http = require("http");
const fs = require("fs");
const path = require("path");

const ROOT = path.join(__dirname, "web");
const START_PORT = 8130;
const MAX_TRIES = 20;

const MIME = {
    ".html": "text/html; charset=utf-8",
    ".js": "application/javascript; charset=utf-8",
    ".css": "text/css; charset=utf-8",
    ".json": "application/json; charset=utf-8",
    ".png": "image/png",
    ".jpg": "image/jpeg",
    ".svg": "image/svg+xml",
    ".eot": "application/vnd.ms-fontobject",
    ".ttf": "font/ttf",
    ".woff": "font/woff",
    ".woff2": "font/woff2",
    ".ico": "image/x-icon",
    ".wasm": "application/wasm"
};

function serve(port, triesLeft) {
    const server = http.createServer((req, res) => {
        let urlPath = decodeURIComponent((req.url || "/").split("?")[0]);
        if (urlPath.endsWith("/")) urlPath += "index.html";
        // 防目录穿越
        const filePath = path.join(ROOT, path.normalize(urlPath).replace(/^(\.\.[/\\])+/, ""));
        if (!filePath.startsWith(ROOT)) {
            res.writeHead(403);
            return res.end("Forbidden");
        }
        fs.readFile(filePath, (err, data) => {
            if (err) {
                res.writeHead(404, { "Content-Type": "text/plain; charset=utf-8" });
                return res.end("404 Not Found: " + urlPath);
            }
            res.writeHead(200, { "Content-Type": MIME[path.extname(filePath).toLowerCase()] || "application/octet-stream" });
            res.end(data);
        });
    });

    server.on("error", (err) => {
        if (err.code === "EADDRINUSE" && triesLeft > 0) {
            console.log("端口 " + port + " 被占用，尝试 " + (port + 1) + " ...");
            serve(port + 1, triesLeft - 1);
        } else {
            console.error("服务器启动失败:", err.message);
            process.exit(1);
        }
    });

    server.listen(port, () => {
        console.log("==============================================");
        console.log("  码上信奥 在线运行页面已启动!");
        console.log("  请用浏览器打开:  http://localhost:" + port);
        console.log("  按 Ctrl+C 停止服务器");
        console.log("==============================================");
    });
}

serve(START_PORT, MAX_TRIES);
