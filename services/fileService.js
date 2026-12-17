const fs = require('fs/promises');
const path = require('path');

function resolveSafeFile(baseDir, filename) {
  if (typeof filename !== 'string' || !filename || filename !== path.basename(filename) || filename.includes('\\')) {
    const error = new Error('Недопустимое имя файла');
    error.status = 400;
    throw error;
  }
  const base = path.resolve(baseDir);
  const target = path.resolve(base, filename);
  if (!target.startsWith(base + path.sep)) {
    const error = new Error('Выход за пределы разрешённой папки');
    error.status = 400;
    throw error;
  }
  return target;
}

async function listFiles(dir) {
  const entries = await fs.readdir(dir, { withFileTypes: true });
  const result = [];
  for (const entry of entries) {
    if (!entry.isFile()) continue;
    const fullPath = path.join(dir, entry.name);
    const stat = await fs.stat(fullPath);
    result.push({ name: entry.name, size: stat.size });
  }
  return result;
}

module.exports = { resolveSafeFile, listFiles };
