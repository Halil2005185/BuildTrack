// Runs in its own process (started by model.service.ts), so a big IFC file
// can't block the server or use up its memory.
//   convertProcess <ifc file> <output folder> <split | whole>
// Writes 0.bin, 1.bin, ... : one model per building ("whole" = the file is one building).
import { readFile, writeFile } from "fs/promises";
import path from "path";
import { convertIfc } from "./convertIfc";

const [input, output, mode] = process.argv.slice(2);

try {
    const models = await convertIfc(await readFile(input), mode === "split");
    await Promise.all(models.map((model, i) => writeFile(path.join(output, `${i}.bin`), model.data)));
    process.send?.({ models: models.map(({ name, summary }) => ({ name, summary })) });
} catch (err) {
    process.send?.({ error: (err as Error).message });
}
process.disconnect?.();
