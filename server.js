import { createApp, connect } from './backend/server.js';
import { existsSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

const dist = fileURLToPath(
    new URL('./frontend/dist/index.html', import.meta.url)
);

if (!existsSync(dist)) {
    throw new Error('Frontend build missing. Run npm run build.');
}

await connect();

const app = createApp();
const port = Number(process.env.PORT || 4000);

app.listen(port, '0.0.0.0', () => {
    console.log('SR Consultancy Portal is running');
});
