import { existsSync } from "node:fs";
import { delimiter, extname } from "node:path";
import type { CodingToolsConfig, ServerOverride } from "../config";

/** A rootless (no sudo) installation recipe that lands the LSP binary on PATH. */
export interface ServerInstall {
	/** argv command to run. Rootless, user-scoped. The binary ends up on PATH afterwards. */
	command: string[];
	/** prerequisite binaries/tools that must already be on PATH (e.g. "npm", "brew", "go", "dotnet"). */
	requires?: string[];
	/** optional extra note, e.g. which PATH dir the binary lands in or a refresh caveat. */
	pathNote?: string;
}

export interface ServerDef {
	id: string;
	command: string[];
	extensions: string[];
	languageId: string; // LSP languageId for didOpen
	installHint: string;
	/** install recipes, best-first. We only surface these as feedback — we never execute them. */
	install: ServerInstall[];
	initOptions?: Record<string, unknown>;
}

function isCommandOnPath(cmd: string): boolean {
	// 简化：用 existsSync 扫 PATH（与 binary.ts 一致风格）
	const pathEnv = process.env.PATH ?? "";
	const isWin = process.platform === "win32";
	const exts = isWin ? (process.env.PATHEXT ?? ".exe").split(";") : [""];
	for (const dir of pathEnv.split(delimiter)) {
		for (const ext of exts) {
			if (existsSync(`${dir}/${cmd}${ext}`)) return true;
		}
	}
	return false;
}

export const BUILTIN_SERVERS: ServerDef[] = [
	{
		id: "typescript-language-server",
		command: ["typescript-language-server", "--stdio"],
		extensions: [".ts", ".tsx", ".js", ".jsx", ".mjs", ".cjs"],
		languageId: "typescript",
		installHint: "npm install -g typescript-language-server typescript",
		install: [
			{ command: ["npm", "install", "-g", "typescript-language-server", "typescript"], requires: ["npm"] },
		],
	},
	{
		id: "pyright",
		command: ["pyright-langserver", "--stdio"],
		extensions: [".py"],
		languageId: "python",
		installHint: "npm install -g pyright  (or: pip install basedpyright && use basedpyright-langserver)",
		install: [
			{ command: ["npm", "install", "-g", "pyright"], requires: ["npm"] },
			{
				command: ["pipx", "install", "basedpyright"],
				requires: ["pipx"],
				pathNote: "binary is basedpyright-langserver (override command accordingly)",
			},
		],
	},
	{
		id: "jdtls",
		command: ["jdtls"],
		extensions: [".java"],
		languageId: "java",
		installHint: "Install Eclipse JDT Language Server (jdtls). Requires JDK 17+.",
		install: [
			{
				command: [
					"bash",
					"-lc",
					'curl -L "https://www.eclipse.org/downloads/download.php?file=/jdtls/snapshots/jdt-language-server-latest.tar.gz" | tar xz -C "$HOME/.local" && mkdir -p "$HOME/.local/bin" && ln -sf "$HOME/.local/jdt-language-server-latest/bin/jdtls" "$HOME/.local/bin/jdtls" && echo \'export PATH="$HOME/.local/bin:$PATH"\' >> ~/.zshrc',
				],
				requires: ["curl", "tar"],
				pathNote: "Requires JDK 17+; add $HOME/.local/bin (or your jdtls launcher dir) to PATH",
			},
		],
	},
	{
		id: "kotlin-language-server",
		command: ["kotlin-language-server"],
		extensions: [".kt", ".kts"],
		languageId: "kotlin",
		installHint: "Install kotlin-language-server (https://github.com/fwcd/kotlin-language-server). Requires JDK.",
		install: [
			{
				command: ["brew", "install", "fwcd/kotlin-language-server/kotlin-language-server"],
				requires: ["brew"],
				pathNote: "Requires a JDK on PATH",
			},
		],
	},
	{
		id: "clangd",
		command: ["clangd"],
		extensions: [".c", ".h", ".cpp", ".cc", ".cxx", ".hpp", ".hxx"],
		languageId: "cpp",
		installHint:
			"Install clangd (apt install clangd / brew install llvm). Needs compile_commands.json for best hover/goto.",
		install: [
			{
				command: ["brew", "install", "llvm"],
				requires: ["brew"],
				pathNote: 'add "$(brew --prefix llvm)/bin" to PATH (clangd ships with llvm)',
			},
			{ command: ["apt", "install", "-y", "clangd"], requires: ["sudo"] },
		],
	},
	{
		id: "rust-analyzer",
		command: ["rust-analyzer"],
		extensions: [".rs"],
		languageId: "rust",
		installHint: "rustup component add rust-analyzer",
		install: [{ command: ["rustup", "component", "add", "rust-analyzer"], requires: ["rustup"] }],
	},
	{
		id: "csharp-ls",
		command: ["csharp-ls", "--stdio"],
		extensions: [".cs"],
		languageId: "csharp",
		installHint: "dotnet tool install --global csharp-ls",
		install: [
			{
				command: ["dotnet", "tool", "install", "--global", "csharp-ls"],
				requires: ["dotnet"],
				pathNote: "dotnet global tools land in ~/.dotnet/tools — ensure it is on PATH",
			},
		],
	},
	{
		id: "gopls",
		command: ["gopls"],
		languageId: "go",
		extensions: [".go"],
		installHint: "go install golang.org/x/tools/gopls@latest",
		install: [
			{
				command: ["go", "install", "golang.org/x/tools/gopls@latest"],
				requires: ["go"],
				pathNote: "installs to $GOBIN (default ~/go/bin) — ensure it is on PATH",
			},
		],
	},
	{
		id: "ruby-lsp",
		command: ["rubocop", "--lsp"],
		languageId: "ruby",
		extensions: [".rb", ".rake", ".gemspec", ".ru"],
		installHint: "gem install rubocop",
		install: [
			{
				command: ["gem", "install", "rubocop", "--user-install"],
				requires: ["gem"],
				pathNote: "gem user-install bin dir must be on PATH",
			},
		],
	},
	{
		id: "elixir-ls",
		command: ["elixir-ls"],
		languageId: "elixir",
		extensions: [".ex", ".exs"],
		installHint: "brew install elixir-ls  (or download from elixir-lsp/elixir-ls releases)",
		install: [
			{
				command: ["brew", "install", "elixir-ls"],
				requires: ["brew"],
				pathNote: "if not found: brew tap elixir-lsp/elixir-ls first",
			},
		],
	},
	{
		id: "zls",
		command: ["zls"],
		languageId: "zig",
		extensions: [".zig", ".zon"],
		installHint: "brew install zls  (or download binary from zigtools/zls releases)",
		install: [
			{ command: ["brew", "install", "zls"], requires: ["brew"] },
			{
				command: ["bash", "-lc", "curl -L https://github.com/zigtools/zls/releases/latest -o /tmp/zls.json"],
				requires: ["curl"],
				pathNote: "or download a zls release binary and put it on PATH",
			},
		],
	},
	{
		id: "sourcekit-lsp",
		command: ["sourcekit-lsp"],
		languageId: "swift",
		extensions: [".swift"],
		installHint: "Installed with the Swift/Xcode toolchain (xcrun --find sourcekit-lsp)",
		install: [
			{
				command: ["xcode-select", "--install"],
				pathNote: "installs /usr/bin/sourcekit-lsp; no shell PATH change needed",
			},
		],
	},
	{
		id: "svelte",
		command: ["svelte-language-server", "--stdio"],
		languageId: "svelte",
		extensions: [".svelte"],
		installHint: "npm install -g svelte-language-server",
		install: [{ command: ["npm", "install", "-g", "svelte-language-server"], requires: ["npm"] }],
	},
	{
		id: "astro",
		command: ["astro-ls", "--stdio"],
		languageId: "astro",
		extensions: [".astro"],
		installHint: "npm install -g @astrojs/language-server",
		install: [
			{
				command: ["npm", "install", "-g", "@astrojs/language-server"],
				requires: ["npm"],
				pathNote: "binary is astro-ls",
			},
		],
	},
	{
		id: "yaml-ls",
		command: ["yaml-language-server", "--stdio"],
		languageId: "yaml",
		extensions: [".yaml", ".yml"],
		installHint: "npm install -g yaml-language-server",
		install: [{ command: ["npm", "install", "-g", "yaml-language-server"], requires: ["npm"] }],
	},
	{
		id: "lua-ls",
		command: ["lua-language-server"],
		languageId: "lua",
		extensions: [".lua"],
		installHint:
			"brew install lua-language-server  (or download from LuaLS/lua-language-server releases)",
		install: [
			{ command: ["brew", "install", "lua-language-server"], requires: ["brew"] },
			{
				command: ["curl", "-sSL", "https://api.github.com/repos/LuaLS/lua-language-server/releases/latest"],
				requires: ["curl"],
				pathNote: "install the release binary and put bin/lua-language-server on PATH",
			},
		],
	},
	{
		id: "php-intellephense",
		command: ["intelephense", "--stdio"],
		languageId: "php",
		extensions: [".php"],
		installHint: "npm install -g intelephense",
		install: [{ command: ["npm", "install", "-g", "intelephense"], requires: ["npm"] }],
	},
	{
		id: "prisma",
		command: ["prisma", "language-server"],
		languageId: "prisma",
		extensions: [".prisma"],
		installHint: "npm install -g prisma  (run: prisma language-server)",
		install: [{ command: ["npm", "install", "-g", "prisma"], requires: ["npm"] }],
	},
	{
		id: "dart",
		command: ["dart", "language-server", "--lsp"],
		languageId: "dart",
		extensions: [".dart"],
		installHint: "Install the Dart SDK (dart language-server --lsp)",
		install: [{ command: ["brew", "install", "dart"], requires: ["brew"] }],
	},
	{
		id: "ocaml-lsp",
		command: ["ocamllsp"],
		languageId: "ocaml",
		extensions: [".ml", ".mli"],
		installHint: "opam install ocaml-lsp-server  (binary: ocamllsp)",
		install: [
			{
				command: ["opam", "install", "ocaml-lsp-server"],
				requires: ["opam"],
				pathNote: "binary is ocamllsp; opam bin dir must be on PATH",
			},
		],
	},
	{
		id: "bash",
		command: ["bash-language-server", "start"],
		languageId: "shellscript",
		extensions: [".sh", ".bash", ".zsh", ".ksh"],
		installHint: "npm install -g bash-language-server",
		install: [{ command: ["npm", "install", "-g", "bash-language-server"], requires: ["npm"] }],
	},
	{
		id: "terraform",
		command: ["terraform-ls", "serve"],
		languageId: "terraform",
		extensions: [".tf", ".tfvars"],
		installHint: "brew install terraform-ls  (or download from hashicorp/terraform-ls)",
		install: [
			{ command: ["brew", "install", "terraform-ls"], requires: ["brew"] },
			{
				command: ["bash", "-lc", "curl -L https://releases.hashicorp.com/terraform-ls/ -o /tmp/terraform-ls.json"],
				pathNote: "or download a hashicorp/terraform-ls release binary and put it on PATH",
			},
		],
	},
	{
		id: "texlab",
		command: ["texlab"],
		languageId: "latex",
		extensions: [".tex", ".bib"],
		installHint: "brew install texlab  (or: cargo install texlab)",
		install: [
			{ command: ["brew", "install", "texlab"], requires: ["brew"] },
			{ command: ["cargo", "install", "texlab"], requires: ["cargo"] },
		],
	},
	{
		id: "dockerfile",
		command: ["docker-langserver", "--stdio"],
		languageId: "dockerfile",
		extensions: [".dockerfile"],
		installHint:
			"npm install -g dockerfile-language-server-nodejs  (binary: docker-langserver; detects .dockerfile)",
		install: [
			{
				command: ["npm", "install", "-g", "dockerfile-language-server-nodejs"],
				requires: ["npm"],
				pathNote: "binary is docker-langserver",
			},
		],
	},
	{
		id: "gleam",
		command: ["gleam", "lsp"],
		languageId: "gleam",
		extensions: [".gleam"],
		installHint: "brew install gleam  (gleam lsp)",
		install: [{ command: ["brew", "install", "gleam"], requires: ["brew"] }],
	},
	{
		id: "clojure-lsp",
		command: ["clojure-lsp", "listen"],
		languageId: "clojure",
		extensions: [".clj", ".cljs", ".cljc", ".edn"],
		installHint: "brew install clojure-lsp  (binary: clojure-lsp)",
		install: [{ command: ["brew", "install", "clojure-lsp"], requires: ["brew"] }],
	},
	{
		id: "nixd",
		command: ["nixd"],
		languageId: "nix",
		extensions: [".nix"],
		installHint: "brew install nixd  (or: nix profile install nixpkgs#nixd)",
		install: [
			{ command: ["brew", "install", "nixd"], requires: ["brew"] },
			{ command: ["nix", "profile", "install", "nixpkgs#nixd"], requires: ["nix"] },
		],
	},
	{
		id: "tinymist",
		command: ["tinymist"],
		languageId: "typst",
		extensions: [".typ", ".typc"],
		installHint: "brew install tinymist  (or: cargo install tinymist --locked)",
		install: [
			{ command: ["brew", "install", "tinymist"], requires: ["brew"] },
			{ command: ["cargo", "install", "tinymist", "--locked"], requires: ["cargo"] },
		],
	},
	{
		id: "haskell-language-server",
		command: ["haskell-language-server-wrapper", "--lsp"],
		languageId: "haskell",
		extensions: [".hs", ".lhs"],
		installHint: "ghcup install hls  (or: brew install haskell-language-server)",
		install: [
			{
				command: ["ghcup", "install", "hls"],
				requires: ["ghcup"],
				pathNote: "binary is haskell-language-server-wrapper",
			},
			{ command: ["brew", "install", "haskell-language-server"], requires: ["brew"] },
		],
	},
	{
		id: "julials",
		command: ["julia", "--startup-file=no", "--history-file=no", "-e", "using LanguageServer; runserver()"],
		languageId: "julia",
		extensions: [".jl"],
		installHint: "brew install julia, then: julia -e 'using Pkg; Pkg.add(\"LanguageServer\")'",
		install: [
			{
				command: ["brew", "install", "julia"],
				requires: ["brew"],
				pathNote: "then run: julia -e 'using Pkg; Pkg.add(\"LanguageServer\")' (binary is julia)",
			},
		],
	},
	{
		id: "vue",
		command: ["vue-language-server", "--stdio"],
		languageId: "vue",
		extensions: [".vue"],
		installHint: "npm install -g @vue/language-server",
		install: [{ command: ["npm", "install", "-g", "@vue/language-server"], requires: ["npm"] }],
	},
	{
		id: "fsharp",
		command: ["fsautocomplete"],
		languageId: "fsharp",
		extensions: [".fs", ".fsi", ".fsx", ".fsscript"],
		installHint: "dotnet tool install --global fsautocomplete",
		install: [
			{
				command: ["dotnet", "tool", "install", "--global", "fsautocomplete"],
				requires: ["dotnet"],
				pathNote: "~/.dotnet/tools must be on PATH",
			},
		],
	},
	{
		id: "razor",
		command: ["roslyn-language-server", "--stdio", "--autoLoadProjects"],
		languageId: "razor",
		extensions: [".razor", ".cshtml"],
		installHint:
			"dotnet tool install --global roslyn-language-server --prerelease  (best-effort: full razor support also needs the VSCode C# extension's Razor compiler/targets)",
		install: [
			{
				command: ["dotnet", "tool", "install", "--global", "roslyn-language-server", "--prerelease"],
				requires: ["dotnet"],
				pathNote: "~/.dotnet/tools on PATH; best-effort — full Razor support needs VSCode C# extension targets",
			},
		],
	},
];

const EXT_TO_LANG_ID: Record<string, string> = {};
for (const s of BUILTIN_SERVERS) {
	for (const ext of s.extensions) EXT_TO_LANG_ID[ext.toLowerCase()] = s.languageId;
}

export function detectLanguage(path: string): string | undefined {
	return EXT_TO_LANG_ID[extname(path).toLowerCase()];
}

function applyOverride(server: ServerDef, override: ServerOverride | undefined): ServerDef | null {
	if (!override) return server;
	if (override.disabled) return null;
	return {
		...server,
		...(override.command ? { command: override.command } : {}),
	};
}

export interface ResolvedServer {
	server: ServerDef;
	installed: boolean;
}

export function resolveServerForFile(path: string, config?: Partial<CodingToolsConfig>): ResolvedServer | null {
	if (config?.lsp?.disabled) return null;
	const langId = detectLanguage(path);
	if (!langId) return null;
	const builtin = BUILTIN_SERVERS.find((s) => s.languageId === langId);
	if (!builtin) return null;
	const override = config?.lsp?.servers?.[builtin.id];
	const server = applyOverride(builtin, override);
	if (!server) return null;
	return { server, installed: isCommandOnPath(server.command[0] ?? "") };
}

/** Prerequisite binaries (across all install recipes) that are missing from PATH. */
export function missingPrerequisites(server: ServerDef): string[] {
	const missing = new Set<string>();
	for (const install of server.install) {
		for (const req of install.requires ?? []) {
			if (!isCommandOnPath(req)) missing.add(req);
		}
	}
	return [...missing];
}

/**
 * Human/agent-facing feedback when a server's binary is not on PATH.
 * We never execute installs — we only tell the caller how to install it themselves.
 */
export function notInstalledMessage(server: ServerDef): string {
	const binary = server.command[0] ?? server.id;
	const lines: string[] = [];
	lines.push(`LSP server '${server.id}' (language: ${server.languageId}) is not installed: '${binary}' is not on PATH.`);
	if (server.install.length > 0) {
		const primary = server.install[0];
		lines.push(`Install (rootless, no sudo):`);
		lines.push(`    ${primary.command.join(" ")}`);
		if (primary.requires?.length) {
			lines.push(`  Prerequisites (must be on PATH first): ${primary.requires.join(", ")}`);
		}
		if (primary.pathNote) lines.push(`  Note: ${primary.pathNote}`);
		if (server.install.length > 1) {
			lines.push(`Alternatives:`);
			for (const alt of server.install.slice(1)) {
				lines.push(`    ${alt.command.join(" ")}`);
			}
		}
		const missing = missingPrerequisites(server);
		if (missing.length > 0) {
			lines.push(`(some prerequisites are missing from PATH: ${missing.join(", ")})`);
		}
	}
	lines.push(`After installing, the binary must be on PATH — open a new shell if needed.`);
	return lines.join("\n");
}
