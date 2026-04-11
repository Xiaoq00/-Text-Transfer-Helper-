const { spawn } = require('child_process');
const fs = require('fs');
const config = require('../config/config');

// 历史记录存储
let history = [];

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
 * 检查依赖工具是否可用
 * @returns {Promise} 检查结果
 */
function checkDependencies() {
    return new Promise((resolve, reject) => {
        const child = spawn('sh', ['-c', 'which xdotool && which xclip']);
        child.on('error', (error) => {
            reject(new Error('无法执行命令: ' + error.message));
        });
        child.on('exit', (code) => {
            if (code !== 0) {
                console.error('错误: 缺少必要的依赖工具');
                console.error('请运行以下命令安装:');
                console.error('  sudo apt-get install xdotool xclip');
                reject(new Error('缺少依赖工具 xdotool 或 xclip'));
                return;
            }
            resolve();
        });
    });
}

/**
 * 检查依赖工具是否可用
 * @returns {Promise<boolean>} 依赖是否可用
 */
function checkDependenciesRuntime() {
    return new Promise((resolve) => {
        const child = spawn('sh', ['-c', 'which xdotool && which xclip']);
        child.on('exit', (code) => {
            resolve(code === 0);
        });
    });
}

/**
 * 使用剪贴板方式发送文字到光标位置（推荐方式，完美支持中文）
 * @param {string} text - 要发送的文本
 * @param {function} callback - 回调函数
 */
function sendViaClipboard(text, callback) {
    // 创建临时目录和文件
    fs.mkdtemp('/tmp/text_transfer_', (err, tmpDir) => {
        if (err) {
            callback(new Error('无法创建临时目录: ' + err.message));
            return;
        }

        const tmpFile = `${tmpDir}/text.txt`;

        // 以UTF-8编码写入临时文件（关键：确保中文不乱码）
        fs.writeFile(tmpFile, text, { mode: 0o600, encoding: 'utf8' }, (err) => {
            if (err) {
                cleanup();
                callback(new Error('无法写入临时文件: ' + err.message));
                return;
            }

            // 使用xclip将文字复制到剪贴板（指定UTF-8编码）
            const xclip = spawn('xclip', [
                '-selection', 'clipboard',
                '-i',
                '-t', 'text/plain;charset=utf-8'
            ]);

            const inputStream = fs.createReadStream(tmpFile, { encoding: 'utf8' });
            inputStream.pipe(xclip.stdin);

            xclip.on('error', (error) => {
                console.error('xclip错误:', error);
                cleanup();
                callback(new Error('无法发送文字: ' + error.message));
            });

            xclip.on('exit', (code) => {
                if (code !== 0) {
                    cleanup();
                    callback(new Error('无法发送文字: 剪贴板操作失败'));
                    return;
                }

                // 使用Ctrl+V粘贴（模拟用户手动粘贴，100%保真）
                setTimeout(() => {
                    const xdotool = spawn('xdotool', ['key', 'ctrl+v']);
                    xdotool.on('error', (error) => {
                        console.error('xdotool错误:', error);
                        cleanup();
                        callback(new Error('无法发送文字: 粘贴操作失败'));
                    });

                    xdotool.on('exit', (code) => {
                        cleanup();
                        if (code !== 0) {
                            callback(new Error('无法发送文字: 粘贴操作失败'));
                            return;
                        }
                        addHistory(text, 'cursor');
                        callback(null);
                    });
                }, 100); // 等待100ms确保剪贴板就绪
            });
        });

        function cleanup() {
            try {
                if (fs.existsSync(tmpFile)) {
                    fs.unlinkSync(tmpFile);
                }
                if (fs.existsSync(tmpDir)) {
                    fs.rmdirSync(tmpDir);
                }
            } catch (unlinkError) {
                console.error('清理临时文件失败:', unlinkError);
            }
        }
    });
}

/**
 * 发送文字到当前光标位置（统一使用剪贴板方式）
 * @param {string} text - 要发送的文本
 * @param {function} callback - 回调函数
 * @returns {ChildProcess|null} 子进程实例
 */
function sendToCursor(text, callback) {
    // 输入验证
    if (!text || typeof text !== 'string') {
        callback(new Error('请提供有效的文字内容'));
        return null;
    }

    if (text.length > 10000) {
        callback(new Error('文本长度超过限制（最大10000字符）'));
        return null;
    }

    // 运行时检查依赖
    checkDependenciesRuntime().then((available) => {
        if (!available) {
            callback(new Error('缺少依赖工具 xdotool 或 xclip，请安装后重试'));
            return;
        }

        // 统一使用剪贴板方式（完美支持中文、日文、韩文、emoji等所有字符）
        console.log(`📝 准备发送文字 (${text.length}字符): "${text.substring(0, 20)}${text.length > 20 ? '...' : ''}"`);
        sendViaClipboard(text, callback);

    }).catch((error) => {
        callback(new Error('检查依赖失败: ' + error.message));
    });

    return null;
}

/**
 * 尝试发送回车命令
 * @param {function} callback - 回调函数
 */
function trySendEnter(callback) {
    const child = spawn('xdotool', ['key', 'Enter']);
    child.on('error', (err2) => {
        callback(new Error('无法发送回车: ' + err2.message));
    });
    child.on('exit', (code) => {
        if (code !== 0) {
            callback(new Error('无法发送回车: 命令执行失败'));
        } else {
            addHistory('[回车]', 'enter');
            callback(null);
        }
    });
}

/**
 * 发送回车
 * @param {function} callback - 回调函数
 * @returns {ChildProcess|null} 子进程实例
 */
function sendEnterKey(callback) {
    // 运行时检查依赖
    checkDependenciesRuntime().then((available) => {
        if (!available) {
            callback(new Error('缺少依赖工具 xdotool，请安装后重试'));
            return;
        }

        const child = spawn('xdotool', ['key', 'Return']);
        child.on('error', (error) => {
            trySendEnter(callback);
        });
        child.on('exit', (code) => {
            if (code !== 0) {
                trySendEnter(callback);
            } else {
                addHistory('[回车]', 'enter');
                callback(null);
            }
        });
    }).catch((error) => {
        callback(new Error('检查依赖失败: ' + error.message));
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
    parseJSONBody
};