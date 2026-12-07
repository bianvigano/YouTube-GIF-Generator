import { NextFunction, Request, Response } from 'express';
import { execFile } from 'child_process';
import { promisify } from 'util';

const execFileAsync = promisify(execFile);

async function videoCheckMiddleware(req: Request, res: Response, next: NextFunction) {
  try {
    const { stdout } = await execFileAsync(
      'yt-dlp',
      ['--no-playlist', '--skip-download', '--print', '%(duration)s', req.body.youtubeUrl],
      { timeout: 30000, maxBuffer: 1024 * 1024 },
    );
    const duration = Number(stdout.trim());
    if (!Number.isFinite(duration) || duration <= 0) throw new Error('Could not read video duration');
    if (duration > 480) return res.status(400).json({ message: 'Video too long, must be less than 8 minutes' });
    next();
  } catch (err) {
    return res.status(400).json({ message: 'Could not fetch video info' });
  }
}
export default videoCheckMiddleware;
