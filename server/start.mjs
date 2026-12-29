import { createApp } from './app.mjs'
process.umask(0o077)
const port = Number(process.env.PORT || 3000)
const host = process.env.HOST || '127.0.0.1'
const app = createApp()
app.listen(port, host, () => console.log('Voxel Atlas · http://' + host + ':' + port))
for (const event of ['SIGTERM', 'SIGINT']) process.on(event, () => app.close())
