const fs = require('fs');
const fsp = require('fs/promises');
const path = require('path');
const zlib = require('zlib');
const { pipeline } = require('stream/promises');

const TMP = path.join(__dirname, 'tmp');
const TARGET_SIZE = 50 * 1024 * 1024;
const getMemoryMb = () => process.memoryUsage().rss / 1024 / 1024;
const formatMb = (value) => `${value.toFixed(2)} MB`;

async function generateFile() {
  await fsp.mkdir(TMP, { recursive: true });
  const filePath = path.join(TMP, 'big.log');
  const output = fs.createWriteStream(filePath);
  const line = `2026-12-17 INFO streams benchmark: последовательная запись тестовых данных ${'x'.repeat(180)}\n`;
  let written = 0;
  while (written < TARGET_SIZE) {
    const chunk = Buffer.from(line);
    written += chunk.length;
    if (!output.write(chunk)) await new Promise((resolve) => output.once('drain', resolve));
  }
  await new Promise((resolve, reject) => output.end((error) => error ? reject(error) : resolve()));
  console.log(`Создан big.log: ${formatMb((await fsp.stat(filePath)).size / 1024 / 1024)}`);
  return filePath;
}

async function measure(label, operation) {
  if (global.gc) global.gc();
  const before = getMemoryMb();
  let peak = before;
  const sampler = setInterval(() => { peak = Math.max(peak, getMemoryMb()); }, 5);
  const start = process.hrtime.bigint();
  try { await operation(); } finally { clearInterval(sampler); }
  peak = Math.max(peak, getMemoryMb());
  const elapsed = Number(process.hrtime.bigint() - start) / 1e9;
  const after = getMemoryMb();
  console.log(`\n${label}`);
  console.log(`Время: ${elapsed.toFixed(2)} сек.`);
  console.log(`RSS до: ${formatMb(before)} | RSS после: ${formatMb(after)} | Δ: ${formatMb(after - before)}`);
  console.log(`Пиковый RSS: ${formatMb(peak)} | прирост к старту: ${formatMb(peak - before)}`);
  return { elapsed, before, after, peak };
}

async function main() {
  const source = await generateFile();
  const bufferPath = path.join(TMP, 'big-buffer.gz');
  const streamPath = path.join(TMP, 'big-stream.gz');

  await measure('1) Буферизация: readFile + gzipSync + writeFile', async () => {
    const data = await fsp.readFile(source);
    const compressed = zlib.gzipSync(data);
    await fsp.writeFile(bufferPath, compressed);
  });

  await measure('2) Потоки: pipeline(createReadStream -> createGzip -> createWriteStream)', async () => {
    await pipeline(fs.createReadStream(source), zlib.createGzip(), fs.createWriteStream(streamPath));
  });

  const [bufferStat, streamStat] = await Promise.all([fsp.stat(bufferPath), fsp.stat(streamPath)]);
  console.log('\nПроверка архивов:');
  console.log(`big-buffer.gz: ${bufferStat.size} байт`);
  console.log(`big-stream.gz: ${streamStat.size} байт`);
  console.log(`Размеры совпадают: ${bufferStat.size === streamStat.size ? 'ДА' : 'НЕТ'}`);
}

main().catch((error) => { console.error(error); process.exitCode = 1; });
