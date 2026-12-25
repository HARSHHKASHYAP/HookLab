import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const workspaceHtml = readFileSync("app/index.html", "utf8");
const workspaceJs = readFileSync("app/api.js", "utf8");

test("workspace provides a keyboard skip link to a focusable main landmark", () => {
  assert.match(workspaceHtml, /<a[^>]*class="skip-link"[^>]*href="#app"[^>]*>Skip to workspace content<\/a>/i);
  assert.match(workspaceHtml, /<main[^>]*id="app"[^>]*tabindex="-1"/i);
});

test("skip link becomes visible on keyboard focus and respects reduced motion", () => {
  assert.match(workspaceHtml, /\.skip-link:focus\s*\{[^}]*transform:\s*translateY\(0\)/);
  assert.match(workspaceHtml, /@media\s*\(prefers-reduced-motion:\s*reduce\)[^{]*\{[^}]*\.skip-link\s*\{[^}]*transition:\s*none/i);
});

test("workspace navigation exposes its name and current section", () => {
  assert.match(workspaceJs, /<nav class="tabs" aria-label="Workspace sections">/);
  assert.match(workspaceJs, /<button type="button" data-tab=/);
  assert.match(workspaceJs, /aria-current="page"/);
});

test("dynamic workspace content is focusable and loading is announced", () => {
  assert.match(workspaceJs, /<div id="view" tabindex="-1">/);
  assert.match(workspaceJs, /<p class="status" role="status">Loading live data…<\/p>/);
});

test("workspace keeps reduced-motion support", () => {
  assert.match(workspaceHtml, /@media\s*\(prefers-reduced-motion:\s*reduce\)/);
});

test("section navigation moves keyboard focus to the newly rendered content", () => {
  assert.match(workspaceJs, /dashboard\(\)\.then\(\(\)=>\$\("view"\)\?\.focus\(\)\)/);
});

test("workspace visual depth remains responsive and keyboard accessible", () => {
  assert.match(workspaceHtml, /#view \.panel:hover/);
  assert.match(workspaceHtml, /@media\(max-width:780px\)/);
  assert.match(workspaceHtml, /#view button:focus-visible/);
  assert.match(workspaceHtml, /@media\(prefers-reduced-motion:reduce\)/);
});
