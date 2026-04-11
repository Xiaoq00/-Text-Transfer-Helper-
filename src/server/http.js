const http = require('http');
const fs = require('fs');
const path = require('path');
const config = require('../config/config');
const { parseJSONBody, sendToCursor, sendEnterKey, getHistory } = require('../utils/utils');

/**
 * 创建HTTP服务器
 * @returns {http.Server} HTTP服务器实例
 */
function createHttpServer() {
    const server = http.createServer(async (req, res) => {
        // 处理 CORS
        const allowedOrigins = config.cors.allowedOrigins;
        const origin = req.headers.origin;
        if (allowedOrigins.includes(origin) || !origin) {
            res.setHeader('Access-Control-Allow-Origin', origin || '*');
        }
        res.setHeader('Access-Control-Allow-Methods', 'GET, POST, OPTIONS');
        res.setHeader('Access-Control-Allow-Headers', 'Content-Type');
        res.setHeader('Access-Control-Max-Age', '86400');
        
        if (req.method === 'OPTIONS') {
            res.writeHead(200);
            res.end();
            return;
        }
        
        if (req.url === '/' || req.url === '/index.html') {
            // 提供客户端HTML文件
            const htmlPath = path.join(__dirname, '../client/index.html');
            fs.readFile(htmlPath, (error, content) => {
                if (error) {
                    res.writeHead(500);
                    res.end('无法读取HTML文件');
                    return;
                }
                res.writeHead(200, { 'Content-Type': 'text/html' });
                res.end(content);
            });
        } else if (req.url === '/send' && req.method === 'POST') {
            // 处理发送请求
            try {
                const data = await parseJSONBody(req);
                const { text, target = 'cursor' } = data;

                let callbackCalled = false;
                let responseSent = false;
                let processCompleted = false;
                let timeoutHandle = null;

                const cleanup = () => {
                    if (timeoutHandle) {
                        clearTimeout(timeoutHandle);
                        timeoutHandle = null;
                    }
                };

                timeoutHandle = setTimeout(() => {
                    if (!callbackCalled && !processCompleted) {
                        callbackCalled = true;
                        cleanup();
                        if (!responseSent) {
                            responseSent = true;
                            console.error('发送超时，命令未完成');
                            res.writeHead(500, { 'Content-Type': 'application/json' });
                            res.end(JSON.stringify({ success: false, error: '发送超时' }));
                        }
                    }
                }, config.timeout.command);

                const callback = (error) => {
                    if (callbackCalled) {
                        return;
                    }
                    processCompleted = true;
                    callbackCalled = true;
                    cleanup();
                    if (responseSent) {
                        return;
                    }
                    responseSent = true;
                    if (error) {
                        console.error('发送失败:', error);
                        res.writeHead(500, { 'Content-Type': 'application/json' });
                        res.end(JSON.stringify({ 
                            success: false, 
                            error: '执行命令失败: ' + error.message,
                            details: error.stack ? error.stack.substring(0, 500) : ''
                        }));
                        return;
                    }

                    res.writeHead(200, { 'Content-Type': 'application/json' });
                    res.end(JSON.stringify({ success: true }));
                };

                if (target === 'enter') {
                    sendEnterKey(callback);
                } else {
                    if (!text || typeof text !== 'string') {
                        res.writeHead(400, { 'Content-Type': 'application/json' });
                        res.end(JSON.stringify({ success: false, error: '请提供有效的文字内容' }));
                        return;
                    }
                    sendToCursor(text, callback);
                }
            } catch (error) {
                console.error('处理请求失败:', error);
                res.writeHead(500, { 'Content-Type': 'application/json' });
                res.end(JSON.stringify({ success: false, error: '服务器内部错误' }));
            }
        } else if (req.url === '/history' && req.method === 'GET') {
            // 处理历史记录请求
            res.writeHead(200, { 'Content-Type': 'application/json' });
            res.end(JSON.stringify({ success: true, history: getHistory() }));
        } else {
            // 404 处理
            res.writeHead(404);
            res.end('Not Found');
        }
    });

    server.on('error', (error) => {
        console.error('HTTP服务器错误:', error);
    });

    return server;
}

module.exports = {
    createHttpServer
};