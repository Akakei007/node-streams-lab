const fs = require('fs');
const path = require('path');
const archiver = require('archiver');
const { pipeline } = require('stream/promises');
const { resolveSafeFile } = require('./fileService');

async function sendArchive(req, res, filesDir, requestedFiles) {
  const names = Array.isArray(requestedFiles) ? requestedFiles : [requestedFiles].filter(Boolean);
  if (!names.length) return res.status(400).json({ error: 'Выберите хотя бы один файл' });

  const selected = [];
  try {
    for (const name of names) {
      const fullPath = resolveSafeFile(filesDir, name);
      const stat = await fs.promises.stat(fullPath);
      if (!stat.isFile()) return res.status(400).json({ error: `${name} не является файлом` });
      selected.push({ name, fullPath });
    }
  } catch (error) {
    const status = error.code === 'ENOENT' ? 404 : (error.status || 400);
    return res.status(status).json({ error: status === 404 ? 'Файл не найден' : error.message });
  }

  res.setHeader('Content-Type', 'application/zip');
  res.setHeader('Content-Disposition', 'attachment; filename="bundle.zip"');
  const archive = archiver('zip', { zlib: { level: 9 } });
  let completed = false;
  archive.on('error', (error) => {
    console.error('Ошибка архивации:', error);
    if (!res.headersSent) res.status(500).json({ error: 'Ошибка сборки архива' });
    else res.destroy(error);
  });
  res.on('close', () => {
    if (!completed && !res.writableFinished) archive.abort();
  });

  archive.on('end', () => { completed = true; });
  for (const file of selected) archive.file(file.fullPath, { name: file.name });
  const manifest = [
    `Дата сборки: ${new Date().toISOString()}`,
    'Файлы в архиве:',
    ...selected.map((file) => `- ${file.name}`),
    ''
  ].join('\n');
  archive.append(manifest, { name: 'manifest.txt' });
  const streamed = pipeline(archive, res);
  await archive.finalize();
  await streamed;
  completed = true;
}

module.exports = { sendArchive };
