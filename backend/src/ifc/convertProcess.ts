// Runs in its own process (started by model.service.ts), so a big IFC file
// can't block the server or use up its memory.
//   convertProcess <ifc file> <output file>
import { readFile, writeFile } from "fs/promises";
import { convertIfc } from "./convertIfc";

const [input, output] = process.argv.slice(2);

try {
    const { data, summary } = await convertIfc(await readFile(input));
    await writeFile(output, data);
    process.send?.({ summary });
} catch (err) {
    process.send?.({ error: (err as Error).message });
}
process.disconnect?.();
