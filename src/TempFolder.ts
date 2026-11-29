import { existsSync } from "node:fs";
import { mkdir, mkdtemp, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { newID } from "./newID.js";
import { Readable } from "node:stream";

const fr = new FinalizationRegistry<string>((heldValue) => {
    rm(heldValue, { recursive: true, force: true}).catch(console.warn);
});

export class LocalFile {

    public readonly parentFolder: string;

    constructor(public readonly filePath: string) {
        this.parentFolder = dirname(filePath);
    }

    public async writeAll(reader: Readable) {
        await writeFile(this.filePath, reader);
    }
}

export default class TempFolder implements Disposable {

    static async create() {
        const folder = await mkdtemp(join(tmpdir(), newID()));
        return new TempFolder(folder);
    }

    private removeKey;

    private constructor(public readonly folder: string) {
        this.removeKey = {};
        fr.register(this, this.folder, this.removeKey);
    }

    async createTempFile(name: string = newID()) {
        const lf = new LocalFile(join(this.folder, name));
        if(!existsSync(lf.parentFolder)) {
            await mkdir(lf.parentFolder, { recursive: true});
        }
        return lf;
    }

    [Symbol.dispose]() {
        rm(this.folder, { recursive: true, force: true}).catch(console.warn);
        fr.unregister(this.removeKey);
    }

}