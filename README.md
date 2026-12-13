# 码上信奥

**码上信奥** 是一个开箱即用的在线 C++ 练习环境，面向信息学奥赛（信奥）学习：打开页面、写代码、点「运行」，结果弹窗直接出现在眼前。

- **纯前端运行**：基于 JSCPP 引擎（JavaScript 编写的 C++ 解释器），不需要任何后端服务器，代码不会离开你的电脑
- **信奥友好**：内置示例（冒泡排序、斐波那契等）、调试单步执行、`std::string` 支持、中文字符提示
- **MIT 协议开源**

## 快速开始（源码启动）

环境要求：Node.js（建议 ≥ 16），无需数据库，无需全局安装任何工具。

```bash
# 1. 进入项目目录
cd JSCPP-PC

# 2. 安装依赖
npm install

# 3. 构建解释器引擎（产物：dist/JSCPP.es5.min.js）
npm run build
#    若构建因历史遗留的类型警告中断，用以下命令强制完成：
#    npx grunt build --force

# 4. 把引擎交给页面使用（Windows 用 copy，macOS/Linux 用 cp）
cp dist/JSCPP.es5.min.js web/dist/

# 5. 启动本地页面服务器（零依赖，只用 Node 自带模块）
node server.js

# 6. 浏览器打开
#    http://localhost:8130
```

也可以直接**双击 `启动.bat`**：效果同上，默认端口 8130，若被占用会自动尝试 8131、8132……

### 日常开发循环

| 改动内容 | 需要做什么 |
| --- | --- |
| 页面文件（`web/` 下的 html / css / js） | 保存后刷新浏览器即可 |
| 解释器源码（`src/` 下的 ts） | 重新执行上面第 3、4 步 |
| 引擎测试 | `npm test` |

### 不开页面，直接用 Node 跑引擎

```js
const JSCPP = require("./lib/launcher.js").default;

const code = `
#include <iostream>
using namespace std;
int main() {
    cout << "hello" << endl;
    return 0;
}`;

const exit = JSCPP.run(code, "", {
    stdio: { drain() { return ""; }, write(s) { process.stdout.write(s); } }
});
console.log("退出码 " + exit);
```

## 页面功能

- **编辑器**：Ace，带 C++ 语法高亮
- **一键运行**：Ctrl+Enter，结果弹窗显示输出、耗时与退出码
- **调试**：单步（下一步）、继续、停止，源码行高亮跟随，可查看变量
- **标准输入**：程序里 `cin` 读取的内容，运行前填在输入框
- **示例菜单**：Hello World / 冒泡排序 / 递归斐波那契 / char 数组 + getline / std::string / 回文检测
- **文件**：快速保存到浏览器本地、打开 .cpp 文件、下载源码
- **中文提示**：`char` 只有一个字节装不下中文——源码里出现 `'中'` 这类字符常量时，点运行前弹提醒；运行报 `overflow of '中'(char)` 时，错误信息附带解释。中文请用双引号字符串配合 `string`

## 引擎能力（相对上游 JSCPP 的增强）

- **新增 `<string>` 标准库**：`std::string` 的构造、赋值、拼接（`+`、`+=`，含单字符操作数）、比较、下标读写、`size/length/empty/clear/at/substr/find/insert/erase/push_back/append/compare/c_str`，以及 `cin >> s`、`cout << s`、`to_string()`；含中文的字符串字面量可直接使用
- **更多头文件**：补充 `climits`、`iomanip`、`ctime` 等，并支持 `<xxx.h>` 形式（如 `<string.h>`、`<math.h>`）的包含写法
- **iostream 增强**：`cin.getline`、`cin.get` 等
- 上游原版英文说明存档见 [README.en.md](README.en.md)

## 协议说明

本项目采用 **MIT 协议**开源（见根目录 [LICENSE](LICENSE)）。

它基于以下开源项目修改而成，按照协议要求保留其版权声明：

- **JSCPP**（MIT，Copyright (c) 2015 Felix Hao）— C++ 解释器引擎
- **Ace Editor**（BSD-3-Clause）— 页面代码编辑器，声明见 `web/dist/LICENSE`

MIT 允许修改、改名、闭源使用与商用，唯一硬性要求是在副本中保留上述版权与许可声明。本仓库的页面品牌为"码上信奥"，引擎仍基于 JSCPP，页脚保留了署名链接。

---

以下为**引擎本身的用法文档**（来自上游 JSCPP，继续保留备用；适用于 Node 与浏览器等任何宿主环境）。

## 引擎用法：主 API `JSCPP.run(code, input, config)`

- **code**：*string* 要解释执行的 C++ 源代码。
- **input**：*string* 送入标准输入的文本（可通过 `config.stdio` 覆盖）。
- **config**：*&lt;可选&gt; JSCPPConfig* 配置对象。所有配置项都有默认值，只需要设置与默认不同的项。
  + **specifiers**：*&lt;可选&gt; string[]*
    * 允许的声明说明符。默认全部允许。
    * 默认值：`["const", "inline", "_stdcall", "extern", "static", "auto", "register"]`
  + **charTypes**：*&lt;可选&gt; string[]*
    * 允许的字符类型。默认全部允许。
    * 默认值：`["char", "signed char", "unsigned char", "wchar_t",
        "unsigned wchar_t", "char16_t", "unsigned char16_t",
        "char32_t", "unsigned char32_t"]`
  + **intTypes**：*&lt;可选&gt; string[]*
    * 允许的整数类型。默认全部允许。
    * 默认值：`["short", "short int", "signed short", "signed short int",
        "unsigned short", "unsigned short int", "int", "signed int",
        "unsigned", "unsigned int", "long", "long int", "long int",
        "signed long", "signed long int", "unsigned long",
        "unsigned long int", "long long", "long long int",
        "long long int", "signed long long", "signed long long int",
        "unsigned long long", "unsigned long long int", "bool"]`
  + **limits**：*&lt;可选&gt; {[type: string]: { max: number, min: number, bytes: number}}*
    * 各种数值类型的最小值与最大值。可以只设置其中一部分，未设置的类型会使用默认限值。
    * 默认值：
    ```js
    {
        "char": {
            max: 0x7f,
            min: 0x00,
            bytes: 1
        },
        "signed char": {
            max: 0x7f,
            min: -0x80,
            bytes: 1
        },
        "unsigned char": {
            max: 0xff,
            min: 0x00,
            bytes: 1
        },
        "wchar_t": {
            max: 0x7fffffff,
            min: -0x80000000,
            bytes: 4
        },
        "unsigned wchar_t": {
            max: 0xffffffff,
            min: 0x00000000,
            bytes: 4
        },
        "char16_t": {
            max: 0x7fff,
            min: -0x8000,
            bytes: 4
        },
        "unsigned char16_t": {
            max: 0xffff,
            min: 0x0000,
            bytes: 4
        },
        "char32_t": {
            max: 0x7fffffff,
            min: -0x80000000,
            bytes: 4
        },
        "unsigned char32_t": {
            max: 0xffffffff,
            min: 0x00000000,
            bytes: 4
        },
        "short": {
            max: 0x7fff,
            min: -0x8000,
            bytes: 2
        },
        "unsigned short": {
            max: 0xffff,
            min: 0x0000,
            bytes: 2
        },
        "int": {
            max: 0x7fffffff,
            min: -0x80000000,
            bytes: 4
        },
        "unsigned": {
            max: 0xffffffff,
            min: 0x00000000,
            bytes: 4
        },
        "long": {
            max: 0x7fffffff,
            min: -0x80000000,
            bytes: 4
        },
        "unsigned long": {
            max: 0xffffffff,
            min: 0x00000000,
            bytes: 4
        },
        "long long": {
            max: 0x7fffffffffffffff,
            min: -0x8000000000000000,
            bytes: 8
        },
        "unsigned long long": {
            max: 0xffffffffffffffff,
            min: 0x0000000000000000,
            bytes: 8
        },
        "float": {
            max: 3.40282346638529e+038,
            min: -3.40282346638529e+038,
            bytes: 4
        },
        "double": {
            max: 1.79769313486232e+308,
            min: -1.79769313486232e+308,
            bytes: 8
        },
        "pointer": {
            max: undefined,
            min: undefined,
            bytes: 4
        },
        "bool": {
            max: 1,
            min: 0,
            bytes: 1
        }
    }
    ```
  + **includes**：*&lt;可选&gt; { [fileName: string]: IncludeModule }*
    * 定义额外的头文件。如果你想为 C++ 源代码定义新的类型、变量或函数，这个功能极其有用。
    * `IncludeModule` 是一个带有 `load(rt: CRuntime): void` 成员函数的对象。例如：
      ```js
      {
        "myheader.h": {
          load: function(rt) {
            rt.regFunc(function(rt, _this, x, y) {
              var firstValue = x.v;
              var secondValue = y.v;
              var returnType = x.t;
              return rt.val(returnType, firstValue + secondValue);
            }, "global", "myfunction", [rt.intTypeLiteral, rt.intTypeLiteral], rt.intTypeLiteral);
          }
        }
      }
      ```
      会在解释源代码**之前**注册一个等价于下面代码的全局函数：
      ```c++
      // C++ 代码
      int myfunction(int x, int y) {
        return x + y;
      }
      ```
      这样下面这样的用户代码就可以被解释执行：
      ```c++
      // C++ 代码
      #include "myheader.h"
      int main() {
        return myfunction(1, 2); // 将返回 3
      }
      ```
      更多编写自定义 `IncludeModule` 的示例（包括如何正确使用类型、值和变量），请查看 [src/includes](src/includes) 目录下的文件。自定义类（实验性）请参考 [src/includes/dummy_class_foo.ts](src/includes/dummy_class_foo.ts) 和 [test/class_basics.cpp](test/class_basics.cpp)。
  + **loadedLibraries**：*&lt;可选&gt; string[]*
    * **loadedLibraries** 用于记录已加载的头文件。给它一个初始值也可以用来跳过某些头文件的加载。
  + **stdio**：*&lt;NodeJS 下可选&gt; `{
       drain?: () => string;
       write: (s: string) => void;
    }`
    * 控制标准输入/输出的行为。在网页上运行 JSCPP 时**必须**配置它——默认行为是把输出写到控制台的标准输出流，而最终用户是看不到的。
    * **drain**：*&lt;可选&gt; () => string*
      - 每当标准输入缓冲区需要新内容时执行。返回的字符串会被追加到现有缓冲区。如果设置了 `drain`，它将优先于 `input`。当标准输入非常大，或者不是一开始就可用、而是在解释过程中才逐步可用（例如调试）时，这个功能很有用。通常你不需要设置 `drain`。
    * **write**：*(s: string) => void*
      - 把字符串 `s` 写到标准输出流。默认实现是 `(s) => process.stdout.write(s);`。如果你想捕获控制台输出并做处理，就需要覆盖它。
  + **unsigned_overflow**：*&lt;可选&gt; "error"（默认）| "warn" | "ignore"*
    * 无符号类型溢出属于未定义行为。此配置控制发生这种溢出时的处理方式。
      - "error"：立即抛出异常。
      - "warn"：向标准错误流打印一条警告。
      - "ignore"：忽略溢出，继续解释执行。
  + **maxTimeout**：*&lt;可选&gt; number*
    * 如果设置，当执行开始后经过的毫秒数超过 `maxTimeout` 时，JSCPP 会抛出异常。调试模式下不生效。
  + **debug**：*&lt;可选&gt; boolean*
    * 为 `false`（默认）时，JSCPP 正常运行，`JSCPP.run` 的返回值是 C++ 程序的退出码。
    * 为 `true` 时，进入调试模式：在第一个 AST 节点处暂停，并立即返回一个调试器实例。见下节。

## 引擎用法：使用调试器

从 2.0.0 版本开始，提供了一个简单但功能完整的真实调试器（页面上的「调试」按钮就是基于它实现的）。

调试器 API 一览：

- 方法
	+ debugger.next()：向前一步
	+ debugger.continue()：继续运行直到断点
	+ debugger.nextNode()：即将执行的 AST 节点
		* sLine / sColumn / sOffset / eLine / eColumn / eOffset
	+ debugger.nextLine()
	+ debugger.type(typeName)
	+ debugger.variable()
	+ debugger.variable(variableName)
- 属性
	+ src：预处理后的源代码
	+ prevNode：上一个 AST 节点
	+ done
	+ conditions
	+ stopConditions
	+ rt：内部运行时实例
	+ gen：内部生成器

```js
var JSCPP = require("JSCPP")
var mydebugger = JSCPP.run(code, input, { debug: true });
// 继续执行到下一个解释操作
var done = mydebugger.next();
// 如果有生效的断点条件，直接继续即可
var done = mydebugger.continue();
// 默认情况下调试器在每一新行都会暂停，你可以修改它
mydebugger.setStopConditions({
    isStatement: true,
    positionChanged: true,
    lineChanged: false
});
// 也可以添加自己的条件，例如在第 10 行停下
mydebugger.setCondition("line10", function (prevNode, nextNode) {
	if (nextNode.sLine === 10) {
		// 让条件自我失效，这样它只会在第 10 行触发一次
		mydebugger.disableCondition("line10");
		return true;
	} else {
		return false;
	}
});
// 然后启用它
mydebugger.enableCondition("line10");
// 需要显式地用 "false" 判断，因为退出码可能就是 0
if (done !== false) {
	console.log("program exited with code " + done.v);
}
// 即将执行的 AST 节点
var s = mydebugger.nextNode();
// 有时断点触发时并没有下一条待执行语句，例如进入函数调用的时候
while ((s = mydebugger.nextNode()) == null) {
	mydebugger.next();
}
// 待执行语句的内容
var nextLine = mydebugger.nextLine();
// 它本质上等价于
nextLine = mydebugger.getSource().slice(s.sOffset, s.eOffset).trim()

console.log("from " + s.sLine + ":" + s.sColumn + "(" + s.sOffset + ")");
console.log("to " + s.eLine + ":" + s.eColumn + "(" + s.eOffset + ")");
console.log("==> " + nextLine);
// 查看内部类型注册表中的某个类型
mydebugger.type("int");
// 查看变量 "a" 的值
mydebugger.variable("a");
// 或者列出所有局部变量
mydebugger.variable();
```

完整的交互式示例见 *demo/debug.coffee*。使用 `node -harmony demo/debug A+B -debug` 可以调试 "A+B" 测试。

## 引擎用法：在浏览器中使用

_dist_ 目录下有构建好的 _JSCPP.js_ / _JSCPP.es5.js_ / _JSCPP.es5.min.js_（没有就 `npm run build` 生成）。把它加进你的 HTML，本包导出的全局名称是 "JSCPP"：

```html
<script src="JSCPP.es5.min.js"></script>
<script type="text/javascript">
	var code = 	"#include <iostream>"+
				"using namespace std;"+
				"int main() {"+
				"    int a;"+
				"    cin >> a;"+
				"    cout << a << endl;"+
				"    return 0;"+
				"}"
	;
	var input = "4321";
	var output = "";
	var config = {
		stdio: {
			write: function(s) {
				output += s;
			}
		},
		unsigned_overflow: "error" // 可以是 "error"（默认）、"warn" 或 "ignore"
	};
	var exitCode = JSCPP.run(code, input, config);
	alert(output + "\nprogram exited with code " + exitCode);
</script>
```

如果没有为 `stdio` 配置提供自定义的 `write` 方法，控制台输出将无法正确显示。本仓库 `web/` 目录下的中文页面就是一个完整的实例。

## 引擎用法：在 WebWorker 中运行

有两个辅助类：老式回调风格的 `JSCPP.WebWorkerHelper`，以及 Promise/async-await 风格的 `JSCPP.AsyncWebWorkerHelper`（WebWorker 必须在 http:// 下才能运行，这就是 `node server.js` 存在的原因）。

```html
<script src="JSCPP.es5.min.js"></script>
<script type="text/javascript">
	var helper = new JSCPP.WebWorkerHelper("./JSCPP.es5.min.js"); // 这是一个类
	var output = "";
	helper.run(`#include <iostream>
		using namespace std;
		int main() {
		int a;
		cin >> a;
		a += 7;
		cout << a*10 << endl;
		return 0;
	}`, "5", {
		stdio: {
			write: function(s) {
				output += s;
			}
		}
	}, function (err, returnCode) {
		if (err) {
			alert("An error occurred: " + (err.message || err));
		} else {
			alert("Program exited with code " + returnCode);
		}
	});

	helper.worker.terminate(); // 直接控制 Worker 实例
</script>
```

```html
<script src="JSCPP.es5.min.js"></script>
<script type="text/javascript">
	async function asyncWrapper() {
		var helper = new JSCPP.AsyncWebWorkerHelper("./JSCPP.es5.min.js"); // 这是一个类
		var output = "";
		try {
			var returnCode = await helper.run(`#include <iostream>
				using namespace std;
				int main() {
				int a;
				cin >> a;
				a += 7;
				cout << a*10 << endl;
				return 0;
			}`, "5", {
				stdio: {
					write: function(s) {
						output += s;
					}
				}
			});
			alert("Program exited with code " + returnCode);
		} catch (err) {
			alert("An error occurred: " + (err.message || err));
		}
		helper.worker.terminate(); // 直接控制 Worker 实例
	}
	asyncWrapper();
</script>
```

辅助类实现在 `src/index.js`，测试页面见 `dist/index.html`。

## 常见问题

### 哪些特性已经实现？

* （大部分）运算符
* 基本类型
* 变量
* 数组
* 指针
* If...else / Switch...case / For / While / Do...while 控制流
* 函数（含默认参数、函数指针、返回指针）
* 变量作用域
* 预处理指令（宏、Include）
* 类（基础用法，实验性）
* `std::string`（本仓库新增）
* 真实调试器

### 哪些重要特性尚未实现？

* Goto 语句
* 面向对象特性的完整支持
* 命名空间
* 多文件支持

### 性能怎么样？

如果你想高效地运行 C++ 程序，请把 C++ 代码编译成 [LLVM 位码](https://en.wikipedia.org/wiki/LLVM)，然后用 [Emscripten](https://github.com/kripken/emscripten) 运行。本项目的定位是教学与练习，不是高性能执行。

### 支持哪些库？

当前进度见 [_includes_](src/includes) 目录。

* iostream（cin、cout、endl、getline、get）
* string（本仓库新增的 `std::string`）
* cmath / cctype / cstring / cstdio（部分）/ cstdlib（部分）/ ctime / iomanip / climits

### 报 bug？提反馈？

本项目相关的问题直接联系仓库维护者；上游引擎问题见 [JSCPP Issues](https://github.com/felixhao28/JSCPP/issues)。
