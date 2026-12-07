import Container, { Service } from "typedi";
import JobsService from "./job.service";
import { execFile } from "child_process";
import { promisify } from "util";
import { Job } from "../entities/job.entity";
import fs from "fs";
import CloudStorageService from "./cloudStorage.service";
import YoutubeDownload from "../interfaces/YoutubeDownload";
import GifConversion from "../interfaces/GifConversation";
const execFileAsync = promisify(execFile);


@Service()
export default class ConversionService {

  constructor(private jobService = new JobsService()) {}

  public async initializeService() {
    try {
      await execFileAsync("ffmpeg", ["-version"]);
      await execFileAsync("yt-dlp", ["--version"]);
    } catch (err) {
      console.error(err);
    }
  }

  private async downloadVideo({
    youtubeUrl,
  }: YoutubeDownload): Promise<{ videoPath: string; formatExtension: string }> {
    const extensions = ["mp4", "webm", "mkv"];
    // bersihkan sisa download job sebelumnya
    await Promise.all(
      extensions.map((ext) =>
        fs.promises.rm(`./src/media/temp.${ext}`, { force: true })
      )
    );
    const { stdout } = await execFileAsync(
      "yt-dlp",
      [
        "--no-playlist",
        "--no-progress",
        "-f",
        "bv*[ext=mp4][height<=720]+ba[ext=m4a]/bv*[height<=720]+ba/best",
        "--merge-output-format",
        "mp4",
        "-o",
        "./src/media/temp.%(ext)s",
        youtubeUrl,
      ],
      { timeout: 10 * 60 * 1000, maxBuffer: 10 * 1024 * 1024 }
    );
    // hasil merge format terpisah ditulis yt-dlp sebagai "Merging formats into ...";
    // baris Destination bisa menunjuk file bagian yang sudah dihapus setelah merge.
    const merged = /Merging formats into "?([^"\n]+)"?/.exec(stdout)?.[1]?.trim();
    const destination =
      merged || /\[download\] Destination: (.+)/.exec(stdout)?.[1]?.trim();
    const candidates = [
      ...(destination ? [destination] : []),
      ...extensions.map((ext) => `./src/media/temp.${ext}`),
    ];
    for (const candidate of candidates) {
      if (fs.existsSync(candidate)) {
        return {
          videoPath: candidate,
          formatExtension: candidate.split(".").pop() as string,
        };
      }
    }
    throw new Error(
      `yt-dlp selesai tanpa file hasil. Output: ${stdout.slice(-500)}`
    );
  }

  private async convertToGIF({
    startTime,
    endTime,
    srcFileName,
    destFileName,
  }: GifConversion) {
    console.info("Converting Video to GIF");
    await execFileAsync(
      "ffmpeg",
      [
        "-y",
        "-ss",
        `${startTime}`,
        "-i",
        srcFileName,
        "-t",
        `${endTime - startTime}`,
        "-vcodec",
        "gif",
        "-vf",
        "fps=10",
        destFileName,
      ],
      { timeout: 10 * 60 * 1000, maxBuffer: 10 * 1024 * 1024 }
    );
    console.info("Converted video to gif");
  }

  private async uploadGifToCloudStorage(
    destFileName,
    uploadName
  ): Promise<string> {
    try {
      console.info("Uploading gif to cloud storage");
      const gifImage = await fs.promises.readFile(destFileName);
      const cloudStorageInstance = Container.get(CloudStorageService);
      const gifUrl = await cloudStorageInstance.uploadGif(
        gifImage,
        `gifs/${uploadName}.gif`
      );
      return gifUrl;
    } catch (err) {
      throw err;
    }
  }

  public async beginConversion(
    job: Job,
    { onSuccess, onError }: { onSuccess: () => void; onError: () => void }
  ) {
    try {
      await this.jobService.updateJobById(job.id.toString(), {
        status: "processing",
      });
      console.info("Started Processing Job :", job.id);

      const { videoPath, formatExtension } = await this.downloadVideo({
        youtubeId: job.youtubeId,
        youtubeUrl: job.youtubeUrl,
      });

      const destFileName = `./src/media/temp.gif`;

      console.info("Downloaded video for job ", job.id);

      await this.convertToGIF({
        startTime: job.startTime,
        endTime: job.endTime,
        srcFileName: videoPath,
        destFileName,
        formatExtension,
      });

      const gifUrl = await this.uploadGifToCloudStorage(
        destFileName,
        job.id.toString()
      );

      await this.jobService.updateJobById(job.id.toString(), {
        status: "done",
        gifUrl,
      });
      console.info(`Finished job ${job.id}, gif at ${gifUrl}`);
      onSuccess();
    } catch (err) {
      await this.jobService.updateJobById(job.id.toString(), { status: "error" });
      onError();
      throw err;
    }
  }
}
