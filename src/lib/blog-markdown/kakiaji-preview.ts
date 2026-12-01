/**
 * Entry point of the preview-only bundle Kakiaji runs in JavaScriptCore (kakiaji-markdown.js, built by
 * scripts/build-blog-renderer.mjs): `KakiajiMarkdown.render(markdown, imageBase)` and nothing else. The App Store
 * builds of Kakiaji carry this bundle alone, so it holds nothing of posting (./publish.ts, ./kakiaji.ts).
 */
// First: JavaScriptCore has no console, and Shiki warns through it while loading grammars.
import './jsc-console';
import { render } from './kakiaji-render';

(globalThis as { KakiajiMarkdown?: unknown }).KakiajiMarkdown = { render };
