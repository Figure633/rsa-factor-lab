# 交付验收记录

## 2.1 版验收

新增动画操作数核对和大整数精度测试，当前版本测试记录见 [test_results.txt](test_results.txt)。回放动画检查覆盖暂停、重播、倍速、投影与窄屏布局，并在离线实测记录的全部讲解步骤上检查关键帧绘制。

## 2.0 版验收

Windows，Python 3.14.0，python-int 后端。运行 `python -m unittest discover -s tests -v`，58 项测试通过，全量记录见 [test_results.txt](test_results.txt)。本轮未重测 GMP 后端。

- Chrome 浏览器使用 1366 × 768 窗口测试七种算法和两种调度、伪代码、回退、自动播放、选择速度、按键、投影、随堂题、运算链接、下载、历史重开，以及素数、偶数、超预算和超出 JavaScript 安全整数范围的输入。390 × 844 窗口核查了移动布局。
- Edge 离线环境直接打开单文件回放，验证七种算法和两种调度、提问、对照表行回放和事件导出。
- [单步演示](screenshots/07-lesson.png)、[投影](screenshots/08-project.png)、[公约数判断](screenshots/09-gcd.png)、[奇偶消元](screenshots/10-parity.png)、[同位宽对照](screenshots/11-pair.png)、[手机布局](screenshots/12-phone.png)、[随堂提问](screenshots/13-quiz.png)、[展开复核](screenshots/14-proof.png) 均来自新版页面。01 至 06 为原版截图。

## 1.0 历史验收

验收日期：2026-10-22。源码版本：1.0.0。

## 自动化验证

同一套 48 项 `unittest` 在以下两种后端中均通过：

- Windows / Python 3.11.9，未安装必需第三方依赖，使用 Python 任意精度整数。
- Windows / Python 3.11.9，额外安装 gmpy2 2.3.2，使用 GMP 加速后端。

测试覆盖七算法真实因子、Lucas 序列、Tonelli–Shanks、椭圆曲线加法与不可逆分母、QS 多关系消元与平方同余、输入校验、预算/取消、计数/轨迹链接、种子路径复现、样本生成、删失统计、外推溢出、Wiener 精确验证、HTTP 导出与持久化，以及排队取消和批量最后一次运行取消的回归场景。

命令：

```console
python -m unittest discover -s tests -v
```

本记录不等于形式化正确性证明。`cross_validate.py` 的进程启动、捕获和超时测试使用独立的 Python 子进程验证；没有把它写成实际 PARI/GP 或 yafu 分解验证。

## 浏览器操作验收

使用本机 Chrome 的独立无头测试上下文验证以下真实服务流程，未捕获 JavaScript 运行错误或控制台错误：

1. 输入 1022117，ρ 恢复 1009 与 1013，浏览器用 BigInt 再验乘积。
2. ECM 显示真实曲线/阶段事件，QS 在 5104789、B1=100 上恢复 1091 与 4679。
3. QS 显示真实关系与 GF(2) 消元奇偶矩阵，滑块从末尾回到开头时矩阵单元由 408 个变为 0 个，播放可继续推进。
4. 对 3233、2867 检出共享非平凡因子及核验证据。
5. 页面批量任务完成 8 次运行，显示统计表与两张测量图。
6. 历史任务可以重新打开；单次 JSON/CSV/JSONL/HTML 导出在服务测试中验证。
7. 1440 像素桌面与 390 像素手机宽度检查；填充 QS 矩阵后的页面宽度为 390 像素，矩阵在容器内滚动。

实际界面截图位于 `docs/screenshots/`。验收截图中的耗时只代表截图时那一次执行。

## 随包数据与限制

`examples/sample_experiments.json` / CSV 保存 378 次短预算实验；`examples/ablation_metering.json` 保存 50 次计量/Brent 消融。数据解释见 `measured_results.md`，复现命令见 README。机器负载和计时截断可能改变重跑耗时与成功数量。

ECM、p±1 仅实现阶段一，QS 为基础单多项式教学实现。输入范围支持 64–160 位样本，但不保证任意 160 位平衡半素数在本机预算内完成。外推只展示统计模型的局限，不作为实际 RSA 安全等级结论。外部 PARI/GP、yafu 尚未安装和实测，交付的是可选核验入口。
