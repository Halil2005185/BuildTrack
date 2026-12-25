import { createWriteStream } from "fs";
import { Readable, Transform } from "stream";
import { pipeline } from "stream/promises";
import { AppError } from "./AppError";

/** Saves a request body to a file, and stops when it gets too big. */
export async function receiveFile(body: Readable, file: string, maxMb: number) {
    let size = 0;
    const limit = new Transform({
        transform(chunk: Buffer, _encoding, done) {
            size += chunk.length;
            if (size > maxMb * 1024 * 1024) done(new AppError(`The file is too big (${maxMb} MB at most)`, 413));
            else done(null, chunk);
        },
    });
    await pipeline(body, limit, createWriteStream(file));
}
