const express = require('express');
const path = require('path');
const fs = require('fs/promises');
const { resolveSafeFile, listFiles } = require('./services/fileService');
const { streamMedia } = require('./services/streamService');
const { sendArchive } = require('./services/archiveService');

const app = express();
const PORT = process.env.PORT || 3000;
const ROOT = __dirname;
const MEDIA_DIR = path.join(ROOT, 'media');
const FILES_DIR = path.join(ROOT, 'files');

app.use(express.static(path.join(ROOT, 'public')));

app.get('/api/media', async (req, res, next) => {
  try {
    const files = await listFiles(MEDIA_DIR);
    res.json(files.filter((file) => /\.(mp4|webm|mp3|wav|ogg|m4a)$/i.test(file.name)));
  } catch (error) { next(error); }
});

app.get('/api/files', async (req, res, next) => {
  try { res.json(await listFiles(FILES_DIR)); }
  catch (error) { next(error); }
});

app.get('/api/stream/:filename', async (req, res, next) => {
  try {
    const filePath = resolveSafeFile(MEDIA_DIR, req.params.filename);
    const stat = await fs.stat(filePath);
    if (!stat.isFile()) return res.status(404).json({ error: 'Файл не найден' });
    await streamMedia(req, res, filePath, stat);
  } catch (error) {
    if (error.code === 'ENOENT') return res.status(404).json({ error: 'Медиафайл не найден' });
    if (error.status) return res.status(error.status).json({ error: error.message });
    if (!res.headersSent) next(error);
    else res.destroy(error);
  }
});

app.get('/api/archive', async (req, res, next) => {
  try { await sendArchive(req, res, FILES_DIR, req.query.files); }
  catch (error) {
    if (!res.headersSent) next(error);
    else res.destroy(error);
  }
});

app.use((error, req, res, next) => {
  console.error(error);
  if (!res.headersSent) res.status(500).json({ error: 'Внутренняя ошибка сервера' });
  else res.destroy(error);
});

app.listen(PORT, () => console.log(`Сервер запущен: http://localhost:${PORT}`));
