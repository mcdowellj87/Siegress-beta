import {defineConfig} from 'vite';
import {fileURLToPath} from 'node:url';
export default defineConfig({resolve:{alias:{three:fileURLToPath(new URL('./vendor/three.module.js',import.meta.url))}},server:{host:'127.0.0.1',port:5179,strictPort:true}});
