import { spawn } from 'node:child_process';
import crypto from 'node:crypto';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import express from 'express';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT) || 3000;
const EXPORT_ROOT = path.join(os.tmpdir(), 'lml-mp4-exports');
const UUID_RE = /^[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}$/;

fs.mkdirSync(EXPORT_ROOT, { recursive: true });

function cleanupOldSessions(): void {
  const cutoff = Date.now() - 30 * 60 * 1000;
  try {
    for (const entry of fs.readdirSync(EXPORT_ROOT)) {
      const fullPath = path.join(EXPORT_ROOT, entry);
      const stat = fs.statSync(fullPath);
      if (stat.isDirectory() && stat.mtimeMs < cutoff) {
        fs.rmSync(fullPath, { recursive: true, force: true });
      }
    }
  } catch {
    // ignore cleanup errors
  }
}

function getSafeSessionDir(id: string): string | null {
  if (!UUID_RE.test(id)) return null;
  const resolved = path.resolve(EXPORT_ROOT, id);
  if (!resolved.startsWith(EXPORT_ROOT + path.sep)) return null;
  return resolved;
}

function runTool(cmd: string, args: string[]): Promise<{ code: number; stderr: string; stdout: string }> {
  return new Promise((resolve, reject) => {
    const child = spawn(cmd, args, { stdio: ['ignore', 'pipe', 'pipe'] });
    let stdout = '';
    let stderr = '';
    child.stdout.on('data', (chunk: Buffer) => {
      stdout += chunk.toString('utf8');
    });
    child.stderr.on('data', (chunk: Buffer) => {
      stderr += chunk.toString('utf8');
    });
    child.on('error', reject);
    child.on('close', (code) => {
      resolve({ code: code ?? 1, stderr, stdout });
    });
  });
}

async function startServer(): Promise<void> {
  const app = express();
  app.use(express.json({ limit: '1mb' }));

  app.post('/api/export/session', (_req, res) => {
    cleanupOldSessions();
    const id = crypto.randomUUID();
    const dir = path.join(EXPORT_ROOT, id);
    fs.mkdirSync(dir, { recursive: true });
    res.json({ id });
  });

  app.put(
    '/api/export/:id/video',
    express.raw({ type: 'application/octet-stream', limit: '250mb' }),
    (req, res) => {
      const dir = getSafeSessionDir(req.params.id);
      if (!dir || !fs.existsSync(dir)) {
        res.status(404).json({ error: 'Sesi ekspor tidak ditemukan.' });
        return;
      }
      if (!Buffer.isBuffer(req.body) || req.body.length === 0) {
        res.status(400).json({ error: 'Data video kosong.' });
        return;
      }
      const extHeader = req.header('x-video-ext');
      const ext = extHeader === 'webm' ? 'webm' : 'mp4';
      const targetPath = path.join(dir, `input_video.${ext}`);
      fs.writeFileSync(targetPath, req.body);
      res.json({ ok: true, bytes: req.body.length, ext });
    }
  );

  app.put(
    '/api/export/:id/audio',
    express.raw({ type: 'application/octet-stream', limit: '80mb' }),
    (req, res) => {
      const dir = getSafeSessionDir(req.params.id);
      if (!dir || !fs.existsSync(dir)) {
        res.status(404).json({ error: 'Sesi ekspor tidak ditemukan.' });
        return;
      }
      if (!Buffer.isBuffer(req.body) || req.body.length === 0) {
        res.status(400).json({ error: 'Data audio kosong.' });
        return;
      }
      const targetPath = path.join(dir, 'input_audio.wav');
      fs.writeFileSync(targetPath, req.body);
      res.json({ ok: true, bytes: req.body.length });
    }
  );

  app.post('/api/export/:id/finalize', async (req, res) => {
    const dir = getSafeSessionDir(req.params.id);
    if (!dir || !fs.existsSync(dir)) {
      res.status(404).json({ error: 'Sesi ekspor tidak ditemukan.' });
      return;
    }

    const mp4In = path.join(dir, 'input_video.mp4');
    const webmIn = path.join(dir, 'input_video.webm');
    const videoIn = fs.existsSync(mp4In) ? mp4In : fs.existsSync(webmIn) ? webmIn : null;
    if (!videoIn) {
      res.status(400).json({ error: 'File video sumber belum diunggah.' });
      return;
    }

    const audioIn = path.join(dir, 'input_audio.wav');
    const hasWavAudio = fs.existsSync(audioIn);
    const outPath = path.join(dir, 'lima-menit-lagi-1080x1920.mp4');

    try {
      const isMp4Input = videoIn.endsWith('.mp4');
      let muxRes: { code: number; stderr: string; stdout: string };

      if (hasWavAudio) {
        if (isMp4Input) {
          // Try fast stream-copy for video + AAC stereo 48kHz audio first
          muxRes = await runTool('ffmpeg', [
            '-y',
            '-i',
            videoIn,
            '-i',
            audioIn,
            '-map',
            '0:v:0',
            '-map',
            '1:a:0',
            '-c:v',
            'copy',
            '-c:a',
            'aac',
            '-b:a',
            '192k',
            '-ar',
            '48000',
            '-ac',
            '2',
            '-movflags',
            '+faststart',
            '-shortest',
            outPath,
          ]);

          if (muxRes.code !== 0) {
            // Re-encode video cleanly to H.264 yuv420p if stream copy rejected container
            muxRes = await runTool('ffmpeg', [
              '-y',
              '-i',
              videoIn,
              '-i',
              audioIn,
              '-map',
              '0:v:0',
              '-map',
              '1:a:0',
              '-c:v',
              'libx264',
              '-preset',
              'veryfast',
              '-crf',
              '19',
              '-pix_fmt',
              'yuv420p',
              '-r',
              '30',
              '-c:a',
              'aac',
              '-b:a',
              '192k',
              '-ar',
              '48000',
              '-ac',
              '2',
              '-movflags',
              '+faststart',
              '-shortest',
              outPath,
            ]);
          }
        } else {
          muxRes = await runTool('ffmpeg', [
            '-y',
            '-i',
            videoIn,
            '-i',
            audioIn,
            '-map',
            '0:v:0',
            '-map',
            '1:a:0',
            '-c:v',
            'libx264',
            '-preset',
            'veryfast',
            '-crf',
            '19',
            '-pix_fmt',
            'yuv420p',
            '-r',
            '30',
            '-c:a',
            'aac',
            '-b:a',
            '192k',
            '-ar',
            '48000',
            '-ac',
            '2',
            '-movflags',
            '+faststart',
            '-shortest',
            outPath,
          ]);
        }
      } else {
        // Explicit silent video requested (both Music & VO muted)
        muxRes = await runTool('ffmpeg', [
          '-y',
          '-i',
          videoIn,
          '-c:v',
          isMp4Input ? 'copy' : 'libx264',
          ...(isMp4Input ? [] : ['-preset', 'veryfast', '-crf', '19', '-pix_fmt', 'yuv420p']),
          '-an',
          '-movflags',
          '+faststart',
          outPath,
        ]);
      }

      if (muxRes.code !== 0 || !fs.existsSync(outPath)) {
        res.status(500).json({
          error: `Gagal memproses MP4 di server FFmpeg: ${muxRes.stderr.slice(-400)}`,
        });
        return;
      }

      // Verify streams with ffprobe so we guarantee audio + video presence
      const probe = await runTool('ffprobe', [
        '-v',
        'error',
        '-show_entries',
        'stream=codec_type,codec_name',
        '-of',
        'json',
        outPath,
      ]);

      let hasAudioStream = false;
      let hasVideoStream = false;
      try {
        const parsed = JSON.parse(probe.stdout) as {
          streams?: Array<{ codec_type?: string; codec_name?: string }>;
        };
        for (const s of parsed.streams ?? []) {
          if (s.codec_type === 'audio') hasAudioStream = true;
          if (s.codec_type === 'video') hasVideoStream = true;
        }
      } catch {
        // ignore parse failure
      }

      if (!hasVideoStream || (hasWavAudio && !hasAudioStream)) {
        res.status(500).json({
          error: 'Verifikasi MP4 gagal: track audio atau video tidak lengkap setelah muxing.',
        });
        return;
      }

      const stat = fs.statSync(outPath);
      res.json({
        ok: true,
        bytes: stat.size,
        hasAudio: hasAudioStream,
        previewUrl: `/api/export/${req.params.id}/file`,
        downloadUrl: `/api/export/${req.params.id}/file?download=1`,
      });
    } catch (err) {
      res.status(500).json({
        error: err instanceof Error ? err.message : 'Kesalahan server saat membuat MP4.',
      });
    }
  });

  app.get('/api/export/:id/file', (req, res) => {
    const dir = getSafeSessionDir(req.params.id);
    if (!dir) {
      res.status(404).send('Not found');
      return;
    }
    const filePath = path.join(dir, 'lima-menit-lagi-1080x1920.mp4');
    if (!fs.existsSync(filePath)) {
      res.status(404).send('File not found');
      return;
    }

    const stat = fs.statSync(filePath);
    const total = stat.size;
    const isDownload = req.query.download === '1';

    res.setHeader('Content-Type', 'video/mp4');
    res.setHeader('Accept-Ranges', 'bytes');
    res.setHeader(
      'Content-Disposition',
      isDownload
        ? 'attachment; filename="lima-menit-lagi-1080x1920.mp4"'
        : 'inline; filename="lima-menit-lagi-1080x1920.mp4"'
    );

    const range = req.headers.range;
    if (range) {
      const match = /bytes=(\d+)-(\d*)/.exec(range);
      if (match) {
        const start = Number.parseInt(match[1], 10);
        const end = match[2] ? Math.min(total - 1, Number.parseInt(match[2], 10)) : total - 1;
        if (start >= 0 && start <= end && end < total) {
          res.status(206);
          res.setHeader('Content-Range', `bytes ${start}-${end}/${total}`);
          res.setHeader('Content-Length', String(end - start + 1));
          fs.createReadStream(filePath, { start, end }).pipe(res);
          return;
        }
      }
    }

    res.setHeader('Content-Length', String(total));
    fs.createReadStream(filePath).pipe(res);
  });

  if (process.env.NODE_ENV === 'production') {
    const distDir = path.resolve(__dirname, 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  } else {
    process.env.DISABLE_HMR = 'true';
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: {
        middlewareMode: true,
        hmr: false,
        ws: false,
        watch: null,
      },
      appType: 'spa',
    });

    app.get('/@vite/client', async (_req, res, next) => {
      try {
        const result = await vite.transformRequest('/@vite/client');
        if (result?.code) {
          const safeCode = result.code.replace(
            'transport.connect(createHMRHandler(handleMessage));',
            '/* HMR WebSocket disabled */'
          );
          res.type('application/javascript').send(safeCode);
          return;
        }
      } catch {
        // fallback to default Vite middleware
      }
      next();
    });

    app.use(vite.middlewares);
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Server listening on http://0.0.0.0:${PORT}`);
  });
}

void startServer();
