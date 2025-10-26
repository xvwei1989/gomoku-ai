class Gomoku {
    constructor() {
        this.canvas = document.getElementById('game-board');
        this.ctx = this.canvas.getContext('2d');
        this.cellSize = 30;
        this.boardSize = 15;
        this.boardPadding = 30;
        this.canvasSize = this.cellSize * (this.boardSize - 1) + this.boardPadding * 2;

        this.canvas.width = this.canvasSize;
        this.canvas.height = this.canvasSize;

        this.board = Array(this.boardSize).fill().map(() => Array(this.boardSize).fill(0));
        this.currentPlayer = 1; // 1: 黑棋(玩家), 2: 白棋(AI)
        this.gameOver = false;
        this.moveHistory = [];
        this.thinking = false;
        this.thinkingStartTime = 0;

        // 游戏统计
        this.stats = {
            totalGames: 0,
            playerWins: 0,
            aiWins: 0
        };

        this.initializeEventListeners();
        this.drawBoard();
        this.updateDisplay();
    }

    initializeEventListeners() {
        this.canvas.addEventListener('click', (e) => this.handleClick(e));

        document.getElementById('new-game').addEventListener('click', () => this.newGame());
        document.getElementById('undo').addEventListener('click', () => this.undoMove());
        document.getElementById('difficulty').addEventListener('change', () => this.updateDifficulty());
    }

    handleClick(event) {
        if (this.gameOver || this.currentPlayer !== 1 || this.thinking) return;

        const rect = this.canvas.getBoundingClientRect();
        const x = event.clientX - rect.left;
        const y = event.clientY - rect.top;

        const col = Math.round((x - this.boardPadding) / this.cellSize);
        const row = Math.round((y - this.boardPadding) / this.cellSize);

        if (col >= 0 && col < this.boardSize && row >= 0 && row < this.boardSize && this.board[row][col] === 0) {
            this.makeMove(row, col);
        }
    }

    makeMove(row, col) {
        this.board[row][col] = this.currentPlayer;
        this.moveHistory.push({ row, col, player: this.currentPlayer });

        this.drawPiece(row, col, this.currentPlayer);

        if (this.checkWin(row, col)) {
            this.endGame(this.currentPlayer);
            return;
        }

        if (this.moveHistory.length === this.boardSize * this.boardSize) {
            this.endGame(0); // 平局
            return;
        }

        this.currentPlayer = this.currentPlayer === 1 ? 2 : 1;
        this.updateDisplay();

        // AI回合
        if (this.currentPlayer === 2 && !this.gameOver) {
            this.aiMove();
        }
    }

    async aiMove() {
        this.thinking = true;
        this.thinkingStartTime = Date.now();
        this.updateDisplay();

        const difficulty = parseInt(document.getElementById('difficulty').value);

        // 使用Web Worker进行并行计算
        const bestMove = await this.getBestMove(difficulty);

        if (bestMove && !this.gameOver) {
            this.makeMove(bestMove.row, bestMove.col);
        }

        this.thinking = false;
        this.updateDisplay();
    }

    async getBestMove(difficulty) {
        return new Promise((resolve) => {
            // 创建Web Worker
            const worker = new Worker('worker.js');

            // 设置搜索深度根据难度
            const depths = { 1: 2, 2: 3, 3: 4, 4: 5 };
            const depth = depths[difficulty] || 3;

            // 发送棋盘状态给Worker
            worker.postMessage({
                board: this.board,
                player: 2,
                depth: depth,
                moveHistory: this.moveHistory
            });

            // 接收Worker计算结果
            worker.onmessage = (e) => {
                resolve(e.data);
                worker.terminate();
            };

            // 错误处理
            worker.onerror = (error) => {
                console.error('Worker错误:', error);
                // 降级到主线程计算
                resolve(this.fallbackMove());
                worker.terminate();
            };

            // 设置超时
            setTimeout(() => {
                resolve(this.fallbackMove());
                worker.terminate();
            }, 10000); // 10秒超时
        });
    }

    fallbackMove() {
        // 简单的备用AI策略
        const emptyCells = [];
        for (let row = 0; row < this.boardSize; row++) {
            for (let col = 0; col < this.boardSize; col++) {
                if (this.board[row][col] === 0) {
                    emptyCells.push({ row, col });
                }
            }
        }

        if (emptyCells.length === 0) return null;

        // 优先选择中心区域
        const center = Math.floor(this.boardSize / 2);
        emptyCells.sort((a, b) => {
            const distA = Math.abs(a.row - center) + Math.abs(a.col - center);
            const distB = Math.abs(b.row - center) + Math.abs(b.col - center);
            return distA - distB;
        });

        return emptyCells[0];
    }

    checkWin(row, col) {
        const player = this.board[row][col];
        if (player === 0) return false;

        // 四个方向：水平、垂直、对角线1、对角线2
        const directions = [
            [0, 1], [1, 0], [1, 1], [1, -1]
        ];

        for (const [dx, dy] of directions) {
            let count = 1;

            // 正方向
            for (let i = 1; i < 5; i++) {
                const newRow = row + i * dx;
                const newCol = col + i * dy;
                if (newRow >= 0 && newRow < this.boardSize &&
                    newCol >= 0 && newCol < this.boardSize &&
                    this.board[newRow][newCol] === player) {
                    count++;
                } else {
                    break;
                }
            }

            // 反方向
            for (let i = 1; i < 5; i++) {
                const newRow = row - i * dx;
                const newCol = col - i * dy;
                if (newRow >= 0 && newRow < this.boardSize &&
                    newCol >= 0 && newCol < this.boardSize &&
                    this.board[newRow][newCol] === player) {
                    count++;
                } else {
                    break;
                }
            }

            if (count >= 5) return true;
        }

        return false;
    }

    drawBoard() {
        this.ctx.clearRect(0, 0, this.canvasSize, this.canvasSize);

        // 绘制背景
        this.ctx.fillStyle = '#f4e4c1';
        this.ctx.fillRect(0, 0, this.canvasSize, this.canvasSize);

        // 绘制网格线
        this.ctx.strokeStyle = '#8b4513';
        this.ctx.lineWidth = 1;

        for (let i = 0; i < this.boardSize; i++) {
            // 水平线
            this.ctx.beginPath();
            this.ctx.moveTo(this.boardPadding, this.boardPadding + i * this.cellSize);
            this.ctx.lineTo(this.canvasSize - this.boardPadding, this.boardPadding + i * this.cellSize);
            this.ctx.stroke();

            // 垂直线
            this.ctx.beginPath();
            this.ctx.moveTo(this.boardPadding + i * this.cellSize, this.boardPadding);
            this.ctx.lineTo(this.boardPadding + i * this.cellSize, this.canvasSize - this.boardPadding);
            this.ctx.stroke();
        }

        // 绘制星位
        const starPoints = [3, 7, 11];
        this.ctx.fillStyle = '#8b4513';

        for (const row of starPoints) {
            for (const col of starPoints) {
                if ((row === 7 && col === 7) ||
                    (row === 3 && col === 3) ||
                    (row === 3 && col === 11) ||
                    (row === 11 && col === 3) ||
                    (row === 11 && col === 11)) {
                    this.ctx.beginPath();
                    this.ctx.arc(
                        this.boardPadding + col * this.cellSize,
                        this.boardPadding + row * this.cellSize,
                        4, 0, Math.PI * 2
                    );
                    this.ctx.fill();
                }
            }
        }
    }

    drawPiece(row, col, player) {
        const x = this.boardPadding + col * this.cellSize;
        const y = this.boardPadding + row * this.cellSize;
        const radius = this.cellSize * 0.4;

        this.ctx.beginPath();
        this.ctx.arc(x, y, radius, 0, Math.PI * 2);

        if (player === 1) {
            // 黑棋
            this.ctx.fillStyle = '#000';
            this.ctx.fill();
            this.ctx.strokeStyle = '#333';
            this.ctx.lineWidth = 1;
            this.ctx.stroke();
        } else {
            // 白棋
            this.ctx.fillStyle = '#fff';
            this.ctx.fill();
            this.ctx.strokeStyle = '#000';
            this.ctx.lineWidth = 1;
            this.ctx.stroke();
        }

        // 标记最后一手
        if (this.moveHistory.length > 0) {
            const lastMove = this.moveHistory[this.moveHistory.length - 1];
            if (lastMove.row === row && lastMove.col === col) {
                this.ctx.beginPath();
                this.ctx.arc(x, y, radius * 0.3, 0, Math.PI * 2);
                this.ctx.strokeStyle = player === 1 ? '#fff' : '#000';
                this.ctx.lineWidth = 2;
                this.ctx.stroke();
            }
        }
    }

    redrawBoard() {
        this.drawBoard();
        for (let row = 0; row < this.boardSize; row++) {
            for (let col = 0; col < this.boardSize; col++) {
                if (this.board[row][col] !== 0) {
                    this.drawPiece(row, col, this.board[row][col]);
                }
            }
        }
    }

    undoMove() {
        if (this.moveHistory.length < 2 || this.gameOver || this.thinking) return;

        // 撤销AI和玩家的最后一步
        for (let i = 0; i < 2 && this.moveHistory.length > 0; i++) {
            const lastMove = this.moveHistory.pop();
            this.board[lastMove.row][lastMove.col] = 0;
        }

        this.currentPlayer = 1; // 玩家回合
        this.redrawBoard();
        this.updateDisplay();
    }

    newGame() {
        this.board = Array(this.boardSize).fill().map(() => Array(this.boardSize).fill(0));
        this.currentPlayer = 1;
        this.gameOver = false;
        this.moveHistory = [];
        this.thinking = false;
        this.drawBoard();
        this.updateDisplay();
        this.hideMessage();
    }

    endGame(winner) {
        this.gameOver = true;
        this.stats.totalGames++;

        let message;
        if (winner === 0) {
            message = '平局！';
        } else if (winner === 1) {
            message = '恭喜你赢了！';
            this.stats.playerWins++;
        } else {
            message = 'AI获胜！';
            this.stats.aiWins++;
        }

        this.updateStats();
        this.showMessage(message);
    }

    showMessage(text) {
        const messageEl = document.getElementById('game-message');
        messageEl.textContent = text;
        messageEl.style.display = 'block';
    }

    hideMessage() {
        const messageEl = document.getElementById('game-message');
        messageEl.style.display = 'none';
    }

    updateDisplay() {
        const playerText = this.currentPlayer === 1 ? '黑棋（你）' : '白棋（AI）';
        document.getElementById('current-player').textContent = playerText;

        if (this.thinking) {
            const elapsed = ((Date.now() - this.thinkingStartTime) / 1000).toFixed(1);
            document.getElementById('thinking-time').textContent = elapsed;
            document.getElementById('undo').disabled = true;
        } else {
            document.getElementById('thinking-time').textContent = '0';
            document.getElementById('undo').disabled = this.moveHistory.length < 2 || this.gameOver;
        }

        document.getElementById('new-game').disabled = this.thinking;
    }

    updateStats() {
        document.getElementById('total-games').textContent = this.stats.totalGames;
        document.getElementById('player-wins').textContent = this.stats.playerWins;
        document.getElementById('ai-wins').textContent = this.stats.aiWins;
    }

    updateDifficulty() {
        if (!this.gameOver && this.currentPlayer === 2) {
            // 如果正在AI回合，重新开始计算
            this.newGame();
        }
    }
}

// 初始化游戏
document.addEventListener('DOMContentLoaded', () => {
    const game = new Gomoku();

    // 定期更新思考时间
    setInterval(() => {
        if (game.thinking) {
            game.updateDisplay();
        }
    }, 100);
});