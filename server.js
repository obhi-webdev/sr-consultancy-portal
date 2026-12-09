import { existsSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

async function start() {
    const { createApp, connect } =
        await import('./backend/server.js');

    const dist = fileURLToPath(
        new URL('./frontend/dist/index.html', import.meta.url)
    );

    if (!existsSync(dist)) {
        throw new Error('Frontend build missing');
    }

    if (process.env.NODE_ENV === 'production') {
        const origin = new URL(process.env.APP_ORIGIN);

        if (/raims|govbd|gov\.bd/i.test(origin.hostname)) {
            throw new Error(
                'Use an independent consultancy brand domain'
            );
        }
    }

    await connect();

    const app = createApp();
    const port = Number(process.env.PORT || 4000);

    app.listen(port, '0.0.0.0', () => {
        console.log('SR Consultancy Portal is running');
    });
}

start().catch(error => {
    console.error('Startup failed:', error.name);
    process.exit(1);
});
