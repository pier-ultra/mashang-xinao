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
			const exitCode = JSCPP.run(code, input, {
				stdio: {
					write: (s) => { programOutput += s; print(s); }
				}
			});
			const ms = Math.round(performance.now() - t0);
			print("\n程序运行 " + ms + "ms 后退出，退出码 " + exitCode + "。");
			setStatus("运行完成，退出码 " + exitCode, exitCode === 0 ? "status-ok" : "");
			showResult(programOutput, false, "运行耗时 " + ms + "ms · 退出码 " + exitCode + " · 完整输出见右侧「标准输出」");
		} catch (err) {
			// 语法错误 / 不支持的语法等都会以异常形式抛出
			let msg = err.message;
			// char 装不下中文：覆盖两种来源——源码里的 '中'，以及 cin 往 char 数组读入的中文
			if (/overflow of '.+'\(char\)/.test(msg)) {
				msg += "\n\n提示：char 类型只有一个字节，装不下中文（一个汉字至少占两个字节）。"
					+ "中文字符串请写在双引号里并使用 string 类型。";
			}
			print("\n[出错] " + msg);
			setStatus("程序出错：" + err.message, "status-err");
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
				stdio: { write: print }
			});
			setDebugUI(true);
			refreshDebugView();
			setStatus("调试中：程序已在第一条语句前暂停", "status-ok");
		} catch (err) {
			print("\n[出错] " + err.message);
			setStatus("程序出错：" + err.message, "status-err");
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
			print("\n[出错] " + err.message);
			setStatus("程序出错：" + err.message, "status-err");
			stopDebug();
		}
	}

	function continueRun() {
		try {
			// 调试器默认“换行就停”，这里全部关掉才能真正一口气跑到底
			dbg.setStopConditions({ isStatement: false, positionChanged: false, lineChanged: false });
			const done = dbg.continue();
			finishDebug(done);
		} catch (err) {
			print("\n[出错] " + err.message);
			setStatus("程序出错：" + err.message, "status-err");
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

	// 示例代码（value 与标题一一对应）
	const EXAMPLES = {
		hello: {
			name: "Hello World",
			code: '#include <iostream>\nusing namespace std;\n\nint main() {\n    cout << "Hello, World!" << endl;\n    return 0;\n}\n'
		},
		sort: {
			name: "冒泡排序（需要输入）",
			code: '#include <iostream>\nusing namespace std;\n\nint main() {\n    int n;\n    cin >> n;              // 先读数字个数\n    int a[100];\n    for (int i = 0; i < n; i++) {\n        cin >> a[i];       // 再读每个数\n    }\n    for (int i = 0; i < n - 1; i++) {\n        for (int j = 0; j < n - 1 - i; j++) {\n            if (a[j] > a[j + 1]) {\n                int t = a[j];\n                a[j] = a[j + 1];\n                a[j + 1] = t;\n            }\n        }\n    }\n    cout << "排序结果: ";\n    for (int i = 0; i < n; i++) {\n        cout << a[i] << " ";\n    }\n    cout << endl;\n    return 0;\n}\n'
		},
		fib: {
			name: "递归：斐波那契",
			code: '#include <iostream>\nusing namespace std;\n\nint fib(int n) {\n    if (n <= 2) {\n        return 1;\n    }\n    return fib(n - 1) + fib(n - 2);\n}\n\nint main() {\n    int n;\n    cin >> n;\n    cout << "fib(" << n << ") = " << fib(n) << endl;\n    return 0;\n}\n'
		},
		string2char: {
			name: "字符串：char 数组 + getline",
			code: '#include <iostream>\n#include <cstring>\nusing namespace std;\n\nint main() {\n    char name[50];\n    cout << "你叫什么名字?" << endl;\n    cin.getline(name, 50);      // 读一整行\n    cout << "你好, " << name << "!" << endl;\n    cout << "名字长度: " << strlen(name) << endl;\n    return 0;\n}\n'
		},
		stringdemo: {
			name: "字符串：std::string",
			code: '#include <iostream>\n#include <string>\nusing namespace std;\n\nint main() {\n    string name;\n    cout << "你叫什么名字?" << endl;\n    cin >> name;\n\n    string greeting = "你好, " + name + "!";\n    cout << greeting << endl;\n    cout << "长度: " << name.size() << endl;\n\n    string upper = name;\n    for (int i = 0; i < upper.size(); i++) {\n        if (upper[i] >= \'a\' && upper[i] <= \'z\') {\n            upper[i] = upper[i] - \'a\' + \'A\';\n        }\n    }\n    cout << "大写: " << upper << endl;\n    cout << "前缀: " << name.substr(0, 3) << endl;\n    if (name.find("abc") == -1) {\n        cout << "不含 abc" << endl;\n    }\n    return 0;\n}\n'
		},
		palindrome: {
			name: "回文检测：string 综合练习（输入 level）",
			code: '#include <iostream>\n#include <string>\nusing namespace std;\n\nint main() {\n    string word;\n    cin >> word;\n\n    string rev = "";\n    for (int i = word.size() - 1; i >= 0; i--) {\n        rev += word[i];\n    }\n    cout << "反转: " << rev << endl;\n\n    if (rev == word) {\n        cout << word << " 是回文" << endl;\n    } else {\n        cout << word << " 不是回文" << endl;\n    }\n\n    string s = "abc" + word + "xyz";\n    cout << "拼接: " << s << endl;\n    cout << "位置: " << s.find(word) << endl;\n    cout << "加感叹号: " << word + \'!\' << endl;\n    return 0;\n}\n'
		}
	};

	// 下拉框填充示例
	const select = $("example-select");
	for (const key of Object.keys(EXAMPLES)) {
		const opt = document.createElement("option");
		opt.value = key;
		opt.textContent = EXAMPLES[key].name;
		select.append(opt);
	}
	select.addEventListener("change", () => {
		if (select.value && EXAMPLES[select.value]) {
			editor.setValue(EXAMPLES[select.value].code, -1);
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
		editor.setValue(EXAMPLES.hello.code, -1);
	}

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
})();
