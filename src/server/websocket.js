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
            handleWebSocketMessage(message, (response) => {
                ws.send(JSON.stringify(response));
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
    try {
        const message = JSON.parse(data);
        const { text, target = 'cursor' } = message;

        if (target === 'enter') {
            sendEnterKey(function(error) {
                if (error) {
                    sendResponse({ success: false, error: error.message });
                } else {
                    sendResponse({ success: true });
                }
            });
        } else {
            if (!text || typeof text !== 'string') {
                sendResponse({ success: false, error: '请提供有效的文字内容' });
                return;
            }
            sendToCursor(text, function(error) {
                if (error) {
                    sendResponse({ success: false, error: error.message });
                } else {
                    sendResponse({ success: true });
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