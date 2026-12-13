# MaShang XinAo (码上信奥)

**MaShang XinAo** ("Code for Informatics Olympiad") is a ready-to-use online C++ practice environment aimed at students training for the Informatics Olympiad: open the page, write code, press **Run**, and the result dialog appears right in front of you.

- **Purely front-end**: powered by the JSCPP engine (a C++ interpreter written in JavaScript) — no backend server is needed, and your code never leaves your machine
- **Olympiad friendly**: built-in examples (bubble sort, Fibonacci, ...), a real debugger, `std::string` support, and warnings for Chinese characters that do not fit into `char`
- **Open source under the MIT license**

> 中文说明见 [README.md](README.md)。本文件是同一份文档的英文版。

## License

This project is released under the **MIT license** (see [LICENSE](LICENSE)).

It is built on top of the following open-source projects, whose copyright notices are retained as their licenses require:

- **JSCPP** (MIT, Copyright (c) 2015 Felix Hao) — the C++ interpreter engine
- **Ace Editor** (BSD-3-Clause) — the page code editor; see `web/dist/LICENSE`

The MIT license permits modification, renaming, closed-source use and commercial use; the only hard requirement is that the above copyright and license notices be preserved in copies. The web page of this repository is branded "码上信奥" (MaShang XinAo), while the engine remains based on JSCPP.

## Quick Start (from source)

Requirements: Node.js (16+ recommended). No database, no globally installed tools.

```bash
# 1. Enter the project directory
cd JSCPP-PC

# 2. Install dependencies
npm install

# 3. Build the interpreter engine (output: dist/JSCPP.es5.min.js)
npm run build
#    If the build is interrupted by legacy type warnings, force it through:
#    npx grunt build --force

# 4. Copy the engine for the page to use (use `copy` on Windows)
cp dist/JSCPP.es5.min.js web/dist/

# 5. Start the local page server (zero dependencies, Node built-ins only)
node server.js

# 6. Open in your browser
#    http://localhost:8130
```

Alternatively, just **double-click `启动.bat`** (the launch script): it does the same, defaulting to port 8130 and automatically trying 8131, 8132, ... if the port is taken.

### Everyday development loop

| What you changed | What to do |
| --- | --- |
| Page files (`web/` html / css / js) | Save and refresh the browser |
| Interpreter sources (`src/` TypeScript) | Repeat steps 3 and 4 above |
| Engine tests | `npm test` |

### Using the engine directly from Node, without the page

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
console.log("exit code " + exit);
```

## Page Features

- **Editor**: Ace with C++ syntax highlighting
- **One-click run**: Ctrl+Enter; the result dialog shows the output, elapsed time and exit code
- **Debugger**: step, continue, stop, current-line highlight and variable inspection
- **Standard input**: what the program's `cin` reads; fill it in before running
- **Example menu**: Hello World / bubble sort / recursive Fibonacci / char array + getline / std::string / palindrome check
- **Files**: quick-save to browser storage, open .cpp files, download sources
- **Chinese-character warnings**: `char` is one byte and cannot hold a Chinese character — when the source contains literals like `'中'`, a toast appears before running, and a `overflow of '中'(char)` error message gets an explanatory hint appended. Use double-quoted strings with `string` for Chinese text

## Engine Enhancements (relative to upstream JSCPP)

- **New `<string>` standard library**: construction, assignment, concatenation (`+`, `+=`, including single-char operands), comparison, subscript read/write, `size/length/empty/clear/at/substr/find/insert/erase/push_back/append/compare/c_str`, plus `cin >> s`, `cout << s` and `to_string()`; string literals containing Chinese work out of the box
- **More headers**: added `climits`, `iomanip`, `ctime`, etc., and `<xxx.h>`-style includes (e.g. `<string.h>`, `<math.h>`)
- **iostream enhancements**: `cin.getline`, `cin.get`, etc.
- The archived README of the original upstream project is available on the upstream repository

---

The rest of this document is the **engine usage documentation** (inherited from upstream JSCPP and kept for reference; it applies to any host environment — Node, browser, etc.).

## Engine Usage: Main API `JSCPP.run(code, input, config)`

- **code**: *string* The C++ source code to be interpreted.
- **input**: *string* The text to be sent into standard input (can be overridden with `config.stdio`).
- **config**: *&lt;optional&gt; JSCPPConfig* The configuration object. All configuration items have default values; you only need to set the ones you want different from the defaults.
  + **specifiers**: *&lt;optional&gt; string[]*
    * Allowed specifiers. By default all specifiers are allowed.
    * Default: `["const", "inline", "_stdcall", "extern", "static", "auto", "register"]`
  + **charTypes**: *&lt;optional&gt; string[]*
    * Allowed char types. By default all char types are allowed.
    * Default: `["char", "signed char", "unsigned char", "wchar_t",
        "unsigned wchar_t", "char16_t", "unsigned char16_t",
        "char32_t", "unsigned char32_t"]`
  + **intTypes**: *&lt;optional&gt; string[]*
    * Allowed integer types. By default all integer types are allowed.
    * Default: `["short", "short int", "signed short", "signed short int",
        "unsigned short", "unsigned short int", "int", "signed int",
        "unsigned", "unsigned int", "long", "long int", "long int",
        "signed long", "signed long int", "unsigned long",
        "unsigned long int", "long long", "long long int",
        "long long int", "signed long long", "signed long long int",
        "unsigned long long", "unsigned long long int", "bool"]`
  + **limits**: *&lt;optional&gt; {[type: string]: { max: number, min: number, bytes: number}}*
    * The minimum and maximum values of the number types. You can set a subset; unset types use the default limits.
    * Default:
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
  + **includes**: *&lt;optional&gt; { [fileName: string]: IncludeModule }*
    * Define additional include files. Extremely useful if you want to define new types, variables or functions for the C++ source code.
    * An `IncludeModule` is an object with a `load(rt: CRuntime): void` member function. For example:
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
      registers a global function equivalent to the following, **before** the source code is interpreted:
      ```c++
      // C++ code
      int myfunction(int x, int y) {
        return x + y;
      }
      ```
      so that user C++ code like this can be interpreted:
      ```c++
      // C++ code
      #include "myheader.h"
      int main() {
        return myfunction(1, 2); // will return 3
      }
      ```
      For more examples on writing a custom `IncludeModule`, including how to properly use types, values and variables, take a look at the files inside [src/includes](src/includes). For custom classes (experimental), see [src/includes/dummy_class_foo.ts](src/includes/dummy_class_foo.ts) and [test/class_basics.cpp](test/class_basics.cpp).
  + **loadedLibraries**: *&lt;optional&gt; string[]*
    * Tracks loaded headers. Given an initial value it can also be used to skip loading certain headers.
  + **stdio**: *&lt;optional in NodeJS&gt; `{
       drain?: () => string;
       write: (s: string) => void;
    }`
    * Controls the behavior of standard input/output. This is **required** when running JSCPP on webpages — the default writes to the console's standard output stream, which end users cannot see.
    * **drain**: *&lt;optional&gt; () => string*
      - Executed whenever the standard input buffer needs new content. The returned string is concatenated to the existing buffer. If `drain` is set, it is favored over `input`. Useful when the standard input is extremely large or only becomes available during interpretation, e.g. debugging. You normally do not need `drain`.
    * **write**: *(s: string) => void*
      - Writes the string `s` to the standard output stream. Default implementation: `(s) => process.stdout.write(s);`. Override it to capture the output.
  + **unsigned_overflow**: *&lt;optional&gt; "error" (default) | "warn" | "ignore"*
    * Overflowing an unsigned type is undefined behavior. This controls what happens on such an overflow.
      - "error": throw an exception immediately.
      - "warn": print a warning to the standard error stream.
      - "ignore": ignore the overflow and keep interpreting.
  + **maxTimeout**: *&lt;optional&gt; number*
    * If set, JSCPP throws an exception when the milliseconds since the start of execution exceed `maxTimeout`. Not used in debug mode.
  + **debug**: *&lt;optional&gt; boolean*
    * If `false` (default), JSCPP runs normally and returns the exit code of the C++ program.
    * If `true`, JSCPP enters debug mode: it breaks on the first AST node and immediately returns a debugger instance. See the next section.

## Engine Usage: The Debugger

Since 2.0.0 there is a simple but functional real debugger (the page's "Debug" button is built on it).

Debugger API overview:

- methods
	+ debugger.next(): one step further
	+ debugger.continue(): continue until breakpoint
	+ debugger.nextNode(): the AST node to be executed
		* sLine / sColumn / sOffset / eLine / eColumn / eOffset
	+ debugger.nextLine()
	+ debugger.type(typeName)
	+ debugger.variable()
	+ debugger.variable(variableName)
- properties
	+ src: preprocessed source
	+ prevNode: previous AST node
	+ done
	+ conditions
	+ stopConditions
	+ rt: the internal runtime instance
	+ gen: the internal generator

```js
var JSCPP = require("JSCPP")
var mydebugger = JSCPP.run(code, input, { debug: true });
// continue to the next interpreting operation
var done = mydebugger.next();
// if you have an active breakpoint condition, you can just continue
var done = mydebugger.continue();
// by default the debugger pauses at every new line, but you can change it
mydebugger.setStopConditions({
    isStatement: true,
    positionChanged: true,
    lineChanged: false
});
// or add your own condition, e.g. stop at line 10
mydebugger.setCondition("line10", function (prevNode, nextNode) {
	if (nextNode.sLine === 10) {
		// disable itself so that it only triggers once on line 10
		mydebugger.disableCondition("line10");
		return true;
	} else {
		return false;
	}
});
// then enable it
mydebugger.enableCondition("line10");
// use "false" explicitly, because the exit code can be 0
if (done !== false) {
	console.log("program exited with code " + done.v);
}
// the AST node to be executed next
var s = mydebugger.nextNode();
// sometimes a breakpoint triggers without a next statement, e.g. entering a function call
while ((s = mydebugger.nextNode()) == null) {
	mydebugger.next();
}
// the content of the statement to be executed next
var nextLine = mydebugger.nextLine();
// essentially the same as
nextLine = mydebugger.getSource().slice(s.sOffset, s.eOffset).trim()

console.log("from " + s.sLine + ":" + s.sColumn + "(" + s.sOffset + ")");
console.log("to " + s.eLine + ":" + s.eColumn + "(" + s.eOffset + ")");
console.log("==> " + nextLine);
// examine the internal registry for a type
mydebugger.type("int");
// examine the value of variable "a"
mydebugger.variable("a");
// or list all local variables
mydebugger.variable();
```

A full interactive example is available in *demo/debug.coffee*. Use `node -harmony demo/debug A+B -debug` to debug the "A+B" test.

## Engine Usage: In a Browser

The _dist_ directory contains the built _JSCPP.js_ / _JSCPP.es5.js_ / _JSCPP.es5.min.js_ (run `npm run build` if missing). Add it to your HTML; the exported global name is "JSCPP":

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
		unsigned_overflow: "error" // can be "error"(default), "warn" or "ignore"
	};
	var exitCode = JSCPP.run(code, input, config);
	alert(output + "\nprogram exited with code " + exitCode);
</script>
```

Without a custom `write` method for the `stdio` configuration, console output will not be shown correctly. The Chinese page in this repository's `web/` directory is a complete working example.

## Engine Usage: Running in a WebWorker

There are two helper classes: the callback-style `JSCPP.WebWorkerHelper` and the Promise/async-await style `JSCPP.AsyncWebWorkerHelper` (WebWorkers only run under http:// — that is why `node server.js` exists).

```html
<script src="JSCPP.es5.min.js"></script>
<script type="text/javascript">
	var helper = new JSCPP.WebWorkerHelper("./JSCPP.es5.min.js"); // it is a class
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

	helper.worker.terminate(); // directly control the Worker instance
</script>
```

```html
<script src="JSCPP.es5.min.js"></script>
<script type="text/javascript">
	async function asyncWrapper() {
		var helper = new JSCPP.AsyncWebWorkerHelper("./JSCPP.es5.min.js"); // it is a class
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
		helper.worker.terminate(); // directly control the Worker instance
	}
	asyncWrapper();
</script>
```

The helper classes are implemented in `src/index.js`; a test page is available in `dist/index.html`.

## Q&A

### Which features are implemented?

* (Most) operators
* Primitive types
* Variables
* Arrays
* Pointers
* If...else / Switch...case / For / While / Do...while control flow
* Functions (default arguments, function pointers, pointer return types)
* Variable scopes
* Preprocessor directives (macros, include)
* Classes (basic usage, experimental)
* `std::string` (added in this repository)
* A real debugger

### Which notable features are not implemented yet?

* Goto statements
* Full object-oriented features
* Namespaces
* Multiple-file support

### How is the performance?

If you want to run C++ programs efficiently, compile your C++ code to [LLVM bitcode](https://en.wikipedia.org/wiki/LLVM) and use [Emscripten](https://github.com/kripken/emscripten). This project targets education and practice, not high-performance execution.

### Which libraries are supported?

See the [_includes_](src/includes) folder for the current progress.

* iostream (cin, cout, endl, getline, get)
* string (the `std::string` added in this repository)
* cmath / cctype / cstring / cstdio (partial) / cstdlib (partial) / ctime / iomanip / climits

### Bug report? Feedback?

For issues with this project, contact the repository maintainer directly; for the upstream engine, see the [JSCPP Issues](https://github.com/felixhao28/JSCPP/issues) page.
