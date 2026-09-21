import { describe, expect, it } from "vitest";
import {
	BUILTIN_SERVERS,
	detectLanguage,
	missingPrerequisites,
	notInstalledMessage,
	resolveServerForFile,
} from "../../src/lsp/servers";

describe("servers", () => {
	it("detects language by extension", () => {
		expect(detectLanguage("src/a.ts")).toBe("typescript");
		expect(detectLanguage("a.py")).toBe("python");
		expect(detectLanguage("a.java")).toBe("java");
		expect(detectLanguage("a.kt")).toBe("kotlin");
		expect(detectLanguage("a.cpp")).toBe("cpp");
		expect(detectLanguage("a.rs")).toBe("rust");
		expect(detectLanguage("a.cs")).toBe("csharp");
		expect(detectLanguage("a.md")).toBeUndefined();
	});

	it("detects new languages by extension", () => {
		expect(detectLanguage("a.go")).toBe("go");
		expect(detectLanguage("a.zig")).toBe("zig");
		expect(detectLanguage("a.swift")).toBe("swift");
		expect(detectLanguage("a.yaml")).toBe("yaml");
		expect(detectLanguage("a.yml")).toBe("yaml");
		expect(detectLanguage("a.typ")).toBe("typst");
		expect(detectLanguage("a.nix")).toBe("nix");
		expect(detectLanguage("a.jl")).toBe("julia");
		expect(detectLanguage("a.rb")).toBe("ruby");
		expect(detectLanguage("a.lua")).toBe("lua");
		expect(detectLanguage("a.php")).toBe("php");
		expect(detectLanguage("a.ml")).toBe("ocaml");
		expect(detectLanguage("a.sh")).toBe("shellscript");
		expect(detectLanguage("a.vue")).toBe("vue");
		expect(detectLanguage("a.fs")).toBe("fsharp");
		expect(detectLanguage("a.dockerfile")).toBe("dockerfile");
		expect(detectLanguage("a.hs")).toBe("haskell");
		expect(detectLanguage("a.tf")).toBe("terraform");
		expect(detectLanguage("a.ex")).toBe("elixir");
		expect(detectLanguage("a.gleam")).toBe("gleam");
		expect(detectLanguage("a.prisma")).toBe("prisma");
		expect(detectLanguage("a.dart")).toBe("dart");
		expect(detectLanguage("a.tex")).toBe("latex");
		expect(detectLanguage("a.clj")).toBe("clojure");
		expect(detectLanguage("a.astro")).toBe("astro");
		expect(detectLanguage("a.svelte")).toBe("svelte");
	});

	it("resolves server for .go", () => {
		const r = resolveServerForFile("src/main.go");
		expect(r?.server.id).toBe("gopls");
		expect(r?.server.command[0]).toBe("gopls");
		expect(r?.server.languageId).toBe("go");
	});

	it("resolves server for .yaml", () => {
		expect(resolveServerForFile("a.yaml")?.server.id).toBe("yaml-ls");
	});

	it("resolves server for .swift", () => {
		const r = resolveServerForFile("a.swift");
		expect(r?.server.id).toBe("sourcekit-lsp");
		expect(r?.server.languageId).toBe("swift");
	});

	it("returns null for unsupported extension", () => {
		expect(resolveServerForFile("a.md")).toBeNull();
	});

	it("respects config lsp.servers override disabled", () => {
		const r = resolveServerForFile("a.cpp", { lsp: { servers: { clangd: { disabled: true } } } });
		expect(r).toBeNull();
	});

	it("respects config lsp.disabled (whole lsp off)", () => {
		const r = resolveServerForFile("a.ts", { lsp: { disabled: true } });
		expect(r).toBeNull();
	});

	it("builtin servers cover all P0 langs", () => {
		const ids = BUILTIN_SERVERS.map((s) => s.id);
		expect(ids).toContain("typescript-language-server");
		expect(ids).toContain("pyright");
		expect(ids).toContain("jdtls");
		expect(ids).toContain("kotlin-language-server");
		expect(ids).toContain("clangd");
		expect(ids).toContain("rust-analyzer");
		expect(ids).toContain("csharp-ls");
		expect(ids).toContain("gopls");
		expect(ids).toContain("ruby-lsp");
		expect(ids).toContain("elixir-ls");
		expect(ids).toContain("zls");
		expect(ids).toContain("sourcekit-lsp");
		expect(ids).toContain("svelte");
		expect(ids).toContain("astro");
		expect(ids).toContain("yaml-ls");
		expect(ids).toContain("lua-ls");
		expect(ids).toContain("php-intellephense");
		expect(ids).toContain("prisma");
		expect(ids).toContain("dart");
		expect(ids).toContain("ocaml-lsp");
		expect(ids).toContain("bash");
		expect(ids).toContain("terraform");
		expect(ids).toContain("texlab");
		expect(ids).toContain("dockerfile");
		expect(ids).toContain("gleam");
		expect(ids).toContain("clojure-lsp");
		expect(ids).toContain("nixd");
		expect(ids).toContain("tinymist");
		expect(ids).toContain("haskell-language-server");
		expect(ids).toContain("julials");
		expect(ids).toContain("vue");
		expect(ids).toContain("fsharp");
		expect(ids).toContain("razor");
	});

	it("every builtin server declares a rootless install recipe", () => {
		for (const s of BUILTIN_SERVERS) {
			expect(s.install.length, `${s.id} should declare an install recipe`).toBeGreaterThan(0);
			expect(s.install[0].command.length, `${s.id} primary install command`).toBeGreaterThan(0);
		}
	});

	it("notInstalledMessage includes a rootless install command", () => {
		const r = resolveServerForFile("src/domain/model.rs");
		const msg = notInstalledMessage(r!.server);
		expect(msg).toContain("not installed");
		expect(msg).toContain("Install (rootless, no sudo)");
		expect(msg).toContain("rustup component add rust-analyzer");
	});

	it("notInstalledMessage keeps sudo-requiring recipes as alternatives, not primary", () => {
		const r = resolveServerForFile("src/main.cpp");
		const msg = notInstalledMessage(r!.server);
		expect(msg.indexOf("brew install llvm") >= 0).toBe(true);
		expect(msg.indexOf("apt install -y clangd") >= 0).toBe(true);
	});

	it("missingPrerequisites returns a string array", () => {
		const r = resolveServerForFile("src/main.go");
		const missing = missingPrerequisites(r!.server);
		expect(Array.isArray(missing)).toBe(true);
	});
});
