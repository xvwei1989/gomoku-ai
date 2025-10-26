// 简单的测试脚本，用于验证AI算法
// 在浏览器控制台中运行

function testAI() {
    console.log("开始测试五子棋AI...");

    // 创建测试棋盘
    const testBoard = Array(15).fill().map(() => Array(15).fill(0));

    // 测试1: 空棋盘评估
    console.log("测试1: 空棋盘评估");
    const ai = new GomokuAI();
    const emptyScore = ai.evaluateBoard(testBoard, 1);
    console.log("空棋盘分数:", emptyScore);

    // 测试2: 简单棋型评估
    console.log("测试2: 简单棋型评估");
    testBoard[7][7] = 1; // 中心放置黑棋
    testBoard[7][8] = 1; // 右边放置黑棋
    testBoard[7][9] = 1; // 再右边放置黑棋

    const threeInRowScore = ai.evaluateBoard(testBoard, 1);
    console.log("三子连珠分数:", threeInRowScore);

    // 测试3: 获取可能移动
    console.log("测试3: 获取可能移动");
    const possibleMoves = ai.getPossibleMoves(testBoard);
    console.log("可能的移动数量:", possibleMoves.length);
    console.log("前5个可能的移动:", possibleMoves.slice(0, 5));

    // 测试4: 获取最佳移动
    console.log("测试4: 获取最佳移动");
    const bestMove = ai.getBestMove(testBoard, 2, 2); // AI寻找最佳移动
    console.log("AI最佳移动:", bestMove);

    // 测试5: 检查获胜条件
    console.log("测试5: 检查获胜条件");

    // 创建一个五连的棋局
    const winBoard = Array(15).fill().map(() => Array(15).fill(0));
    for (let i = 0; i < 5; i++) {
        winBoard[7][7 + i] = 1;
    }

    const hasWon = ai.checkWin(winBoard, 7, 9, 1);
    console.log("检查获胜:", hasWon);

    console.log("AI测试完成！");
}

// 运行测试
// testAI();