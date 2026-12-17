# 平台演示与实验资料

完整版和离线回放均先展示算法思路与手算例子，点「开始逐步演示」进入动画。以下截图记录了进入推演后的页面，时间数据仅对应截图时的运行。

- [单步推演](screenshots/07-lesson.png) · [投影](screenshots/08-project.png) · [手机布局](screenshots/12-phone.png)
- [公约数判断](screenshots/09-gcd.png) · [奇偶消元](screenshots/10-parity.png) · [分解验算](screenshots/13-factor.png) · [展开复核](screenshots/14-proof.png)
- [同位宽对照](screenshots/11-pair.png) · [风险评估](screenshots/04-audit.png) · [批量实验](screenshots/05-batch.png)

## 随包数据与限制

`examples/sample_experiments.json` / CSV 保存 378 次短预算实验；`examples/ablation_metering.json` 保存 50 次计量/Brent 消融。数据解释见 `measured_results.md`，复现命令见 README。机器负载和计时截断可能改变重跑耗时与成功数量。

ECM、p±1 仅实现阶段一，QS 为基础单多项式教学实现。输入范围支持 64–160 位样本，但不保证任意 160 位平衡半素数在本机预算内完成。外推只展示统计模型的局限，不作为实际 RSA 安全等级结论。外部 PARI/GP、yafu 尚未安装和实测，交付的是可选核验入口。
