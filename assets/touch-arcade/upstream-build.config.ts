import {defineConfig} from 'vite';
import {resolve} from 'node:path';
import {gamePages} from './build/game-pages';
import registry from './games/registry.json' with {type:'json'};
export default defineConfig({base:'/assets/touch-arcade/gh/',build:{target:'es2020',outDir:'rabbit-dist',rollupOptions:{input:Object.fromEntries(registry.map(g=>[g.slug,resolve(import.meta.dirname,'games',g.slug,'index.html')])),output:{manualChunks:id=>id.includes('node_modules/phaser')?'phaser':undefined}}},plugins:[gamePages(registry),{name:'rabbit-ears-embed',transformIndexHtml:{order:'post',handler:html=>html.replace('</head>','<link rel="stylesheet" href="/assets/touch-arcade/embed.css?v=2"><script defer src="/assets/touch-arcade/embed.js?v=2"></script></head>')}}]});
