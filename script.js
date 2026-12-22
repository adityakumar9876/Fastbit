const codeEditor = document.getElementById("codeEditor");
const lineNumbers = document.getElementById("lineNumbers");
const output = document.getElementById("output");
const editorArea = document.getElementById("editorArea");
const editorPlaceholder = document.getElementById("editorPlaceholder");
const tabBar = document.getElementById("tabBar");
const statusText = document.getElementById("statusText");
const langLabel = document.getElementById("langLabel");
const timeText = document.getElementById("timeText");
const memText = document.getElementById("memText");
const btnRun = document.getElementById("btnRun");
const btnStop = document.getElementById("btnStop");
const btnClearPanel = document.getElementById("btnClearPanel");
const btnCopyPanel = document.getElementById("btnCopyPanel");
const btnDownloadPanel = document.getElementById("btnDownloadPanel");
const btnTheme = document.getElementById("btnTheme");
const btnThemeBar = document.getElementById("btnThemeBar");

const fileContents = {
    "main.fastbit": `// FastBit - Custom Programming Language
// customfastbit compiler

fn main() {
    let name = "FastBit"
    let version = 1.0
    print("Initializing customfastbit compiler v" + version)
    print("Hello, " + name + "!")

    if (version >= 1.0) {
        print("Status: stable")
    }

    for (let i = 0; i < 5; i = i + 1) {
        print("Iteration " + i)
    }

    print("Compilation complete")
}`,
    "index.html": `<!DOCTYPE html>
<html lang="en">
<head>
    <meta charset="UTF-8">
    <title>CustomFastBit</title>
</head>
<body>
    <h1>Hello from FastBit</h1>
</body>
</html>`,
    "style.css": "body {\n    background: #0a0a0f;\n    color: #f8fafc;\n    font-family: 'Fira Code', monospace;\n}",
    "script.js": "// JavaScript source\nconsole.log('customfastbit loaded');",
    "Compiler.java": `public class Compiler {\n    public static void main(String[] args) {\n        System.out.println("CustomFastBit Compiler v1.0");\n    }\n}`
};

let activeFile = "main.fastbit";
let isRunning = false;
let demoTimer = null;

function updateLineNumbers() {
    const lines = codeEditor.value.split("\n").length;
    let numbers = "";
    for (let i = 1; i <= lines; i++) numbers += i + "\n";
    lineNumbers.textContent = numbers;
}

function syncScroll() {
    lineNumbers.scrollTop = codeEditor.scrollTop;
}

function renderTabs() {
    tabBar.innerHTML = "";
    const order = ["main.fastbit", "index.html", "style.css", "script.js", "Compiler.java"];
    [...new Set([activeFile, ...order])].forEach((file) => {
        const tab = document.createElement("div");
        const ext = file.split(".").pop();
        const icons = { fastbit: "⚡", html: "🌐", css: "🎨", js: "📜", java: "☕" };
        tab.className = "tab" + (file === activeFile ? " active" : "");
        tab.setAttribute("data-file", file);
        tab.innerHTML = `<span class="tab-icon">${icons[ext] || "📄"}</span>
            <span class="tab-title">${escapeHtml(file)}</span>
            <span class="tab-close" title="Close">×</span>`;
        tab.addEventListener("click", (e) => {
            if (e.target.classList.contains("tab-close")) {
                closeFile(file);
            } else {
                openFile(file);
            }
        });
        tabBar.appendChild(tab);
    });
    updatePlaceholder();
}

function openFile(file) {
    if (!(file in fileContents)) fileContents[file] = "";
    activeFile = file;
    codeEditor.value = fileContents[file];
    const ext = file.split(".").pop();
    langLabel.textContent = ext === "fastbit" ? "fastbit" : (ext === "java" ? "java" : ext);
    updateLineNumbers();
    renderTabs();
    setStatus("Opened " + file);
    syncEditorSize();
    updateMem();
    localStorage.setItem("fastbit-active-file", activeFile);
}

function closeFile(file) {
    if (Object.keys(fileContents).length <= 1) return;
    delete fileContents[file];
    if (activeFile === file) {
        const remaining = Object.keys(fileContents);
        openFile(remaining[0]);
    } else {
        renderTabs();
    }
}

function updatePlaceholder() {
    editorPlaceholder.style.display = codeEditor.value.trim() ? "none" : "flex";
}

function syncEditorSize() {
    codeEditor.style.height = editorArea.clientHeight + "px";
}

function setStatus(text) {
    statusText.textContent = text;
}

function appendOutput(lines, type = "normal") {
    const now = new Date().toLocaleTimeString([], { hour12: false });
    const formatted = (Array.isArray(lines) ? lines : [lines]).map((l) => {
        const prefix = type === "error" ? "[ERROR] " : type === "info" ? "[INFO] " : "";
        return `> ${now} ${prefix}${escapeHtml(l)}`;
    }).join("\n");
    output.value = output.value ? output.value + "\n" + formatted : formatted;
    output.scrollTop = output.scrollHeight;
}

function clearOutput() {
    output.value = "";
    setStatus("Ready");
}

function showTerminal(text) {
    const section = document.getElementById("section-terminal");
    section.querySelector(".terminal").textContent = text;
}

function switchPanel(panel) {
    document.querySelectorAll(".panel-tab").forEach((t) => t.classList.toggle("active", t.dataset.panel === panel));
    document.querySelectorAll(".panel-section").forEach((s) => s.classList.toggle("active", s.id === "section-" + panel));
}

function showToast(message) {
    let toast = document.querySelector(".toast");
    if (!toast) {
        toast = document.createElement("div");
        toast.className = "toast";
        document.body.appendChild(toast);
    }
    toast.textContent = message;
    toast.classList.add("show");
    setTimeout(() => toast.classList.remove("show"), 2500);
}

async function runCode() {
    if (isRunning) return;
    isRunning = true;
    btnRun.disabled = true;
    btnRun.textContent = "Running...";
    setStatus("Compiling...");
    showTerminal("customfastbit> compiling...");
    switchPanel("output");

    const code = codeEditor.value.trim();
    const ext = activeFile.split(".").pop();
    const lang = ext === "fastbit" ? "fastbit" : (ext === "java" ? "java" : "text");

    if (!code) {
        appendOutput("No code to compile. Write some FastBit code first.", "warning");
        setStatus("Idle");
        isRunning = false;
        btnRun.disabled = false;
        btnRun.textContent = "▶ Run";
        return;
    }

    appendOutput([`>>> Running ${lang} source (${activeFile})`, `>>> Source length: ${code.length} bytes`, "---"]);

    try {
        const response = await fetch("/compile", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ language: lang, code: code, file: activeFile })
        });
        if (!response.ok) throw new Error("Server responded " + response.status);
        const result = await response.json();
        if (result.output) result.output.split("\n").forEach((l) => appendOutput(l));
        if (result.error) {
            appendOutput(result.error, "error");
            setStatus("Compilation failed");
            showTerminal("customfastbit> error");
        } else {
            setStatus("Compilation successful");
            showTerminal("customfastbit> exit code 0");
            showToast("FastBit code compiled and executed");
        }
    } catch (err) {
        appendOutput("Backend unavailable. Running in demo mode...", "info");
        runDemo(code, lang);
    } finally {
        isRunning = false;
        btnRun.disabled = false;
        btnRun.textContent = "▶ Run";
    }
}

function runDemo(code, lang) {
    const lines = code.split("\n");
    let step = 0;
    clearInterval(demoTimer);
    demoTimer = setInterval(() => {
        if (step >= lines.length) {
            clearInterval(demoTimer);
            appendOutput("---");
            appendOutput("Demo execution finished (exit code 0)");
            setStatus("Demo complete");
            showTerminal("customfastbit> exit code 0");
            return;
        }
        const line = lines[step].trim();
        if (line.startsWith("print(")) {
            const match = line.match(/print\("([^"]*)"\)/);
            if (match) appendOutput(match[1]);
        } else if (line.includes("fn main")) {
            appendOutput("Entering main()");
        } else if (line && !line.startsWith("//") && !line.startsWith("{") && !line.startsWith("}")) {
            appendOutput("Executing: " + line.slice(0, 50));
        }
        step++;
    }, 220);
}

function stopRun() {
    if (demoTimer) clearInterval(demoTimer);
    isRunning = false;
    btnRun.disabled = false;
    btnRun.textContent = "▶ Run";
    setStatus("Stopped");
    appendOutput("Process stopped by user.", "warning");
    showTerminal("customfastbit> stopped");
}

function toggleTheme() {
    document.body.classList.toggle("light");
    const isLight = document.body.classList.contains("light");
    btnTheme.textContent = isLight ? "☀️" : "🌓";
    btnThemeBar.textContent = isLight ? "☀️" : "🌓";
    localStorage.setItem("fastbit-theme", isLight ? "light" : "dark");
}

function copyOutput() {
    navigator.clipboard.writeText(output.value).then(() => {
        setStatus("Output copied to clipboard");
        showToast("Output copied to clipboard");
    });
}

function downloadOutput() {
    const blob = new Blob([output.value], { type: "text/plain" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = "fastbit-output.txt";
    a.click();
    URL.revokeObjectURL(url);
}

function escapeHtml(text) {
    const div = document.createElement("div");
    div.textContent = text;
    return div.innerHTML;
}

function updateClock() {
    timeText.textContent = new Date().toLocaleTimeString([], { hour12: false });
}

function updateMem() {
    memText.textContent = (new Blob([codeEditor.value]).size / 1024).toFixed(1) + " KB";
}

function init() {
    if (localStorage.getItem("fastbit-theme") === "light") {
        document.body.classList.add("light");
        btnTheme.textContent = "☀️";
        btnThemeBar.textContent = "☀️";
    }

    const saved = localStorage.getItem("fastbit-active-file");
    if (saved && saved in fileContents) openFile(saved);
    else openFile("main.fastbit");

    codeEditor.addEventListener("input", () => {
        updateLineNumbers();
        updatePlaceholder();
        updateMem();
        fileContents[activeFile] = codeEditor.value;
        localStorage.setItem("fastbit-code-" + activeFile, codeEditor.value);
        localStorage.setItem("fastbit-active-file", activeFile);
    });

    codeEditor.addEventListener("scroll", syncScroll);
    window.addEventListener("resize", syncEditorSize);

    btnRun.addEventListener("click", runCode);
    btnStop.addEventListener("click", stopRun);
    btnClearPanel.addEventListener("click", clearOutput);
    btnCopyPanel.addEventListener("click", copyOutput);
    btnDownloadPanel.addEventListener("click", downloadOutput);
    btnTheme.addEventListener("click", toggleTheme);
    btnThemeBar.addEventListener("click", toggleTheme);

    document.querySelectorAll(".panel-tab").forEach((t) => {
        t.addEventListener("click", () => switchPanel(t.dataset.panel));
    });

    document.querySelectorAll(".file-item").forEach((item) => {
        item.addEventListener("click", () => openFile(item.dataset.file));
    });

    const newFileBtn = document.querySelector(".sidebar-btn[title='New File']");
    if (newFileBtn) {
        newFileBtn.addEventListener("click", () => {
            const name = prompt("New file name:", "untitled.fastbit");
            if (name) {
                fileContents[name] = "";
                openFile(name);
                renderTabs();
            }
        });
    }

    window.addEventListener("keydown", (e) => {
        if (e.key === "F5") { e.preventDefault(); runCode(); }
        if (e.key === "Escape" && isRunning) stopRun();
        if ((e.ctrlKey || e.metaKey) && e.key === "s") {
            e.preventDefault();
            fileContents[activeFile] = codeEditor.value;
            localStorage.setItem("fastbit-code-" + activeFile, codeEditor.value);
            setStatus("Saved " + activeFile);
            showToast("Saved " + activeFile);
        }
    });

    updateClock();
    setInterval(updateClock, 1000);
    syncEditorSize();
    renderTabs();
}

window.addEventListener("DOMContentLoaded", init);
