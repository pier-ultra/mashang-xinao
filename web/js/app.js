/* ============================================================
 * 码上信奥 - 在线 C++ 运行器 - 页面主逻辑（手写源码）
 *
 * 结构一览：
 *   1. DOM 引用与 Ace 编辑器初始化
 *   2. 输出 / 状态栏 辅助函数
 *   3. 运行：JSCPP.run(code, input, config) 同步执行
 *   4. 调试：JSCPP.run(code, input, {debug:true}) 返回调试器
 *      - 下一步 = dbg.next()      继续到结束 = dbg.continue()
 *      - 当前行 = dbg.nextNode().sLine   变量 = dbg.variable()
 *   5. 文件功能：示例 / 快速保存 / 打开 / 下载
 * ============================================================ */
(function () {
	"use strict";

	/* ---------- 1. DOM 引用与编辑器 ---------- */

	const $ = (id) => document.getElementById(id);
	const editorEl   = $("editor");
	const stdinEl    = $("stdin");
	const stdoutEl   = $("stdout");
	const statusEl   = $("status");
	const varsPanel  = $("vars-panel");
	const varsBody   = $("vars-table").querySelector("tbody");

	// 结果弹窗 & toast
	const modalMask  = $("modal-mask");
	const resultBody = $("result-body");
	const resultMeta = $("result-meta");
	const resultBadge = $("result-badge");
	const toastEl    = $("toast");

	const btnRun      = $("btn-run");
	const btnDebug    = $("btn-debug");
	const btnStep     = $("btn-step");
	const btnContinue = $("btn-continue");
	const btnStop     = $("btn-stop");

	// Ace 编辑器：C++ 语法高亮 + 深色主题 + 自动补全
	const editor = ace.edit("editor");
	editor.session.setMode("ace/mode/c_cpp");
	editor.setTheme("ace/theme/monokai");
	editor.setOptions({
		fontSize: "14px",
		showPrintMargin: false,
		tabSize: 4,
		enableBasicAutocompletion: true,
		enableSnippets: true,
		enableLiveAutocompletion: true
	});
	const Range = ace.require("ace/range").Range;

	/* ---------- 2. 输出 / 状态栏 ---------- */

	function print(s) {
		stdoutEl.textContent += s;
		stdoutEl.scrollTop = stdoutEl.scrollHeight;   // 自动滚到底部
	}

	function setStatus(msg, cls) {
		statusEl.textContent = msg;
		statusEl.className = cls || "";
	}

	function resetOutput() {
		stdoutEl.textContent = "";
	}

	// 轻提示：底部中央弹出，2 秒后自动消失（不打断操作）
	let toastTimer = null;
	function toast(msg, isOk, ms) {
		clearTimeout(toastTimer);
		toastEl.textContent = msg;
		toastEl.className = isOk ? "toast-ok" : "";
		toastEl.hidden = false;
		toastTimer = setTimeout(() => { toastEl.hidden = true; }, ms || 2000);
	}

	/* ---------- 2.5 运行结果弹窗 ---------- */

	// 点「运行」后自动弹出，让结果直接出现在眼前，不用去找输出面板
	function showResult(body, isError, meta) {
		resultBody.textContent = body;
		resultBody.className = isError ? "is-error" : "";
		resultMeta.textContent = meta;
		resultBadge.textContent = isError ? "出错" : "成功";
		resultBadge.className = "badge " + (isError ? "badge-err" : "badge-ok");
		modalMask.hidden = false;
	}

	function closeResult() {
		modalMask.hidden = true;
	}

	/* ---------- 2.8 常见报错的人话提示 ---------- */

	// 保留原英文报错，末尾追加中文提示（与小程序「马上小信奥」同一套）
	function hintFor(msg) {
		if (msg.indexOf("method main is not defined") !== -1) {
			return "程序要有一个 main() 函数哦：int main() { ... return 0; }";
		}
		let m = msg.match(/variable (cout|cin|endl) does not exist/);
		if (m) {
			return "别忘了开头写 #include <iostream> 和 using namespace std;";
		}
		m = msg.match(/variable (\w+) does not exist/);
		if (m) {
			return "变量 \"" + m[1] + "\" 还没定义：检查是不是拼错了，或忘了先声明";
		}
		m = msg.match(/method (\w+) is not defined/);
		if (m) {
			return "函数 \"" + m[1] + "\" 还没定义：检查是不是拼错了";
		}
		let lm = msg.match(/cannot find library: (\S+)/);
		if (lm) {
			return "头文件 \"" + lm[1] + "\" 找不到，常用的是 #include <iostream>";
		}
		if (msg.indexOf("Time limit exceeded") !== -1) {
			return "程序可能停不下来（死循环），检查一下循环条件哦";
		}
		if (/Expected [\s\S]*?";"/.test(msg) || msg.indexOf("Expected ';'") !== -1) {
			return "是不是漏了分号 ; ？";
		}
		lm = msg.match(/line (\d+) \(column \d+\)/);
		if (msg.indexOf("Parsing Failure") !== -1 && lm) {
			return "第 " + lm[1] + " 行附近有写错的地方，检查括号、引号是否配对";
		}
		if (msg.indexOf("Preprocessing Failure") !== -1) {
			return "预处理阶段出错，检查 #include 行和宏定义的写法";
		}
		return "";
	}

	function errMsg(err) {
		const m = err && err.message ? err.message : String(err);
		const h = hintFor(m);
		return h ? m + "\n提示：" + h : m;
	}

	/* ---------- 3. 运行（一次性跑完） ---------- */

	function runProgram() {
		const code = editor.getValue();
		const input = stdinEl.value;

		// 中文字符常量预检：'中' 这类单引号写法超出 char（1 字节）范围，运行必报 overflow
		const badChars = [];
		const reCharLit = /'([^'\\\n])'/g;
		let m;
		while ((m = reCharLit.exec(code)) !== null && badChars.length < 3) {
			if (m[1].charCodeAt(0) > 0x7f) { badChars.push(m[1]); }
		}
		if (badChars.length > 0) {
			toast("提示：" + badChars.join("、") + " 是多字节字符，char 只有一个字节装不下。"
				+ "中文字符串请写在双引号里配合 string 使用，否则运行会报 overflow。", false, 5000);
		}

		resetOutput();
		let programOutput = "";   // 单独收集程序本身的输出（弹窗里用，不含退出信息）
		const t0 = performance.now();
		try {
			// stdio.write：C++ 的 cout 每输出一段就会回调一次
			// 输入直接作为第二个参数传入，cin 初始化时会一次性取走
			// maxTimeout：普通模式下的死循环保护，超过 10 秒强制中断
			const exitCode = JSCPP.run(code, input, {
				stdio: {
					write: (s) => { programOutput += s; print(s); }
				},
				maxTimeout: 10000
			});
			const ms = Math.round(performance.now() - t0);
			print("\n程序运行 " + ms + "ms 后退出，退出码 " + exitCode + "。");
			setStatus("运行完成，退出码 " + exitCode, exitCode === 0 ? "status-ok" : "");
			showResult(programOutput, false, "运行耗时 " + ms + "ms · 退出码 " + exitCode + " · 完整输出见右侧「标准输出」");
		} catch (err) {
			// 语法错误 / 不支持的语法等都会以异常形式抛出
			let msg = errMsg(err);
			// char 装不下中文：覆盖两种来源——源码里的 '中'，以及 cin 往 char 数组读入的中文
			if (/overflow of '.+'\(char\)/.test(err.message || "")) {
				msg += "\n\n提示：char 类型只有一个字节，装不下中文（一个汉字至少占两个字节）。"
					+ "中文字符串请写在双引号里并使用 string 类型。";
			}
			print("\n[出错] " + msg);
			setStatus("程序出错", "status-err");
			showResult(msg, true, "编译或运行时出错，修改代码后重新运行");
		}
	}

	/* ---------- 4. 调试（单步 / 继续 / 停止） ---------- */

	let dbg = null;        // 当前调试器实例
	let markerId = null;   // Ace 当前行高亮标记

	// 调试模式下按钮的可用状态
	function setDebugUI(on) {
		btnStep.disabled = btnContinue.disabled = btnStop.disabled = !on;
		btnRun.disabled = btnDebug.disabled = on;
		editor.setReadOnly(on);
		varsPanel.hidden = !on;
		// 手机端靠这个 class 折叠/展开顶栏的调试按钮组，控制顶栏高度
		document.body.classList.toggle("debugging", on);
	}

	// 刷新“当前行高亮 + 变量表”
	// 注意：调试器刚启动（还没单步过）时 nextNode() 为 undefined，此时不高亮
	function refreshDebugView() {
		const node = dbg.nextNode();          // 下一条要执行的语句
		if (markerId !== null) {
			editor.session.removeMarker(markerId);
		}
		if (node && node.sLine > 0) {
			const line = node.sLine;
			markerId = editor.session.addMarker(
				new Range(line - 1, 0, line - 1, 1), "debug-line", "fullLine", true);
			editor.gotoLine(line, 0, true);
		}

		varsBody.innerHTML = "";              // 重建变量表
		for (const v of dbg.variable()) {
			const tr = document.createElement("tr");
			const td1 = document.createElement("td"); td1.textContent = v.name;
			const td2 = document.createElement("td"); td2.textContent = v.type || "";
			const td3 = document.createElement("td"); td3.textContent = v.value == null ? "" : v.value;
			tr.append(td1, td2, td3);
			varsBody.append(tr);
		}
	}

	function startDebug() {
		resetOutput();
		try {
			// debug:true → run 不跑完，返回一个停在第一条语句前的调试器
			dbg = JSCPP.run(editor.getValue(), stdinEl.value, {
				debug: true,
				stdio: { write: print },
				maxTimeout: 10000
			});
			setDebugUI(true);
			refreshDebugView();
			setStatus("调试中：程序已在第一条语句前暂停", "status-ok");
		} catch (err) {
			print("\n[出错] " + errMsg(err));
			setStatus("程序出错", "status-err");
		}
	}

	// 调试结束时的收尾
	// next() / continue() 的返回值：false = 还没结束；否则是退出码对象 { v: 数字 }
	function finishDebug(done) {
		const exitCode = (done && done.v != null) ? done.v : 0;
		if (markerId !== null) {
			editor.session.removeMarker(markerId);
			markerId = null;
		}
		varsBody.innerHTML = "";
		print("\n程序已退出，退出码 " + exitCode + "。");
		setStatus("调试结束，退出码 " + exitCode, "status-ok");
		dbg = null;
		setDebugUI(false);
	}

	function stepNext() {
		try {
			const done = dbg.next();       // false = 还有语句没执行完
			if (done !== false) {
				finishDebug(done);
			} else {
				refreshDebugView();
			}
		} catch (err) {
			print("\n[出错] " + errMsg(err));
			setStatus("程序出错", "status-err");
			stopDebug();
		}
	}

	// 「继续」：一口气执行到程序结束。用步数保险丝代替引擎直跑，
	// 防止死循环把整个页面卡死（与小程序同一套保护思路）
	const CONTINUE_STEP_LIMIT = 200000;
	function continueRun() {
		if (!dbg) { return; }
		let guard = 0;
		try {
			while (true) {
				if (++guard > CONTINUE_STEP_LIMIT) {
					refreshDebugView();
					print("\n（已执行 " + CONTINUE_STEP_LIMIT + " 步仍未结束，疑似死循环，已暂停）");
					setStatus("疑似死循环，已暂停调试", "status-err");
					return;   // 保持调试状态，可「停止」退出
				}
				const done = dbg.next();
				if (done !== false) {
					finishDebug(done);
					return;
				}
			}
		} catch (err) {
			print("\n[出错] " + errMsg(err));
			setStatus("程序出错", "status-err");
			stopDebug();
		}
	}

	function stopDebug() {
		if (markerId !== null) {
			editor.session.removeMarker(markerId);
			markerId = null;
		}
		dbg = null;
		setDebugUI(false);
		setStatus("调试已停止");
	}

	/* ---------- 5. 文件功能 ---------- */

	// 示例代码：与小程序「马上小信奥」同一套（《生活里的 C++ 入门》），另加两道经典的
	// 载入示例时代码与输入一起填好，做到"选了就能直接点运行"
	const EXAMPLES = [
		{
			name: "Hello World",
			desc: "第一行代码：让电脑跟你打个招呼",
			stdin: "",
			code: '#include <iostream>\nusing namespace std;\nint main() {\n    cout << "Hello, World!" << endl;\n    return 0;\n}\n'
		},
		{
			name: "买铅笔找零",
			desc: "带 50 元买 5 支 3 元的铅笔，找零多少？",
			stdin: "",
			code: '// 《生活里的 C++ 入门》第 1 课\n#include <iostream>\nusing namespace std;\nint main() {\n    int money = 50, price = 3, num = 5;   // 三个盒子\n    int change = money - price * num;      // 找零 = 带的钱 - 花的钱\n    cout << "找零 " << change << " 元" << endl;\n    return 0;\n}\n'
		},
		{
			name: "分糖果",
			desc: "23 颗糖分给 5 个人，每人几颗、剩几颗？",
			stdin: "",
			code: '// 《生活里的 C++ 入门》第 2 课\n#include <iostream>\nusing namespace std;\nint main() {\n    int candy = 23, kids = 5;\n    cout << "每人 " << candy / kids << " 颗，剩 " << candy % kids << " 颗" << endl;\n    return 0;\n}\n'
		},
		{
			name: "存钱买玩具",
			desc: "每周存 15 元，几周能攒够 100 元买玩具？",
			stdin: "",
			code: '// 《生活里的 C++ 入门》第 6 课\n#include <iostream>\nusing namespace std;\nint main() {\n    int save = 0, weeks = 0;            // 起点在循环外\n    while (save < 100) {                // 只要没攒够\n        save += 15;                     // 每周存15（让条件变化的那一步）\n        weeks++;                        // 周数加1\n    }\n    cout << weeks << " 周后攒到 " << save << " 元" << endl;\n    return 0;\n}\n'
		},
		{
			name: "九九乘法表",
			desc: "两层循环打印九九乘法表，循环进阶必会",
			stdin: "",
			code: '// 《生活里的 C++ 入门》第 8 课\n#include <iostream>\nusing namespace std;\nint main() {\n    for (int i = 1; i <= 9; i++) {\n        for (int j = 1; j <= i; j++) {\n            cout << j << "×" << i << "=" << i * j << "\\t";\n        }\n        cout << endl;\n    }\n    return 0;\n}\n'
		},
		{
			name: "鸡兔同笼",
			desc: "35 个头 94 条腿，鸡兔各有几只？经典枚举",
			stdin: "",
			code: '// 《生活里的 C++ 入门》第 10 课\n#include <iostream>\nusing namespace std;\nint main() {\n    int heads = 35, legs = 94;\n    for (int chicken = 0; chicken <= heads; chicken++) {   // 鸡从0试到35\n        int rabbit = heads - chicken;                       // 剩下的是兔\n        if (chicken * 2 + rabbit * 4 == legs) {             // 脚数对上了\n            cout << "鸡 " << chicken << " 只，兔 " << rabbit << " 只" << endl;\n            break;                                          // 找到就停\n        }\n    }\n    return 0;\n}\n'
		},
		{
			name: "冒泡排序（需要输入）",
			desc: "输入 n 和 n 个数，从小到大排序",
			stdin: "5\n3 1 4 1 5",
			code: '#include <iostream>\nusing namespace std;\n\nint main() {\n    int n;\n    cin >> n;              // 先读数字个数\n    int a[100];\n    for (int i = 0; i < n; i++) {\n        cin >> a[i];       // 再读每个数\n    }\n    for (int i = 0; i < n - 1; i++) {\n        for (int j = 0; j < n - 1 - i; j++) {\n            if (a[j] > a[j + 1]) {\n                int t = a[j];\n                a[j] = a[j + 1];\n                a[j + 1] = t;\n            }\n        }\n    }\n    cout << "排序结果: ";\n    for (int i = 0; i < n; i++) {\n        cout << a[i] << " ";\n    }\n    cout << endl;\n    return 0;\n}\n'
		},
		{
			name: "递归：斐波那契（需要输入）",
			desc: "输入 n，求斐波那契数列第 n 项",
			stdin: "10",
			code: '#include <iostream>\nusing namespace std;\n\nint fib(int n) {\n    if (n <= 2) {\n        return 1;\n    }\n    return fib(n - 1) + fib(n - 2);\n}\n\nint main() {\n    int n;\n    cin >> n;\n    cout << "fib(" << n << ") = " << fib(n) << endl;\n    return 0;\n}\n'
		}
	];

	// 下拉框填充示例（value = 下标）
	const select = $("example-select");
	const descEl = $("example-desc");
	let currentExample = -1;   // 当前载入的示例下标；手动改码后置 -1
	EXAMPLES.forEach((ex, i) => {
		const opt = document.createElement("option");
		opt.value = String(i);
		opt.textContent = ex.name;
		opt.title = ex.desc;
		select.append(opt);
	});

	// 编辑器面板标题旁显示当前示例说明；手动改码后显示「自定义代码」
	function updateExampleDesc() {
		if (currentExample >= 0 && editor.getValue() === EXAMPLES[currentExample].code) {
			descEl.textContent = "—— " + EXAMPLES[currentExample].desc;
		} else {
			descEl.textContent = "—— 自定义代码";
		}
	}
	editor.session.on("change", updateExampleDesc);

	select.addEventListener("change", () => {
		const i = Number(select.value);
		if (select.value !== "" && EXAMPLES[i]) {
			currentExample = i;
			editor.setValue(EXAMPLES[i].code, -1);
			stdinEl.value = EXAMPLES[i].stdin;
			updateExampleDesc();
		}
	});

	// 快速保存：存到浏览器 localStorage，刷新后自动恢复
	const STORAGE_KEY = "jscpp-online-code";
	$("btn-save").addEventListener("click", () => {
		localStorage.setItem(STORAGE_KEY, editor.getValue());
		setStatus("已快速保存到浏览器本地", "status-ok");
		toast("已快速保存到浏览器本地", true);
	});
	const saved = localStorage.getItem(STORAGE_KEY);
	if (saved !== null) {
		editor.setValue(saved, -1);
	} else {
		editor.setValue(EXAMPLES[0].code, -1);
	}
	updateExampleDesc();

	// 打开本地文件
	$("btn-open").addEventListener("click", () => $("file-input").click());
	$("file-input").addEventListener("change", function () {
		const file = this.files[0];
		if (!file) { return; }
		const reader = new FileReader();
		reader.onload = () => editor.setValue(reader.result, -1);
		reader.readAsText(file);
		this.value = "";   // 允许连续打开同一个文件
	});

	// 下载当前代码
	$("btn-download").addEventListener("click", () => {
		const blob = new Blob([editor.getValue()], { type: "text/plain" });
		const a = document.createElement("a");
		a.href = URL.createObjectURL(blob);
		a.download = "main.cpp";
		a.click();
		URL.revokeObjectURL(a.href);
	});

	/* ---------- 6. 事件绑定 ---------- */

	btnRun.addEventListener("click", runProgram);
	btnDebug.addEventListener("click", startDebug);
	btnStep.addEventListener("click", stepNext);
	btnContinue.addEventListener("click", continueRun);
	btnStop.addEventListener("click", stopDebug);

	// 结果弹窗：关闭按钮 / 点遮罩 / Esc
	$("btn-modal-ok").addEventListener("click", closeResult);
	$("modal-close").addEventListener("click", closeResult);
	modalMask.addEventListener("mousedown", (e) => {
		if (e.target === modalMask) { closeResult(); }
	});
	document.addEventListener("keydown", (e) => {
		if (e.key === "Escape" && !modalMask.hidden) { closeResult(); }
	});

	// 复制结果（http 下 clipboard API 不可用时降级为选中文本）
	$("btn-copy-result").addEventListener("click", () => {
		const text = resultBody.textContent;
		if (navigator.clipboard && navigator.clipboard.writeText) {
			navigator.clipboard.writeText(text)
				.then(() => toast("已复制到剪贴板", true))
				.catch(() => toast("复制失败，请手动选择文本复制", false));
		} else {
			const sel = window.getSelection();
			const range = document.createRange();
			range.selectNodeContents(resultBody);
			sel.removeAllRanges();
			sel.addRange(range);
			document.execCommand("copy");
			sel.removeAllRanges();
			toast("已复制到剪贴板", true);
		}
	});

	// Ctrl+Enter 快速运行
	editor.commands.addCommand({
		bindKey: { win: "Ctrl-Enter", mac: "Command-Enter" },
		exec: runProgram
	});

	/* ---------- 7. 欢迎弹层 & 使用须知 ---------- */

	// 欢迎弹层：每次进入页面都展示（与小程序一致），点遮罩或「开始玩」关闭
	const welcomeMask = $("welcome-mask");
	function closeWelcome() { welcomeMask.hidden = true; }
	welcomeMask.addEventListener("mousedown", (e) => {
		if (e.target === welcomeMask) { closeWelcome(); }
	});
	$("welcome-start").addEventListener("click", closeWelcome);

	// 底部「使用须知」：默认折叠，点栏或弹层里的链接展开
	const noticePanel = $("notice-panel");
	const noticeToggle = $("notice-toggle");
	function setNotice(open) {
		noticePanel.hidden = !open;
		noticeToggle.textContent = open ? "点击收起 ▲" : "支持范围 · 三本教程 · 获取方式 ▼";
		if (open) {
			noticePanel.scrollIntoView({ behavior: "smooth", block: "nearest" });
		}
	}
	$("notice-bar").addEventListener("click", () => setNotice(noticePanel.hidden));
	$("welcome-more-link").addEventListener("click", () => {
		closeWelcome();
		setNotice(true);
	});

	// 进入页面：弹欢迎层（与小程序行为一致，每次进入都展示）
	welcomeMask.hidden = false;
})();
