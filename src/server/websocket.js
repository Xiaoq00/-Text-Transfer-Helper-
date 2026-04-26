const WebSocket = require('ws');
const config = require('../config/config');
const { sendToCursor, sendEnterKey } = require('../utils/utils');

/**
 * 创建WebSocket服务器
 * @param {http.Server} server - HTTP服务器实例
 * @returns {WebSocket.Server} WebSocket服务器实例
 */
function createWebSocketServer(server) {
    const wss = new WebSocket.Server({
        server: server,
        path: config.websocket.path
    });

    wss.on('connection', (ws) => {
        console.log('WebSocket客户端已连接');

        ws.on('message', (message) => {
            // 使用setImmediate立即处理消息，减少延迟
            setImmediate(() => {
                handleWebSocketMessage(message, (response) => {
                    // 检查连接是否仍然打开
                    if (ws.readyState === WebSocket.OPEN) {
                        ws.send(JSON.stringify(response));
                    }
                });
            });
        });

        ws.on('close', () => {
            console.log('WebSocket客户端已断开连接');
        });

        ws.on('error', (error) => {
            console.error('WebSocket错误:', error);
        });
    });

    wss.on('error', (error) => {
        console.error('WebSocket服务器错误:', error);
    });

    return wss;
}

/**
 * 处理WebSocket消息
 * @param {string} data - 消息数据
 * @param {function} sendResponse - 响应回调函数
 */
function handleWebSocketMessage(data, sendResponse) {
    const startTime = Date.now();

    try {
        const message = JSON.parse(data);
        const { text, target = 'cursor' } = message;

        if (target === 'enter') {
            sendEnterKey(function(error) {
                const duration = Date.now() - startTime;
                if (error) {
                    console.error(`[WebSocket] 发送回车失败 (${duration}ms):`, error.message);
                    sendResponse({ success: false, error: error.message, duration });
                } else {
                    console.log(`[WebSocket] 发送回车成功 (${duration}ms)`);
                    sendResponse({ success: true, duration });
                }
            });
        } else {
            if (!text || typeof text !== 'string') {
                sendResponse({ success: false, error: '请提供有效的文字内容' });
                return;
            }
            sendToCursor(text, function(error) {
                const duration = Date.now() - startTime;
                if (error) {
                    console.error(`[WebSocket] 发送文字失败 (${duration}ms):`, error.message);
                    sendResponse({ success: false, error: error.message, duration });
                } else {
                    console.log(`[WebSocket] 发送文字成功 (${duration}ms)`);
                    sendResponse({ success: true, duration });
                }
            });
        }
    } catch (error) {
        sendResponse({ success: false, error: '无效的请求格式' });
    }
}

module.exports = {
    createWebSocketServer
};
