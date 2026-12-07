import { Storage } from "@google-cloud/storage";
import * as _ from "lodash";
import fs from "fs";
import path from "path";
import { Service } from "typedi";

@Service()
export default class CloudStorageService {
  private async uploadToLocalStorage(
    gifImage: Buffer,
    storagePath: string
  ): Promise<string> {
    const dir = process.env.LOCAL_GIF_DIR || "/data/gifs";
    const filePath = path.join(dir, storagePath);
    await fs.promises.mkdir(path.dirname(filePath), { recursive: true });
    await fs.promises.writeFile(filePath, gifImage);
    const baseUrl = (
      process.env.GIF_PUBLIC_BASE_URL || "http://localhost:3002"
    ).replace(/\/$/, "");
    return `${baseUrl}/gifs/${storagePath}`;
  }

  public async uploadGif(
    gifImage: Buffer,
    uploadName: string
  ): Promise<string> {
    const storagePath = `ytgif/${uploadName}`;
    const gcsConfigured = [
      process.env.GCS_PROJECT_ID,
      process.env.GCS_CLIENT_EMAIL,
      process.env.GCS_PRIVATE_KEY,
    ].every((value) => Boolean(value && value.trim()));

    // ponytail: fallback lokal supaya GIF tetap bisa dibuat/dilihat tanpa
    // kredensial GCS; isi GCS_* + GCS_BUCKET di node-worker/.env untuk
    // kembali memakai Google Cloud Storage.
    if (!gcsConfigured) {
      return this.uploadToLocalStorage(gifImage, storagePath);
    }

    const storage = new Storage({
      projectId: process.env.GCS_PROJECT_ID,
      credentials: {
        client_email: process.env.GCS_CLIENT_EMAIL,
        private_key: _.replace(
          process.env.GCS_PRIVATE_KEY || "",
          /\\n/g,
          "\n"
        ),
      },
    });
    const bucket = storage.bucket(process.env.GCS_BUCKET || "this-or-that");
    const file = bucket.file(storagePath);
    await file.save(gifImage);
    return `https://storage.googleapis.com/${bucket.name}/${storagePath}`;
  }
}
