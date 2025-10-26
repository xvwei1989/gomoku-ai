// Web Worker - 并行计算AI最佳移动

// 导入AI算法逻辑
// 由于Web Worker不能直接访问文件系统，我们需要重新定义AI类

// 棋型分数定义
const SCORES = {
    FIVE: 100000,        // 五连
    OPEN_FOUR: 10000,    // 活四
    FOUR: 1000,          // 冲四
    OPEN_THREE: 1000,    // 活三
    THREE: 100,          // 眠三
    OPEN_TWO: 100,       // 活二
    TWO: 10,             // 眠二
    ONE: 1               // 单子
};

class GomokuAIWorker {
    constructor() {
        this.boardSize = 15;
        this.directions = [
            [0, 1],   // 水平
            [1, 0],   // 垂直
            [1, 1],   // 主对角线
            [1, -1]   // 副对角线
        ];
    }

    // 评估整个棋盘局势
    evaluateBoard(board, player) {
        let score = 0;
        const opponent = player === 1 ? 2 : 1;

        // 评估所有可能的五子连线
        for (let row = 0; row < this.boardSize; row++) {
            for (let col = 0; col < this.boardSize; col++) {
                for (const [dx, dy] of this.directions) {
                    score += this.evaluateLine(board, row, col, dx, dy, player);
                    score -= this.evaluateLine(board, row, col, dx, dy, opponent);
                }
            }
        }

        return score;
    }

    // 评估一条线上的棋型
    evaluateLine(board, startRow, startCol, dx, dy, player) {
        // 检查是否在有效范围内
        if (startRow + 4 * dx < 0 || startRow + 4 * dx >= this.boardSize ||
            startCol + 4 * dy < 0 || startCol + 4 * dy >= this.boardSize) {
            return 0;
        }

        let playerCount = 0;
        let emptyCount = 0;
        let opponentCount = 0;

        // 统计五个位置上的棋子
        for (let i = 0; i < 5; i++) {
            const row = startRow + i * dx;
            const col = startCol + i * dy;
            const cell = board[row][col];

            if (cell === player) {
                playerCount++;
            } else if (cell === 0) {
                emptyCount++;
            } else {
                opponentCount++;
            }
        }

        // 如果有对手棋子，这条线价值很低
        if (opponentCount > 0) {
            return 0;
        }

        // 根据棋子数量和空位数量评估
        return this.getPatternScore(playerCount, emptyCount);
    }

    // 根据棋型返回分数
    getPatternScore(playerCount, emptyCount) {
        if (playerCount === 5) return SCORES.FIVE;
        if (playerCount === 4) {
            if (emptyCount === 1) return SCORES.OPEN_FOUR;
            return SCORES.FOUR;
        }
        if (playerCount === 3) {
            if (emptyCount === 2) return SCORES.OPEN_THREE;
            return SCORES.THREE;
        }
        if (playerCount === 2) {
            if (emptyCount === 3) return SCORES.OPEN_TWO;
            return SCORES.TWO;
        }
        if (playerCount === 1) {
            return SCORES.ONE;
        }
        return 0;
    }

    // 检查是否获胜
    checkWin(board, row, col, player) {
        if (board[row][col] !== player) return false;

        for (const [dx, dy] of this.directions) {
            let count = 1;

            // 正方向
            for (let i = 1; i < 5; i++) {
                const newRow = row + i * dx;
                const newCol = col + i * dy;
                if (newRow >= 0 && newRow < this.boardSize &&
                    newCol >= 0 && newCol < this.boardSize &&
                    board[newRow][newCol] === player) {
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
                    board[newRow][newCol] === player) {
                    count++;
                } else {
                    break;
                }
            }

            if (count >= 5) return true;
        }

        return false;
    }

    // 获取所有可能的移动
    getPossibleMoves(board) {
        const moves = [];
        const visited = new Set();

        // 只考虑已有棋子周围的空位
        for (let row = 0; row < this.boardSize; row++) {
            for (let col = 0; col < this.boardSize; col++) {
                if (board[row][col] !== 0) {
                    // 检查周围的空位
                    for (let dr = -2; dr <= 2; dr++) {
                        for (let dc = -2; dc <= 2; dc++) {
                            const newRow = row + dr;
                            const newCol = col + dc;
                            const key = `${newRow},${newCol}`;

                            if (newRow >= 0 && newRow < this.boardSize &&
                                newCol >= 0 && newCol < this.boardSize &&
                                board[newRow][newCol] === 0 &&
                                !visited.has(key)) {
                                visited.add(key);
                                moves.push({ row: newRow, col: newCol });
                            }
                        }
                    }
                }
            }
        }

        // 如果棋盘为空，返回中心位置
        if (moves.length === 0) {
            const center = Math.floor(this.boardSize / 2);
            moves.push({ row: center, col: center });
        }

        return moves;
    }

    // 对移动进行排序以提高剪枝效率
    sortMoves(moves, board, player) {
        return moves.map(move => {
            const score = this.evaluateMove(board, move, player);
            return { ...move, score };
        }).sort((a, b) => b.score - a.score);
    }

    // 快速评估单个移动的重要性
    evaluateMove(board, move, player) {
        let score = 0;
        const opponent = player === 1 ? 2 : 1;

        // 模拟落子
        board[move.row][move.col] = player;
        score += this.evaluateBoard(board, player) * 10; // 进攻分权重
        board[move.row][move.col] = 0;

        // 模拟对手落子
        board[move.row][move.col] = opponent;
        score += this.evaluateBoard(board, opponent) * 9; // 防守分权重
        board[move.row][move.col] = 0;

        return score;
    }

    // 极小化极大算法与Alpha-Beta剪枝
    minimax(board, depth, alpha, beta, maximizingPlayer, player) {
        const opponent = player === 1 ? 2 : 1;

        // 终止条件
        if (depth === 0) {
            return { score: this.evaluateBoard(board, player), move: null };
        }

        // 检查是否有玩家获胜
        for (let row = 0; row < this.boardSize; row++) {
            for (let col = 0; col < this.boardSize; col++) {
                if (board[row][col] !== 0) {
                    if (this.checkWin(board, row, col, player)) {
                        return { score: 1000000 + depth, move: null };
                    }
                    if (this.checkWin(board, row, col, opponent)) {
                        return { score: -1000000 - depth, move: null };
                    }
                }
            }
        }

        // 获取可能的移动
        let possibleMoves = this.getPossibleMoves(board);
        if (possibleMoves.length === 0) {
            return { score: 0, move: null };
        }

        // 限制搜索的移动数量以提高性能
        if (possibleMoves.length > 15) {
            possibleMoves = this.sortMoves(possibleMoves, board, player).slice(0, 15);
        }

        let bestMove = null;

        if (maximizingPlayer) {
            let maxEval = -Infinity;
            for (const move of possibleMoves) {
                board[move.row][move.col] = player;
                const evalResult = this.minimax(board, depth - 1, alpha, beta, false, player);
                board[move.row][move.col] = 0;

                if (evalResult.score > maxEval) {
                    maxEval = evalResult.score;
                    bestMove = move;
                }

                alpha = Math.max(alpha, evalResult.score);
                if (beta <= alpha) {
                    break; // Alpha-Beta剪枝
                }
            }
            return { score: maxEval, move: bestMove };
        } else {
            let minEval = Infinity;
            for (const move of possibleMoves) {
                board[move.row][move.col] = opponent;
                const evalResult = this.minimax(board, depth - 1, alpha, beta, true, player);
                board[move.row][move.col] = 0;

                if (evalResult.score < minEval) {
                    minEval = evalResult.score;
                    bestMove = move;
                }

                beta = Math.min(beta, evalResult.score);
                if (beta <= alpha) {
                    break; // Alpha-Beta剪枝
                }
            }
            return { score: minEval, move: bestMove };
        }
    }

    // 获取最佳移动
    getBestMove(board, player, depth = 3) {
        const result = this.minimax(board, depth, -Infinity, Infinity, true, player);
        return result.move;
    }
}

// 创建AI实例
const ai = new GomokuAIWorker();

// 监听来自主线程的消息
self.addEventListener('message', function(e) {
    const { board, player, depth, moveHistory } = e.data;

    // 复制棋盘以避免修改原始数据
    const boardCopy = board.map(row => [...row]);

    // 计算最佳移动
    const bestMove = ai.getBestMove(boardCopy, player, depth);

    // 发送结果回主线程
    self.postMessage(bestMove);
});

// 监听错误
self.addEventListener('error', function(e) {
    console.error('Worker错误:', e);
    self.postMessage(null);
});