import { createApp } from './app.mjs';
const port = process.env.PORT ?? 8787;
createApp().listen(port, () => console.log(`Bharat Atlas API + web on http://localhost:${port}`));
