const { spawn } = require('child_process');
const fs = require('fs');
const path = require('path');
const os = require('os');
const config = require('../config/config');
const { fastInputManager } = require('./fastInput');

// 历史记录存储
let history = [];

// 全局操作队列，防止剪贴板资源冲突
let actionQueue = [];
let isProcessingQueue = false;

// 日志相关
const LOG_FILE = path.join(__dirname, '..', '..', 'send_log.txt');
const MAX_LOG_SIZE = 5 * 1024 * 1024;

function rotateLogIfNeeded() {
    try {
        if (fs.existsSync(LOG_FILE)) {
            const stats = fs.statSync(LOG_FILE);
            if (stats.size > MAX_LOG_SIZE) {
                const backupPath = path.join(__dirname, '..', '..', 'send_log.txt.bak');
                if (fs.existsSync(backupPath)) {
                    fs.unlinkSync(backupPath);
                }
                fs.renameSync(LOG_FILE, backupPath);
            }
        }
    } catch (error) {
        console.error('日志轮转失败:', error);
    }
}

// 获取剪贴板脚本路径
function getClipboardScriptPath() {
    return path.join(__dirname, '..', '..', 'windows-clipboard.ps1');
}

/**
 * 写入日志
 * @param {string} message - 日志消息
 */
function writeLog(message) {
    const timestamp = new Date().toLocaleString('zh-CN');
    const logLine = `[${timestamp}] ${message}\n`;
    rotateLogIfNeeded();
    fs.appendFile(LOG_FILE, logLine, 'utf8', (err) => {
        if (err) {
            console.error('写入日志失败:', err);
        }
    });

    console.log(logLine.trim());
}

/**
 * 添加历史记录
 * @param {string} text - 发送的文本
 * @param {string} target - 目标类型 (cursor 或 enter)
 */
function addHistory(text, target) {
    history.unshift({
        time: new Date().toLocaleString('zh-CN'),
        text: text.length > 50 ? text.substring(0, 50) + '...' : text,
        target: target
    });
    if (history.length > config.history.maxSize) {
        history.pop();
    }
}

/**
 * 获取历史记录
 * @returns {Array} 历史记录数组
 */
function getHistory() {
    return history;
}

/**
 * 处理操作队列
 */
function processActionQueue() {
    if (isProcessingQueue || actionQueue.length === 0) {
        return;
    }
    
    isProcessingQueue = true;
    const action = actionQueue.shift();
    
    writeLog(`[QUEUE] 开始处理队列任务，剩余: ${actionQueue.length}`);
    
    action().then(() => {
        writeLog(`[QUEUE] 任务完成，剩余: ${actionQueue.length}`);
        isProcessingQueue = false;
        processActionQueue();
    }).catch((error) => {
        writeLog(`[QUEUE] 任务失败: ${error.message}，剩余: ${actionQueue.length}`);
        isProcessingQueue = false;
        processActionQueue();
    });
}

/**
 * 添加操作到队列
 * @param {Function} action - 要执行的操作
 */
function addToQueue(action) {
    actionQueue.push(action);
    writeLog(`[QUEUE] 添加任务到队列，当前队列长度: ${actionQueue.length}`);
    processActionQueue();
}

/**
 * 检查依赖工具是否可用
 * @returns {Promise} 检查结果
 */
function checkDependencies() {
    return new Promise((resolve) => {
        fastInputManager.init().then(() => {
            writeLog('[INIT] 快速输入模块已初始化');
            resolve();
        }).catch((error) => {
            writeLog(`[INIT] 快速输入模块初始化失败: ${error.message}，将使用备用方案`);
            resolve();
        });
    });
}

/**
 * 执行 PowerShell 剪贴板命令（备用方案）
 * @param {string} action - 操作类型: set, paste, enter
 * @param {string} text - 要设置的文本（仅 set 时需要）
 * @returns {Promise<{success: boolean, stdout: string, stderr: string}>}
 */
function executeClipboardCommand(action, text = '') {
    return new Promise((resolve) => {
        let psCommand;

        if (action === 'set') {
            const tempFile = path.join(os.tmpdir(), `clipboard_text_${Date.now()}.txt`);
            fs.writeFileSync(tempFile, text, 'utf8');
            psCommand = `Add-Type -AssemblyName System.Windows.Forms; $text = Get-Content -Path '${tempFile}' -Raw -Encoding UTF8; [System.Windows.Forms.Clipboard]::SetText($text, [System.Windows.Forms.TextDataFormat]::UnicodeText); Write-Output 'SET_OK'; Remove-Item -Path '${tempFile}' -Force`;
        } else if (action === 'paste') {
            psCommand = `Add-Type -AssemblyName System.Windows.Forms; [System.Windows.Forms.SendKeys]::SendWait('^v'); Write-Output 'PASTE_OK'`;
        } else if (action === 'enter') {
            psCommand = `Add-Type -AssemblyName System.Windows.Forms; [System.Windows.Forms.SendKeys]::SendWait('{ENTER}'); Write-Output 'ENTER_OK'`;
        } else {
            resolve({ success: false, stdout: '', stderr: 'Unknown action' });
            return;
        }

        const ps = spawn('powershell.exe', [
            '-NoProfile',
            '-NonInteractive',
            '-ExecutionPolicy', 'Bypass',
            '-Command', psCommand
        ], {
            windowsHide: true
        });

        let stdout = '';
        let stderr = '';

        ps.stdout.on('data', (data) => {
            stdout += data.toString('utf8');
        });

        ps.stderr.on('data', (data) => {
            stderr += data.toString('utf8');
        });

        ps.on('error', (error) => {
            resolve({ success: false, stdout: '', stderr: error.message });
        });

        ps.on('close', (code) => {
            resolve({
                success: code === 0,
                stdout: stdout.trim(),
                stderr: stderr.trim(),
                exitCode: code
            });
        });
    });
}

/**
 * 使用 Windows 剪贴板方式发送文字到光标位置（备用方案）
 * @param {string} text - 要发送的文本
 * @param {function} callback - 回调函数
 */
async function sendViaClipboard(text, callback) {
    writeLog(`[SEND_CURSOR_LEGACY] 开始发送文字，长度: ${text.length} 字符`);

    const tempFile = path.join(os.tmpdir(), `clipboard_text_${Date.now()}.txt`);
    fs.writeFileSync(tempFile, text, 'utf8');
    const psCommand = `Add-Type -AssemblyName System.Windows.Forms; $text = Get-Content -Path '${tempFile}' -Raw -Encoding UTF8; [System.Windows.Forms.Clipboard]::SetText($text, [System.Windows.Forms.TextDataFormat]::UnicodeText); Start-Sleep -Milliseconds 30; [System.Windows.Forms.SendKeys]::SendWait('^v'); Remove-Item -Path '${tempFile}' -Force; Write-Output 'DONE'`;

    writeLog(`[SEND_CURSOR_LEGACY] 执行剪贴板操作...`);

    const ps = spawn('powershell.exe', [
        '-NoProfile',
        '-NonInteractive',
        '-ExecutionPolicy', 'Bypass',
        '-Command', psCommand
    ], {
        windowsHide: true
    });

    let stderr = '';

    ps.stderr.on('data', (data) => {
        stderr += data.toString('utf8');
    });

    ps.on('error', (error) => {
        writeLog(`[SEND_CURSOR_LEGACY] 失败: ${error.message}`);
        callback(new Error('无法发送文字: ' + error.message));
    });

    ps.on('close', (code) => {
        if (code === 0) {
            writeLog(`[SEND_CURSOR_LEGACY] 成功: 文字发送完成`);
            addHistory(text, 'cursor');
            callback(null);
        } else {
            writeLog(`[SEND_CURSOR_LEGACY] 失败，exit code: ${code}, stderr: ${stderr}`);
            callback(new Error('无法发送文字: 命令执行失败'));
        }
    });
}

/**
 * 发送文字到当前光标位置（使用快速输入优化）
 * @param {string} text - 要发送的文本
 * @param {function} callback - 回调函数
 * @returns {ChildProcess|null} 子进程实例
 */
function sendToCursor(text, callback) {
    // 输入验证
    if (!text || typeof text !== 'string') {
        writeLog(`[SEND_CURSOR] 失败: 无效的文字内容`);
        callback(new Error('请提供有效的文字内容'));
        return null;
    }

    if (text.length > 10000) {
        writeLog(`[SEND_CURSOR] 失败: 文本长度超过限制（${text.length} > 10000）`);
        callback(new Error('文本长度超过限制（最大10000字符）'));
        return null;
    }

    writeLog(`[SEND_CURSOR] 准备发送文字 (${text.length}字符): "${text.substring(0, 20)}${text.length > 20 ? '...' : ''}"`);

    // 添加到队列，确保操作顺序执行
    addToQueue(() => {
        return new Promise((resolve, reject) => {
            // 确保回调被调用，防止静默失败
            try {
                // 使用快速输入管理器
                fastInputManager.sendText(text).then((result) => {
                    writeLog(`[SEND_CURSOR] 快速输入成功`);
                    addHistory(text, 'cursor');
                    callback(null);
                    resolve();
                }).catch((error) => {
                    writeLog(`[SEND_CURSOR] 快速输入失败，切换到备用方案: ${error.message}`);
                    // 备用方案
                    sendViaClipboard(text, (err) => {
                        if (err) {
                            reject(err);
                        } else {
                            resolve();
                        }
                    });
                });
            } catch (err) {
                writeLog(`[SEND_CURSOR] 执行异常: ${err.message}`);
                reject(err);
            }
        });
    });

    return null;
}

/**
 * 发送回车（使用快速输入优化）
 * @param {function} callback - 回调函数
 * @returns {ChildProcess|null} 子进程实例
 */
function sendEnterKey(callback) {
    writeLog(`[SEND_ENTER] 开始发送回车键`);

    // 添加到队列，确保操作顺序执行
    addToQueue(() => {
        return new Promise((resolve, reject) => {
            // 使用快速输入管理器
            fastInputManager.sendEnter().then((result) => {
                addHistory('[回车]', 'enter');
                callback(null);
                resolve();
            }).catch((error) => {
                writeLog(`[SEND_ENTER] 快速输入失败，切换到备用方案: ${error.message}`);
                // 备用方案
                executeClipboardCommand('enter').then((result) => {
                    if (!result.success) {
                        writeLog(`[SEND_ENTER] 失败，exit code: ${result.exitCode}, stderr: ${result.stderr}`);
                        callback(new Error('无法发送回车: 命令执行失败'));
                        reject(new Error('无法发送回车: 命令执行失败'));
                    } else {
                        writeLog(`[SEND_ENTER] 成功: ${result.stdout}`);
                        addHistory('[回车]', 'enter');
                        callback(null);
                        resolve();
                    }
                }).catch((error) => {
                    writeLog(`[SEND_ENTER] 失败: ${error.message}`);
                    callback(new Error('无法发送回车: ' + error.message));
                    reject(error);
                });
            });
        });
    });

    return null;
}

/**
 * 获取本地IP地址
 * @returns {string} 本地IP地址
 */
function getLocalIP() {
    const { networkInterfaces } = require('os');
    const nets = networkInterfaces();
    for (const name of Object.keys(nets)) {
        for (const net of nets[name]) {
            if (net.family === 'IPv4' && !net.internal) {
                return net.address;
            }
        }
    }
    return '127.0.0.1';
}

/**
 * 解析JSON请求体
 * @param {IncomingMessage} req - HTTP请求对象
 * @returns {Promise} 解析结果
 */
function parseJSONBody(req) {
    return new Promise((resolve, reject) => {
        let body = '';
        let bodySize = 0;
        let aborted = false;

        req.on('data', chunk => {
            if (aborted) return;
            bodySize += chunk.length;
            if (bodySize > config.request.maxBodySize) {
                aborted = true;
                reject(new Error('请求体过大'));
                return;
            }
            body += chunk.toString();
        });

        req.on('end', () => {
            if (aborted) return;
            try {
                resolve(JSON.parse(body));
            } catch (error) {
                reject(new Error('JSON 解析失败: ' + error.message));
            }
        });

        req.on('error', (error) => {
            aborted = true;
            reject(new Error('请求读取失败: ' + error.message));
        });
    });
}

module.exports = {
    addHistory,
    getHistory,
    checkDependencies,
    sendToCursor,
    sendEnterKey,
    getLocalIP,
    parseJSONBody,
    writeLog
};
