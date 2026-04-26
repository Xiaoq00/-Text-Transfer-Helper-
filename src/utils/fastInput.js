const { spawn } = require('child_process');
const path = require('path');
const fs = require('fs');

// 独立的日志函数，避免循环依赖
const LOG_FILE = path.join(__dirname, '..', '..', 'send_log.txt');
function writeLog(message) {
    const timestamp = new Date().toLocaleString('zh-CN');
    const logLine = `[${timestamp}] ${message}\n`;
    fs.appendFile(LOG_FILE, logLine, 'utf8', (err) => {
        if (err) console.error('写入日志失败:', err);
    });
    console.log(logLine.trim());
}

/**
 * 快速输入模块 - 使用PowerShell进程池优化
 * 方案二：PowerShell进程池 - 保持进程常驻，避免重复启动
 */

class FastInputManager {
    constructor() {
        this.psProcess = null;
        this.isReady = false;
        this.commandQueue = [];
        this.currentCommand = null;
        this.initPromise = null;
    }

    /**
     * 初始化PowerShell进程池
     */
    async init() {
        if (this.initPromise) {
            return this.initPromise;
        }
        if (this.psProcess && this.isReady) {
            return;
        }
        this.initPromise = this.doInit();
        try {
            await this.initPromise;
        } finally {
            this.initPromise = null;
        }
    }

    async doInit() {
        writeLog('[FastInput] 初始化PowerShell进程池...');

        // 使用更简单可靠的初始化脚本
        const initScript = `
Add-Type -AssemblyName System.Windows.Forms
Write-Host "PS_READY"
while ($true) {
    $cmd = [Console]::In.ReadLine()
    if ($cmd -eq $null -or $cmd -eq "EXIT") { break }
    try {
        Invoke-Expression $cmd
        Write-Host "CMD_OK"
    } catch {
        Write-Host "CMD_ERROR: $_"
    }
}
`;

        this.psProcess = spawn('powershell.exe', [
            '-NoProfile',
            '-NonInteractive',
            '-ExecutionPolicy', 'Bypass',
            '-Command', initScript
        ], {
            windowsHide: true,
            stdio: ['pipe', 'pipe', 'pipe']
        });

        this.psProcess.stdout.on('data', (data) => {
            const lines = data.toString('utf8').split('\n');
            for (const line of lines) {
                const output = line.trim();
                if (output === 'PS_READY') {
                    this.isReady = true;
                    writeLog('[FastInput] PowerShell进程池已就绪');
                    this.processQueue();
                } else if (output === 'CMD_OK') {
                    if (this.currentCommand) {
                        this.currentCommand.resolve();
                        this.currentCommand = null;
                    }
                    this.processQueue();
                } else if (output.startsWith('CMD_ERROR:')) {
                    if (this.currentCommand) {
                        this.currentCommand.reject(new Error(output.substring(10)));
                        this.currentCommand = null;
                    }
                    this.processQueue();
                }
            }
        });

        this.psProcess.stderr.on('data', (data) => {
            const error = data.toString('utf8').trim();
            if (error) writeLog(`[FastInput] PowerShell错误: ${error}`);
            if (this.currentCommand) {
                this.currentCommand.reject(new Error(error));
                this.currentCommand = null;
            }
        });

        this.psProcess.on('error', (error) => {
            writeLog(`[FastInput] 进程错误: ${error.message}`);
            this.isReady = false;
        });

        this.psProcess.on('close', (code) => {
            writeLog(`[FastInput] 进程已退出，代码: ${code}`);
            this.isReady = false;
            this.psProcess = null;
        });

        await new Promise((resolve, reject) => {
            const timeout = setTimeout(() => {
                reject(new Error('PowerShell进程池初始化超时'));
            }, 10000);

            const checkReady = setInterval(() => {
                if (this.isReady) {
                    clearTimeout(timeout);
                    clearInterval(checkReady);
                    resolve();
                }
            }, 100);
        });
    }

    processQueue() {
        if (this.commandQueue.length === 0 || this.currentCommand) {
            return;
        }
        this.currentCommand = this.commandQueue.shift();
        const cmd = this.currentCommand.command;
        try {
            this.psProcess.stdin.write(cmd + '\n');
        } catch (error) {
            this.currentCommand.reject(error);
            this.currentCommand = null;
            this.processQueue();
        }
    }

    async executeCommand(command) {
        await this.init();
        return new Promise((resolve, reject) => {
            this.commandQueue.push({ command, resolve, reject });
            this.processQueue();
        });
    }

    /**
     * 使用剪贴板发送文本
     */
    async sendViaClipboardOptimized(text) {
        const base64Text = Buffer.from(text, 'utf8').toString('base64');
        
        // 使用更简单的方式，避免Here-String问题
        const command = `[System.Windows.Forms.Clipboard]::SetText([System.Text.Encoding]::UTF8.GetString([System.Convert]::FromBase64String('${base64Text}'))); [System.Windows.Forms.SendKeys]::SendWait('^v'); Start-Sleep -Milliseconds 100`;

        writeLog(`[FastInput] 剪贴板输入: "${text.substring(0, 20)}${text.length > 20 ? '...' : ''}" (${text.length}字符)`);
        await this.executeCommand(command);
    }

    async sendText(text) {
        const startTime = Date.now();
        try {
            await this.sendViaClipboardOptimized(text);
            const duration = Date.now() - startTime;
            writeLog(`[FastInput] 发送完成，耗时: ${duration}ms`);
            return { success: true, duration };
        } catch (error) {
            const duration = Date.now() - startTime;
            writeLog(`[FastInput] 发送失败，耗时: ${duration}ms, 错误: ${error.message}`);
            throw error;
        }
    }

    async sendEnter() {
        const startTime = Date.now();
        const command = `[System.Windows.Forms.SendKeys]::SendWait('{ENTER}'); Start-Sleep -Milliseconds 50`;
        try {
            await this.executeCommand(command);
            const duration = Date.now() - startTime;
            writeLog(`[FastInput] 回车发送完成，耗时: ${duration}ms`);
            return { success: true, duration };
        } catch (error) {
            const duration = Date.now() - startTime;
            writeLog(`[FastInput] 回车发送失败，耗时: ${duration}ms, 错误: ${error.message}`);
            throw error;
        }
    }

    destroy() {
        if (this.psProcess) {
            try {
                this.psProcess.stdin.write('EXIT\n');
                setTimeout(() => {
                    if (this.psProcess && !this.psProcess.killed) {
                        this.psProcess.kill();
                    }
                }, 500);
            } catch (error) {
                writeLog(`[FastInput] 销毁进程池错误: ${error.message}`);
            }
            this.psProcess = null;
            this.isReady = false;
        }
    }
}

const fastInputManager = new FastInputManager();

module.exports = { fastInputManager, FastInputManager };
