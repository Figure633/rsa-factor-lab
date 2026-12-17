"""Regenerate a standalone fallback from current, verified teaching runs."""
import json
from pathlib import Path

from factorlab.runner import run_factor
from factorlab.lesson import explain

ROOT = Path(__file__).resolve().parent
STATIC = ROOT / "static"
SAMPLES = {"fermat":[203,221],"trial":[203,221],"rho":[8051],"pminus1":[299],
           "pplus1":[299],"ecm":[10403],"qs":[24961],
           "adaptive":[1000036000099],"round_robin":[8051]}


def collect():
    records = {}
    for alg, inputs in SAMPLES.items():
        for n in inputs:
            result = run_factor(n, alg, 3, 50000, 42, "sampled",
                                params={"B1":30,"curves":12,"brent":True})
            if not result["verified"]:
                raise RuntimeError(f"Unverified example {alg}/{n}")
            key = f"{alg}-{n}"
            lesson = explain(result)
            # Keep event evidence and just the trace records the lesson links to.
            ids = {e["op_id"] for e in result["events"]}
            result["trace"] = [r for r in result["trace"] if r["op_id"] in ids]
            result["trace_dropped"] = result["metrics"]["operations"] - len(result["trace"])
            result["trace_truncated"] = result["trace_dropped"] > 0
            records[key] = dict(id=key,status="completed",result=result,lesson=lesson,
                                source="Offline replay, trace limited to linked operations")
    return records


def build():
    def read(name):
        return (STATIC / name).read_text(encoding="utf-8")
    original = read("index.html")
    content = original[original.index('<section class="page active" id="page-learn"'):original.index('<section class="page" id="page-single"')]
    content = content.replace('id="learn-n"', 'id="learn-n" readonly').replace("运行四次实验","查看四次记录").replace("查看原始记录 ↗","导出事件记录 ↓")
    content = content.replace("运行推演","重新回放").replace("用 203 和 221 分别跑两种方法。","以下为 203 和 221 的四次实测记录。")
    archive = json.dumps(collect(), ensure_ascii=False, separators=(",", ":")).replace("<", r"\u003c")
    html = """<!doctype html><html lang="zh-CN"><meta charset="utf-8">
    <meta name="viewport" content="width=device-width, initial-scale=1">
    <title>FactorLab · 离线教学回放</title><style>""" + read("styles.css") + read("lesson.css") + """
    .offline-header{background:#102f3c;color:#dcfff0;text-align:center;padding:9px;font-size:14px}
    #learn-n{background:#f1f6f4}#learn-form .lesson-input{background:#f1f6f4}
    </style><body><div class="offline-header">FactorLab　 /　离线回放　·　仅播放已验证样本。自定义输入请启动完整版。</div>
    <main>""" + content + "</main><script>" + read("motion.js") + "\n" + read("lesson.js") + """
    const archive = """ + archive + """;
    const $ = id=>document.getElementById(id);
    function esc(s){ const el=document.createElement('span');el.textContent=s;return el.innerHTML.replaceAll('"','&quot;'); }
    function openSource(id){
      const a=document.createElement('a');
      const url=URL.createObjectURL(new Blob([JSON.stringify(archive[id],null,2)],{type:'application/json'}));
      a.href=url;a.download=id+'.json';a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);
    }
    createClassroom({$,esc,archive,openSource,switchPage:()=>{}}).onPage('learn');
    </script></body></html>"""
    (ROOT / "离线教学回放.html").write_text(html, encoding="utf-8")


if __name__ == "__main__":
    build()

