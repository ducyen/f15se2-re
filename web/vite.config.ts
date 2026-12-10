import { defineConfig, loadEnv, type Plugin } from 'vite';
import fs from 'node:fs';
import path from 'node:path';

/**
 * Dev-only plugin: serves the user's original game files from F15_DATA_DIR
 * under /gamedata/ (and F-117A's, for the model viewer, from F117_DATA_DIR under
 * /gamedata117/). `GET /gamedata/` returns a JSON file list. The files are
 * never copied into the build output; a production build asks the player to
 * pick their own game folder instead.
 */
function gameDataPlugin(route: string, envName: string, dataDir: string | undefined): Plugin {
    return {
        name: `gamedata${route}`,
        apply: 'serve',
        configureServer(server) {
            server.middlewares.use(route, (req, res) => {
                if (!dataDir || !fs.existsSync(dataDir)) {
                    res.statusCode = 404;
                    res.end(`${envName} not configured (see web/.env.example)`);
                    return;
                }
                const name = decodeURIComponent((req.url ?? '/').replace(/^\/+/, '').split('?')[0]);
                if (name === '') {
                    const files = fs.readdirSync(dataDir).filter(f => fs.statSync(path.join(dataDir, f)).isFile());
                    res.setHeader('Content-Type', 'application/json');
                    res.end(JSON.stringify(files));
                    return;
                }
                if (name.includes('/') || name.includes('\\') || name.includes('..')) {
                    res.statusCode = 400;
                    res.end();
                    return;
                }
                const match = fs.readdirSync(dataDir).find(f => f.toUpperCase() === name.toUpperCase());
                if (!match) {
                    res.statusCode = 404;
                    res.end();
                    return;
                }
                res.setHeader('Content-Type', 'application/octet-stream');
                fs.createReadStream(path.join(dataDir, match)).pipe(res);
            });
        }
    };
}

export default defineConfig(({ mode }) => {
    const env = loadEnv(mode, process.cwd(), '');
    return {
        base: './',
        plugins: [gameDataPlugin('/gamedata117', 'F117_DATA_DIR', env.F117_DATA_DIR), gameDataPlugin('/gamedata', 'F15_DATA_DIR', env.F15_DATA_DIR)],
        build: {
            rollupOptions: {
                input: {
                    main: path.resolve(__dirname, "index.html"),
                    wldEditor: path.resolve(__dirname, "wld-editor.html"),
                    models: path.resolve(__dirname, "models.html"),
                    f117: path.resolve(__dirname, "f117.html")
                }
            }
        },
        test: {
            environment: 'node'
        }
    };
});
